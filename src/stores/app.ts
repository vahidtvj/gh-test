import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Mode } from '../bands'

export interface SavedChannel {
  id: string
  name: string
  band: number
  freqKhz: number
  mode: Mode
  step: number
}

export interface AppSettings {
  autoReconnect: boolean
  bfoRange: number
  theme: 'system' | 'light' | 'dark'
  keepScreenOn: boolean
  defaultStepBehavior: 'remember' | 'band'
}

interface PersistedApp {
  settings: AppSettings
  channels: SavedChannel[]
}

interface AppStore extends PersistedApp {
  updateSettings(settings: Partial<AppSettings>): void
  setChannels(channels: SavedChannel[]): void
}

const defaults: PersistedApp = {
  settings: {
    autoReconnect: true,
    bfoRange: 1000,
    theme: 'system',
    keepScreenOn: false,
    defaultStepBehavior: 'remember',
  },
  channels: [],
}

const isPersistedApp = (value: unknown): value is PersistedApp => {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Partial<PersistedApp>
  return !!candidate.settings && typeof candidate.settings === 'object' && Array.isArray(candidate.channels)
}

export const useAppStore = create<AppStore>()(
  persist(
    (set) => ({
      ...defaults,
      updateSettings: (settings) => set((state) => ({
        settings: { ...state.settings, ...settings },
      })),
      setChannels: (channels) => set({ channels }),
    }),
    {
      name: 'pocket-radio-app',
      version: 1,
      partialize: (state) => ({ settings: state.settings, channels: state.channels }),
      migrate: (persisted, version) => {
        if (version === 1 && isPersistedApp(persisted)) {
          return {
            settings: { ...defaults.settings, ...persisted.settings },
            channels: persisted.channels,
          }
        }
        return defaults
      },
    },
  ),
)
