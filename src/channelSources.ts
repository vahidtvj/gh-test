import type { Mode } from './bands'

export interface ChannelSearchResult {
  name: string
  freqKhz: number
  mode: Mode
}

export interface ChannelSource {
  readonly id: string
  readonly name: string
  search(query: string): Promise<ChannelSearchResult[]>
}

export const unavailableChannelSource: ChannelSource = {
  id: 'unavailable',
  name: 'No channel source configured',
  async search(): Promise<never> {
    throw new Error('Online channel lookup is not available')
  },
}
