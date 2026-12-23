import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import type { InputHTMLAttributes, ReactNode, SVGProps } from 'react'
import { LANGS, setLang, t, useT } from './i18n'
import type { Lang } from './i18n'
import type { BookingStatus } from './types'

const paths = {
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm9 16-4.35-4.35',
  clock: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
  pin: 'M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21zm0-9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  phone: 'M5 4h3.5l1.5 4.5-2.25 1.5a11 11 0 0 0 6.25 6.25l1.5-2.25L20 15.5V19a1.5 1.5 0 0 1-1.6 1.5A16.5 16.5 0 0 1 3.5 5.6 1.5 1.5 0 0 1 5 4z',
  users: 'M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zm10 9v-1.5a3.5 3.5 0 0 0-2.5-3.35M15 4.15a3.5 3.5 0 0 1 0 6.7',
  calendar: 'M4 9h16M8 3v3m8-3v3M5.5 5.5h13A1.5 1.5 0 0 1 20 7v12a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19V7a1.5 1.5 0 0 1 1.5-1.5z',
  left: 'm15 18-6-6 6-6',
  right: 'm9 18 6-6-6-6',
  up: 'm18 15-6-6-6 6',
  down: 'm6 9 6 6 6-6',
  check: 'm5 12.5 4.5 4.5L19 7.5',
  x: 'M6 6l12 12M18 6 6 18',
  trash: 'M4 7h16M10 11v6m4-6v6M6 7l1 12.5A1.5 1.5 0 0 0 8.5 21h7a1.5 1.5 0 0 0 1.5-1.5L18 7M9 7V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V7',
  plus: 'M12 5v14M5 12h14',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  download: 'M12 4v11m0 0-4-4m4 4 4-4M5 19h14',
  minus: 'M5 12h14',
  eye: 'M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7zm9.5 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  eyeOff: 'M3 3l18 18M10.6 5.1A9.7 9.7 0 0 1 12 5c6 0 9.5 7 9.5 7a16 16 0 0 1-2.9 3.7M6.6 6.6A15.6 15.6 0 0 0 2.5 12S6 19 12 19a9.4 9.4 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2',
  logout: 'M15 4h3.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H15M10 16l-4-4 4-4M6 12h10',
  mail: 'M4 6h16v12H4zM4 7l8 6 8-6',
  send: 'M21 3 3 10.5l7 2.5m11-10-8 18-3-8m11-10-11 10',
  note: 'M6 3h9l4 4v13.5a.5.5 0 0 1-.5.5h-12a.5.5 0 0 1-.5-.5v-17a.5.5 0 0 1 .5-.5zM9 12h6m-6 4h4',
  bag: 'M6 8h12l-1 12.5H7zM9 8V6.5a3 3 0 0 1 6 0V8',
  grid: 'M4 4h7v7H4zm9 0h7v7h-7zM4 13h7v7H4zm9 0h7v7h-7z',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7.3 7.3 0 0 0-2-1.2L14.5 3h-5l-.4 2.6a7.3 7.3 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7.3 7.3 0 0 0 2 1.2l.4 2.6h5l.4-2.6a7.3 7.3 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z',
  list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  table: 'M3 9h18M5 9v10m14-10v10M7 9l1-4h8l1 4',
  chart: 'M4 20h16M7 16v-5m5 5V7m5 9v-8',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3.5 9h17M3.5 15h17M12 3c2.4 2.6 3.6 5.6 3.6 9s-1.2 6.4-3.6 9c-2.4-2.6-3.6-5.6-3.6-9S9.6 5.6 12 3z',
  sun: 'M12 3v1.5M12 19.5V21M4.6 4.6l1.1 1.1M18.3 18.3l1.1 1.1M3 12h1.5M19.5 12H21M4.6 19.4l1.1-1.1M18.3 5.7l1.1-1.1M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9z',
  moon: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z',
  camera: 'M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.5-2h6l1.5 2h2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5zM12 16a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
} as const

export type IconName = keyof typeof paths

export function Icon({ name, className = 'size-5', ...rest }: { name: IconName } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
      {...rest}
    >
      <path d={paths[name]} />
    </svg>
  )
}

