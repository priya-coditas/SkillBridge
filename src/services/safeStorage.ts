// localStorage can be blocked by the browser or full. Then the app carries on without saving, and the pages say so.
import { useSyncExternalStore } from 'react'
import { createJSONStorage } from 'zustand/middleware'

const failed = new Set<string>() // names that could not be read or saved
const listeners = new Set<() => void>()

function attempt<T>(name: string, action: () => T, otherwise: T): T {
  const before = failed.size
  let result = otherwise
  try {
    result = action()
    failed.delete(name)
  } catch {
    failed.add(name)
  }
  if (failed.size !== before) listeners.forEach((listen) => listen())
  return result
}

/** For zustand's `persist`. Never throws. */
export const safeStorage = <T>() => createJSONStorage<T>(() => ({
  getItem: (name) => attempt(name, () => localStorage.getItem(name), null),
  setItem: (name, value) => attempt(name, () => localStorage.setItem(name, value), undefined),
  removeItem: (name) => attempt(name, () => localStorage.removeItem(name), undefined),
}))

const subscribe = (listen: () => void) => {
  listeners.add(listen)
  return () => { listeners.delete(listen) }
}
/** True while the latest changes are not being saved in this browser. */
export const useNotSaving = () => useSyncExternalStore(subscribe, () => failed.size > 0)
