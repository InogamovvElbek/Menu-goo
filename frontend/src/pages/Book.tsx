import { useQuery } from '@tanstack/react-query'
import axios from 'axios'
import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api, dayParts, errMsg, fmtDay, hhmm, localDate } from '../api'
import { FloorPlan, FloorTabs } from '../FloorPlan'
import { useT } from '../i18n'
import type { Key } from '../i18n'
import type { MyBooking, PublicSettings, TableSlot } from '../types'
import { ErrorBox, Field, Icon, PageTitle, Spinner, btn, btnGhost, card, iconBtn, input, label } from '../ui'
import type { IconName } from '../ui'

function slots(cfg: PublicSettings, date: string): string[] {
  const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
  const last = toMin(cfg.closing_time) - cfg.booking_duration_minutes
  const now = new Date()
  const isToday = date === localDate(now)
  const nowMin = now.getHours() * 60 + now.getMinutes()
  const out: string[] = []
  for (let m = toMin(cfg.opening_time); m <= last; m += cfg.slot_step_minutes) {
    if (isToday && m <= nowMin) continue
    out.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`)
  }
  return out
}

function maskPhone(raw: string): string {
  let d = raw.replace(/\D/g, '')
  if (d.startsWith('998')) d = d.slice(3)
  d = d.slice(0, 9)
  const parts = [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean)
  return '+998' + (parts.length ? ' ' + parts.join(' ') : '')
}

const STEPS: Key[] = ['book.step1', 'book.step2', 'book.step3']

function Progress({ step }: { step: number }) {
  const { t } = useT()
  return (
    <ol className="mb-7 grid grid-cols-3 gap-2" aria-label={t('book.stepOf', { n: step })}>
      {STEPS.map((name, i) => {
        const n = i + 1
        const state = n < step ? 'done' : n === step ? 'now' : 'next'
        return (
          <li key={name} aria-current={state === 'now' ? 'step' : undefined}>
            <div className={`h-1.5 rounded-full transition-colors ${state === 'next' ? 'bg-ink/10' : 'bg-brand-600'}`} />
            <div className={`mt-2 flex items-center gap-1.5 text-xs font-semibold ${state === 'next' ? 'text-muted' : 'text-ink'}`}>
              {state === 'done' ? (
                <Icon name="check" className="size-3.5 text-brand-600" />
              ) : (
                <span className="tabular-nums text-muted">{n}</span>
              )}
              {t(name)}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

function Summary({ items, onEdit }: { items: [IconName, string][]; onEdit?: () => void }) {
  const { t } = useT()
  return (
    <div className={`${card} mb-5 flex items-center gap-3 px-4 py-3`}>
      <ul className="flex flex-1 flex-wrap gap-x-4 gap-y-1.5 text-sm font-semibold">
        {items.map(([icon, text]) => (
          <li key={icon} className="flex items-center gap-1.5">
            <Icon name={icon} className="size-4 text-brand-600" />
            {text}
          </li>
        ))}
      </ul>
      {onEdit && (
        <button type="button" onClick={onEdit} className="text-sm font-semibold text-brand-700 underline-offset-4 hover:underline">
          {t('common.change')}
        </button>
      )}
    </div>
  )
}

/** /my-bookings/:id/edit — the same flow as a new booking, filled in with the guest's current choices. */
export function BookEdit() {
  const { t } = useT()
  const { id } = useParams()
  const q = useQuery({
    queryKey: ['my-booking', id],
    gcTime: 0,
    queryFn: async () => (await api.get<MyBooking>(`/bookings/${id}/`)).data,
  })
  if (q.isLoading) return <Spinner />
  if (q.isError || !q.data) return <ErrorBox>{errMsg(q.error)}</ErrorBox>
  if (!q.data.can_edit) {
    return (
      <div className="mx-auto max-w-md pt-8 text-center">
        <p className="text-muted">{t('mine.cantEdit')}</p>
        <Link to="/my-bookings" className={`${btnGhost} mt-4`}>{t('mine.title')}</Link>
      </div>
    )
  }
  return <Book editing={q.data} />
}

export default function Book({ editing }: { editing?: MyBooking } = {}) {
  const { t } = useT()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const preselect = editing?.table ?? (Number(params.get('table')) || null)

  const cfgQ = useQuery({
    queryKey: ['settings'],
    queryFn: async () => (await api.get<PublicSettings>('/settings/public/')).data,
  })
  const cfg = cfgQ.data

  const today = useMemo(() => new Date(), [])
  const [step, setStep] = useState(1)
  const [date, setDate] = useState(editing?.booking_date ?? localDate(today))
  const [time, setTime] = useState(editing ? hhmm(editing.start_time) : '')
  const [guests, setGuests] = useState(editing?.guests_count ?? 2)
  const [tableId, setTableId] = useState<number | null>(preselect)
  const [form, setForm] = useState({
    full_name: editing?.full_name ?? '',
    phone_number: editing ? maskPhone(editing.phone_number) : '+998',
    telegram_username: editing?.telegram_username ?? '',
    comment: editing?.comment ?? '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const timeOptions = useMemo(() => (cfg ? slots(cfg, date) : []), [cfg, date])

  const tablesQ = useQuery({
    queryKey: ['tables', date, time, guests, editing?.id],
    enabled: step >= 2 && Boolean(time),
    // while editing, the guest's own booking must not make its table look taken
    queryFn: async () =>
      (await api.get<TableSlot[]>('/tables/', { params: { date, time, guests, exclude: editing?.id } })).data,
  })
  const tables = tablesQ.data ?? []
  const selected = tables.find((tb) => tb.id === tableId)
  const floors = [...new Set(tables.map((tb) => tb.floor))].sort((a, b) => a - b)
  // the floor the guest is looking at: their pick, else the selected table's floor, else the lowest one
  const [floorPick, setFloorPick] = useState<number | null>(null)
  const floor = floorPick ?? selected?.floor ?? floors[0] ?? 1

  if (!cfg) return <Spinner />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    setErrors({})
    try {
      const fresh = (await tablesQ.refetch()).data ?? []
      const fresh_ = fresh.find((x) => x.id === tableId)
      if (!fresh_ || fresh_.is_booked) {
        setError(t('book.taken'))
        setTableId(null)
        setStep(2)
        return
      }
      const body = { ...form, guests_count: guests, booking_date: date, start_time: time, table: tableId }
      if (editing) {
        await api.patch<MyBooking>(`/bookings/${editing.id}/`, body)
        navigate('/my-bookings', { replace: true })
      } else {
        const { data } = await api.post<MyBooking>('/bookings/', body)
        navigate(`/book/success/${data.id}`, { replace: true })
      }
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 409) {
        setError(errMsg(err))
        setTableId(null)
        setStep(2)
        void tablesQ.refetch()
      } else if (axios.isAxiosError(err) && err.response?.status === 400 && typeof err.response.data === 'object') {
        const next: Record<string, string> = {}
        const extra: string[] = []
        for (const [k, v] of Object.entries(err.response.data as Record<string, unknown>)) {
          const msg = Array.isArray(v) ? v.join(' ') : String(v)
          if (k in form) next[k] = msg
          else extra.push(msg)
        }
        setErrors(next)
        setError(extra.join('\n'))
      } else {
        setError(errMsg(err))
      }
    } finally {
      setBusy(false)
    }
  }

  const days = Array.from({ length: cfg.booking_days_ahead + 1 }, (_, i) => localDate(new Date(today.getTime() + i * 86400000)))
  const when: [IconName, string][] = [
    ['calendar', fmtDay(date)],
    ['clock', time],
    ['users', t('common.guests', { n: guests })],
  ]

  return (
    <div className="mx-auto max-w-2xl animate-rise">
      <PageTitle eyebrow={cfg.name} title={editing ? t('mine.editTitle') : t('common.bookTable')} />
      <Progress step={step} />

      {step === 1 && (
        <div className="space-y-7">
          <section>
            <h2 className={label}>{t('common.date')}</h2>
            <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
              {days.map((d, i) => {
                const p = dayParts(d)
                const on = d === date
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      setDate(d)
                      setTime('')
                    }}
                    className={`flex w-[68px] shrink-0 flex-col items-center rounded-2xl border py-2.5 transition ${
                      on ? 'border-brand-500 bg-gradient-to-b from-brand-500 to-brand-600 text-white shadow-[0_12px_28px_-12px_var(--color-brand-500)]' : 'border-ink/10 bg-ink/[0.04] hover:border-ink/25'
                    }`}
                  >
                    <span className={`text-[11px] font-bold uppercase tracking-wide ${on ? 'text-white/80' : 'text-muted'}`}>
                      {i === 0 ? t('common.today') : i === 1 ? t('common.tomorrow') : p.weekday}
                    </span>
                    <span className="font-display text-2xl font-semibold leading-tight">{p.day}</span>
                    <span className={`text-xs ${on ? 'text-white/75' : 'text-muted'}`}>{p.month}</span>
                  </button>
                )
              })}
            </div>
          </section>

          <section>
            <h2 className={label}>{t('common.time')}</h2>
            {timeOptions.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-ink/10 px-4 py-6 text-center text-sm text-muted">
                {t('book.noSlots')}
              </p>
            ) : (
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                {timeOptions.map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={t === time}
                    onClick={() => setTime(t)}
                    className={`min-h-11 rounded-xl border text-sm font-semibold tabular-nums transition ${
                      t === time
                        ? 'border-brand-500 bg-gradient-to-b from-brand-500 to-brand-600 text-white shadow-[0_10px_24px_-10px_var(--color-brand-500)]'
                        : 'border-ink/10 bg-ink/[0.04] hover:border-brand-500/60 hover:text-brand-600'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            )}
          </section>

          <section>
            <h2 className={label}>{t('book.guests')}</h2>
            <div className={`${card} flex items-center justify-between p-2 pl-4`}>
              <span className="flex items-center gap-2 font-semibold">
                <Icon name="users" className="size-5 text-brand-600" />
                {t('common.guests', { n: guests })}
              </span>
              <div className="flex items-center gap-2">
                <button type="button" className={iconBtn} disabled={guests <= 1} onClick={() => setGuests(guests - 1)} aria-label={t('book.decrease')}>
                  <Icon name="minus" />
                </button>
                <button type="button" className={iconBtn} disabled={guests >= 20} onClick={() => setGuests(guests + 1)} aria-label={t('book.increase')}>
                  <Icon name="plus" />
                </button>
              </div>
            </div>
          </section>

          <button className={`${btn} w-full min-h-12`} disabled={!time || !date} onClick={() => setStep(2)}>
            {t('book.chooseTable')}
            <Icon name="right" className="size-4" />
          </button>
        </div>
      )}

      {step === 2 && (
        <div>
          <Summary items={when} onEdit={() => setStep(1)} />
          {tablesQ.isLoading ? (
            <Spinner />
          ) : (
            <>
              {floors.length > 1 && <FloorTabs floors={floors} value={floor} onChange={setFloorPick} />}
              <FloorPlan tables={tables.filter((tb) => tb.floor === floor)} selectedId={tableId} image={cfg.floor_plan_image} floor={floor} onPick={setTableId} />
            </>
          )}
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs font-medium text-muted">
            <span className="flex items-center gap-1.5"><i className="size-3 rounded-full bg-surface ring-2 ring-leaf-500" />{t('book.free')}</span>
            <span className="flex items-center gap-1.5"><i className="size-3 rounded-full bg-red-50 dark:bg-red-500/15 ring-2 ring-red-300 dark:ring-red-500/50" />{t('book.booked')}</span>
            <span className="flex items-center gap-1.5"><i className="size-3 rounded-full bg-cream outline-2 outline-dashed outline-ink/20" />{t('book.tooSmall')}</span>
            <span className="flex items-center gap-1.5"><i className="size-3 rounded-full bg-brand-600 ring-2 ring-brand-200" />{t('book.selected')}</span>
          </div>
          {selected && (
            <div className="mt-4 flex animate-rise items-center gap-3 rounded-2xl bg-brand-500/10 p-4 ring-1 ring-brand-500/30">
              <span className="grid size-11 place-items-center rounded-xl bg-brand-600 font-display text-lg font-semibold text-white">
                {selected.number}
              </span>
              <div className="text-sm">
                <div className="font-semibold">{t('common.table', { n: selected.number })}</div>
                <div className="text-muted">{t('common.seats', { n: selected.seats })} · {t('floor.n', { n: selected.floor })}{selected.zone ? ` · ${selected.zone}` : ''}</div>
              </div>
            </div>
          )}
          <ErrorBox>{error}</ErrorBox>
          <div className="mt-5 flex gap-2">
            <button className={iconBtn} onClick={() => setStep(1)} aria-label={t('common.back')}>
              <Icon name="left" />
            </button>
            <button className={`${btn} flex-1`} disabled={!selected || selected.is_booked} onClick={() => setStep(3)}>
              {t('book.continue')}
              <Icon name="right" className="size-4" />
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <form onSubmit={submit} className="space-y-4">
          <Summary items={[...when, ['table', t('common.table', { n: selected?.number ?? '' })]]} />
          <Field
            label={t('book.fullName')}
            autoComplete="name"
            required
            minLength={2}
            maxLength={100}
            value={form.full_name}
            error={errors.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
          />
          <Field
            label={t('common.phone')}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            required
            value={form.phone_number}
            error={errors.phone_number}
            hint={t('book.phoneHint')}
            onChange={(e) => setForm({ ...form, phone_number: maskPhone(e.target.value) })}
          />
          <Field
            label={t('book.telegram')}
            placeholder="@username"
            required
            minLength={5}
            maxLength={33}
            value={form.telegram_username}
            error={errors.telegram_username}
            onChange={(e) => setForm({ ...form, telegram_username: e.target.value })}
          />
          <label className="block">
            <span className={label}>{t('common.comment')} <span className="normal-case tracking-normal">{t('common.optional')}</span></span>
            <textarea
              className={`${input} resize-none`}
              maxLength={300}
              rows={3}
              placeholder={t('book.commentPh')}
              value={form.comment}
              onChange={(e) => setForm({ ...form, comment: e.target.value })}
            />
            {errors.comment && <span className="mt-1.5 block text-sm text-red-600 dark:text-red-400">{errors.comment}</span>}
          </label>
          {editing && <p className="rounded-xl bg-ink/5 px-3.5 py-2.5 text-sm text-muted">{t('mine.reconfirmNote')}</p>}
          <ErrorBox>{error}</ErrorBox>
          <div className="flex gap-2 pt-1">
            <button type="button" className={iconBtn} onClick={() => setStep(2)} aria-label={t('common.back')}>
              <Icon name="left" />
            </button>
            <button className={`${btn} flex-1`} disabled={busy}>
              {busy ? t('common.sending') : editing ? t('mine.saveChanges') : t('book.submit')}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
