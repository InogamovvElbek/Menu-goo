import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { api, dayParts, errMsg, fmtDay, fmtPrice, hhmm } from '../api'
import { askConfirm } from '../confirm'
import { useT } from '../i18n'
import type { MyBooking, Page, PublicSettings } from '../types'
import { Empty, ErrorBox, Icon, PageTitle, Spinner, StatusBadge, btn, btnGhost, card } from '../ui'

const myBookings = () => ({
  queryKey: ['my-bookings'],
  queryFn: async () => (await api.get<Page<MyBooking>>('/bookings/mine/')).data.results,
})

export function BookSuccess() {
  const { t } = useT()
  const { id } = useParams()
  const q = useQuery(myBookings())
  const cfg = useQuery({
    queryKey: ['settings'],
    queryFn: async () => (await api.get<PublicSettings>('/settings/public/')).data,
  })
  if (q.isLoading) return <Spinner />
  const b = q.data?.find((x) => String(x.id) === id)
  return (
    <div className="mx-auto max-w-md animate-rise pt-4 text-center sm:pt-10">
      <span className="mx-auto mb-5 grid size-16 place-items-center rounded-full bg-leaf-500/15 text-leaf-700 ring-8 ring-leaf-500/10 shadow-[0_0_40px_rgb(63_174_107/0.35)]">
        <Icon name="check" className="size-8" strokeWidth={2.4} />
      </span>
      <h1 className="font-display text-3xl font-semibold tracking-tight">{t('success.title')}</h1>
      <p className="mx-auto mt-2 max-w-xs text-muted">{t('success.lead')}</p>
      {b && (
        <div className={`${card} relative mt-7 overflow-hidden text-left`}>
          <div className="flex items-center justify-between border-b border-dashed border-line px-5 py-4">
            <span className="text-xs font-bold uppercase tracking-[0.14em] text-muted">{t('success.booking')}</span>
            <span className="font-display text-xl font-semibold">№ {b.id}</span>
          </div>
          <dl className="grid grid-cols-2 gap-4 px-5 py-4 text-sm">
            <div>
              <dt className="text-muted">{t('common.date')}</dt>
              <dd className="font-semibold">{fmtDay(b.booking_date)}</dd>
            </div>
            <div>
              <dt className="text-muted">{t('common.time')}</dt>
              <dd className="font-semibold tabular-nums">{hhmm(b.start_time)}–{hhmm(b.end_time)}</dd>
            </div>
            <div>
              <dt className="text-muted">{t('common.tableWord')}</dt>
              <dd className="font-semibold">№ {b.table_number}</dd>
            </div>
            <div>
              <dt className="text-muted">{t('common.guestsWord')}</dt>
              <dd className="font-semibold">{t('common.guests', { n: b.guests_count })}</dd>
            </div>
          </dl>
        </div>
      )}
      <div className="mt-6 flex flex-col gap-2">
        <Link to="/my-bookings" className={btn}>{t('mine.title')}</Link>
        {cfg.data?.phone && (
          <a className={btnGhost} href={`tel:${cfg.data.phone}`}>
            <Icon name="phone" className="size-4" />
            {cfg.data.phone}
          </a>
        )}
      </div>
    </div>
  )
}

export function MyBookings() {
  const { t } = useT()
  const qc = useQueryClient()
  const q = useQuery(myBookings())
  const cfg = useQuery({
    queryKey: ['settings'],
    queryFn: async () => (await api.get<PublicSettings>('/settings/public/')).data,
  })
  const depositAmount = Number(cfg.data?.deposit_amount ?? 0)
  const cancel = useMutation({
    mutationFn: async (id: number) => (await api.post<MyBooking>(`/bookings/${id}/cancel/`)).data,
    onSettled: () => void qc.invalidateQueries({ queryKey: ['my-bookings'] }),
  })
  const askCancel = async (b: MyBooking) => {
    const ok = await askConfirm({
      title: t('mine.cancelTitle', { n: b.id }),
      message: b.deposit_paid !== null ? t('mine.cancelDepositMsg', { sum: fmtPrice(b.deposit_paid) }) : t('mine.cancelMsg'),
      confirmLabel: t('mine.cancelYes'),
      tone: 'danger',
    })
    if (ok) cancel.mutate(b.id)
  }
  if (q.isLoading) return <Spinner />
  return (
    <div className="mx-auto max-w-3xl animate-rise">
      <PageTitle title={t('mine.title')} sub={t('mine.sub')} />
      {q.data?.length === 0 && (
        <Empty icon="calendar">
          <p>{t('mine.empty')}</p>
          <Link to="/book" className={`${btn} mt-4`}>{t('common.bookTable')}</Link>
        </Empty>
      )}
      {cancel.isError && <ErrorBox>{errMsg(cancel.error)}</ErrorBox>}
      <ul className="space-y-3">
        {q.data?.map((b) => {
          const d = dayParts(b.booking_date)
          const faded = b.status === 'cancelled' || b.status === 'completed' || b.status === 'no_show'
          return (
            <li key={b.id} className={`${card} flex gap-4 p-4 ${faded ? 'opacity-70' : ''}`}>
              <div className="flex w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-ink/5 py-2 ring-1 ring-ink/10">
                <span className="text-[11px] font-bold uppercase text-muted">{d.weekday}</span>
                <span className="font-display text-2xl font-semibold leading-none">{d.day}</span>
                <span className="text-xs text-muted">{d.month}</span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">{t('mine.bookingNo', { n: b.id })}</span>
                  <StatusBadge status={b.status} />
                </div>
                <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted">
                  <span className="flex items-center gap-1"><Icon name="clock" className="size-4" />{hhmm(b.start_time)}</span>
                  <span className="flex items-center gap-1"><Icon name="table" className="size-4" />{t('common.table', { n: b.table_number })}</span>
                  <span className="flex items-center gap-1"><Icon name="users" className="size-4" />{t('common.guests', { n: b.guests_count })}</span>
                </div>
                {b.status === 'pending' && (
                  <p className="mt-3 flex items-start gap-1.5 rounded-lg bg-ink/5 px-3 py-2 text-xs text-muted">
                    <Icon name={b.deposit_paid === null && depositAmount > 0 ? 'phone' : 'clock'} className="size-4 shrink-0" />
                    {b.deposit_paid === null && depositAmount > 0
                      ? t('mine.depositNote', { sum: fmtPrice(depositAmount) })
                      : t('mine.pendingNote')}
                  </p>
                )}
                {b.deposit_paid !== null && (
                  <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-leaf-700">
                    <Icon name="check" className="size-4" />
                    {t('mine.depositPaid', { sum: fmtPrice(b.deposit_paid) })}
                  </p>
                )}
                {b.can_edit && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Link to={`/my-bookings/${b.id}/edit`} className={`${btnGhost} !min-h-10 text-sm`}>
                      <Icon name="edit" className="size-4" />
                      {t('mine.edit')}
                    </Link>
                    <button
                      type="button"
                      disabled={cancel.isPending}
                      onClick={() => void askCancel(b)}
                      className={`${btnGhost} !min-h-10 text-sm !text-red-600 dark:!text-red-400`}
                    >
                      <Icon name="x" className="size-4" />
                      {t('mine.cancel')}
                    </button>
                  </div>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
