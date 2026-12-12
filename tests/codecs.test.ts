import { describe, expect, test } from 'bun:test'
import {
  decodeCharacteristic,
  decodeI16LE,
  decodeI8,
  decodeRxConfig,
  decodeU16LE,
  decodeU32LE,
  decodeU8,
  encodeI16LE,
  encodeI8,
  encodeRxConfig,
  encodeU16LE,
  encodeU32LE,
  encodeU8,
} from '../src/ble/codecs'

describe('little-endian scalar codecs', () => {
  test('u8 wraps and decodes', () => {
    expect([...encodeU8(255)]).toEqual([255])
    expect([...encodeU8(256)]).toEqual([0])
    expect(decodeU8(new Uint8Array([255]))).toBe(255)
  })

  test('u16 LE and signed i16 LE', () => {
    expect([...encodeU16LE(0x1234)]).toEqual([0x34, 0x12])
    expect(decodeU16LE(new Uint8Array([0x34, 0x12]))).toBe(0x1234)
    expect([...encodeI16LE(-1000)]).toEqual([0x18, 0xfc])
    expect(decodeI16LE(new Uint8Array([0x18, 0xfc]))).toBe(-1000)
  })

  test('u32 LE and i8', () => {
    expect([...encodeU32LE(98800)]).toEqual([0xf0, 0x81, 0x01, 0x00])
    expect(decodeU32LE(new Uint8Array([0xf0, 0x81, 0x01, 0x00]))).toBe(98800)
    expect([...encodeI8(-1)]).toEqual([255])
    expect(decodeI8(new Uint8Array([255]))).toBe(-1)
  })

  test('rejects truncated values', () => {
    expect(() => decodeU32LE(new Uint8Array(3))).toThrow(RangeError)
    expect(() => decodeRxConfig(new Uint8Array(3))).toThrow(RangeError)
  })
})

describe('radio characteristics', () => {
  test('rx_config is exactly four bytes', () => {
    const value = { bandwidth: 5, agc: 1, attenuation: 17, softMute: 8 }
    const encoded = encodeRxConfig(value)
    expect(encoded).toHaveLength(4)
    expect(decodeRxConfig(encoded)).toEqual(value)
  })

  test('decodes status, seek, BFO, battery and power state', () => {
    expect(decodeCharacteristic('status', new Uint8Array([42, 12, 1]))).toEqual({ rssi: 42, snr: 12, stereo: 1 })
    expect(decodeCharacteristic('seek', encodeI8(-1))).toEqual({ seek: -1 })
    expect(decodeCharacteristic('bfo', encodeI16LE(-500))).toEqual({ bfo: -500 })
    expect(decodeCharacteristic('battery', new Uint8Array([82]))).toEqual({ battery: 82 })
    expect(decodeCharacteristic('charging', new Uint8Array([1]))).toEqual({ charging: true })
  })

  test('decodes RDS and substitutes an empty display value', () => {
    expect(decodeCharacteristic('rds', new TextEncoder().encode('FM 988'))).toEqual({ rds: 'FM 988' })
    expect(decodeCharacteristic('rds', new Uint8Array())).toEqual({ rds: '-' })
  })
})
