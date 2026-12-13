import { useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { BANDS, MODES } from '../bands'
import {
  formatChannelFrequency,
  parseChannelsJson,
  serializeChannels,
  suggestChannelName,
} from '../channels'
import { radio } from '../ble/controller'
import { useAppStore } from '../stores/app'
import { useRadioStore } from '../stores/radio'
import { buttonClass, panelClass, primaryButtonClass, sectionLabelClass } from './controlStyles'

export function SavedChannels() {
  const channels = useAppStore((state) => state.channels)
  const setChannels = useAppStore((state) => state.setChannels)
  const connection = useRadioStore((state) => state.connection)
  const freq = useRadioStore((state) => state.freq)
  const band = useRadioStore((state) => state.band)
  const mode = useRadioStore((state) => state.mode)
  const step = useRadioStore((state) => state.step)
  const rds = useRadioStore((state) => state.rds)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draftName, setDraftName] = useState('')
  const [status, setStatus] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)
  const connected = connection === 'connected' || connection === 'demo'

  const saveCurrent = () => {
    const name = suggestChannelName(rds, freq)
    setChannels([
      {
        id: crypto.randomUUID(),
        name,
        band,
        freqKhz: Math.round(freq),
        mode,
        step,
      },
      ...channels,
    ])
    setStatus(`Saved “${name}”`)
  }

  const startRename = (id: string, name: string) => {
    setEditingId(id)
    setDraftName(name)
  }

  const commitRename = () => {
    if (!editingId) return
    const name = draftName.trim().slice(0, 80)
    if (name) {
      setChannels(channels.map((channel) => (channel.id === editingId ? { ...channel, name } : channel)))
    }
    setEditingId(null)
  }

  const remove = (id: string, name: string) => {
    if (window.confirm(`Delete “${name}”?`)) {
      setChannels(channels.filter((channel) => channel.id !== id))
    }
  }

  const exportChannels = () => {
    const blob = new Blob([serializeChannels(channels)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'pocket-radio-channels.json'
    anchor.click()
    URL.revokeObjectURL(url)
    setStatus(`Exported ${channels.length} channel${channels.length === 1 ? '' : 's'}`)
  }

  const importChannels = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (file.size > 1_000_000) {
      setStatus('Import failed: file is larger than 1 MB')
      return
    }
    void file.text().then((text) => {
      try {
        const imported = parseChannelsJson(text)
        setChannels([...channels, ...imported])
        setStatus(`Imported ${imported.length} channel${imported.length === 1 ? '' : 's'}`)
      } catch (error) {
        setStatus(`Import failed: ${error instanceof Error ? error.message : 'invalid file'}`)
      }
    })
  }

  return (
    <section className={panelClass} aria-labelledby="channels-heading">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="channels-heading" className={sectionLabelClass + ' mb-0'}>
          <i className="fa-solid fa-bookmark" aria-hidden="true" />Saved channels
        </h2>
        <div className="flex gap-2">
          <button type="button" className={buttonClass} onClick={exportChannels} disabled={channels.length === 0}>
            <i className="fa-solid fa-file-export" aria-hidden="true" />Export
          </button>
          <button type="button" className={buttonClass} onClick={() => fileInput.current?.click()}>
            <i className="fa-solid fa-file-import" aria-hidden="true" />Import
          </button>
          <input ref={fileInput} type="file" accept="application/json,.json" className="hidden" onChange={importChannels} />
        </div>
      </div>

      <button type="button" className={`${primaryButtonClass} w-full`} onClick={saveCurrent} disabled={!connected}>
        <i className="fa-solid fa-floppy-disk" aria-hidden="true" />Save current{rds.trim() && rds !== '-' ? ` “${rds.trim()}”` : ''}
      </button>
      {status && <p className="mt-2 text-xs text-muted" role="status">{status}</p>}

      {channels.length === 0 ? (
        <p className="mt-3 text-sm text-muted">No saved channels yet.</p>
      ) : (
        <ul className="mt-3 divide-y divide-line">
          {channels.map((channel) => (
            <li key={channel.id} className="flex items-center gap-2 py-2">
              {editingId === channel.id ? (
                <input
                  className="h-11 min-w-0 flex-1 rounded-lg border border-line bg-panel-soft px-2 text-sm focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  value={draftName}
                  autoFocus
                  aria-label="Channel name"
                  onChange={(event) => setDraftName(event.target.value)}
                  onBlur={commitRename}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') commitRename()
                    if (event.key === 'Escape') setEditingId(null)
                  }}
                />
              ) : (
                <button
                  type="button"
                  className="min-w-0 flex-1 rounded-lg px-2 py-2 text-left focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-50"
                  disabled={!connected}
                  onClick={() => radio.tuneSaved(channel)}
                  title="Tune to channel"
                >
                  <span className="block truncate font-medium">{channel.name}</span>
                  <span className="mt-0.5 block text-xs text-muted">
                    {BANDS[channel.band]?.label} · {formatChannelFrequency(channel)} · {MODES[channel.mode]} · {channel.step} kHz
                  </span>
                </button>
              )}
              <button type="button" className={`${buttonClass} size-11 px-0`} aria-label={`Rename ${channel.name}`} onClick={() => startRename(channel.id, channel.name)}>
                <i className="fa-solid fa-pen" aria-hidden="true" />
              </button>
              <button type="button" className={`${buttonClass} size-11 px-0`} aria-label={`Delete ${channel.name}`} onClick={() => remove(channel.id, channel.name)}>
                <i className="fa-solid fa-trash" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
