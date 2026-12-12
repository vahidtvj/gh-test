import { clamp } from '../bands'
import type { RadioPatch, RxConfig } from '../stores/radio'
import type { Bytes, CharacteristicKey } from './types'

const viewOf = (bytes: Uint8Array): DataView =>
  new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)

const requireLength = (bytes: Uint8Array, length: number): DataView => {
  if (bytes.byteLength < length) {
    throw new RangeError(`Expected at least ${length} bytes, received ${bytes.byteLength}`)
  }
  return viewOf(bytes)
}

export const encodeU8 = (value: number): Bytes => new Uint8Array([value & 0xff])
export const encodeU16LE = (value: number): Bytes =>
  new Uint8Array([value & 0xff, (value >> 8) & 0xff])
export const encodeU32LE = (value: number): Bytes =>
  new Uint8Array([value & 0xff, (value >> 8) & 0xff, (value >> 16) & 0xff, (value >>> 24) & 0xff])
export const encodeI8 = (value: number): Bytes => encodeU8(value)
export const encodeI16LE = (value: number): Bytes => encodeU16LE(value)

export const decodeU8 = (bytes: Uint8Array): number => requireLength(bytes, 1).getUint8(0)
export const decodeU16LE = (bytes: Uint8Array): number => requireLength(bytes, 2).getUint16(0, true)
export const decodeU32LE = (bytes: Uint8Array): number => requireLength(bytes, 4).getUint32(0, true)
export const decodeI8 = (bytes: Uint8Array): number => requireLength(bytes, 1).getInt8(0)
export const decodeI16LE = (bytes: Uint8Array): number => requireLength(bytes, 2).getInt16(0, true)

export const encodeRxConfig = ({ bandwidth, agc, attenuation, softMute }: RxConfig): Bytes =>
  new Uint8Array([bandwidth, agc, attenuation, softMute])

export const decodeRxConfig = (bytes: Uint8Array): RxConfig => {
  const view = requireLength(bytes, 4)
  return {
    bandwidth: view.getUint8(0),
    agc: view.getUint8(1),
    attenuation: view.getUint8(2),
    softMute: view.getUint8(3),
  }
}

export const decodeCharacteristic = (key: CharacteristicKey, bytes: Uint8Array): RadioPatch => {
  switch (key) {
    case 'freq': return { freq: decodeU32LE(bytes) }
    case 'volume': return { vol: clamp(decodeU8(bytes), 0, 100) }
    case 'band': return { band: decodeU8(bytes) }
    case 'power': return { power: decodeU8(bytes) ? 1 : 0 }
    case 'mode': return { mode: decodeU8(bytes) as RadioPatch['mode'] }
    case 'step': return { step: decodeU16LE(bytes) }
    case 'mute': return { mute: decodeU8(bytes) ? 1 : 0 }
    case 'seek': return { seek: decodeI8(bytes) }
    case 'rx': return { rxConfig: decodeRxConfig(bytes) }
    case 'caps': return { caps: decodeU8(bytes) & 1 }
    case 'bfo': return { bfo: decodeI16LE(bytes) }
    case 'battery': return { battery: clamp(decodeU8(bytes), 0, 100) }
    case 'charging': return { charging: decodeU8(bytes) === 1 }
    case 'status': {
      const view = requireLength(bytes, 3)
      return { rssi: view.getUint8(0), snr: view.getUint8(1), stereo: view.getUint8(2) }
    }
    case 'rds': return { rds: new TextDecoder().decode(bytes) || '-' }
  }
}
