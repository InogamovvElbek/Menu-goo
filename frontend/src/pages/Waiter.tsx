import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { api, errMsg, fmtPrice, hhmm, setTokens } from '../api'
import { useAuthed } from '../auth'
import { GoogleSignIn } from '../google'
import { useT } from '../i18n'
import { ThemeToggle } from '../theme'
import type { MenuCategory, WaiterBooking } from '../types'
import { DishImage, Empty, ErrorBox, Icon, LangSwitcher, Logo, Spinner, StatusBadge, card, input } from '../ui'

const LIST_KEY = ['waiter-bookings']

export function WaiterLogin() {
  const { t } = useT()
  const authed = useAuthed('waiter')
  const [error, setError] = useState('')

  if (authed) return <Navigate to="/waiter" replace />

  return (
    <div className="grid min-h-dvh place-items-center px-4 py-10">
      <div className={`${card} w-full max-w-sm animate-rise space-y-4 p-6 sm:p-8`}>
        <div className="mb-2">
          <div className="flex items-center justify-between">
            <Logo />
            <div className="flex items-center gap-1">
              <LangSwitcher />
              <ThemeToggle />
            </div>
          </div>
          <h1 className="mt-6 font-display text-[28px] font-semibold leading-tight tracking-tight">{t('waiter.title')}</h1>
          <p className="mt-1 text-muted">{t('waiter.lead')}</p>
        </div>
        <GoogleSignIn
          url="/auth/google/waiter/"
          onTokens={(tokens) => setTokens('waiter', tokens)}
          onError={(e) => setError(typeof e === 'string' ? e : errMsg(e))}
        />
        <ErrorBox>{error}</ErrorBox>
      </div>
    </div>
  )
}

