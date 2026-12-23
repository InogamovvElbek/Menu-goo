import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { api, dayParts, errMsg, fmtPrice, hhmm } from '../../api'
import { askConfirm } from '../../confirm'
import { useT } from '../../i18n'
import type { Waiter } from '../../types'
import { Empty, ErrorBox, Field, Icon, Spinner, btn, btnGhost, card, iconBtn } from '../../ui'

// 1 January 2024 was a Monday, so index 0 is Monday, the same as on the server.
const DAYS = [0, 1, 2, 3, 4, 5, 6]
const dayName = (d: number) => dayParts(`2024-01-0${d + 1}`).weekday

const EMPTY = { email: '', first_name: '', last_name: '', work_days: [] as number[], work_start: '', work_end: '', salary: '' }

export default function AdminWaiters() {
  const { t } = useT()
  const qc = useQueryClient()
  const [editing, setEditing] = useState<number | null>(null)
  const [form, setForm] = useState(EMPTY)
  const list = useQuery({
    queryKey: ['admin-waiters'],
    queryFn: async () => (await api.get<Waiter[]>('/admin/waiters/')).data,
  })

  const reset = () => {
    setEditing(null)
    setForm(EMPTY)
  }

  const save = useMutation({
    mutationFn: async () => {
      const body = { ...form, work_start: form.work_start || null, work_end: form.work_end || null, salary: form.salary || null }
      if (editing) await api.patch(`/admin/waiters/${editing}/`, body)
      else await api.post('/admin/waiters/', body)
    },
    onSuccess: () => {
      reset()
      void qc.invalidateQueries({ queryKey: ['admin-waiters'] })
    },
  })

  const remove = useMutation({
    mutationFn: async (id: number) => api.delete(`/admin/waiters/${id}/`),
    onSuccess: (_, id) => {
      if (id === editing) reset()
      void qc.invalidateQueries({ queryKey: ['admin-waiters'] })
    },
  })

  const edit = (w: Waiter) => {
    save.reset()
    setEditing(w.id)
    // the form sits above the table: bring it into view
    window.scrollTo({ top: 0, behavior: 'smooth' })
    setForm({
      email: w.email,
      first_name: w.first_name,
      last_name: w.last_name,
      work_days: w.work_days,
      work_start: w.work_start ? hhmm(w.work_start) : '',
      work_end: w.work_end ? hhmm(w.work_end) : '',
      salary: w.salary ? String(Math.round(Number(w.salary))) : '',
    })
  }

  const fullName = (w: Waiter) => `${w.first_name} ${w.last_name}`.trim() || w.email

  const set = (key: keyof typeof EMPTY) => (e: { target: { value: string } }) =>
    setForm({ ...form, [key]: e.target.value })

  const toggleDay = (d: number) =>
    setForm({ ...form, work_days: form.work_days.includes(d) ? form.work_days.filter((x) => x !== d) : [...form.work_days, d] })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    save.mutate()
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[28px] font-semibold leading-tight tracking-tight">{t('admin.tabWaiters')}</h1>
        <p className="text-sm text-muted">{t('waiter.accountsHint', { url: `${window.location.origin}/waiter` })}</p>
      </div>

      <form onSubmit={submit} className={`${card} max-w-2xl space-y-4 p-5`}>
        <h2 className="font-semibold">{t(editing ? 'waiter.editTitle' : 'waiter.addTitle')}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t('waiter.firstName')} required maxLength={50} value={form.first_name} onChange={set('first_name')} />
          <Field label={t('waiter.lastName')} required maxLength={50} value={form.last_name} onChange={set('last_name')} />
          <Field label={t('common.email')} type="email" autoComplete="off" required disabled={editing !== null} value={form.email} onChange={set('email')} />
          <Field label={t('waiter.salary')} type="number" min={0} step={1000} value={form.salary} onChange={set('salary')} />
          <Field label={t('waiter.from')} type="time" value={form.work_start} onChange={set('work_start')} />
          <Field label={t('waiter.to')} type="time" value={form.work_end} onChange={set('work_end')} />
        </div>
        <div>
          <div className="mb-2 text-[13px] font-semibold uppercase tracking-wide text-muted">{t('waiter.days')}</div>
          <div className="flex flex-wrap gap-2">
            {DAYS.map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={form.work_days.includes(d)}
                onClick={() => toggleDay(d)}
                className={`min-h-10 min-w-12 rounded-xl px-3 text-sm font-semibold ring-1 ring-line ${form.work_days.includes(d) ? 'bg-brand-600 text-white' : 'bg-paper text-ink'}`}
              >
                {dayName(d)}
              </button>
            ))}
          </div>
        </div>
        <ErrorBox>{save.isError ? errMsg(save.error) : ''}</ErrorBox>
        <div className="flex gap-2">
          <button className={btn} disabled={save.isPending}>{t(editing ? 'common.save' : 'common.add')}</button>
          {editing !== null && (
            <button type="button" className={btnGhost} onClick={reset}>{t('common.cancel')}</button>
          )}
        </div>
      </form>

      {list.isLoading ? (
        <Spinner />
      ) : !list.data?.length ? (
        <Empty icon="users">{t('waiter.noAccounts')}</Empty>
      ) : (
        <div className={`${card} overflow-x-auto`}>
          <table className="w-full text-sm">
            <thead className="bg-cream/60 text-left text-xs uppercase text-muted">
              <tr>
                <th className="px-4 py-3">{t('waiter.name')}</th>
                {DAYS.map((d) => (
                  <th key={d} className="px-2 py-3 text-center">{dayName(d)}</th>
                ))}
                <th className="px-4 py-3 text-right">{t('waiter.salary')}</th>
                <th className="px-2 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {list.data.map((w) => (
                <tr key={w.id}>
                  <td className="px-4 py-3">
                    <span className="block whitespace-nowrap font-semibold">{fullName(w)}</span>
                    <span className="text-xs text-muted">{w.email}</span>
                  </td>
                  {DAYS.map((d) => (
                    <td key={d} className="px-2 py-3 text-center tabular-nums">
                      {w.work_days.includes(d) ? (
                        <span className="inline-block rounded-lg bg-brand-50 px-2 py-1 text-xs font-semibold text-brand-900">
                          {w.work_start && w.work_end ? (
                            <>{hhmm(w.work_start)}<br />{hhmm(w.work_end)}</>
                          ) : (
                            <Icon name="check" className="size-4" />
                          )}
                        </span>
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </td>
                  ))}
                  <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums">
                    {w.salary ? fmtPrice(w.salary) : '—'}
                  </td>
                  <td className="whitespace-nowrap px-2 py-3 text-right">
                    <button type="button" className={`${btnGhost} !min-h-9 !px-3 text-sm`} onClick={() => edit(w)}>
                      {t('waiter.edit')}
                    </button>
                    <button
                      type="button"
                      className={`${iconBtn} !size-9 text-red-600 dark:text-red-400`}
                      aria-label={t('common.delete')}
                      onClick={async () => (await askConfirm({ title: t('common.deleteConfirm'), message: fullName(w), confirmLabel: t('common.delete'), tone: 'danger' })) && remove.mutate(w.id)}
                    >
                      <Icon name="trash" className="size-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ErrorBox>{remove.isError ? errMsg(remove.error) : ''}</ErrorBox>

    </div>
  )
}
