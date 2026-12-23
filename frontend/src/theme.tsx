import { useSyncExternalStore } from 'react'
import { useT } from './i18n'
import { Icon } from './ui'

export type Theme = 'light' | 'dark'

const KEY = 'menugo_theme'
const EVENT = 'menugo-theme'

/** Current theme: the user's saved choice, otherwise the system setting. index.html applies it before first paint. */
function read(): Theme {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    /* storage unavailable */
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0f0d0b' : '#faf8f5')
}

export function setTheme(theme: Theme) {
  try {
    localStorage.setItem(KEY, theme)
  } catch {
    /* storage unavailable: still switch for this visit */
  }
  applyTheme(theme)
  window.dispatchEvent(new Event(EVENT))
}

function subscribe(cb: () => void) {
  const mq = window.matchMedia?.('(prefers-color-scheme: dark)')
  const onSystem = () => {
    applyTheme(read())
    cb()
  }
  window.addEventListener(EVENT, cb)
  mq?.addEventListener('change', onSystem)
  return () => {
    window.removeEventListener(EVENT, cb)
    mq?.removeEventListener('change', onSystem)
  }
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, read, () => 'light')
}

export function ThemeToggle() {
  const { t } = useT()
  const theme = useTheme()
  const next: Theme = theme === 'dark' ? 'light' : 'dark'
  const label = next === 'dark' ? t('nav.themeDark') : t('nav.themeLight')
  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      aria-label={label}
      title={label}
      className="inline-grid size-10 place-items-center rounded-full text-muted ring-1 ring-ink/10 transition hover:bg-ink/5 hover:text-ink"
    >
      <Icon name={theme === 'dark' ? 'sun' : 'moon'} className="size-[18px]" />
    </button>
  )
}
