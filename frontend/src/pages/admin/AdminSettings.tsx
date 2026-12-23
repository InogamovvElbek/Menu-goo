import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { api, errMsg } from '../../api'
import { useT } from '../../i18n'
import type { PublicSettings } from '../../types'
import { ErrorBox, Field, Icon, Spinner, btnDark, card } from '../../ui'

type Form = Omit<PublicSettings, 'floor_plan_image'>

export default function AdminSettings() {
  const q = useQuery({
    queryKey: ['admin-settings'],
    queryFn: async () => (await api.get<PublicSettings>('/admin/settings/')).data,
  })
  if (q.isLoading || !q.data) return <Spinner />
  return (
    <div className="max-w-2xl space-y-6">
      <SettingsForm initial={q.data} />
    </div>
  )
}

function SettingsForm({ initial }: { initial: PublicSettings }) {
  const { t } = useT()
  const qc = useQueryClient()
  const { floor_plan_image: _plan, ...rest } = initial
  void _plan
  const [f, setF] = useState<Form>({
    ...rest,
    opening_time: initial.opening_time.slice(0, 5),
    closing_time: initial.closing_time.slice(0, 5),
  })
  const [saved, setSaved] = useState(false)
  const m = useMutation({
    mutationFn: async () => {
      const { data } = await api.patch('/admin/settings/', f)
      return data as PublicSettings
    },
    onSuccess: () => {
      setSaved(true)
      void qc.invalidateQueries({ queryKey: ['settings'] })
    },
  })
  const num = (k: keyof Form) => (e: { target: { value: string } }) => {
    setSaved(false)
    setF({ ...f, [k]: Number(e.target.value) })
  }
  const txt = (k: keyof Form) => (e: { target: { value: string } }) => {
    setSaved(false)
    setF({ ...f, [k]: e.target.value })
  }

  return (
    <form
      className="space-y-6"
      onSubmit={(e: FormEvent) => {
        e.preventDefault()
        m.mutate()
      }}
    >
      <h1 className="font-display text-[28px] font-semibold leading-tight tracking-tight">{t('admin.tabSettings')}</h1>
      <section className={`${card} space-y-4 p-5`}>
        <h2 className="font-semibold">{t('as.restaurant')}</h2>
        <Field label={t('as.name')} value={f.name} onChange={txt('name')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('common.phone')} type="tel" value={f.phone} onChange={txt('phone')} />
          <Field label={t('as.address')} value={f.address} onChange={txt('address')} />
        </div>
      </section>
      <section className={`${card} space-y-4 p-5`}>
        <h2 className="font-semibold">{t('as.hours')}</h2>
        <div className="grid grid-cols-2 gap-4">
          <Field label={t('as.opening')} type="time" value={f.opening_time} onChange={txt('opening_time')} />
          <Field label={t('as.closing')} type="time" value={f.closing_time} onChange={txt('closing_time')} />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={t('as.daysAhead')} type="number" min={0} value={f.booking_days_ahead} onChange={num('booking_days_ahead')} hint={t('as.daysAheadHint')} />
          <Field label={t('as.duration')} type="number" min={30} step={30} value={f.booking_duration_minutes} onChange={num('booking_duration_minutes')} hint={t('as.durationHint')} />
          <Field label={t('as.step')} type="number" min={5} value={f.slot_step_minutes} onChange={num('slot_step_minutes')} hint={t('as.stepHint')} />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={t('as.deposit')} type="number" min={0} step={1000} value={f.deposit_amount} onChange={txt('deposit_amount')} hint={t('as.depositHint')} />
        </div>
      </section>
      <ErrorBox>{m.isError ? errMsg(m.error) : ''}</ErrorBox>
      <div className="flex items-center gap-3">
        <button className={btnDark} disabled={m.isPending}>{m.isPending ? t('common.saving') : t('common.save')}</button>
        {saved && (
          <span className="flex animate-rise items-center gap-1.5 text-sm font-semibold text-leaf-700">
            <Icon name="check" className="size-4" />
            {t('common.saved')}
          </span>
        )}
      </div>
    </form>
  )
}
