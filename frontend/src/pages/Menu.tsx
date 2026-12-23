import { useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { api, fmtPrice, hhmm } from '../api'
import { useT } from '../i18n'
import type { Dish, MenuCategory, PublicSettings } from '../types'
import { DishImage, Empty, Icon, Ornament, Spinner, btn } from '../ui'

function isOpen(cfg: PublicSettings) {
  const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
  const now = new Date()
  const m = now.getHours() * 60 + now.getMinutes()
  const open = toMin(cfg.opening_time)
  const close = toMin(cfg.closing_time)
  return close > open ? m >= open && m < close : m >= open || m < close
}

function DishRow({ d, i }: { d: Dish; i: number }) {
  return (
    <li data-reveal style={{ transitionDelay: `${(i % 2) * 80}ms` }}>
      <Link
        to={`/menu/${d.id}`}
        className="group flex w-full items-start gap-4 rounded-2xl p-3 text-left transition duration-300 hover:bg-ink/[0.04] sm:gap-5"
      >
        <span className="relative shrink-0">
          <DishImage
            src={d.image}
            name={d.name}
            seed={d.id}
            className="size-16 rounded-full ring-2 ring-ink/10 transition duration-500 group-hover:scale-110 group-hover:ring-brand-500/60 sm:size-[72px] [&_span]:text-2xl"
          />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-3">
            <span className="font-display text-lg font-normal leading-snug tracking-tight transition-colors group-hover:text-brand-600 sm:text-xl">
              {d.name}
            </span>
            <span className="mb-1 hidden h-px flex-1 border-b border-dotted border-ink/15 sm:block" aria-hidden="true" />
            <span className="shrink-0 font-display text-lg font-normal tabular-nums text-brand-600">{fmtPrice(d.price)}</span>
          </span>
          {d.description && (
            <span className="mt-1 line-clamp-2 block text-sm leading-relaxed text-muted">{d.description}</span>
          )}
          {d.weight && <span className="mt-1.5 inline-block text-xs font-semibold tracking-wide text-ink/40">{d.weight}</span>}
        </span>
      </Link>
    </li>
  )
}

export default function Menu() {
  const { t } = useT()
  const menu = useQuery({
    queryKey: ['menu'],
    queryFn: async () => (await api.get<MenuCategory[]>('/menu/')).data,
  })
  const cfg = useQuery({
    queryKey: ['settings'],
    queryFn: async () => (await api.get<PublicSettings>('/settings/public/')).data,
  })

  const categories = (menu.data ?? []).filter((c) => c.dishes.length > 0)

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.setAttribute('data-shown', '')
            io.unobserve(e.target)
          }
        }),
      { rootMargin: '0px 0px -8% 0px' },
    )
    document.querySelectorAll('[data-reveal]:not([data-shown])').forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [menu.data])

  const c = cfg.data
  const open = c ? isOpen(c) : null

  return (
    <div className="pb-16">
      <section className="relative -mt-6 ml-[calc(50%-50vw)] w-screen overflow-hidden border-b border-line">
        <div
          className="absolute inset-0"
          aria-hidden="true"
          style={{
            backgroundImage: [
              'radial-gradient(ellipse 50% 60% at 50% 30%, rgb(224 89 43 / 0.08), transparent 70%)',
              'linear-gradient(180deg, var(--color-brand-50), var(--color-paper))',
            ].join(','),
          }}
        />
        <div className="relative mx-auto flex min-h-[22rem] max-w-5xl flex-col items-center justify-center px-4 py-16 text-center sm:min-h-[26rem]">
          <span className="animate-rise text-xs font-semibold uppercase tracking-[0.35em] text-brand-600">{t('menu.eyebrow')}</span>
          <Ornament className="mt-3 animate-rise [animation-delay:120ms]" />
          <h1 className="mt-3 animate-rise font-display text-5xl font-light tracking-tight [animation-delay:200ms] sm:text-7xl">
            {t('menu.title')}
          </h1>
          <p className="mt-4 max-w-md animate-rise text-muted [animation-delay:280ms]">{t('menu.lead')}</p>
          {c && (
            <ul className="mt-6 flex animate-rise flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-muted [animation-delay:360ms]">
              {open !== null && (
                <li className="flex items-center gap-1.5">
                  <span className={`size-2 rounded-full ${open ? 'bg-emerald-500' : 'bg-stone-400'}`} />
                  {open ? t('common.openNow') : t('common.closedNow')}
                </li>
              )}
              <li className="flex items-center gap-1.5">
                <Icon name="clock" className="size-4 text-brand-600" />
                {hhmm(c.opening_time)}–{hhmm(c.closing_time)}
              </li>
              {c.phone && (
                <li>
                  <a href={`tel:${c.phone}`} className="flex items-center gap-1.5 hover:text-ink">
                    <Icon name="phone" className="size-4 text-brand-600" />
                    {c.phone}
                  </a>
                </li>
              )}
            </ul>
          )}
          <Link to="/book" className={`${btn} mt-8 animate-rise [animation-delay:440ms]`}>
            <Icon name="calendar" className="size-4" />
            {t('common.bookTable')}
          </Link>
        </div>
      </section>

      {menu.isLoading && <Spinner />}
      {menu.isError && <Empty icon="x">{t('menu.loadError')}</Empty>}

      {categories.map((cat) => (
        <section key={cat.id} id={`cat-${cat.id}`} className="pt-16 sm:pt-20">
          <header data-reveal className="mb-8 flex flex-col items-center text-center sm:mb-10">
            <span className="text-xs font-semibold uppercase tracking-[0.35em] text-brand-600">
              {t('order.count', { n: cat.dishes.length })}
            </span>
            <Ornament className="mt-3" />
            <h2 className="mt-3 font-display text-4xl font-light tracking-tight sm:text-5xl">{cat.name}</h2>
          </header>
          <ul className="relative grid gap-x-12 gap-y-2 md:grid-cols-2 md:before:absolute md:before:inset-y-2 md:before:left-1/2 md:before:w-px md:before:bg-ink/10">
            {cat.dishes.map((d, i) => (
              <DishRow key={d.id} d={d} i={i} />
            ))}
          </ul>
        </section>
      ))}

    </div>
  )
}
