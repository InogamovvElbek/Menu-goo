import { useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { api, dayParts, fmtDay, fmtNum, fmtPrice, hhmm, localDate } from '../../api'
import { t as tr, useT } from '../../i18n'
import type { AdminBooking, Page, Revenue, RevenueDay } from '../../types'
import { Empty, Icon, Spinner, card, label } from '../../ui'

const PERIODS = [7, 30, 90]

function fmtCompact(n: number) {
  if (n >= 1e6) return `${+(n / 1e6).toFixed(n % 1e6 ? 1 : 0)} ${tr('common.million')}`
  if (n >= 1e3) return `${+(n / 1e3).toFixed(0)} ${tr('common.thousand')}`
  return String(n)
}

function niceScale(max: number) {
  if (max <= 0) return { top: 100000, ticks: [0, 50000, 100000] }
  const raw = max / 4
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag
  const top = Math.ceil(max / step) * step
  return { top, ticks: Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step) }
}

function Tile({ title, value, sub, accent }: { title: string; value: string; sub?: string; accent?: boolean }) {
  return (
    <div className={`${accent ? 'bg-gradient-to-br from-brand-500 to-[#7a2c12] text-white shadow-[0_16px_40px_-16px_var(--color-brand-500)]' : `${card}`} rounded-2xl p-4`}>
      <div className={`text-xs font-bold uppercase tracking-wide ${accent ? 'text-white/80' : 'text-muted'}`}>{title}</div>
      <div className="mt-1.5 font-display text-2xl font-semibold tabular-nums tracking-tight sm:text-[28px]">{value}</div>
      {sub && <div className={`mt-0.5 text-sm ${accent ? 'text-white/75' : 'text-muted'}`}>{sub}</div>}
    </div>
  )
}

function RevenueChart({ days }: { days: RevenueDay[] }) {
  const [hover, setHover] = useState<number | null>(null)
  const { top, ticks } = niceScale(Math.max(...days.map((d) => d.total)))
  const every = Math.max(1, Math.ceil(days.length / 7))
  const h = hover !== null ? days[hover] : null

  return (
    <div className="relative">
      <div className="flex">
        <div className="relative mr-2 h-56 w-14 shrink-0 text-right text-[11px] tabular-nums text-muted">
          {ticks.map((t) => (
            <span key={t} className="absolute right-0" style={{ bottom: `${(t / top) * 100}%`, transform: 'translateY(50%)' }}>
              {fmtCompact(t)}
            </span>
          ))}
        </div>
        <div className="relative h-56 flex-1" onMouseLeave={() => setHover(null)}>
          {ticks.map((t) => (
            <div
              key={t}
              className={`absolute inset-x-0 border-t ${t === 0 ? 'border-ink/25' : 'border-dashed border-line'}`}
              style={{ bottom: `${(t / top) * 100}%` }}
            />
          ))}
          <div className="absolute inset-0 flex gap-[2px]">
            {days.map((d, i) => (
              <button
                key={d.date}
                type="button"
                className="group relative flex h-full flex-1 items-end justify-center focus:outline-none"
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                aria-label={`${fmtDay(d.date)}: ${fmtPrice(d.total)}, ${tr('ar.visits', { n: d.count })}`}
              >
                <span className={`absolute inset-0 rounded-md transition-colors ${hover === i ? 'bg-ink/[0.04]' : ''}`} />
                {d.total > 0 && (
                  <span
                    className={`relative w-full max-w-6 rounded-t-[4px] transition-[height,background-color] duration-500 ease-out ${
                      hover === i ? 'bg-brand-700' : 'bg-brand-500'
                    }`}
                    style={{ height: `${(d.total / top) * 100}%` }}
                  />
                )}
              </button>
            ))}
          </div>
          {h && hover !== null && (
            <div
              className="pointer-events-none absolute -top-2 z-10 w-max -translate-x-1/2 -translate-y-full rounded-xl bg-ink px-3 py-2 text-xs text-paper shadow-lift"
              style={{ left: `clamp(70px, ${((hover + 0.5) / days.length) * 100}%, calc(100% - 70px))` }}
            >
              <div className="font-semibold">{fmtDay(h.date)}</div>
              <div className="mt-0.5 font-display text-base font-semibold tabular-nums">{fmtPrice(h.total)}</div>
              <div className="text-paper/70">{tr('ar.visits', { n: h.count })}</div>
            </div>
          )}
        </div>
      </div>
      <div className="ml-16 mt-2 flex gap-[2px] text-[11px] text-muted">
        {days.map((d, i) => {
          const p = dayParts(d.date)
          return (
            <span key={d.date} className="relative flex-1">
              {(i % every === 0 || i === days.length - 1) && (days.length - 1 - i >= every || i === days.length - 1) && (
                <span className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap">
                  {p.day} {p.month}
                </span>
              )}
            </span>
          )
        })}
      </div>
    </div>
  )
}