function BookingCard({ b, on, onPick }: { b: WaiterBooking; on: boolean; onPick: () => void }) {
  const { t } = useT()
  const portions = b.order?.items.reduce((n, i) => n + i.quantity, 0) ?? 0
  return (
    <button
      type="button"
      onClick={onPick}
      aria-pressed={on}
      className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition ${
        on ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-500/20' : 'border-line bg-surface hover:border-ink/20'
      }`}
    >
      <span className="flex w-14 shrink-0 flex-col items-center rounded-xl bg-cream py-1.5">
        <span className="font-display text-xl font-semibold leading-none">{b.table_number}</span>
        <span className="mt-0.5 text-[10px] font-semibold text-muted">{t('floor.n', { n: b.table_floor })}</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{b.full_name}</span>
        <span className="block text-sm text-muted">
          {hhmm(b.start_time)}–{hhmm(b.end_time)} · {t('common.guests', { n: b.guests_count })}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1">
        <StatusBadge status={b.status} />
        {b.order && (
          <span className="text-xs font-semibold tabular-nums text-brand-600">
            {portions} × · {fmtPrice(b.order.total_price)}
          </span>
        )}
      </span>
    </button>
  )
}

function OrderPanel({ b, onBack }: { b: WaiterBooking; onBack: () => void }) {
  const { t } = useT()
  const qc = useQueryClient()
  const [search, setSearch] = useState('')
  const menu = useQuery({
    queryKey: ['menu'],
    queryFn: async () => (await api.get<MenuCategory[]>('/menu/')).data,
  })
  const m = useMutation({
    mutationFn: async (v: { dish: number; delta: number }) =>
      (await api.post<WaiterBooking>(`/waiter/bookings/${b.id}/items/`, v)).data,
    onSuccess: (fresh) =>
      qc.setQueryData<WaiterBooking[]>(LIST_KEY, (list) => list?.map((x) => (x.id === fresh.id ? fresh : x))),
  })
  const change = (dish: number, delta: number) => m.mutate({ dish, delta })
  const qtyOf = (dish: number) => b.order?.items.find((i) => i.dish === dish)?.quantity ?? 0
  const q = search.trim().toLowerCase()
  const categories = (menu.data ?? [])
    .map((c) => ({ ...c, dishes: c.dishes.filter((d) => !q || d.name.toLowerCase().includes(q)) }))
    .filter((c) => c.dishes.length > 0)

  const stepper = (dish: number, qty: number) => (
    <span className="flex shrink-0 items-center gap-1 rounded-xl bg-cream p-1 ring-1 ring-line">
      <button type="button" className="grid size-9 place-items-center rounded-lg hover:bg-ink/10" onClick={() => change(dish, -1)} aria-label={t('book.decrease')}>
        <Icon name="minus" className="size-4" />
      </button>
      <span className="w-6 text-center font-semibold tabular-nums">{qty}</span>
      <button type="button" className="grid size-9 place-items-center rounded-lg bg-brand-600 text-white hover:bg-brand-700" onClick={() => change(dish, 1)} aria-label={t('book.increase')}>
        <Icon name="plus" className="size-4" />
      </button>
    </span>
  )

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <button type="button" onClick={onBack} className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-muted hover:text-ink lg:hidden">
          <Icon name="left" className="size-4" />
          {t('waiter.back')}
        </button>
      </div>

      <section className={`${card} p-4 sm:p-5`}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-2xl font-semibold tracking-tight">
            {t('common.table', { n: b.table_number })} · {b.full_name}
          </h2>
          <span className="text-sm text-muted">
            {t('floor.n', { n: b.table_floor })} · {hhmm(b.start_time)} · {t('common.guests', { n: b.guests_count })}
          </span>
        </div>
        {b.comment && <p className="mt-2 rounded-lg bg-cream px-3 py-2 text-sm text-muted">{b.comment}</p>}

        <h3 className="mb-2 mt-5 text-[13px] font-semibold uppercase tracking-wide text-muted">{t('waiter.order')}</h3>
        {b.order?.items.length ? (
          <ul className="divide-y divide-line">
            {b.order.items.map((i) => (
              <li key={i.dish} className="flex items-center gap-3 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{i.dish_name}</span>
                  <span className="text-sm tabular-nums text-muted">{fmtPrice(i.unit_price)}</span>
                </span>
                <span className="w-24 text-right font-semibold tabular-nums">{fmtPrice(Number(i.unit_price) * i.quantity)}</span>
                {stepper(i.dish, i.quantity)}
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl border border-dashed border-line px-4 py-5 text-center text-sm text-muted">{t('waiter.noItems')}</p>
        )}
        <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
          <span className="font-semibold">{t('common.total')}</span>
          <span className="font-display text-2xl font-semibold tabular-nums text-brand-600">{fmtPrice(b.order?.total_price ?? 0)}</span>
        </div>
        <DepositLines b={b} />
        <ErrorBox>{m.isError ? errMsg(m.error) : ''}</ErrorBox>
      </section>

      <section>
        <div className="relative mb-4">
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input className={`${input} pl-9`} placeholder={t('waiter.search')} value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        {menu.isLoading && <Spinner />}
        <div className="space-y-6">
          {categories.map((c) => (
            <div key={c.id}>
              <h3 className="mb-2 font-display text-lg font-semibold">{c.name}</h3>
              <ul className={`${card} divide-y divide-line overflow-hidden`}>
                {c.dishes.map((d) => {
                  const qty = qtyOf(d.id)
                  return (
                    <li key={d.id} className="flex items-center gap-3 p-2.5">
                      <DishImage src={d.image} name={d.name} seed={d.id} className="size-12 shrink-0 rounded-xl [&_span]:text-lg" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{d.name}</span>
                        <span className="text-sm tabular-nums text-brand-600">{fmtPrice(d.price)}</span>
                      </span>
                      {qty > 0 ? (
                        stepper(d.id, qty)
                      ) : (
                        <button
                          type="button"
                          onClick={() => change(d.id, 1)}
                          aria-label={`${t('common.add')}: ${d.name}`}
                          className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-600 text-white transition hover:bg-brand-700 active:scale-95"
                        >
                          <Icon name="plus" className="size-5" />
                        </button>
                      )}
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

export default function WaiterPage() {
  const { t } = useT()
  const authed = useAuthed('waiter')
  const [selected, setSelected] = useState<number | null>(null)
  const list = useQuery({
    queryKey: LIST_KEY,
    enabled: authed,
    refetchInterval: 30_000,
    queryFn: async () => (await api.get<WaiterBooking[]>('/waiter/bookings/')).data,
  })

  if (!authed) return <Navigate to="/waiter/login" replace />

  const bookings = list.data ?? []
  const current = bookings.find((b) => b.id === selected) ?? null

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-line bg-paper/85 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <span className="flex items-center gap-3">
            <Logo />
            <span className="rounded-md bg-brand-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-brand-600 ring-1 ring-brand-500/30">
              {t('waiter.badge')}
            </span>
          </span>
          <div className="flex items-center gap-1">
            <LangSwitcher />
            <ThemeToggle />
            <button
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-muted transition hover:bg-ink/5 hover:text-ink"
              onClick={() => setTokens('waiter', null)}
            >
              <Icon name="logout" className="size-4" />
              <span className="max-sm:hidden">{t('nav.logout')}</span>
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-6 px-4 pb-12 pt-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <aside className={current ? 'max-lg:hidden' : ''}>
          <h1 className="mb-3 font-display text-2xl font-semibold tracking-tight">{t('waiter.today')}</h1>
          {list.isLoading ? (
            <Spinner />
          ) : list.isError ? (
            <ErrorBox>{errMsg(list.error)}</ErrorBox>
          ) : bookings.length === 0 ? (
            <Empty icon="calendar">{t('waiter.empty')}</Empty>
          ) : (
            <ul className="space-y-2 lg:sticky lg:top-20">
              {bookings.map((b) => (
                <li key={b.id}>
                  <BookingCard b={b} on={b.id === selected} onPick={() => setSelected(b.id)} />
                </li>
              ))}
            </ul>
          )}
        </aside>
        <main className={current ? '' : 'max-lg:hidden'}>
          {current ? (
            <OrderPanel
              key={current.id}
              b={current}
              onBack={() => setSelected(null)}
            />
          ) : (
            <div className="grid min-h-64 place-items-center rounded-3xl border border-dashed border-line text-muted">{t('waiter.pick')}</div>
          )}
        </main>
      </div>
    </div>
  )
}

/** The deposit was paid before the visit, so the guest pays only the rest at the table. */
function DepositLines({ b }: { b: WaiterBooking }) {
  const { t } = useT()
  if (b.deposit_paid === null) return null
  const rest = Math.max(0, Number(b.order?.total_price ?? 0) - Number(b.deposit_paid))
  return (
    <div className="mt-2 space-y-1 text-sm">
      <div className="flex justify-between text-muted">
        <span>{t('waiter.deposit')}</span>
        <span className="tabular-nums">− {fmtPrice(b.deposit_paid)}</span>
      </div>
      <div className="flex justify-between font-semibold text-ink">
        <span>{t('waiter.toPay')}</span>
        <span className="tabular-nums">{fmtPrice(rest)}</span>
      </div>
    </div>
  )
}
