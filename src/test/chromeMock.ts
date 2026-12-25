import { vi } from 'vitest'

type Changes = Record<string, { oldValue?: unknown; newValue?: unknown }>
type ChangeListener = (changes: Changes, area: string) => void
type MessageListener = (
  message: unknown,
  sender: { id?: string },
  sendResponse: (response?: unknown) => void,
) => boolean | void
type NavigationListener = (details: {
  frameId: number
  tabId: number
  url: string
}) => void

export const EXTENSION_ID = 'test-extension-id'

/** An in-memory stand-in for one `chrome.storage` area. */
function createArea(name: string, changeListeners: Set<ChangeListener>) {
  const data: Record<string, unknown> = {}

  return {
    data,
    get: vi.fn(async (keys?: string | string[] | null) => {
      if (keys == null) return structuredClone(data)
      const list = Array.isArray(keys) ? keys : [keys]
      const result: Record<string, unknown> = {}
      for (const key of list) {
        if (key in data) result[key] = structuredClone(data[key])
      }
      return result
    }),
    set: vi.fn(async (items: Record<string, unknown>) => {
      const changes: Changes = {}
      for (const [key, value] of Object.entries(items)) {
        changes[key] = { oldValue: data[key], newValue: structuredClone(value) }
        data[key] = structuredClone(value)
      }
      changeListeners.forEach((listener) => listener(changes, name))
    }),
    remove: vi.fn(async (keys: string | string[]) => {
      const changes: Changes = {}
      for (const key of Array.isArray(keys) ? keys : [keys]) {
        changes[key] = { oldValue: data[key] }
        delete data[key]
      }
      changeListeners.forEach((listener) => listener(changes, name))
    }),
  }
}

/**
 * A minimal fake of the `chrome` global: storage (local and session) with
 * `onChanged`, runtime messaging, tabs and `webNavigation`. Every function that
 * a test may want to inspect is a `vi.fn`.
 */
export function createChromeMock() {
  const changeListeners = new Set<ChangeListener>()
  const messageListeners: MessageListener[] = []
  const navigationListeners: NavigationListener[] = []

  const local = createArea('local', changeListeners)
  const session = createArea('session', changeListeners)

  const chromeMock = {
    runtime: {
      id: EXTENSION_ID,
      getURL: vi.fn((path: string) => `chrome-extension://${EXTENSION_ID}/${path}`),
      sendMessage: vi.fn<(message?: unknown) => Promise<unknown>>(async () => undefined),
      onMessage: {
        addListener: vi.fn((listener: MessageListener) => {
          messageListeners.push(listener)
        }),
      },
    },
    storage: {
      local,
      session,
      onChanged: {
        addListener: vi.fn((listener: ChangeListener) => changeListeners.add(listener)),
        removeListener: vi.fn((listener: ChangeListener) => changeListeners.delete(listener)),
      },
    },
    tabs: {
      query: vi.fn(async (): Promise<Array<{ id?: number; url?: string }>> => []),
      update: vi.fn(async () => undefined),
      remove: vi.fn(async () => undefined),
      getCurrent: vi.fn(async (): Promise<{ id?: number } | undefined> => ({ id: 1 })),
    },
    webNavigation: {
      onBeforeNavigate: {
        addListener: vi.fn((listener: NavigationListener) => {
          navigationListeners.push(listener)
        }),
      },
    },
  }

  return {
    chrome: chromeMock,
    /** Registered `onBeforeNavigate` and `onMessage` listeners, for the service worker. */
    navigationListeners,
    messageListeners,
    changeListeners,
    /** Install as the global `chrome`. Undone by `vi.unstubAllGlobals()`. */
    install() {
      vi.stubGlobal('chrome', chromeMock)
    },
  }
}

export type ChromeMock = ReturnType<typeof createChromeMock>
