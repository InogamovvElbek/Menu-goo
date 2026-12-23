import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { api, errMsg } from '../../api'
import { LANGS, t as tr, useT } from '../../i18n'
import { askConfirm } from '../../confirm'
import type { Key } from '../../i18n'
import type { AdminCategory, AdminDish, Page, Translations } from '../../types'
import { DishImage, ErrorBox, Icon, Spinner, btn, btnDark, btnGhost, card, iconBtn, input } from '../../ui'

export default function AdminMenu() {
  const { t, lang } = useT()
  const qc = useQueryClient()
  const [editing, setEditing] = useState<string | null>(null)
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['admin-cats'] })
    void qc.invalidateQueries({ queryKey: ['admin-dishes'] })
    void qc.invalidateQueries({ queryKey: ['menu'] })
  }
  const cats = useQuery({
    queryKey: ['admin-cats'],
    queryFn: async () => (await api.get<Page<AdminCategory>>('/admin/categories/')).data.results,
  })
  const dishes = useQuery({
    queryKey: ['admin-dishes'],
    queryFn: async () => (await api.get<Page<AdminDish>>('/admin/dishes/', { params: { page: 1 } })).data.results,
  })

  const m = useMutation({
    mutationFn: async (fn: () => Promise<unknown>) => fn(),
    onSuccess: refresh,
  })
  const run = (fn: () => Promise<unknown>) => m.mutate(fn)

  const [catName, setCatName] = useState('')
  const [dish, setDish] = useState({ category: 0, name: '', price: '', weight: '' })

  const addCat = (e: FormEvent) => {
    e.preventDefault()
    run(() => api.post('/admin/categories/', { name: catName, order: (cats.data?.length ?? 0) }))
    setCatName('')
  }
  const addDish = (e: FormEvent) => {
    e.preventDefault()
    const category = dish.category || cats.data?.[0]?.id
    run(() => api.post('/admin/dishes/', { ...dish, category }))
    setDish({ ...dish, name: '', price: '', weight: '' })
  }

  if (cats.isLoading || dishes.isLoading) return <Spinner />

  const loc = (x: { name: string; translations: Translations }, field: 'name' | 'weight' = 'name') =>
    x.translations?.[lang]?.[field] || (field === 'name' ? x.name : (x as AdminDish).weight)
  const catName_ = (id: number) => {
    const c = cats.data?.find((x) => x.id === id)
    return c ? loc(c) : ''
  }
  const globe = (id: string) => (
    <button
      className={`${iconBtn} !size-9 ${editing === id ? '!border-brand-500/50 !bg-brand-500/15 text-brand-600' : ''}`}
      aria-label={t('am.translations')}
      title={t('am.translations')}
      aria-expanded={editing === id}
      onClick={() => setEditing(editing === id ? null : id)}
    >
      <Icon name="globe" className="size-4" />
    </button>
  )

  return (
    <div className="space-y-8">
      <h1 className="font-display text-[28px] font-semibold leading-tight tracking-tight">{t('admin.tabMenu')}</h1>
      <ErrorBox>{m.isError ? errMsg(m.error) : ''}</ErrorBox>

      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-lg font-semibold">{t('am.categories')}</h2>
          <span className="text-sm text-muted">{t('common.items', { n: cats.data?.length ?? 0 })}</span>
        </div>
        <form onSubmit={addCat} className="mb-3 flex gap-2">
          <input className={input} placeholder={t('am.newCatPh')} required value={catName} onChange={(e) => setCatName(e.target.value)} />
          <button className={btnDark}><Icon name="plus" className="size-4" />{t('common.add')}</button>
        </form>
        <ul className={`${card} divide-y divide-line/70 overflow-hidden`}>
          {cats.data?.map((c, i, all) => (
            <li key={c.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
              <span className="w-6 text-center text-sm font-semibold tabular-nums text-muted">{i + 1}</span>
              <span className={`flex-1 font-semibold ${c.is_active ? '' : 'text-muted line-through'}`}>{loc(c)}</span>
              {!c.is_active && <span className="hidden rounded-full bg-paper px-2 py-0.5 text-xs font-semibold text-muted sm:inline">{t('am.hidden')}</span>}
              <button className={`${iconBtn} !size-9`} aria-label={t('common.up')} disabled={i === 0} onClick={() => run(async () => {
                await api.patch(`/admin/categories/${c.id}/`, { order: all[i - 1].order })
                await api.patch(`/admin/categories/${all[i - 1].id}/`, { order: c.order })
              })}><Icon name="up" className="size-4" /></button>
              <button className={`${iconBtn} !size-9`} aria-label={t('common.down')} disabled={i === all.length - 1} onClick={() => run(async () => {
                await api.patch(`/admin/categories/${c.id}/`, { order: all[i + 1].order })
                await api.patch(`/admin/categories/${all[i + 1].id}/`, { order: c.order })
              })}><Icon name="down" className="size-4" /></button>
              <button
                className={`${iconBtn} !size-9`}
                aria-label={c.is_active ? t('am.hide') : t('am.show')}
                title={c.is_active ? t('am.hide') : t('am.show')}
                onClick={() => run(() => api.patch(`/admin/categories/${c.id}/`, { is_active: !c.is_active }))}
              >
                <Icon name={c.is_active ? 'eye' : 'eyeOff'} className="size-4" />
              </button>
              {globe(`c${c.id}`)}
              <button className={`${iconBtn} !size-9 text-red-600 dark:text-red-400`} aria-label={t('common.delete')} onClick={async () => (await askConfirm({ title: t('am.deleteCatConfirm'), confirmLabel: t('common.delete'), tone: 'danger' })) && run(() => api.delete(`/admin/categories/${c.id}/`))}>
                <Icon name="trash" className="size-4" />
              </button>
              {editing === `c${c.id}` && (
                <TranslationEditor
                  fields={['name']}
                  base={{ name: c.name }}
                  value={c.translations}
                  onCancel={() => setEditing(null)}
                  onSave={(translations) => {
                    setEditing(null)
                    run(() => api.patch(`/admin/categories/${c.id}/`, { translations }))
                  }}
                />
              )}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-lg font-semibold">{t('am.dishes')}</h2>
          <span className="text-sm text-muted">{t('common.items', { n: dishes.data?.length ?? 0 })}</span>
        </div>
        <form onSubmit={addDish} className={`${card} mb-3 grid gap-2 p-3 sm:grid-cols-[1fr_1.4fr_1fr_0.8fr_auto]`}>
          <select aria-label={t('am.category')} className={input} value={dish.category || cats.data?.[0]?.id || ''} onChange={(e) => setDish({ ...dish, category: Number(e.target.value) })}>
            {cats.data?.map((c) => <option key={c.id} value={c.id}>{loc(c)}</option>)}
          </select>
          <input className={input} placeholder={t('am.dishName')} required value={dish.name} onChange={(e) => setDish({ ...dish, name: e.target.value })} />
          <input className={input} placeholder={t('am.pricePh', { cur: t('common.currency') })} type="number" min={0} required value={dish.price} onChange={(e) => setDish({ ...dish, price: e.target.value })} />
          <input className={input} placeholder={t('am.weightPh')} value={dish.weight} onChange={(e) => setDish({ ...dish, weight: e.target.value })} />
          <button className={btnDark} disabled={!cats.data?.length}><Icon name="plus" className="size-4" />{t('common.add')}</button>
        </form>
        <ul className={`${card} divide-y divide-line/70 overflow-hidden`}>
          {dishes.data?.map((d) => (
            <li key={d.id} className={`flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5 ${d.is_available ? '' : 'bg-paper/60'}`}>
              <ImagePicker
                dish={d}
                onPick={(file) => {
                  const fd = new FormData()
                  fd.append('image', file)
                  run(() => api.patch(`/admin/dishes/${d.id}/`, fd))
                }}
                onClear={() => run(() => api.patch(`/admin/dishes/${d.id}/`, { image: null }))}
              />
              <div className="min-w-36 flex-1">
                <div className={`font-semibold ${d.is_available ? '' : 'text-muted'}`}>{loc(d)}</div>
                <div className="text-xs text-muted">{catName_(d.category)}{d.weight && ` · ${loc(d, 'weight')}`}</div>
              </div>
              <PriceEditor key={`${d.id}-${d.price}`} value={d.price} onSave={(price) => run(() => api.patch(`/admin/dishes/${d.id}/`, { price }))} />
              <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
                <input
                  type="checkbox"
                  className="peer sr-only"
                  checked={d.is_available}
                  onChange={() => run(() => api.patch(`/admin/dishes/${d.id}/`, { is_available: !d.is_available }))}
                />
                <span className="relative h-6 w-10 rounded-full bg-ink/15 transition peer-checked:bg-leaf-500 peer-focus-visible:ring-4 peer-focus-visible:ring-brand-500/30 after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-4" />
                <span className="w-16 text-muted">{d.is_available ? t('am.available') : t('am.unavailable')}</span>
              </label>
              {globe(`d${d.id}`)}
              <button className={`${iconBtn} !size-9 text-red-600 dark:text-red-400`} aria-label={t('common.delete')} onClick={async () => (await askConfirm({ title: t('common.deleteConfirm'), message: d.name, confirmLabel: t('common.delete'), tone: 'danger' })) && run(() => api.delete(`/admin/dishes/${d.id}/`))}>
                <Icon name="trash" className="size-4" />
              </button>
              {editing === `d${d.id}` && (
                <TranslationEditor
                  fields={['name', 'description', 'weight']}
                  base={{ name: d.name, description: d.description, weight: d.weight }}
                  value={d.translations}
                  onCancel={() => setEditing(null)}
                  onSave={(translations) => {
                    setEditing(null)
                    run(() => api.patch(`/admin/dishes/${d.id}/`, { translations }))
                  }}
                />
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

function ImagePicker({ dish, onPick, onClear }: { dish: AdminDish; onPick: (f: File) => void; onClear: () => void }) {
  return (
    <div className="relative shrink-0">
      <label
        className="group relative block size-14 cursor-pointer overflow-hidden rounded-xl ring-1 ring-line"
        title={dish.image ? tr('am.replaceImage') : tr('am.uploadImage')}
      >
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) onPick(f)
            e.target.value = ''
          }}
        />
        {dish.image ? (
          <DishImage src={dish.image} name={dish.name} seed={dish.id} className="size-full" />
        ) : (
          <span className="grid size-full place-items-center border-2 border-dashed border-line bg-paper text-muted transition group-hover:border-brand-500 group-hover:text-brand-600">
            <Icon name="camera" className="size-5" />
          </span>
        )}
        {dish.image && (
          <span className="absolute inset-0 grid place-items-center bg-black/60 text-white opacity-0 transition group-hover:opacity-100">
            <Icon name="camera" className="size-5" />
          </span>
        )}
        <span className="sr-only">{dish.image ? tr('am.replaceImage') : tr('am.uploadImage')}</span>
      </label>
      {dish.image && (
        <button
          type="button"
          onClick={async () => (await askConfirm({ title: tr('am.deleteImageConfirm'), confirmLabel: tr('common.delete'), tone: 'danger' })) && onClear()}
          aria-label={tr('am.deleteImage')}
          className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-ink text-paper shadow ring-2 ring-paper hover:bg-red-600"
        >
          <Icon name="x" className="size-3" strokeWidth={2.5} />
        </button>
      )}
    </div>
  )
}

function PriceEditor({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const [v, setV] = useState(String(Math.round(Number(value))))
  return (
    <span className="flex items-center gap-1">
      <span className="relative">
        <input aria-label={tr('am.price')} className={`${input} !min-h-9 !w-32 pr-11 text-right tabular-nums`} type="number" min={0} value={v} onChange={(e) => setV(e.target.value)} />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">{tr('common.currency')}</span>
      </span>
      {v !== String(Math.round(Number(value))) && (
        <button className={`${iconBtn} !size-9 border-brand-600 bg-brand-600 text-white hover:bg-brand-700`} aria-label={tr('am.savePrice')} onClick={() => onSave(v)}>
          <Icon name="check" className="size-4" />
        </button>
      )}
    </span>
  )
}

type TrField = 'name' | 'description' | 'weight'
const FIELD_LABEL: Record<TrField, Key> = { name: 'as.name', description: 'am.description', weight: 'am.weightPh' }

function TranslationEditor({
  fields,
  base,
  value,
  onSave,
  onCancel,
}: {
  fields: TrField[]
  base: Partial<Record<TrField, string>>
  value: Translations
  onSave: (v: Translations) => void
  onCancel: () => void
}) {
  const { t } = useT()
  const [v, setV] = useState<Translations>(value ?? {})
  const set = (l: (typeof LANGS)[number]['code'], f: TrField, text: string) =>
    setV({ ...v, [l]: { ...v[l], [f]: text } })
  return (
    <form
      className="mt-1 w-full basis-full animate-rise space-y-2 rounded-xl bg-ink/[0.03] p-3 ring-1 ring-ink/10"
      onSubmit={(e) => {
        e.preventDefault()
        onSave(v)
      }}
    >
      {LANGS.map((l) => (
        <div key={l.code} className={`grid items-start gap-2 ${fields.length > 1 ? 'sm:grid-cols-[3rem_1fr_1.6fr_0.7fr]' : 'sm:grid-cols-[3rem_1fr]'}`}>
          <span className="pt-2.5 text-xs font-bold tracking-wide text-muted">{l.short}</span>
          {fields.map((f) => (
            <input
              key={f}
              className={`${input} !min-h-10`}
              aria-label={`${t(FIELD_LABEL[f])} (${l.name})`}
              placeholder={base[f] || t(FIELD_LABEL[f])}
              value={v[l.code]?.[f] ?? ''}
              onChange={(e) => set(l.code, f, e.target.value)}
            />
          ))}
        </div>
      ))}
      <div className="flex justify-end gap-2 pt-1">
        <button type="button" className={btnGhost} onClick={onCancel}>{t('common.cancel')}</button>
        <button className={btn}>{t('common.save')}</button>
      </div>
    </form>
  )
}
