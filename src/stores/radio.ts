import { create } from "zustand";
import type { Mode } from "../bands";
import type { CharacteristicKey, SliderKey } from "../ble/types";

export interface RxConfig {
  bandwidth: number;
  agc: number;
  attenuation: number;
  softMute: number;
}

export interface RadioValues {
  freq: number;
  vol: number;
  band: number;
  power: number;
  mode: Mode;
  step: number;
  mute: number;
  seek: number;
  rxConfig: RxConfig;
  bfo: number;
  caps: number;
  rssi: number;
  snr: number;
  stereo: number;
  rds: string;
  battery: number | null;
  charging: boolean | null;
}

export type RadioPatch = Partial<RadioValues>;
export type ConnectionState =
  "disconnected" | "connecting" | "connected" | "demo";

interface RadioStore extends RadioValues {
  connection: ConnectionState;
  note: string;
  lockedKey: CharacteristicKey | null;
  dragging: Record<SliderKey, boolean>;
  availableCharacteristics: CharacteristicKey[];
  apply(patch: RadioPatch): void;
  setConnection(connection: ConnectionState): void;
  setNote(note: string): void;
  setLockedKey(lockedKey: CharacteristicKey | null): void;
  setDragging(key: SliderKey, dragging: boolean): void;
  setAvailableCharacteristics(keys: CharacteristicKey[]): void;
}

export const initialRadioValues: RadioValues = {
  freq: 98800,
  vol: 0,
  band: 0,
  power: 0,
  mode: 0,
  step: 100,
  mute: 0,
  seek: 0,
  rxConfig: { bandwidth: 1, agc: 1, attenuation: 0, softMute: 8 },
  bfo: 0,
  caps: 0,
  rssi: 0,
  snr: 0,
  stereo: 0,
  rds: "-",
  battery: null,
  charging: null,
};

export const useRadioStore = create<RadioStore>((set) => ({
  ...initialRadioValues,
  connection: "disconnected",
  note: "",
  lockedKey: null,
  dragging: { tune: false, vol: false, bfo: false },
  availableCharacteristics: [],
  apply: (patch) => set(patch),
  setConnection: (connection) => set({ connection }),
  setNote: (note) => set({ note }),
  setLockedKey: (lockedKey) => set({ lockedKey }),
  setDragging: (key, value) =>
    set((state) => ({
      dragging: { ...state.dragging, [key]: value },
    })),
  setAvailableCharacteristics: (availableCharacteristics) =>
    set({ availableCharacteristics }),
}));
