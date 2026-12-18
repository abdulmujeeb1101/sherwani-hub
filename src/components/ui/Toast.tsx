'use client'
// Short messages in the corner ("Design saved"). Call toast() from any client component.
import { useSyncExternalStore } from 'react'
import { cn } from '@/lib/cn'

type ToastKind = 'success' | 'error' | 'info'
type ToastItem = { id: number; message: string; kind: ToastKind }

let items: ToastItem[] = []
let nextId = 1
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export function toast(message: string, kind: ToastKind = 'success', ms = 4000) {
  const id = nextId++
  items = [...items, { id, message, kind }]
  emit()
  setTimeout(() => {
    items = items.filter((t) => t.id !== id)
    emit()
  }, ms)
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}
const EMPTY: ToastItem[] = []

export function Toaster() {
  const list = useSyncExternalStore(subscribe, () => items, () => EMPTY)
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 top-4 z-50 flex flex-col items-center gap-2 sm:inset-x-auto sm:right-4 sm:items-end"
    >
      {list.map((t) => (
        <div
          key={t.id}
          role={t.kind === 'error' ? 'alert' : 'status'}
          className={cn(
            'pointer-events-auto max-w-sm animate-fade-in rounded-lg border px-4 py-3 text-sm font-medium shadow-royal',
            t.kind === 'success' && 'border-emerald/30 bg-white text-emerald-deep',
            t.kind === 'error' && 'border-maroon/30 bg-white text-maroon',
            t.kind === 'info' && 'border-gold/40 bg-white text-ink',
          )}
        >
          {t.message}
        </div>
      ))}
    </div>
  )
}
