import type {
  Bytes,
  CharacteristicKey,
  ConnectionInfo,
  RadioDevice,
} from "./types";
import { CHARACTERISTIC_UUIDS } from "./uuids";
import {
  BATTERY_LEVEL,
  BATTERY_POWER_STATE,
  BATTERY_SERVICE,
  RADIO_SERVICE,
} from "./uuids";

const REQUIRED: readonly CharacteristicKey[] = [
  "freq",
  "volume",
  "band",
  "power",
  "status",
  "rds",
];

type Listener = (value: Bytes) => void;

export class WebBluetoothDevice implements RadioDevice {
  private server: BluetoothRemoteGATTServer | null = null;
  private characteristics = new Map<
    CharacteristicKey,
    BluetoothRemoteGATTCharacteristic
  >();
  private listeners = new Map<CharacteristicKey, EventListener>();
  private disconnectListeners = new Set<() => void>();
  private readonly device: BluetoothDevice;

  constructor(device: BluetoothDevice) {
    this.device = device;
    this.device.addEventListener(
      "gattserverdisconnected",
      this.handleDisconnect,
    );
  }

  get connected(): boolean {
    return this.server?.connected ?? false;
  }

  async connect(): Promise<ConnectionInfo> {
    this.cleanupNotifications();
    this.characteristics.clear();
    const server = await this.device.gatt?.connect();
    if (!server) throw new Error("GATT server is unavailable");
    this.server = server;

    const service = await server.getPrimaryService(RADIO_SERVICE);
    const found = await service.getCharacteristics();
    const byUuid = new Map(
      found.map((characteristic) => [characteristic.uuid, characteristic]),
    );
    const missing: CharacteristicKey[] = [];

    for (const key of Object.keys(
      CHARACTERISTIC_UUIDS,
    ) as CharacteristicKey[]) {
      const characteristic = byUuid.get(CHARACTERISTIC_UUIDS[key]);
      if (characteristic) this.characteristics.set(key, characteristic);
      else missing.push(key);
    }

    for (const key of REQUIRED) {
      if (!this.characteristics.has(key)) {
        throw new Error(`firmware is missing required characteristic ${key}`);
      }
    }

    const extra = [...byUuid.keys()].filter(
      (uuid) => !Object.values(CHARACTERISTIC_UUIDS).includes(uuid),
    );

    try {
      const batteryService = await server.getPrimaryService(BATTERY_SERVICE);
      if (!this.characteristics.has("battery")) {
        try {
          this.characteristics.set(
            "battery",
            await batteryService.getCharacteristic(BATTERY_LEVEL),
          );
          missing.splice(missing.indexOf("battery"), 1);
        } catch {
          /* optional service characteristic */
        }
      }
      if (!this.characteristics.has("charging")) {
        try {
          this.characteristics.set(
            "charging",
            await batteryService.getCharacteristic(BATTERY_POWER_STATE),
          );
          missing.splice(missing.indexOf("charging"), 1);
        } catch {
          /* optional service characteristic */
        }
      }
    } catch {
      /* Battery Service is optional */
    }

    return { missing, extra };
  }

  disconnect(): void {
    this.cleanupNotifications();
    this.server?.disconnect();
  }

  async listCharacteristics(): Promise<CharacteristicKey[]> {
    return [...this.characteristics.keys()];
  }

  canWriteWithoutResponse(key: CharacteristicKey): boolean {
    return (
      (key === "freq" || key === "volume") &&
      (this.characteristics.get(key)?.properties.writeWithoutResponse ?? false)
    );
  }

  async read(key: CharacteristicKey): Promise<Bytes> {
    const characteristic = this.characteristics.get(key);
    if (!characteristic) throw new Error(`${key} is unavailable`);
    const value = await characteristic.readValue();
    return this.bytesOf(key, characteristic, value);
  }

  async write(
    key: CharacteristicKey,
    value: Bytes,
    withoutResponse: boolean,
  ): Promise<void> {
    const characteristic = this.characteristics.get(key);
    if (!characteristic) return;
    if (withoutResponse) {
      await characteristic.writeValueWithoutResponse(value);
    } else if (characteristic.writeValueWithResponse) {
      await characteristic.writeValueWithResponse(value);
    } else {
      await characteristic.writeValue(value);
    }
  }

  async subscribe(
    key: CharacteristicKey,
    listener: Listener,
  ): Promise<boolean> {
    const characteristic = this.characteristics.get(key);
    if (
      !characteristic ||
      (!characteristic.properties.notify && !characteristic.properties.indicate)
    )
      return false;
    const eventListener: EventListener = (event) => {
      const target = event.target as BluetoothRemoteGATTCharacteristic;
      const value = target.value;
      if (!value) return;
      listener(this.bytesOf(key, characteristic, value));
    };
    characteristic.addEventListener(
      "characteristicvaluechanged",
      eventListener,
    );
    this.listeners.set(key, eventListener);
    try {
      await characteristic.startNotifications();
      return true;
    } catch (error) {
      characteristic.removeEventListener(
        "characteristicvaluechanged",
        eventListener,
      );
      this.listeners.delete(key);
      throw error;
    }
  }

  onDisconnect(listener: () => void): () => void {
    this.disconnectListeners.add(listener);
    return () => this.disconnectListeners.delete(listener);
  }

  private readonly handleDisconnect = (): void => {
    this.cleanupNotifications();
    this.disconnectListeners.forEach((listener) => listener());
  };

  private bytesOf(
    key: CharacteristicKey,
    characteristic: BluetoothRemoteGATTCharacteristic,
    value: DataView,
  ): Bytes {
    const bytes = new Uint8Array(
      value.buffer,
      value.byteOffset,
      value.byteLength,
    ).slice();
    if (
      key === "charging" &&
      characteristic.uuid === "00002a1a-0000-1000-8000-00805f9b34fb"
    ) {
      return new Uint8Array([((value.getUint8(0) >> 6) & 3) === 1 ? 1 : 0]);
    }
    return bytes;
  }

  private cleanupNotifications(): void {
    this.listeners.forEach((listener, key) => {
      this.characteristics
        .get(key)
        ?.removeEventListener("characteristicvaluechanged", listener);
    });
    this.listeners.clear();
  }
}

export const requestBluetoothDevice = async (): Promise<WebBluetoothDevice> => {
  if (!navigator.bluetooth) throw new Error("Web Bluetooth is not available");
  const device = await navigator.bluetooth.requestDevice({
    filters: [{ namePrefix: "POCKETRADIO" }, { services: [RADIO_SERVICE] }],
    optionalServices: [RADIO_SERVICE, BATTERY_SERVICE],
  });
  return new WebBluetoothDevice(device);
};