export function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <svg viewBox="0 0 32 32" className="size-8" aria-hidden="true">
        <rect width="32" height="32" rx="9" className="fill-brand-600" />
        <path d="M8 19a8 8 0 0 1 16 0z" className="fill-white" />
        <rect x="6" y="20.5" width="20" height="2.5" rx="1.25" className="fill-white" />
        <circle cx="16" cy="9.5" r="1.6" className="fill-white" />
      </svg>
      <span className="font-display text-xl font-semibold tracking-tight text-ink">
        Menu<span className="text-brand-600">Go</span>
      </span>
    </span>
  )
}

const tints = [
  'from-brand-100 to-brand-50',
  'from-brand-50 to-surface',
  'from-cream to-brand-50',
  'from-brand-100 to-surface',
]

function isCached(src: string | null) {
  if (!src) return false
  const probe = new Image()
  probe.src = src
  return probe.complete && probe.naturalWidth > 0
}

export function DishImage({ src, name, seed = 0, className = '' }: { src: string | null; name: string; seed?: number; className?: string }) {
  const [loaded, setLoaded] = useState(() => isCached(src))
  const [failed, setFailed] = useState(false)
  const show = src && !failed
  return (
    <div className={`relative overflow-hidden bg-gradient-to-br ${tints[seed % tints.length]} ${className}`}>
      {show ? (
        <>
          {!loaded && <div className="absolute inset-0 animate-pulse bg-ink/5" />}
          <img
            src={src}
            alt={name}
            loading="lazy"
            decoding="async"
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
            className={`size-full object-cover transition duration-700 ease-out ${loaded ? 'scale-100 opacity-100' : 'scale-105 opacity-0'}`}
          />
        </>
      ) : (
        <div className="grid size-full place-items-center" aria-hidden="true">
          <span className="font-display text-4xl font-semibold text-brand-600/60">{name.charAt(0)}</span>
        </div>
      )}
    </div>
  )
}

export const Spinner = () => (
  <div className="flex justify-center py-16" role="status">
    <span className="size-7 animate-spin rounded-full border-[3px] border-line border-t-brand-500" />
    <span className="sr-only">{t('common.loading')}</span>
  </div>
)

export const ErrorBox = ({ children }: { children: ReactNode }) =>
  children ? (
    <div
      className="my-3 flex gap-2 whitespace-pre-line rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-700 dark:text-red-300"
      role="alert"
    >
      <Icon name="x" className="mt-0.5 size-4" />
      <div>{children}</div>
    </div>
  ) : null

export const Empty = ({ children, icon = 'note' }: { children: ReactNode; icon?: IconName }) => (
  <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-ink/10 px-6 py-12 text-center text-muted">
    <span className="grid size-12 place-items-center rounded-full bg-brand-500/10 text-brand-500">
      <Icon name={icon} className="size-6" />
    </span>
    <div>{children}</div>
  </div>
)

const btnBase =
  'inline-flex min-h-11 select-none items-center justify-center gap-2 rounded-xl px-4 py-2 text-[15px] font-semibold transition active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45'
export const btn = `${btnBase} bg-brand-600 text-white shadow-[0_6px_16px_-8px_var(--color-brand-600)] hover:bg-brand-700`
export const btnGhost = `${btnBase} border border-line bg-surface text-ink hover:border-ink/20 hover:bg-cream`
export const btnDark = `${btnBase} bg-ink text-paper hover:bg-ink/85`
export const iconBtn =
  'inline-grid size-11 shrink-0 place-items-center rounded-xl border border-line bg-surface text-ink transition hover:border-ink/20 hover:bg-cream active:scale-95 disabled:pointer-events-none disabled:opacity-35'
export const input =
  'w-full min-h-11 rounded-xl border border-line bg-surface px-3.5 py-2 text-[15px] text-ink placeholder:text-muted/60 transition focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/20'
export const card = 'rounded-2xl border border-line bg-surface shadow-card'
export const label = 'mb-1.5 block text-[13px] font-semibold uppercase tracking-wide text-muted'

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  error?: string
  hint?: string
}

