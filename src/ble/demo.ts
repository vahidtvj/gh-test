import { BANDS, clamp, defaultFrequency, modeForBand } from "../bands";
import {
  encodeI8,
  encodeI16LE,
  encodeRxConfig,
  encodeU8,
  encodeU16LE,
  encodeU32LE,
} from "./codecs";
import type {
  Bytes,
  CharacteristicKey,
  ConnectionInfo,
  RadioDevice,
} from "./types";

interface DemoValues {
  freq: number;
  vol: number;
  band: number;
  power: number;
  mode: 0 | 1 | 2 | 3;
  step: number;
  mute: number;
  seek: number;
  bandwidth: number;
  agc: number;
  attenuation: number;
  softMute: number;
  bfo: number;
  battery: number;
  charging: number;
  moved: number;
}

interface BandMemory {
  freq: number;
  step: number;
  mode: 0 | 1 | 2 | 3;
}

const initialValues = (): DemoValues => ({
  freq: 98800,
  vol: 40,
  band: 0,
  power: 1,
  mode: 0,
  step: 100,
  mute: 0,
  seek: 0,
  bandwidth: 1,
  agc: 1,
  attenuation: 0,
  softMute: 8,
  bfo: 0,
  battery: 82,
  charging: 0,
  moved: 0,
});

const signal = (
  frequency: number,
): { rssi: number; snr: number; stereo: number } => {
  const hash = Math.abs(Math.sin(frequency * 12.9898) * 43758.5453) % 1;
  return hash < 0.07
    ? {
        rssi: Math.round(35 + hash * 500),
        snr: Math.round(15 + hash * 250),
        stereo: 1,
      }
    : { rssi: Math.round(2 + hash * 10), snr: Math.round(hash * 5), stereo: 0 };
};

export class DemoDevice implements RadioDevice {
  private values = initialValues();
  private memory: Partial<Record<number, BandMemory>> = {};
  private listeners = new Map<CharacteristicKey, Set<(value: Bytes) => void>>();
  private timer: ReturnType<typeof setInterval> | null = null;
  private tick = 0;
  private isConnected = false;

  get connected(): boolean {
    return this.isConnected;
  }

  async connect(): Promise<ConnectionInfo> {
    this.values = initialValues();
    this.memory = {};
    this.isConnected = true;
    this.timer = setInterval(() => this.onTick(), 150);
    return { missing: [], extra: [] };
  }

