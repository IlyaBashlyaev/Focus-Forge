import { moveItem } from '../lib/reorder'
import { useLocalStorage } from './useLocalStorage'
import type { Addiction } from '../types'

const ADDICTIONS_KEY = 'focus-forge-addictions'

const DEFAULT_ADDICTIONS: Addiction[] = [
  { id: 'social-media', name: 'Social Media' },
  { id: 'video-games', name: 'Video Games' }
]

export function useAddictions() {
  const [addictions, setAddictions] = useLocalStorage<Addiction[]>(
    ADDICTIONS_KEY,
    DEFAULT_ADDICTIONS,
  )

  const addAddiction = (name: string) => {
    const trimmed = name.trim()
    if (!trimmed) return
    const alreadyExists = addictions.some(
      (addiction) => addiction.name.toLowerCase() === trimmed.toLowerCase(),
    )
    if (alreadyExists) return
    setAddictions((current) => [...current, { id: crypto.randomUUID(), name: trimmed }])
  }

  const removeAddiction = (id: string) => {
    setAddictions((current) => current.filter((addiction) => addiction.id !== id))
  }

  /** Replace the whole list, for example with the merged list of an import. */
  const replaceAddictions = (next: Addiction[]) => setAddictions(next)

  /** Move the addiction at `from` to the place `to`. The order is the order of the stored list. */
  const moveAddiction = (from: number, to: number) => {
    setAddictions((current) => moveItem(current, from, to))
  }

  return { addictions, addAddiction, removeAddiction, replaceAddictions, moveAddiction }
}