export function Field({ label: text, error, hint, className, ...rest }: FieldProps) {
  return (
    <label className="block">
      <span className={label}>{text}</span>
      <input
        className={`${input} ${error ? 'border-red-500/60 focus:border-red-500 focus:ring-red-500/20' : ''} ${className ?? ''}`}
        aria-invalid={error ? true : undefined}
        {...rest}
      />
      {error ? (
        <span className="mt-1.5 block text-sm text-red-600 dark:text-red-400">{error}</span>
      ) : (
        hint && <span className="mt-1.5 block text-sm text-muted">{hint}</span>
      )}
    </label>
  )
}

const statusTone: Record<BookingStatus, string> = {
  pending: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 ring-amber-500/25',
  confirmed: 'bg-leaf-500/10 text-leaf-700 ring-leaf-500/30',
  cancelled: 'bg-red-500/10 text-red-700 dark:text-red-300 ring-red-500/25',
  completed: 'bg-ink/5 text-stone-600 dark:text-stone-300 ring-ink/10',
  no_show: 'bg-ink/5 text-stone-600 dark:text-stone-300 ring-ink/10',
}
const statusDot: Record<BookingStatus, string> = {
  pending: 'bg-amber-500',
  confirmed: 'bg-leaf-500',
  cancelled: 'bg-red-500',
  completed: 'bg-stone-400',
  no_show: 'bg-stone-400',
}

export function StatusBadge({ status }: { status: BookingStatus }) {
  const { t } = useT()
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${statusTone[status]}`}
    >
      <span className={`size-1.5 rounded-full ${statusDot[status]}`} />
      {t(`status.${status}`)}
    </span>
  )
}

export function PageTitle({ title, sub, eyebrow }: { title: ReactNode; sub?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <div className="mb-6">
      {eyebrow && <div className="mb-1 text-xs font-bold uppercase tracking-[0.14em] text-brand-600">{eyebrow}</div>}
      <h1 className="font-display text-[28px] font-semibold leading-tight tracking-tight sm:text-3xl">{title}</h1>
      {sub && <p className="mt-1.5 text-muted">{sub}</p>}
    </div>
  )
}

export function LangSwitcher({ className = '' }: { className?: string }) {
  const { lang, t } = useT()
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  const pick = (l: Lang) => {
    setOpen(false)
    setLang(l)
    void qc.invalidateQueries()
  }

  return (
    <div ref={box} className={`relative ${className}`}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t('nav.language')}
        onClick={() => setOpen(!open)}
        className="inline-flex min-h-10 items-center gap-1 rounded-full px-3 text-sm font-semibold text-muted ring-1 ring-ink/10 transition hover:bg-ink/5 hover:text-ink"
      >
        {LANGS.find((l) => l.code === lang)?.short}
        <Icon name="down" className={`size-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <ul
          role="menu"
          className="absolute right-0 top-full z-50 mt-2 w-40 animate-rise overflow-hidden rounded-2xl border border-ink/10 bg-surface/95 p-1 shadow-lift backdrop-blur-xl"
        >
          {LANGS.map((l) => (
            <li key={l.code} role="none">
              <button
                role="menuitemradio"
                aria-checked={l.code === lang}
                onClick={() => pick(l.code)}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-semibold transition ${
                  l.code === lang ? 'bg-brand-500/15 text-brand-600' : 'text-ink/85 hover:bg-ink/5'
                }`}
              >
                {l.name}
                <span className="text-xs text-muted">{l.short}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function Ornament({ className = '' }: { className?: string }) {
  return (
    <span className={`flex items-center gap-2 text-brand-500 ${className}`} aria-hidden="true">
      <span className="h-px w-10 bg-gradient-to-r from-transparent to-current" />
      <svg viewBox="0 0 40 10" className="h-2.5 w-10" fill="none" stroke="currentColor" strokeWidth="1.2">
        <path d="M5 5l4-3.5L13 5l-4 3.5zM16 5l4-3.5L24 5l-4 3.5zM27 5l4-3.5L35 5l-4 3.5z" />
      </svg>
      <span className="h-px w-10 bg-gradient-to-l from-transparent to-current" />
    </span>
  )
}
