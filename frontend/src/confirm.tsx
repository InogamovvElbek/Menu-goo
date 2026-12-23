import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react'
import { useT } from './i18n'
import { btn, btnGhost } from './ui'

/** In-app replacement for window.confirm(): `if (await askConfirm({...})) doIt()`. */
export type ConfirmOptions = {
  title: ReactNode
  message?: ReactNode
  /** Extra content under the message, e.g. an order summary. */
  body?: ReactNode
  confirmLabel?: ReactNode
  tone?: 'primary' | 'danger'
}

type Pending = ConfirmOptions & { resolve: (ok: boolean) => void }

let pending: Pending | null = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export function askConfirm(opts: ConfirmOptions): Promise<boolean> {
  pending?.resolve(false)
  return new Promise((resolve) => {
    pending = { ...opts, resolve }
    emit()
  })
}

function settle(ok: boolean) {
  const p = pending
  pending = null
  emit()
  p?.resolve(ok)
}

/** Mount once near the app root. */
export function ConfirmHost() {
  const { t } = useT()
  const p = useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => pending,
  )
  const okRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!p) return
    okRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && settle(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [p])

  if (!p) return null
  const danger = p.tone === 'danger'
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
      <div className="absolute inset-0 animate-[fade_150ms_ease-out] bg-black/50 backdrop-blur-[2px]" onClick={() => settle(false)} />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        className="relative w-full max-w-md animate-sheet rounded-3xl border border-line bg-surface p-6 shadow-2xl"
      >
        <h2 id="confirm-title" className="font-display text-xl font-semibold text-ink">{p.title}</h2>
        {p.message && <p className="mt-2 text-[15px] leading-relaxed text-muted">{p.message}</p>}
        {p.body && <div className="mt-4">{p.body}</div>}
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className={btnGhost} onClick={() => settle(false)}>{t('common.cancel')}</button>
          <button
            ref={okRef}
            type="button"
            className={danger ? `${btn} !bg-red-600 hover:!bg-red-700 !shadow-none` : btn}
            onClick={() => settle(true)}
          >
            {p.confirmLabel ?? t('common.yes')}
          </button>
        </div>
      </div>
    </div>
  )
}
