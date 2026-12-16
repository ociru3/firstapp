import { useSyncExternalStore } from 'react'

// "Hide balance" preference, shared by every screen and kept between visits.
const KEY = 'cofre:ocultar-saldo'
const listeners = new Set<() => void>()

function read() {
  return localStorage.getItem(KEY) === '1'
}

export function setHideBalance(hidden: boolean) {
  localStorage.setItem(KEY, hidden ? '1' : '0')
  listeners.forEach((l) => l())
}

export function useHideBalance(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    read,
    () => false,
  )
}
