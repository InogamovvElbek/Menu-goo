import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { api, dayParts, errMsg, fmtDay, fmtPrice, hhmm } from '../../api'
import { askConfirm } from '../../confirm'
import type { AdminBooking, BookingStatus, Page, PublicSettings } from '../../types'
import { STATUSES } from '../../types'
import { useT } from '../../i18n'
import { Empty, ErrorBox, Icon, Spinner, StatusBadge, btn, btnGhost, card, iconBtn, input, label } from '../../ui'

export default function AdminBookings() {
  const { t } = useT()
  const qc = useQueryClient()
  const [date, setDate] = useState('')
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState<number | null>(null)
  const [hasOrder, setHasOrder] = useState(false)
  const [paying, setPaying] = useState<{ id: number; amount: string } | null>(null)

  const q = useQuery({
    queryKey: ['admin-bookings', date, status, search, page, hasOrder],
    queryFn: async () =>
      (
        await api.get<Page<AdminBooking>>('/admin/bookings/', {
          params: { date, status, search, page, has_order: hasOrder ? 'true' : undefined },
        })
      ).data,
    refetchInterval: 30000,
  })

  const cfg = useQuery({
    queryKey: ['settings'],
    queryFn: async () => (await api.get<PublicSettings>('/settings/public/')).data,
  })
  const depositAmount = Number(cfg.data?.deposit_amount ?? 0)

  const patch = useMutation({
    mutationFn: async (v: { id: number; data: Partial<Pick<AdminBooking, 'status' | 'admin_note' | 'paid_amount' | 'deposit_paid'>> }) =>
      (await api.patch<AdminBooking>(`/admin/bookings/${v.id}/`, v.data)).data,
    onSuccess: () => {
      setPaying(null)
      void qc.invalidateQueries({ queryKey: ['admin-bookings'] })
      void qc.invalidateQueries({ queryKey: ['admin-revenue'] })
    },
  })

  // The guest pays the deposit (the admin calls them) before the booking is confirmed.
  const confirm = async (b: AdminBooking) => {
    if (b.deposit_paid !== null || depositAmount <= 0) {
      patch.mutate({ id: b.id, data: { status: 'confirmed' } })
      return
    }
    const ok = await askConfirm({
      title: t('ab.depositTitle'),
      message: t('ab.depositMsg', { sum: fmtPrice(depositAmount) }),
      confirmLabel: t('ab.depositYes'),
    })
    if (ok) patch.mutate({ id: b.id, data: { status: 'confirmed', deposit_paid: String(depositAmount) } })
  }

  const pending = q.data?.results.filter((b) => b.status === 'pending').length ?? 0
  const sm = '!min-h-9 !px-3 text-sm'

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[28px] font-semibold leading-tight tracking-tight">{t('admin.tabBookings')}</h1>
          {q.data && <p className="text-sm text-muted">{t('ab.total', { n: q.data.count })}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
        {pending > 0 && (
          <span className="inline-flex items-center gap-2 rounded-full bg-amber-500/10 px-3 py-1.5 text-sm font-semibold text-amber-700 dark:text-amber-300 ring-1 ring-amber-500/25">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-amber-500 opacity-60" />
              <span className="relative inline-flex size-2 rounded-full bg-amber-500" />
            </span>
            {t('ab.pendingCalls', { n: pending })}
          </span>
        )}
        </div>
      </div>

      <div className={`${card} mb-5 flex flex-wrap gap-2 p-2`}>
        <label className="relative min-w-48 flex-1">
          <span className="sr-only">{t('ab.search')}</span>
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input
            className={`${input} border-transparent bg-paper pl-9`}
            placeholder={t('ab.searchPh')}
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
          />
        </label>
        <input
          type="date"
          aria-label={t('common.date')}
          className={`${input} !w-auto border-transparent bg-paper`}
          value={date}
          onChange={(e) => { setDate(e.target.value); setPage(1) }}
        />
        <select
          aria-label={t('ab.status')}
          className={`${input} !w-auto border-transparent bg-paper`}
          value={status}
          onChange={(e) => { setStatus(e.target.value); setPage(1) }}
        >
          <option value="">{t('ab.allStatuses')}</option>
          {STATUSES.map((s: BookingStatus) => (
            <option key={s} value={s}>{t(`status.${s}`)}</option>
          ))}
        </select>
        <button
          type="button"
          aria-pressed={hasOrder}
          onClick={() => { setHasOrder(!hasOrder); setPage(1) }}
          className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3.5 text-sm font-semibold transition ${
            hasOrder ? 'bg-brand-600 text-white' : 'bg-paper text-ink hover:bg-line/60'
          }`}
        >
          <Icon name="bag" className="size-4" />
          {t('ab.hasOrder')}
        </button>
      </div>

      <ErrorBox>{patch.isError ? errMsg(patch.error) : ''}</ErrorBox>
      {q.isLoading && <Spinner />}
      {q.data?.results.length === 0 && <Empty icon="calendar">{t('ab.empty')}</Empty>}
      <ul className="space-y-3">
        {q.data?.results.map((b) => {
          const d = dayParts(b.booking_date)
          return (
            <li
              key={b.id}
              className={`${card} overflow-hidden ${
                b.status === 'pending' ? 'border-amber-500/40 ring-1 ring-amber-500/20' : ''
              }`}
            >
              <div className="flex gap-4 p-4">
                <div className="hidden w-16 shrink-0 flex-col items-center justify-center rounded-xl bg-paper py-2 sm:flex">
                  <span className="text-[11px] font-bold uppercase text-muted">{d.weekday}</span>
                  <span className="font-display text-2xl font-semibold leading-none">{d.day}</span>
                  <span className="text-xs text-muted">{d.month}</span>
                  <span className="mt-1 text-xs font-semibold tabular-nums">{hhmm(b.start_time)}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-baseline gap-2">
                      <span className="text-lg font-semibold">{b.full_name}</span>
                      <span className="text-sm text-muted">№ {b.id}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {b.deposit_paid !== null ? (
                        <span className="rounded-full bg-leaf-50 px-2.5 py-1 text-xs font-bold tabular-nums text-leaf-700 ring-1 ring-inset ring-leaf-500/25">
                          {t('ab.depositPaid', { sum: fmtPrice(b.deposit_paid) })}
                        </span>
                      ) : (
                        b.status === 'pending' && depositAmount > 0 && (
                          <span className="rounded-full bg-amber-500/10 px-2.5 py-1 text-xs font-bold text-amber-700 ring-1 ring-inset ring-amber-500/25 dark:text-amber-300">
                            {t('ab.depositWaiting')}
                          </span>
                        )
                      )}
                      {b.status === 'completed' && b.paid_amount !== null && (
                        <span className="rounded-full bg-leaf-50 px-2.5 py-1 text-xs font-bold tabular-nums text-leaf-700 ring-1 ring-inset ring-leaf-500/25">
                          {fmtPrice(b.paid_amount)}
                        </span>
                      )}
                      <StatusBadge status={b.status} />
                    </div>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted">
                    <span className="flex items-center gap-1 sm:hidden"><Icon name="calendar" className="size-4" />{fmtDay(b.booking_date)}</span>
                    <span className="flex items-center gap-1 tabular-nums"><Icon name="clock" className="size-4" />{hhmm(b.start_time)}–{hhmm(b.end_time)}</span>
                    <span className="flex items-center gap-1"><Icon name="table" className="size-4" />{t('common.table', { n: b.table_number })}</span>
                    <span className="flex items-center gap-1"><Icon name="users" className="size-4" />{t('common.guests', { n: b.guests_count })}</span>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-2 text-sm">
                    <a className="inline-flex items-center gap-1.5 rounded-lg bg-paper px-2.5 py-1.5 font-semibold hover:bg-line/60" href={`tel:${b.phone_number}`}>
                      <Icon name="phone" className="size-4 text-brand-600" />{b.phone_number}
                    </a>
                    <a className="inline-flex items-center gap-1.5 rounded-lg bg-paper px-2.5 py-1.5 font-semibold hover:bg-line/60" href={`https://t.me/${b.telegram_username}`} target="_blank" rel="noreferrer">
                      <Icon name="send" className="size-4 text-brand-600" />@{b.telegram_username}
                    </a>
                    <span className="inline-flex items-center gap-1.5 px-1 py-1.5 text-muted"><Icon name="mail" className="size-4" />{b.email}</span>
                  </div>
                </div>
              </div>
              {b.order && (
                <div className="mx-4 mb-4 rounded-xl bg-paper p-3.5 ring-1 ring-line/70">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <Icon name="bag" className="size-[18px] text-brand-600" />
                    <span className="font-semibold">{t('ab.foodOrder')}</span>
                    <span className="text-sm text-muted">· {t('common.items', { n: b.order.items.reduce((n, i) => n + i.quantity, 0) })}</span>
                  </div>
                  <ul className="divide-y divide-line/60 text-sm">
                    {b.order.items.map((i) => (
                      <li key={i.dish} className="flex items-baseline justify-between gap-3 py-1.5">
                        <span>
                          <span className="font-semibold tabular-nums">{i.quantity} ×</span> {i.dish_name}
                        </span>
                        <span className="tabular-nums text-muted">{fmtPrice(Number(i.unit_price) * i.quantity)}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-1.5 flex items-baseline justify-between border-t border-line pt-2">
                    <span className="text-sm font-semibold">{t('common.total')}</span>
                    <span className="font-display text-lg font-semibold tabular-nums">{fmtPrice(b.order.total_price)}</span>
                  </div>
                  {b.order.comment && (
                    <p className="mt-2 flex gap-1.5 rounded-lg bg-ink/5 px-2.5 py-1.5 text-sm">
                      <Icon name="note" className="mt-0.5 size-4 text-muted" />
                      {b.order.comment}
                    </p>
                  )}
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2 border-t border-line/70 bg-cream/60 px-4 py-2.5">
                {b.status !== 'completed' && (
                  <button className={`${btn} ${sm}`} disabled={b.status === 'confirmed' || b.status === 'cancelled'} onClick={() => void confirm(b)}>
                    <Icon name="check" className="size-4" />{t('ab.confirm')}
                  </button>
                )}
                <button
                  className={`${btnGhost} ${sm}`}
                  onClick={() =>
                    setPaying(
                      paying?.id === b.id
                        ? null
                        : { id: b.id, amount: String(Math.round(Number(b.paid_amount ?? b.order?.total_price ?? 0)) || '') },
                    )
                  }
                >
                  {b.status === 'completed' ? t('ab.editPayment') : t('ab.complete')}
                </button>
                <button className={`${btnGhost} ${sm}`} disabled={b.status === 'no_show'} onClick={() => patch.mutate({ id: b.id, data: { status: 'no_show' } })}>{t('ab.noShow')}</button>
                <button className={`${btnGhost} ${sm} text-red-600 dark:text-red-400`} disabled={b.status === 'cancelled'} onClick={() => patch.mutate({ id: b.id, data: { status: 'cancelled' } })}>
                  {t('ab.cancelBooking')}
                </button>
                <button
                  className="ml-auto inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-muted hover:text-ink"
                  aria-expanded={open === b.id}
                  onClick={() => setOpen(open === b.id ? null : b.id)}
                >
                  {t('ab.details')}
                  <Icon name={open === b.id ? 'up' : 'down'} className="size-4" />
                </button>
              </div>
              {paying?.id === b.id && (
                <form
                  className="flex flex-wrap items-end gap-2 border-t border-line/70 bg-leaf-50/70 px-4 py-3"
                  onSubmit={(e) => {
                    e.preventDefault()
                    patch.mutate({ id: b.id, data: { status: 'completed', paid_amount: paying.amount || '0' } })
                  }}
                >
                  <label className="min-w-48 flex-1">
                    <span className={label}>{t('ab.paidAmount')}</span>
                    <span className="relative block">
                      <input
                        autoFocus
                        type="number"
                        min={0}
                        step={1000}
                        required
                        inputMode="numeric"
                        className={`${input} pr-14 tabular-nums`}
                        placeholder="0"
                        value={paying.amount}
                        onChange={(e) => setPaying({ id: b.id, amount: e.target.value })}
                      />
                      <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm text-muted">{t('common.currency')}</span>
                    </span>
                  </label>
                  <button className={`${btn} !bg-leaf-700 hover:!bg-leaf-500`} disabled={patch.isPending}>
                    <Icon name="check" className="size-4" />
                    {b.status === 'completed' ? t('common.save') : t('ab.finish')}
                  </button>
                  <button type="button" className={btnGhost} onClick={() => setPaying(null)}>{t('common.cancel')}</button>
                </form>
              )}
              {open === b.id && (
                <div className="border-t border-line/70 p-4 text-sm">
                  <div className="max-w-xl space-y-3">
                    {b.comment && (
                      <div>
                        <div className={label}>{t('ab.guestComment')}</div>
                        <p className="rounded-lg bg-paper px-3 py-2">{b.comment}</p>
                      </div>
                    )}
                    <div>
                      <div className={label}>{t('ab.internalNote')}</div>
                      <NoteEditor
                        key={`${b.id}-${b.admin_note}`}
                        value={b.admin_note}
                        onSave={(admin_note) => patch.mutate({ id: b.id, data: { admin_note } })}
                      />
                    </div>
                  </div>
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {(q.data?.previous || q.data?.next) && (
        <div className="mt-6 flex items-center justify-center gap-3">
          <button className={iconBtn} disabled={!q.data?.previous} onClick={() => setPage(page - 1)} aria-label={t('ab.prevPage')}>
            <Icon name="left" />
          </button>
          <span className="text-sm font-semibold tabular-nums text-muted">{t('ab.page', { n: page })}</span>
          <button className={iconBtn} disabled={!q.data?.next} onClick={() => setPage(page + 1)} aria-label={t('ab.nextPage')}>
            <Icon name="right" />
          </button>
        </div>
      )}
    </div>
  )
}

function NoteEditor({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const { t } = useT()
  const [v, setV] = useState(value)
  return (
    <div className="flex gap-2">
      <input className={input} placeholder={t('ab.notePh')} value={v} onChange={(e) => setV(e.target.value)} />
      <button className={btnGhost} disabled={v === value} onClick={() => onSave(v)}>{t('common.save')}</button>
    </div>
  )
}
