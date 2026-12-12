import { useState } from 'react'
import { BANDS, MODES } from '../bands'
import type { BandGroup, Mode } from '../bands'
import { radio } from '../ble/controller'
import { useRadioStore } from '../stores/radio'
import { buttonClass, pressedClass } from './controlStyles'

export function BandControls() {
  const connection = useRadioStore((state) => state.connection)
  const selectedBand = useRadioStore((state) => state.band)
  const selectedMode = useRadioStore((state) => state.mode)
  const caps = useRadioStore((state) => state.caps)
  const locked = useRadioStore((state) => state.lockedKey !== null)
  const [group, setGroup] = useState<BandGroup>('bc')
  const connected = connection === 'connected' || connection === 'demo'
  const fm = selectedBand === 0

  return (
    <fieldset disabled={!connected} className="flex flex-col gap-4 disabled:opacity-50">
      <div className={locked ? 'pointer-events-none opacity-55' : ''}>
        <div className="flex" role="group" aria-label="Band group">
          {(['bc', 'ham'] as const).map((item) => (
            <button
              key={item}
              type="button"
              className={`${buttonClass} ${pressedClass} flex-1 rounded-none px-1 first:rounded-l-md last:rounded-r-md`}
              aria-pressed={group === item}
              onClick={() => setGroup(item)}
            >
              {item === 'bc' ? 'Broadcast' : 'Ham and CB'}
            </button>
          ))}
        </div>
        <div className="mt-2 grid grid-cols-4 gap-1.5">
          {BANDS.map((band, index) => band.group === group && (
            <button
              key={band.name}
              type="button"
              className={`${buttonClass} ${pressedClass} flex flex-col items-center justify-center px-0.5 py-1 text-sm`}
              aria-pressed={selectedBand === index}
              onClick={() => radio.setBand(index, true)}
            >
              {band.label}
              <small className="text-[0.65rem] opacity-70">{index === 0 ? '64-108 MHz' : `${band.min}-${band.max}`}</small>
            </button>
          ))}
        </div>
      </div>
      <div className={locked ? 'pointer-events-none opacity-55' : ''}>
        <p className="mb-1 text-xs text-[#55604f]">Mode</p>
        <div className="flex" role="group" aria-label="Mode">
          {MODES.map((mode, index) => (
            <button
              key={mode}
              type="button"
              className={`${buttonClass} ${pressedClass} flex-1 rounded-none px-1 first:rounded-l-md last:rounded-r-md`}
              aria-pressed={selectedMode === index}
              disabled={index === 0 ? !fm : fm || (index > 1 && !caps)}
              onClick={() => radio.setMode(index as Mode)}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>
    </fieldset>
  )
}
