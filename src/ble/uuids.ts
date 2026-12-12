import { CHARACTERISTIC_IDS } from './types'
import type { CharacteristicKey } from './types'

export const radioUuid = (id: number): string =>
  `7a4f${id.toString(16).padStart(4, '0')}-2ef3-4f35-9c2d-67f0eb13ab01`

export const RADIO_SERVICE = radioUuid(1)
export const BATTERY_SERVICE = 0x180f
export const BATTERY_LEVEL = 0x2a19
export const BATTERY_POWER_STATE = 0x2a1a

export const CHARACTERISTIC_UUIDS = Object.fromEntries(
  Object.entries(CHARACTERISTIC_IDS).map(([key, id]) => [key, radioUuid(id)]),
) as Record<CharacteristicKey, string>
