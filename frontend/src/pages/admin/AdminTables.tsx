import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import type { FormEvent, PointerEvent } from 'react'
import { api, errMsg } from '../../api'
import { FloorTabs, Room, TableArt, tableBox } from '../../FloorPlan'
import { useT } from '../../i18n'
import { askConfirm } from '../../confirm'
import type { Key } from '../../i18n'
import type { AdminTable, Page, PublicSettings, Shape } from '../../types'
import { ErrorBox, Icon, Spinner, btnDark, card, iconBtn, input } from '../../ui'

export default function AdminTables() {
  const { t } = useT()
  const qc = useQueryClient()
  const plan = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<{ id: number; x: number; y: number } | null>(null)
  const [form, setForm] = useState({ number: '', seats: '4', zone: 'Hall', shape: 'square' as Shape })
  const [floor, setFloor] = useState(1)
  // floors opened with "Add floor" that have no tables yet
  const [extraFloors, setExtraFloors] = useState<number[]>([])

  const tables = useQuery({
    queryKey: ['admin-tables'],
    queryFn: async () => (await api.get<Page<AdminTable>>('/admin/tables/', { params: { page: 1 } })).data.results,
  })
  // table numbers are unique across the whole restaurant, so suggest the next free one
  const nextNumber = Math.max(0, ...(tables.data ?? []).map((tb) => tb.number)) + 1
  const cfg = useQuery({
    queryKey: ['settings'],
    queryFn: async () => (await api.get<PublicSettings>('/settings/public/')).data,
  })
  const m = useMutation({
    mutationFn: async (fn: () => Promise<unknown>) => fn(),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-tables'] }),
  })

  const move = (e: PointerEvent) => {
    if (!drag || !plan.current) return
    // positions are % of the floor inside the walls, so measure the padding box, not the border box
    const el = plan.current
    const r = el.getBoundingClientRect()
    const clamp = (n: number) => Math.min(97, Math.max(3, n))
    setDrag({
      id: drag.id,
      x: clamp(((e.clientX - r.left - el.clientLeft) / el.clientWidth) * 100),
      y: clamp(((e.clientY - r.top - el.clientTop) / el.clientHeight) * 100),
    })
  }
  const drop = () => {
    if (!drag) return
    const { id, x, y } = drag
    setDrag(null)
    m.mutate(async () => {
      await api.patch(`/admin/tables/${id}/`, { pos_x: Math.round(x * 10) / 10, pos_y: Math.round(y * 10) / 10 })
    })
  }

  const add = (e: FormEvent) => {
    e.preventDefault()
    m.mutate(async () => {
      await api.post('/admin/tables/', {
        number: Number(form.number) || nextNumber, seats: Number(form.seats), zone: form.zone, shape: form.shape,
        floor, pos_x: 50, pos_y: 50,
      })
      setForm({ ...form, number: '' })
    })
  }

  if (tables.isLoading) return <Spinner />

  const SHAPES: [Shape, Key][] = [['round', 'at.round'], ['square', 'at.square'], ['rectangle', 'at.rect']]
  // `?? 1`: data cached before tables had floors must still land on floor 1
  const floorOf = (tb: AdminTable) => tb.floor ?? 1
  const floors = [...new Set([1, ...(tables.data ?? []).map(floorOf), ...extraFloors])].sort((a, b) => a - b)
  const onFloor = (tables.data ?? []).filter((tb) => floorOf(tb) === floor)
  const addFloor = () => {
    const next = Math.max(...floors) + 1
    setExtraFloors([...extraFloors, next])
    setFloor(next)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[28px] font-semibold leading-tight tracking-tight">{t('admin.tabTables')}</h1>
        <p className="text-sm text-muted">{t('at.sub')}</p>
      </div>
      <ErrorBox>{m.isError ? errMsg(m.error) : ''}</ErrorBox>
      <div>
      <FloorTabs floors={floors} value={floor} onChange={setFloor} onAdd={addFloor} />
      <Room image={cfg.data?.floor_plan_image ?? null} floor={floor} roomRef={plan} onPointerMove={move} onPointerUp={drop} onPointerLeave={drop} className="touch-none">
        {onFloor.map((tb) => {
          const dragging = drag?.id === tb.id
          const pos = dragging ? drag : { x: tb.pos_x, y: tb.pos_y }
          const label = [t('common.table', { n: tb.number }), t('common.seats', { n: tb.seats }), tb.zone].filter(Boolean).join(', ')
          return (
            <div
              key={tb.id}
              title={label}
              aria-label={label}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId)
                setDrag({ id: tb.id, x: tb.pos_x, y: tb.pos_y })
              }}
              style={tableBox(tb, pos.x, pos.y)}
              className={`group absolute -translate-x-1/2 -translate-y-1/2 select-none transition-[scale,opacity] ${
                dragging ? 'z-10 scale-110 cursor-grabbing' : 'cursor-grab hover:z-10 hover:scale-105'
              } ${tb.is_active || dragging ? '' : 'opacity-50'}`}
            >
              <TableArt tb={tb} state={dragging ? 'selected' : tb.is_active ? 'free' : 'small'} caption={t('common.seats', { n: tb.seats })} />
            </div>
          )
        })}
      </Room>
      </div>

      <section>
        <h2 className="mb-3 text-lg font-semibold">{t('at.new')} · {t('floor.n', { n: floor })}</h2>
        <form onSubmit={add} className={`${card} grid grid-cols-2 gap-2 p-3 sm:grid-cols-[0.7fr_0.7fr_1fr_1fr_auto]`}>
          <input aria-label={t('at.number')} className={input} type="number" min={1} placeholder={`${t('at.numberPh')}: ${nextNumber}`} value={form.number} onChange={(e) => setForm({ ...form, number: e.target.value })} />
          <input aria-label={t('at.seats')} className={input} type="number" min={1} required placeholder={t('at.seatsPh')} value={form.seats} onChange={(e) => setForm({ ...form, seats: e.target.value })} />
          <input aria-label={t('at.zone')} className={input} placeholder={t('at.zone')} value={form.zone} onChange={(e) => setForm({ ...form, zone: e.target.value })} />
          <select aria-label={t('at.shape')} className={input} value={form.shape} onChange={(e) => setForm({ ...form, shape: e.target.value as Shape })}>
            {SHAPES.map(([v, n]) => <option key={v} value={v}>{t(n)}</option>)}
          </select>
          <button className={`${btnDark} col-span-2 sm:col-span-1`}><Icon name="plus" className="size-4" />{t('common.add')}</button>
        </form>
      </section>

      {onFloor.length > 0 && (
      <ul className={`${card} divide-y divide-line/70 overflow-hidden`}>
        {onFloor.map((tb) => (
          <li key={tb.id} className="flex items-center gap-3 px-3 py-2.5">
            <span className={`grid size-10 place-items-center rounded-xl font-display text-lg font-semibold ${tb.is_active ? 'bg-ink text-paper' : 'bg-paper text-muted'}`}>
              {tb.number}
            </span>
            <div className="flex-1 text-sm">
              <div className={`font-semibold ${tb.is_active ? '' : 'text-muted'}`}>{tb.zone || t('at.noZone')}</div>
              <div className="text-muted">{t('common.seats', { n: tb.seats })} · {t(SHAPES.find(([v]) => v === tb.shape)?.[1] ?? 'at.square')}</div>
            </div>
            <select
              aria-label={t('floor.n', { n: floorOf(tb) })}
              className={`${input} !min-h-9 !w-auto py-1 text-sm`}
              value={floorOf(tb)}
              onChange={(e) => m.mutate(() => api.patch(`/admin/tables/${tb.id}/`, { floor: Number(e.target.value) }))}
            >
              {[...new Set([...floors, Math.max(...floors) + 1])].map((f) => (
                <option key={f} value={f}>{t('floor.n', { n: f })}</option>
              ))}
            </select>
            <button
              className={`${iconBtn} !size-9`}
              aria-label={tb.is_active ? t('at.disable') : t('at.enable')}
              title={tb.is_active ? t('at.disable') : t('at.enable')}
              onClick={() => m.mutate(() => api.patch(`/admin/tables/${tb.id}/`, { is_active: !tb.is_active }))}
            >
              <Icon name={tb.is_active ? 'eye' : 'eyeOff'} className="size-4" />
            </button>
            <button className={`${iconBtn} !size-9 text-red-600 dark:text-red-400`} aria-label={t('common.delete')} onClick={async () => (await askConfirm({ title: t('common.deleteConfirm'), message: t('floor.n', { n: tb.floor ?? 1 }) + ' · #' + tb.number, confirmLabel: t('common.delete'), tone: 'danger' })) && m.mutate(() => api.delete(`/admin/tables/${tb.id}/`))}>
              <Icon name="trash" className="size-4" />
            </button>
          </li>
        ))}
      </ul>
      )}
    </div>
  )
}
