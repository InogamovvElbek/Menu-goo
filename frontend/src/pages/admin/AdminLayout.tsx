import { useState } from 'react'
import type { FormEvent } from 'react'
import { NavLink, Navigate, Outlet } from 'react-router-dom'
import { api, errMsg, setTokens } from '../../api'
import type { Tokens } from '../../api'
import { useAuthed } from '../../auth'
import { GoogleSignIn } from '../../google'
import { useT } from '../../i18n'
import type { Key } from '../../i18n'
import { ThemeToggle } from '../../theme'
import { ErrorBox, Field, Icon, LangSwitcher, Logo, btn, card } from '../../ui'
import type { IconName } from '../../ui'

export function AdminLogin() {
  const { t } = useT()
  const authed = useAuthed('admin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (authed) return <Navigate to="/admin-panel/bookings" replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      setTokens('admin', (await api.post<Tokens>('/auth/login/', { email, password })).data)
    } catch (err) {
      setError(errMsg(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid min-h-dvh place-items-center px-4 py-10">
      <form onSubmit={submit} className={`${card} w-full max-w-sm animate-rise space-y-4 p-6 sm:p-8`}>
        <div className="mb-2">
          <div className="flex items-center justify-between">
            <Logo />
            <div className="flex items-center gap-1">
              <LangSwitcher />
              <ThemeToggle />
            </div>
          </div>
          <h1 className="mt-6 font-display text-[28px] font-semibold leading-tight tracking-tight">{t('admin.panel')}</h1>
          <p className="mt-1 text-muted">{t('admin.staffOnly')}</p>
        </div>
        <Field label={t('common.email')} type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <Field label={t('admin.password')} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        <ErrorBox>{error}</ErrorBox>
        <button className={`${btn} w-full`} disabled={busy}>{busy ? t('admin.signingIn') : t('nav.login')}</button>
        <GoogleSignIn
          url="/auth/google/admin/"
          onTokens={(tokens) => setTokens('admin', tokens)}
          onError={(e) => setError(typeof e === 'string' ? e : errMsg(e))}
        />
      </form>
    </div>
  )
}

const TABS: [string, Key, IconName][] = [
  ['/admin-panel/bookings', 'admin.tabBookings', 'calendar'],
  ['/admin-panel/revenue', 'admin.tabRevenue', 'chart'],
  ['/admin-panel/menu', 'admin.tabMenu', 'list'],
  ['/admin-panel/tables', 'admin.tabTables', 'grid'],
  ['/admin-panel/waiters', 'admin.tabWaiters', 'users'],
  ['/admin-panel/settings', 'admin.tabSettings', 'settings'],
]

const tab = ({ isActive }: { isActive: boolean }) =>
  `relative flex min-h-12 shrink-0 items-center gap-2 px-1 text-sm font-semibold transition-colors ${
    isActive
      ? 'text-ink after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:rounded-full after:bg-brand-600'
      : 'text-muted hover:text-ink'
  }`

export function AdminLayout() {
  const { t } = useT()
  const authed = useAuthed('admin')
  if (!authed) return <Navigate to="/admin-panel/login" replace />
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-ink/[0.06] bg-paper/70 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <span className="flex items-center gap-3">
            <Logo />
            <span className="rounded-md bg-brand-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-brand-600 ring-1 ring-brand-500/30">{t('admin.badge')}</span>
          </span>
          <div className="flex items-center gap-1">
            <LangSwitcher />
            <ThemeToggle />
            <button
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-muted transition hover:bg-ink/5 hover:text-ink"
              onClick={() => setTokens('admin', null)}
            >
              <Icon name="logout" className="size-4" />
              {t('nav.logout')}
            </button>
          </div>
        </div>
        <nav className="no-scrollbar mx-auto flex max-w-5xl gap-6 overflow-x-auto px-4">
          {TABS.map(([to, name, icon]) => (
            <NavLink key={to} to={to} className={tab}>
              <Icon name={icon} className="size-4" />
              {t(name)}
            </NavLink>
          ))}
        </nav>
      </header>
      <div className="mx-auto max-w-5xl animate-rise px-4 pb-12 pt-6">
        <Outlet />
      </div>
    </div>
  )
}
