import { ConfirmHost } from './confirm'
import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { setTokens } from './api'
import { useAuthed } from './auth'
import { translate, useLang, useT } from './i18n'
import { ThemeToggle } from './theme'
import { Icon, LangSwitcher, Logo } from './ui'
import Book, { BookEdit } from './pages/Book'
import AdminBookings from './pages/admin/AdminBookings'
import { AdminLayout, AdminLogin } from './pages/admin/AdminLayout'
import AdminMenu from './pages/admin/AdminMenu'
import AdminRevenue from './pages/admin/AdminRevenue'
import AdminSettings from './pages/admin/AdminSettings'
import AdminTables from './pages/admin/AdminTables'
import AdminWaiters from './pages/admin/AdminWaiters'
import { BookSuccess, MyBookings } from './pages/Bookings'
import Landing from './pages/Landing'
import Login from './pages/Login'
import DishPage from './pages/DishPage'
import Menu from './pages/Menu'
import WaiterPage, { WaiterLogin } from './pages/Waiter'

function RequireGuest({ children }: { children: ReactNode }) {
  const authed = useAuthed('guest')
  const loc = useLocation()
  return authed ? children : <Navigate to="/login" replace state={{ from: loc.pathname + loc.search }} />
}

function GuestHeader() {
  const authed = useAuthed('guest')
  const { pathname } = useLocation()
  const { t } = useT()
  const navLink = (to: string) =>
    `inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold transition ${
      pathname.startsWith(to) ? 'bg-ink/10 text-ink ring-1 ring-ink/10' : 'text-muted hover:bg-ink/5 hover:text-ink'
    }`
  return (
    <header className="sticky top-0 z-30 border-b border-ink/[0.06] bg-paper/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4">
        <Link to="/" aria-label={t('nav.home')}>
          <Logo />
        </Link>
        <nav className="flex items-center gap-1">
          <Link to="/menu" className={`${navLink('/menu')} max-sm:hidden`}>
            {t('nav.menu')}
          </Link>
          {authed ? (
            <>
              <Link to="/my-bookings" className={navLink('/my-bookings')}>
                <Icon name="calendar" className="size-4" />
                <span className="max-sm:hidden">{t('nav.myBookings')}</span>
              </Link>
              <button
                className="inline-grid size-10 place-items-center rounded-full text-muted transition hover:bg-ink/5 hover:text-ink"
                onClick={() => setTokens('guest', null)}
                aria-label={t('nav.logout')}
                title={t('nav.logout')}
              >
                <Icon name="logout" className="size-[18px]" />
              </button>
            </>
          ) : (
            <Link to="/login" className={navLink('/login')}>
              {t('nav.login')}
            </Link>
          )}
          <LangSwitcher />
          <ThemeToggle />
          <Link
            to="/book"
            className="ml-1 inline-flex min-h-10 items-center gap-1.5 rounded-full bg-brand-600 px-4 text-sm font-semibold text-white shadow-[0_6px_16px_-8px_var(--color-brand-600)] transition hover:bg-brand-700 max-sm:hidden"
          >
            {t('nav.book')}
          </Link>
        </nav>
      </div>
    </header>
  )
}

export default function App() {
  const lang = useLang()
  useEffect(() => {
    document.title = `MenuGo — ${translate(lang, 'common.bookTable')}`
  }, [lang])
  const { pathname } = useLocation()
  // staff pages bring their own header and layout
  const admin = pathname.startsWith('/admin-panel') || pathname.startsWith('/waiter')
  return (
    <>
      {!admin && <GuestHeader />}
      <ConfirmHost />
      <main className={admin ? '' : 'mx-auto max-w-5xl px-4 pb-12 pt-6'}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/menu" element={<Menu />} />
          <Route path="/menu/:id" element={<DishPage />} />
          <Route path="/login" element={<Login />} />
          <Route path="/book" element={<RequireGuest><Book /></RequireGuest>} />
          <Route path="/book/success/:id" element={<RequireGuest><BookSuccess /></RequireGuest>} />
          <Route path="/my-bookings" element={<RequireGuest><MyBookings /></RequireGuest>} />
          <Route path="/my-bookings/:id/edit" element={<RequireGuest><BookEdit /></RequireGuest>} />
          <Route path="/waiter/login" element={<WaiterLogin />} />
          <Route path="/waiter" element={<WaiterPage />} />
          <Route path="/admin-panel/login" element={<AdminLogin />} />
          <Route path="/admin-panel" element={<AdminLayout />}>
            <Route index element={<Navigate to="bookings" replace />} />
            <Route path="bookings" element={<AdminBookings />} />
            <Route path="revenue" element={<AdminRevenue />} />
            <Route path="menu" element={<AdminMenu />} />
            <Route path="tables" element={<AdminTables />} />
            <Route path="waiters" element={<AdminWaiters />} />
            <Route path="settings" element={<AdminSettings />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  )
}
