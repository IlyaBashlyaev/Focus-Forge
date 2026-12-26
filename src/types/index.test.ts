import { describe, expectTypeOf, it } from 'vitest'
import type {
  Addiction,
  AllowMessage,
  Bypasses,
  PauseSettings,
  PauseSite,
  PauseStats,
  Section,
  SiteStats,
  Theme,
  Video,
} from './index'

// `types/index.ts` has no runtime code. These checks run at type level: `tsc -b` fails
// if a type changes shape, and `vitest` runs them as ordinary (empty) tests.
describe('types', () => {
  it('lists the five pages of the app', () => {
    expectTypeOf<Section>().toEqualTypeOf<'timer' | 'addictions' | 'pause' | 'videos' | 'data'>()
  })

  it('has two themes', () => {
    expectTypeOf<Theme>().toEqualTypeOf<'light' | 'dark'>()
  })

  it('describes addictions and videos', () => {
    expectTypeOf<Addiction>().toEqualTypeOf<{ id: string; name: string }>()
    expectTypeOf<Video>().toEqualTypeOf<{ name: string; link: string }>()
  })

  it('describes the pause list and its settings', () => {
    expectTypeOf<PauseSite>().toEqualTypeOf<{
      id: string
      hostname: string
      addictionId: string | null
    }>()
    expectTypeOf<PauseSettings>().toEqualTypeOf<{
      enabled: boolean
      waitSeconds: number
      bypassMinutes: number
    }>()
  })

  it('describes statistics and bypasses', () => {
    expectTypeOf<SiteStats>().toEqualTypeOf<{ today: number; allTime: number; lastDate: string }>()
    expectTypeOf<PauseStats>().toEqualTypeOf<Record<string, SiteStats>>()
    expectTypeOf<Bypasses>().toEqualTypeOf<Record<string, number>>()
  })

  it('describes the `ALLOW` message', () => {
    expectTypeOf<AllowMessage>().toEqualTypeOf<{ type: 'ALLOW'; host: string; minutes: number }>()
  })
})
