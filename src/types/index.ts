export type Section = 'timer' | 'addictions' | 'pause' | 'videos' | 'data'

export type Theme = 'light' | 'dark'

export interface Addiction {
  id: string
  name: string
}

export interface Video {
  name: string
  link: string
}

export interface PauseSite {
  id: string
  hostname: string
  addictionId: string | null
}

export interface PauseSettings {
  enabled: boolean
  waitSeconds: number
  bypassMinutes: number
}

export interface SiteStats {
  today: number
  allTime: number
  lastDate: string
}

export type PauseStats = Record<string, SiteStats>

export type Bypasses = Record<string, number>

export type AllowMessage = {
  type: 'ALLOW'
  host: string
  minutes: number
}
