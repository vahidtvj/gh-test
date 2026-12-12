export type Bytes = Uint8Array<ArrayBuffer>

export const CHARACTERISTIC_IDS = {
  freq: 2,
  volume: 3,
  band: 4,
  power: 5,
  status: 6,
  rds: 7,
  mode: 8,
  step: 9,
  mute: 10,
  seek: 11,
  rx: 12,
  caps: 13,
  bfo: 14,
  charging: 15,
  battery: 16,
} as const

export type CharacteristicKey = keyof typeof CHARACTERISTIC_IDS
export type SlidingKey = 'freq' | 'volume' | 'bfo'
export type SliderKey = 'tune' | 'vol' | 'bfo'

export interface ConnectionInfo {
  missing: CharacteristicKey[]
  extra: string[]
}

export interface RadioDevice {
  readonly connected: boolean
  connect(): Promise<ConnectionInfo>
  disconnect(): void
  listCharacteristics(): Promise<CharacteristicKey[]>
  canWriteWithoutResponse(key: CharacteristicKey): boolean
  read(key: CharacteristicKey): Promise<Bytes>
  write(key: CharacteristicKey, value: Bytes, withoutResponse: boolean): Promise<void>
  subscribe(key: CharacteristicKey, listener: (value: Bytes) => void): Promise<boolean>
  onDisconnect(listener: () => void): () => void
}