function DayDetail({ date }: { date: string }) {
  const { t } = useT()
  const q = useQuery({
    queryKey: ['admin-revenue-day', date],
    queryFn: async () =>
      (await api.get<Page<AdminBooking>>('/admin/bookings/', { params: { date, status: 'completed' } })).data.results,
  })
  if (q.isLoading) return <div className="px-4 py-3 text-sm text-muted">{t('common.loading')}</div>
  return (
    <ul className="divide-y divide-line/60 bg-paper/60 px-4 text-sm">
      {q.data?.map((b) => (
        <li key={b.id} className="flex items-center gap-3 py-2.5">
          <span className="w-12 tabular-nums text-muted">{hhmm(b.start_time)}</span>
          <span className="min-w-0 flex-1">
            <span className="font-semibold">{b.full_name}</span>
            <span className="text-muted"> · {t('ar.tableShort', { n: b.table_number })} · {t('common.guests', { n: b.guests_count })}</span>
            {b.order && <span className="ml-1.5 inline-flex items-center gap-1 text-xs text-brand-700"><Icon name="bag" className="size-3.5" />{t('ar.order')}</span>}
          </span>
          <span className="font-semibold tabular-nums">{fmtPrice(b.paid_amount ?? 0)}</span>
        </li>
      ))}
    </ul>
  )
}

export default function AdminRevenue() {
  const { t } = useT()
  const [period, setPeriod] = useState(30)
  const [open, setOpen] = useState<string | null>(null)
  const range = useMemo(() => {
    const to = new Date()
    return { date_from: localDate(new Date(to.getTime() - (period - 1) * 86400000)), date_to: localDate(to) }
  }, [period])

  const q = useQuery({
    queryKey: ['admin-revenue', range],
    queryFn: async () => (await api.get<Revenue>('/admin/revenue/', { params: range })).data,
    refetchInterval: 60000,
  })
  const r = q.data
  const report = (r?.days ?? []).filter((d) => d.count > 0).reverse()
  const best = report.reduce<RevenueDay | null>((m, d) => (!m || d.total > m.total ? d : m), null)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[28px] font-semibold leading-tight tracking-tight">{t('admin.tabRevenue')}</h1>
          <p className="text-sm text-muted">{t('ar.sub')}</p>
        </div>
        <div className="flex rounded-xl bg-surface p-1 shadow-card ring-1 ring-line/70" role="group" aria-label={t('ar.period')}>
          {PERIODS.map((n) => (
            <button
              key={n}
              aria-pressed={period === n}
              onClick={() => { setPeriod(n); setOpen(null) }}
              className={`min-h-9 rounded-lg px-3.5 text-sm font-semibold transition ${period === n ? 'bg-ink text-paper' : 'text-muted hover:text-ink'}`}
            >
              {t('ar.days', { n })}
            </button>
          ))}
        </div>
      </div>

      {q.isLoading || !r ? (
        <Spinner />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Tile accent title={t('common.today')} value={fmtPrice(r.today.total)} sub={t('ar.visits', { n: r.today.count })} />
            <Tile title={t('ar.periodTotal', { n: period })} value={fmtPrice(r.total)} sub={best ? t('ar.bestDay', { d: fmtDay(best.date) }) : undefined} />
            <Tile title={t('ar.visitsTitle')} value={fmtNum(r.count)} sub={t('ar.completedBookings')} />
            <Tile title={t('ar.avgCheck')} value={fmtPrice(r.average)} sub={t('ar.perBooking')} />
          </div>

          <section className={`${card} p-4 sm:p-5`}>
            <div className="mb-5 flex items-baseline justify-between gap-2">
              <h2 className="font-semibold">{t('ar.daily')}</h2>
              <span className="text-sm text-muted">{fmtDay(r.date_from)} — {fmtDay(r.date_to)}</span>
            </div>
            <RevenueChart days={r.days} />
          </section>

          <section>
            <h2 className={label}>{t('ar.report')}</h2>
            {report.length === 0 ? (
              <Empty icon="chart">
                {t('ar.empty')}
                <p className="mt-1 text-sm">{t('ar.emptyHint')}</p>
              </Empty>
            ) : (
              <ul className={`${card} divide-y divide-line/70 overflow-hidden`}>
                {report.map((d) => {
                  const p = dayParts(d.date)
                  const isToday = d.date === r.today.date
                  return (
                    <li key={d.date}>
                      <button
                        className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-cream"
                        aria-expanded={open === d.date}
                        onClick={() => setOpen(open === d.date ? null : d.date)}
                      >
                        <span className="flex w-11 shrink-0 flex-col items-center rounded-lg bg-paper py-1">
                          <span className="font-display text-lg font-semibold leading-none">{p.day}</span>
                          <span className="text-[11px] text-muted">{p.month}</span>
                        </span>
                        <span className="flex-1">
                          <span className="font-semibold">{fmtDay(d.date)}</span>
                          {isToday && <span className="ml-2 rounded-full bg-brand-600 px-2 py-0.5 text-[11px] font-bold text-white">{t('common.today')}</span>}
                          <span className="block text-sm text-muted">{t('ar.visits', { n: d.count })} · {t('ar.avg', { sum: fmtPrice(d.total / d.count) })}</span>
                        </span>
                        <span className="font-display text-lg font-semibold tabular-nums">{fmtPrice(d.total)}</span>
                        <Icon name={open === d.date ? 'up' : 'down'} className="size-4 text-muted" />
                      </button>
                      {open === d.date && <DayDetail date={d.date} />}
                    </li>
                  )
                })}
                <li className="flex items-center justify-between bg-ink px-4 py-3 text-paper">
                  <span className="font-semibold">{t('common.total')} · {t('ar.visits', { n: r.count })}</span>
                  <span className="font-display text-lg font-semibold tabular-nums">{fmtPrice(r.total)}</span>
                </li>
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  )
}
