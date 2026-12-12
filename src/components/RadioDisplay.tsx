import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { BANDS, MODES, bandForFrequency, clamp } from '../bands'
import { radio } from '../ble/controller'
import { useRadioStore } from '../stores/radio'
import { buttonClass } from './controlStyles'

export function RadioDisplay() {
  const connection = useRadioStore((state) => state.connection)
  const freq = useRadioStore((state) => state.freq)
  const band = useRadioStore((state) => state.band)
  const mode = useRadioStore((state) => state.mode)
  const power = useRadioStore((state) => state.power)
  const seek = useRadioStore((state) => state.seek)
  const rssi = useRadioStore((state) => state.rssi)
  const snr = useRadioStore((state) => state.snr)
  const stereo = useRadioStore((state) => state.stereo)
  const rds = useRadioStore((state) => state.rds)
  const battery = useRadioStore((state) => state.battery)
  const charging = useRadioStore((state) => state.charging)
  const [editing, setEditing] = useState(false)
  const [entry, setEntry] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const connected = connection === 'connected' || connection === 'demo'
  const current = BANDS[band]
  const fm = band === 0
  const formatted = fm ? (freq / 1000).toFixed(2) : freq.toLocaleString('en-US')
  const suggestedBand = bandForFrequency(freq)
  const batteryKnown = battery !== null || charging !== null
  const batteryLabel = charging
    ? 'Charging; battery level unavailable'
    : battery === null
      ? 'Battery not charging'
      : `Battery ${battery}%`

  useEffect(() => {
    if (editing) input.current?.focus()
  }, [editing])

  const submitFrequency = (event: FormEvent) => {
    event.preventDefault()
    const value = Number.parseFloat(entry.replace(',', '.'))
    if (!value) {
      useRadioStore.getState().setNote('Type a frequency, e.g. 98.8 or 6000')
      return
    }
    setEditing(false)
    useRadioStore.getState().setNote('')
    radio.tuneTo((value >= 64 && value <= 108) || value < 30 ? value * 1000 : value, true)
  }

  return (
    <section className={`relative rounded-[10px] bg-[#12302e] px-4 py-4 text-[#c9f2de] motion-safe:transition-opacity ${!connected || !power ? 'opacity-45' : ''}`} aria-label="Radio display">
      <div className="flex items-baseline justify-between gap-2">
        <div className="min-w-0">
          <button
            type="button"
            title="Tap to type a frequency"
            className="max-w-full rounded-none text-left text-[3.4rem] leading-none font-light tracking-tight tabular-nums focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#2a4fd6]"
            onClick={() => { setEntry(''); setEditing(true) }}
          >
            {formatted}
          </button>
          <span className="ml-1 text-lg text-[#6f9a8c]">{fm ? 'MHz' : 'kHz'}</span>
        </div>
        <div className="shrink-0 text-right text-[#6f9a8c]">
          <span>{current.label}</span>
          <b className="ml-1 rounded border border-current px-1 py-0.5 text-xs font-medium">{MODES[mode] ?? ''}</b>
        </div>
      </div>

      {editing && (
        <form className="mt-2 flex gap-1.5" onSubmit={submitFrequency}>
          <input
            ref={input}
            className="h-11 min-w-0 flex-1 rounded-md border-2 border-[#c9f2de] bg-[#0a1f1e] px-2 text-2xl text-[#c9f2de] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#2a4fd6]"
            type="text"
            inputMode="decimal"
            enterKeyHint="go"
            autoComplete="off"
            aria-label="Frequency"
            placeholder={fm ? 'MHz' : 'kHz'}
            value={entry}
            onChange={(event) => setEntry(event.target.value)}
          />
          <button className={`${buttonClass} bg-[#c9f2de] text-[#12302e]`} type="submit">Go</button>
          <button className={buttonClass} type="button" aria-label="Cancel" onClick={() => setEditing(false)}>×</button>
        </form>
      )}

      <div className="relative my-4 h-8 border-b-8 border-double border-[#6f9a8c]" aria-hidden="true">
        <div className="absolute inset-x-0 bottom-0 h-3 bg-[repeating-linear-gradient(90deg,#6f9a8c_0_1px,transparent_1px_2%)]" />
        <div
          className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-[#c0392b]"
          style={{ left: `${clamp((freq - current.min) / (current.max - current.min), 0, 1) * 100}%` }}
        />
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums">
        <span>Signal <b className="font-medium">{rssi} dBµV</b></span>
        <div className="h-1.5 min-w-15 flex-1 self-center overflow-hidden rounded-full bg-[#0a1f1e]" aria-hidden="true">
          <div className="h-full bg-[#c9f2de]" style={{ width: `${clamp(rssi / 64, 0, 1) * 100}%` }} />
        </div>
        <span>SNR <b className="font-medium">{snr} dB</b></span>
        <span>{fm ? stereo ? 'Stereo' : 'Mono' : ''}</span>
      </div>
      <div className="mt-2 min-h-6 truncate pr-18" title={rds}>{rds}</div>

      {batteryKnown && (
        <div className={`absolute right-3 bottom-3 flex items-center gap-1 text-xs ${charging ? 'text-[#f2d06b]' : 'text-[#6f9a8c]'}`} title={batteryLabel} aria-label={batteryLabel}>
          <span className="relative h-3 w-6 rounded-sm border border-current p-0.5 after:absolute after:top-0.5 after:-right-1 after:h-1.5 after:w-0.5 after:bg-current" aria-hidden="true">
            <span className="block h-full bg-current" style={{ width: charging ? '0%' : `${battery ?? 0}%` }} />
          </span>
          <span>{charging ? '⚡' : battery === null ? '' : `${battery}%`}</span>
        </div>
      )}

      {seek ? (
        <p className="mt-1 text-sm">Seeking, press seek to stop</p>
      ) : band === 1 && suggestedBand !== 1 ? (
        <button type="button" className="mt-1 min-h-11 text-sm underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#2a4fd6]" onClick={() => radio.setBand(suggestedBand, true)}>
          In {BANDS[suggestedBand].label}, switch band
        </button>
      ) : null}
    </section>
  )
}
