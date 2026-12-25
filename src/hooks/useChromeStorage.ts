import { useCallback, useEffect, useRef, useState } from 'react'

type Updater<T> = T | ((current: T) => T)

/**
 * State backed by `chrome.storage.local`. Only usable inside the extension
 * (see `isExtension()`); there is deliberately no `localStorage` fallback.
 * The third tuple value is `true` once the stored value has been loaded.
 */
export function useChromeStorage<T>(key: string, initialValue: T) {
  const [value, setValue] = useState<T>(initialValue)
  const [ready, setReady] = useState(false)
  const initialRef = useRef(initialValue)
  const valueRef = useRef(initialValue)

  useEffect(() => {
    let active = true

    const apply = (next: T) => {
      valueRef.current = next
      setValue(next)
    }

    chrome.storage.local.get(key).then((stored) => {
      if (!active) return
      if (key in stored) apply(stored[key] as T)
      setReady(true)
    })

    const handleChange = (
      changes: Record<string, chrome.storage.StorageChange>,
      area: string,
    ) => {
      if (area === 'local' && key in changes) {
        apply((changes[key].newValue ?? initialRef.current) as T)
      }
    }
    chrome.storage.onChanged.addListener(handleChange)

    return () => {
      active = false
      chrome.storage.onChanged.removeListener(handleChange)
    }
  }, [key])

  const update = useCallback(
    (next: Updater<T>) => {
      const resolved = typeof next === 'function' ? (next as (current: T) => T)(valueRef.current) : next
      valueRef.current = resolved
      setValue(resolved)
      void chrome.storage.local.set({ [key]: resolved })
    },
    [key],
  )

  return [value, update, ready] as const
}
