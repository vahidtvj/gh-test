import {
  BANDS,
  bandForFrequency,
  clamp,
  defaultFrequency,
  modeForBand,
} from "../bands";
import type { Mode } from "../bands";
import { useAppStore } from "../stores/app";
import type { SavedChannel } from "../stores/app";
import { useRadioStore } from "../stores/radio";
import type { RadioPatch, RxConfig } from "../stores/radio";
import {
  decodeCharacteristic,
  encodeI8,
  encodeI16LE,
  encodeRxConfig,
  encodeU8,
  encodeU16LE,
  encodeU32LE,
} from "./codecs";
import { DemoDevice } from "./demo";
import type {
  Bytes,
  CharacteristicKey,
  RadioDevice,
  SliderKey,
  SlidingKey,
} from "./types";
import { requestBluetoothDevice } from "./webBluetooth";

interface BandMemory {
  freq: number;
  step: number;
  mode: Mode;
}

type RadioStore = typeof useRadioStore;

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

export class RadioController {
  private device: RadioDevice | null = null;
  private kind: "connected" | "demo" = "connected";
  private available = new Set<CharacteristicKey>();
  private queue: Promise<void> = Promise.resolve();
  private latest: Partial<Record<SlidingKey, Bytes>> = {};
  private busy: Partial<Record<SlidingKey, boolean>> = {};
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private notifyTimer: ReturnType<typeof setTimeout> | null = null;
  private pending = new Map<CharacteristicKey, Bytes>();
  private resyncTimers = new Map<
    CharacteristicKey,
    ReturnType<typeof setTimeout>
  >();
  private lockTimer: ReturnType<typeof setTimeout> | null = null;
  private lastTuneWrite = 0;
  private userDrop = false;
  private memory: Partial<Record<number, BandMemory>> = {};
  private readonly store: RadioStore;

  constructor(store: RadioStore = useRadioStore) {
    this.store = store;
  }

