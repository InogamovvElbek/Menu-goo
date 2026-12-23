import { useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api, fmtPrice } from '../api'
import { useT } from '../i18n'
import type { MenuCategory } from '../types'
import { DishImage, Empty, Icon, Spinner, btn, btnGhost } from '../ui'

export default function DishPage() {
  const { t } = useT()
  const id = Number(useParams().id)
  const menu = useQuery({
    queryKey: ['menu'],
    queryFn: async () => (await api.get<MenuCategory[]>('/menu/')).data,
  })

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [id])

  if (menu.isLoading) return <Spinner />

  const category = (menu.data ?? []).find((c) => c.dishes.some((d) => d.id === id))
  const dish = category?.dishes.find((d) => d.id === id)

  const back = (
    <Link to="/menu" className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-muted transition hover:text-ink">
      <Icon name="left" className="size-4" />
      {t('dish.back')}
    </Link>
  )

  if (!category || !dish) {
    return (
      <div className="space-y-6">
        {back}
        <Empty icon="x">{t('dish.notFound')}</Empty>
      </div>
    )
  }

  const more = category.dishes.filter((d) => d.id !== dish.id).slice(0, 6)

  return (
    <div className="pb-16">
      {back}

      <article className="mt-4 grid animate-rise gap-8 md:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] md:items-center md:gap-12">
        <DishImage
          src={dish.image}
          name={dish.name}
          seed={dish.id}
          className="aspect-[4/3] w-full rounded-3xl shadow-lift ring-1 ring-line [&_span]:text-7xl"
        />

        <div>
          <span className="text-xs font-semibold uppercase tracking-[0.3em] text-brand-600">{category.name}</span>
          <h1 className="mt-3 font-display text-4xl font-medium leading-tight tracking-tight sm:text-5xl">{dish.name}</h1>
          {dish.weight && (
            <span className="mt-4 inline-flex rounded-full bg-cream px-3 py-1 text-sm font-semibold text-muted ring-1 ring-line">
              {dish.weight}
            </span>
          )}
          {dish.description && <p className="mt-5 text-lg leading-relaxed text-muted">{dish.description}</p>}

          <div className="mt-8 border-t border-line pt-6">
            <div className="font-display text-4xl font-semibold tabular-nums text-brand-600">{fmtPrice(dish.price)}</div>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/book" className={`${btn} min-h-12 px-6`}>
                <Icon name="calendar" className="size-4" />
                {t('common.bookTable')}
              </Link>
              <Link to="/menu" className={`${btnGhost} min-h-12 px-5`}>
                {t('common.viewMenu')}
              </Link>
            </div>
          </div>
        </div>
      </article>

      {more.length > 0 && (
        <section className="mt-16 sm:mt-20">
          <h2 className="mb-5 font-display text-2xl font-medium tracking-tight">{t('dish.more')}</h2>
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {more.map((d) => (
              <li key={d.id}>
                <Link
                  to={`/menu/${d.id}`}
                  className="group block overflow-hidden rounded-2xl border border-line bg-surface shadow-card transition hover:-translate-y-0.5 hover:shadow-lift"
                >
                  <DishImage
                    src={d.image}
                    name={d.name}
                    seed={d.id}
                    className="aspect-[4/3] w-full transition duration-500 group-hover:scale-[1.03]"
                  />
                  <div className="p-3.5">
                    <div className="truncate font-semibold">{d.name}</div>
                    <div className="mt-0.5 text-sm font-semibold tabular-nums text-brand-600">{fmtPrice(d.price)}</div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