  disconnect(): void {
    this.isConnected = false;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  async listCharacteristics(): Promise<CharacteristicKey[]> {
    return [
      "freq",
      "volume",
      "band",
      "power",
      "status",
      "rds",
      "mode",
      "step",
      "mute",
      "seek",
      "rx",
      "caps",
      "charging",
      "battery",
    ];
  }

  canWriteWithoutResponse(key: CharacteristicKey): boolean {
    return key === "freq" || key === "volume";
  }

  async read(key: CharacteristicKey): Promise<Bytes> {
    return this.encode(key);
  }

  async write(key: CharacteristicKey, bytes: Bytes): Promise<void> {
    setTimeout(() => this.onWrite(key, bytes), 60);
  }

  async subscribe(
    key: CharacteristicKey,
    listener: (value: Bytes) => void,
  ): Promise<boolean> {
    const listeners = this.listeners.get(key) ?? new Set();
    listeners.add(listener);
    this.listeners.set(key, listeners);
    return true;
  }

  onDisconnect(): () => void {
    return () => undefined;
  }

  private encode(key: CharacteristicKey): Bytes {
    const value = this.values;
    switch (key) {
      case "freq":
        return encodeU32LE(value.freq);
      case "volume":
        return encodeU8(value.vol);
      case "band":
        return encodeU8(value.band);
      case "power":
        return encodeU8(value.power);
      case "mode":
        return encodeU8(value.mode);
      case "step":
        return encodeU16LE(value.step);
      case "mute":
        return encodeU8(value.mute);
      case "seek":
        return encodeI8(value.seek);
      case "rx":
        return encodeRxConfig({
          bandwidth: value.bandwidth,
          agc: value.agc,
          attenuation: value.attenuation,
          softMute: value.softMute,
        });
      case "caps":
        return encodeU8(0);
      case "bfo":
        return encodeI16LE(value.bfo);
      case "battery":
        return encodeU8(value.battery);
      case "charging":
        return encodeU8(value.charging);
      case "status": {
        const current = signal(value.freq);
        return new Uint8Array([
          current.rssi + Math.round(Math.random() * 3),
          current.snr,
          value.band === 0 && current.stereo ? 1 : 0,
        ]);
      }
      case "rds":
        return new TextEncoder().encode(
          value.band === 0 && signal(value.freq).stereo
            ? `FM ${Math.round(value.freq / 100)}`
            : "",
        );
    }
  }

  private push(...keys: CharacteristicKey[]): void {
    keys.forEach((key) => {
      const bytes = this.encode(key);
      this.listeners.get(key)?.forEach((listener) => listener(bytes));
    });
  }

  private snap(frequency: number, band: number, step: number): number {
    const current = BANDS[band];
    return clamp(
      current.min + Math.round((frequency - current.min) / step) * step,
      current.min,
      current.max,
    );
  }

  private onWrite(key: CharacteristicKey, bytes: Bytes): void {
    if (!this.isConnected) return;
    const value =
      (bytes[0] |
        ((bytes[1] ?? 0) << 8) |
        ((bytes[2] ?? 0) << 16) |
        (((bytes[3] ?? 0) << 24) >>> 0)) >>>
      0;
    if (key === "freq" || key === "band" || key === "mode")
      this.values.seek = 0;
    switch (key) {
      case "freq":
        this.values.freq = this.snap(value, this.values.band, this.values.step);
        this.push("freq", "seek");
        break;
      case "volume":
        this.values.vol = clamp(value & 0xff, 0, 100);
        this.push("volume");
        break;
      case "band": {
        if (value >= BANDS.length) break;
        this.memory[this.values.band] = {
          freq: this.values.freq,
          step: this.values.step,
          mode: this.values.mode,
        };
        const memory = this.memory[value] ?? {
          freq: defaultFrequency(value),
          step: BANDS[value].defaultStep,
          mode: modeForBand(value, false),
        };
        Object.assign(this.values, { band: value, ...memory });
        this.push("band", "freq", "mode", "step", "seek");
        break;
      }
      case "power":
        this.values.power = value & 1;
        this.push("power");
        break;
      case "mode": {
        const valid =
          value === 0
            ? this.values.band === 0
            : this.values.band !== 0 && value === 1;
        if (valid) this.values.mode = value as DemoValues["mode"];
        this.push("mode");
        break;
      }
      case "step":
        if ([50, 100, 200, 1, 5, 9, 10].includes(value)) {
          this.values.step = value;
          this.values.freq = this.snap(
            this.values.freq,
            this.values.band,
            value,
          );
          this.push("step", "freq");
        } else this.push("step");
        break;
      case "mute":
        this.values.mute = value & 1;
        this.push("mute");
        break;
      case "seek":
        this.values.seek = bytes[0] === 255 ? -1 : bytes[0] === 1 ? 1 : 0;
        this.values.moved = 0;
        this.push("seek");
        break;
      case "rx":
        this.values.bandwidth = clamp(bytes[0], 0, 6);
        this.values.agc = bytes[1] & 1;
        this.values.attenuation = clamp(bytes[2], 0, 37);
        this.values.softMute = clamp(bytes[3], 0, 32);
        this.push("rx");
        break;
      case "bfo":
        this.values.bfo = value & 0xffff;
        this.push("bfo");
        break;
      default:
        break;
    }
  }

  private onTick(): void {
    if (this.values.seek) {
      const current = BANDS[this.values.band];
      for (let i = 0; i < 4 && this.values.seek; i++) {
        this.values.freq += this.values.seek * this.values.step;
        if (this.values.freq > current.max) this.values.freq = current.min;
        if (this.values.freq < current.min) this.values.freq = current.max;
        this.values.freq = this.snap(
          this.values.freq,
          this.values.band,
          this.values.step,
        );
        this.values.moved++;
        if (this.values.moved > 3 && signal(this.values.freq).rssi > 30)
          this.values.seek = 0;
      }
      this.push("freq", "seek");
    }
    if (++this.tick % 7 === 0) this.push("status", "rds");
  }
}