  async connectBluetooth(): Promise<void> {
    try {
      const device = await requestBluetoothDevice();
      this.stopPolling();
      this.device = device;
      this.kind = "connected";
      device.onDisconnect(() => this.onDrop(device));
      await this.open();
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "NotFoundError")) {
        this.store.getState().setNote(messageOf(error));
      }
    }
  }

  async startDemo(): Promise<void> {
    this.disconnect();
    this.device = new DemoDevice();
    this.userDrop = false;
    this.kind = "demo";
    this.memory = {};
    try {
      await this.open();
    } catch (error) {
      this.store.getState().setNote(messageOf(error));
    }
  }

  disconnect(): void {
    if (!this.device) return;
    this.stopPolling();
    this.userDrop = true;
    this.device.disconnect();
    this.device = null;
    this.available.clear();
    this.store.getState().setAvailableCharacteristics([]);
    this.store.getState().setConnection("disconnected");
    this.store.getState().setLockedKey(null);
  }

  setDragging(key: SliderKey, value: boolean): void {
    this.store.getState().setDragging(key, value);
  }

  tuneTo(frequency: number, switchBand = false): void {
    const state = this.store.getState();
    if (
      switchBand &&
      (frequency < BANDS[state.band].min || frequency > BANDS[state.band].max)
    ) {
      const nextBand = bandForFrequency(frequency);
      const remembered = this.memory[nextBand];
      const memory = {
        step:
          useAppStore.getState().settings.defaultStepBehavior === "remember"
            ? (remembered?.step ?? BANDS[nextBand].defaultStep)
            : BANDS[nextBand].defaultStep,
        mode: remembered?.mode ?? modeForBand(nextBand, state.caps === 1),
      };
      delete this.latest.freq;
      state.apply({
        band: nextBand,
        step: memory.step,
        mode: memory.mode,
        seek: 0,
      });
      this.write("band", encodeU8(nextBand));
    }
    const current = this.store.getState();
    const band = BANDS[current.band];
    const freq = clamp(Math.round(frequency), band.min, band.max);
    current.apply({ freq });
    this.sendLatest("freq", encodeU32LE(freq));
  }

  nudge(direction: number): void {
    const state = this.store.getState();
    this.tuneTo(state.freq + direction * state.step);
  }

  setVolume(vol: number): void {
    this.store.getState().apply({ vol });
    this.sendLatest("volume", encodeU8(vol));
  }

  setBfo(bfo: number): void {
    this.store.getState().apply({ bfo });
    this.sendLatest("bfo", encodeI16LE(bfo));
  }

  setBand(index: number, keep = true): void {
    const state = this.store.getState();
    const oldBand = state.band;
    const defaults: BandMemory = {
      freq: defaultFrequency(index),
      step: BANDS[index].defaultStep,
      mode: modeForBand(index, state.caps === 1),
    };
    const remembered = this.memory[index];
    const memory = {
      ...defaults,
      ...remembered,
      step:
        useAppStore.getState().settings.defaultStepBehavior === "remember"
          ? (remembered?.step ?? defaults.step)
          : defaults.step,
    };
    delete this.latest.freq;
    this.lastTuneWrite = 0;
    this.lock("band");
    let freq = memory.freq;
    if (
      keep &&
      (oldBand === 1 || index === 1) &&
      oldBand !== 0 &&
      index !== 0 &&
      state.freq >= BANDS[index].min &&
      state.freq <= BANDS[index].max
    ) {
      freq = state.freq;
    }
    state.apply({
      band: index,
      freq,
      step: memory.step,
      mode: memory.mode,
      seek: 0,
    });
    this.write("band", encodeU8(index));
    if (freq !== memory.freq) this.write("freq", encodeU32LE(freq));
  }

  tuneSaved(channel: SavedChannel): void {
    const state = this.store.getState();
    const band = BANDS[channel.band];
    if (!band) return;
    const memory = {
      freq: clamp(Math.round(channel.freqKhz), band.min, band.max),
      step: channel.step,
      mode: channel.mode,
    };
    delete this.latest.freq;
    this.lastTuneWrite = 0;
    this.lock("band");
    state.apply({
      band: channel.band,
      freq: memory.freq,
      step: memory.step,
      mode: memory.mode,
      seek: 0,
    });
    this.memory[channel.band] = memory;
    void this.write("band", encodeU8(channel.band));
    void this.write("mode", encodeU8(channel.mode));
    void this.write("step", encodeU16LE(channel.step));
    this.sendLatest("freq", encodeU32LE(memory.freq));
  }

  setMode(mode: Mode): void {
    this.store.getState().apply({ mode });
    this.lock("mode");
    void this.write("mode", encodeU8(mode));
  }

  setStep(step: number): void {
    this.store.getState().apply({ step });
    this.lock("step");
    void this.write("step", encodeU16LE(step));
  }

  setMute(mute: number): void {
    this.store.getState().apply({ mute });
    void this.write("mute", encodeU8(mute));
  }

  setPower(power: number): void {
    this.store.getState().apply({ power });
    void this.write("power", encodeU8(power));
  }

  seek(direction: number): void {
    void this.write("seek", encodeI8(direction));
  }

  setRxConfig(patch: Partial<RxConfig>): void {
    const current = this.store.getState().rxConfig;
    const rxConfig = { ...current, ...patch };
    this.store.getState().apply({ rxConfig });
    void this.write("rx", encodeRxConfig(rxConfig));
  }

  private write(key: CharacteristicKey, bytes: Bytes): Promise<void> {
    if (!this.available.has(key)) return Promise.resolve();
    this.queue = this.queue
      .then(async () => {
        const device = this.device;
        if (!device) return;
        await device.write(key, bytes, device.canWriteWithoutResponse(key));
      })
      .then(() => this.store.getState().setNote(""))
      .catch((error: unknown) =>
        this.store
          .getState()
          .setNote(`${key} write failed: ${messageOf(error)}`),
      );
    return this.queue;
  }

  private sendLatest(key: SlidingKey, bytes: Bytes): void {
    this.latest[key] = bytes;
    if (this.busy[key]) return;
    this.busy[key] = true;
    void (async () => {
      while (this.latest[key]) {
        const next = this.latest[key];
        delete this.latest[key];
        if (next) await this.write(key, next);
        if (this.device?.canWriteWithoutResponse(key)) {
          await new Promise((resolve) => setTimeout(resolve, 30));
        }
      }
      this.busy[key] = false;
      this.lastTuneWrite = Date.now();
      this.resync(key);
    })();
  }

  private apply(key: CharacteristicKey, bytes: Bytes): void {
    const state = this.store.getState();
    if (state.lockedKey === key) this.unlock();
    if (key === "bfo" && (this.busy.bfo || state.dragging.bfo)) return;
    const slider = key === "freq" ? "tune" : "vol";
    if (
      (key === "freq" || key === "volume") &&
      !state.seek &&
      (this.busy[key] ||
        state.dragging[slider] ||
        Date.now() - this.lastTuneWrite < 150)
    )
      return;

    const patch: RadioPatch = decodeCharacteristic(key, bytes);
    if (key === "band" && patch.band !== undefined) {
      patch.band = clamp(patch.band, 0, BANDS.length - 1);
    }
    state.apply(patch);
    if (key === "freq" || key === "step" || key === "mode") {
      const next = this.store.getState();
      this.memory[next.band] = {
        freq: next.freq,
        step: next.step,
        mode: next.mode,
      };
    }
  }

  private queueNotification(key: CharacteristicKey, bytes: Bytes): void {
    this.pending.set(key, bytes);
    if (this.notifyTimer) return;
    this.notifyTimer = setTimeout(() => {
      this.notifyTimer = null;
      const keys = [...this.pending.keys()].sort(
        (a, b) => Number(b === "band") - Number(a === "band"),
      );
      keys.forEach((pendingKey) => {
        const value = this.pending.get(pendingKey);
        if (value) this.apply(pendingKey, value);
        this.pending.delete(pendingKey);
      });
    }, 30);
  }

  private lock(key: CharacteristicKey): void {
    if (this.lockTimer) clearTimeout(this.lockTimer);
    this.store.getState().setLockedKey(key);
    this.lockTimer = setTimeout(() => this.unlock(), 700);
  }

  private unlock(): void {
    if (this.lockTimer) clearTimeout(this.lockTimer);
    this.lockTimer = null;
    this.store.getState().setLockedKey(null);
  }

  private resync(key: CharacteristicKey): void {
    const previous = this.resyncTimers.get(key);
    if (previous) clearTimeout(previous);
    this.resyncTimers.set(
      key,
      setTimeout(() => {
        void this.device
          ?.read(key)
          .then((value) => this.apply(key, value))
          .catch(() => undefined);
        if (key === "mode") {
          void this.device
            ?.read("caps")
            .then((value) => this.apply("caps", value))
            .catch(() => undefined);
        }
      }, 250),
    );
  }

  private async open(): Promise<void> {
    const device = this.device;
    if (!device) return;
    this.store.getState().setConnection("connecting");
    this.stopPolling();
    this.available.clear();
    const noNotify: string[] = [];
    const poll: CharacteristicKey[] = [];
    try {
      const info = await device.connect();
      const keys = await device.listCharacteristics();
      keys.forEach((key) => this.available.add(key));
      this.store.getState().setAvailableCharacteristics(keys);
      for (const key of keys) {
        try {
          const subscribed = await device.subscribe(key, (value) =>
            this.queueNotification(key, value),
          );
          if (!subscribed && key !== "caps") poll.push(key);
        } catch (error) {
          poll.push(key);
          noNotify.push(
            `${key} (${error instanceof Error ? error.name : "Error"}: ${messageOf(error)})`,
          );
        }
      }
      for (const key of keys) {
        if (key !== "status" && key !== "rds")
          this.apply(key, await device.read(key));
      }
      if (poll.length) {
        this.pollTimer = setInterval(() => {
          poll.forEach((key) => {
            void this.device
              ?.read(key)
              .then((value) => this.apply(key, value))
              .catch(() => undefined);
          });
        }, 1000);
      }
      this.store.getState().setConnection(this.kind);
      const notes = [
        info.missing.length
          ? `Not found: ${info.missing.join(", ")}${info.extra.length ? ` (unrecognised UUIDs: ${info.extra.join(" ")})` : ""}`
          : "",
        noNotify.length ? `Notify failed, polling: ${noNotify.join("; ")}` : "",
      ].filter(Boolean);
      this.store.getState().setNote(notes.join(" | "));
    } catch (error) {
      this.store.getState().setConnection("disconnected");
      device.disconnect();
      throw error;
    }
  }

  private onDrop(device: RadioDevice): void {
    if (this.device !== device) return;
    this.stopPolling();
    this.store.getState().setConnection("disconnected");
    if (this.userDrop) {
      this.userDrop = false;
      return;
    }
    this.store.getState().setNote("Connection lost.");
    if (useAppStore.getState().settings.autoReconnect) this.retry(0);
  }

  private retry(attempt: number): void {
    setTimeout(
      () => {
        if (
          !useAppStore.getState().settings.autoReconnect ||
          this.device?.connected
        )
          return;
        void this.open().catch((error: unknown) => {
          this.store
            .getState()
            .setNote(`Reconnecting... (${messageOf(error)})`);
          this.retry(attempt + 1);
        });
      },
      Math.min(1000 * 2 ** attempt, 15000),
    );
  }

  private stopPolling(): void {
    if (this.pollTimer) clearInterval(this.pollTimer);
    this.pollTimer = null;
  }
}

export const radio = new RadioController();
