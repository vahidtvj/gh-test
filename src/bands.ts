export type Mode = 0 | 1 | 2 | 3
export type BandGroup = 'bc' | 'ham'

export interface Band {
  name: string
  min: number
  max: number
  defaultMode: Mode
  defaultStep: number
  group: BandGroup
  label: string
}

const band = (
  name: string,
  min: number,
  max: number,
  defaultMode: Mode,
  defaultStep: number,
  group: BandGroup,
): Band => ({
  name,
  min,
  max,
  defaultMode,
  defaultStep,
  group,
  label: group === 'ham' && name !== 'CB' ? `Ham ${name}` : name,
})

export const BANDS: readonly Band[] = [
  band('VHF', 64000, 108000, 0, 100, 'bc'),
  band('ALL', 150, 30000, 1, 5, 'bc'),
  band('MW1', 150, 1800, 1, 9, 'bc'),
  band('MW2', 495, 1701, 1, 9, 'bc'),
  band('MW3', 1700, 3500, 1, 5, 'bc'),
  ...([
    ['90M', 3000, 3500], ['75M', 3500, 4000], ['60M', 4000, 5100],
    ['49M', 5000, 7000], ['41M', 7000, 9000], ['31M', 9000, 11000],
    ['25M', 11000, 13000], ['22M', 13500, 13900], ['19M', 15100, 15900],
    ['16M', 17400, 18100], ['15M', 18900, 19100], ['13M', 21500, 21900],
    ['11M', 25600, 26100],
  ] as const).map(([name, min, max]) => band(name, min, max, 1, 5, 'bc')),
  ...([
    ['160M', 1800, 2000, 2], ['80M', 3500, 4000, 2],
    ['40M', 7000, 7300, 2], ['30M', 10000, 10200, 2],
    ['20M', 14000, 14400, 3], ['17M', 18000, 18200, 3],
    ['15M', 21000, 21500, 3], ['12M', 24800, 25000, 3],
    ['10M', 28000, 29700, 3],
  ] as const).map(([name, min, max, mode]) => band(name, min, max, mode, 1, 'ham')),
  band('CB', 25000, 28000, 1, 10, 'ham'),
]

export const MODES = ['FM', 'AM', 'LSB', 'USB'] as const
export const FM_STEPS = [50, 100, 200] as const
export const AM_STEPS = [1, 5, 9, 10] as const
export const AM_BANDWIDTHS = [6, 4, 3, 2, 1, 1.8, 2.5] as const
export const SSB_BANDWIDTHS = ['1.2', '2.2', '3', '4', '0.5 CW', '1 CW'] as const

const NO_AUTO = new Set([0, 1, 2, 4])

export const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value))

export const modeForBand = (index: number, ssb: boolean): Mode =>
  index === 0 ? 0 : ssb ? BANDS[index].defaultMode : 1

export const defaultFrequency = (index: number): number => {
  const current = BANDS[index]
  return index === 0
    ? 98800
    : current.min + Math.round((current.max - current.min) / 2 / current.defaultStep) * current.defaultStep
}

export const bandForFrequency = (frequency: number): number => {
  if (frequency >= 64000) return 0
  const index = BANDS.findIndex((item, i) =>
    !NO_AUTO.has(i) && frequency >= item.min && frequency <= item.max)
  return index < 0 ? 2 : index
}
