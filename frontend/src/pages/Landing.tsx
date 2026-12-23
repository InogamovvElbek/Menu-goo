import { useQuery } from '@tanstack/react-query'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { api, fmtPrice, hhmm } from '../api'
import { useT } from '../i18n'
import type { Key } from '../i18n'
import type { Dish, MenuCategory, PublicSettings } from '../types'
import { DishImage, Icon, btn, card } from '../ui'

const SLIDE_MS = 4800

type Featured = Dish & { category: string }

function isOpen(cfg: PublicSettings) {
  const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
  const now = new Date()
  const m = now.getHours() * 60 + now.getMinutes()
  const open = toMin(cfg.opening_time)
  const close = toMin(cfg.closing_time)
  return close > open ? m >= open && m < close : m >= open || m < close
}

const perks: { icon: 'calendar' | 'bag' | 'clock'; title: Key; text: Key }[] = [
  { icon: 'calendar', title: 'landing.perk1Title', text: 'landing.perk1Text' },
  { icon: 'clock', title: 'landing.perk3Title', text: 'landing.perk3Text' },
]

function Plate({ d }: { d: Featured }) {
  return (
    <div className="size-full rounded-full bg-surface p-[5%] shadow-[0_30px_60px_-28px_rgb(28_25_23/0.35)] ring-1 ring-line">
      <DishImage src={d.image} name={d.name} seed={d.id} className="size-full rounded-full ring-1 ring-black/20" />
    </div>
  )
}

export default function Landing() {
  const { t } = useT()
  const cfg = useQuery({
    queryKey: ['settings'],
    queryFn: async () => (await api.get<PublicSettings>('/settings/public/')).data,
  })
  const menu = useQuery({
    queryKey: ['menu'],
    queryFn: async () => (await api.get<MenuCategory[]>('/menu/')).data,
  })

  const featured: Featured[] = (menu.data ?? [])
    .flatMap((c) => c.dishes.map((d) => ({ ...d, category: c.name })))
    .filter((d) => d.image)
    .slice(0, 8)

  const [index, setIndex] = useState(0)
  const [prev, setPrev] = useState<number | null>(null)
  const [cycle, setCycle] = useState(0)
  const strip = useRef<HTMLUListElement>(null)
  const count = featured.length
  const active = count ? featured[index % count] : null
  const prevDish = count && prev !== null ? featured[prev % count] : null
  const accent = 'var(--color-brand-500)'

  const go = useCallback(
    (i: number) => {
      if (!count) return
      setPrev(index)
      setIndex(((i % count) + count) % count)
      setCycle((c) => c + 1)
    },
    [count, index],
  )

  useEffect(() => {
    if (count < 2) return
    const id = window.setTimeout(() => go(index + 1), SLIDE_MS)
    return () => window.clearTimeout(id)
  }, [index, count, go, cycle])

  useEffect(() => {
    const list = strip.current
    const item = list?.querySelector<HTMLElement>(`[data-i="${index}"]`)
    if (list && item) {
      list.scrollTo({ left: item.offsetLeft - (list.clientWidth - item.clientWidth) / 2, behavior: 'smooth' })
    }
  }, [index])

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
  }, [])

  const c = cfg.data
  const open = c ? isOpen(c) : null

  return (
    <div className="pb-16">
      <section
        className="relative left-1/2 -mt-6 w-screen -translate-x-1/2 overflow-hidden"
        style={{ '--accent': accent } as CSSProperties}
      >
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <div
            className="absolute -left-40 top-[-20%] size-[46rem] rounded-full blur-[110px] transition-[background-color] duration-1000"
            style={{ backgroundColor: `color-mix(in srgb, ${accent} 9%, transparent)` }}
          />
          <div
            className="absolute -right-32 bottom-[-25%] size-[34rem] rounded-full blur-[120px] transition-[background-color] duration-1000"
            style={{ backgroundColor: `color-mix(in srgb, ${accent} 6%, transparent)` }}
          />
          <svg className="absolute right-[-10%] top-[-30%] h-[140%] w-[70%] opacity-[0.04]" viewBox="0 0 400 400" fill="none">
            <circle cx="200" cy="200" r="190" stroke="currentColor" strokeWidth="60" className="text-[var(--accent)] transition-colors duration-1000" />
          </svg>
          <div className="absolute inset-0 bg-[linear-gradient(to_bottom,transparent_75%,var(--color-paper))]" />
        </div>

        <div className="relative mx-auto flex min-h-[calc(100svh-4rem)] max-w-6xl flex-col justify-center gap-8 px-4 pb-16 pt-10 lg:gap-10">
          {active ? (
            <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.15fr)_minmax(0,0.8fr)] lg:gap-10">
              <div className="relative mx-auto aspect-square w-[min(78vw,22rem)] lg:w-full lg:max-w-[26rem]">
                <div
                  className="absolute inset-[-6%] rounded-full opacity-30 blur-3xl transition-[background-color] duration-1000"
                  style={{ backgroundColor: `color-mix(in srgb, ${accent} 35%, transparent)` }}
                  aria-hidden="true"
                />
                {prevDish && prevDish.id !== active.id && (
                  <div key={`p-${prevDish.id}`} className="absolute inset-0">
                    <Plate d={prevDish} />
                  </div>
                )}
                <div key={active.id} className="absolute inset-0 animate-plate">
                  <Plate d={active} />
                </div>
              </div>

              <div className="min-w-0 text-center lg:text-left">
                <div className="mb-4 flex flex-wrap items-center justify-center gap-2 lg:justify-start">
                  <span key={`l-${active.id}`} className="animate-wipe text-sm font-semibold text-[var(--accent)]">
                    {t('landing.mostLoved', { n: index + 1 })}
                  </span>
                  {open !== null && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-ink/5 px-2.5 py-0.5 text-xs font-semibold text-ink/80 ring-1 ring-ink/10">
                      <span className={`size-1.5 rounded-full ${open ? 'animate-pulse bg-emerald-500' : 'bg-stone-400'}`} />
                      {open ? t('common.openNow') : t('common.closedNow')}
                    </span>
                  )}
                </div>
                <h1 key={`t-${active.id}`} className="uppercase leading-[0.95] tracking-tight">
                  <span
                    className="block h-[1em] animate-wipe truncate font-sans text-3xl font-extralight text-muted sm:text-5xl"
                    style={{ animationDelay: '60ms' }}
                  >
                    {active.category}
                  </span>
                  <span
                    className="mt-2 line-clamp-2 h-[1.9em] animate-wipe break-words font-sans text-4xl font-extrabold sm:text-6xl"
                    style={{ animationDelay: '140ms' }}
                  >
                    {active.name}
                  </span>
                </h1>
                <p
                  className="mx-auto mt-5 max-w-md animate-rise text-base leading-relaxed text-ink/65 sm:text-lg lg:mx-0"
                  style={{ animationDelay: '320ms' }}
                >
                  {t('landing.lead')}
                </p>
                <div
                  className="mt-7 flex animate-rise flex-wrap items-center justify-center gap-3 lg:justify-start"
                  style={{ animationDelay: '420ms' }}
                >
                  <Link
                    to="/book"
                    className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[var(--accent)] px-6 font-semibold text-white shadow-[0_14px_34px_-14px_var(--accent)] transition-[background-color,transform,filter] duration-700 hover:-translate-y-0.5 hover:brightness-110"
                  >
                    <Icon name="calendar" className="size-[18px]" />
                    {t('common.bookTable')}
                  </Link>
                  <Link
                    to="/menu"
                    className="group inline-flex min-h-12 items-center gap-2 rounded-full px-4 font-semibold text-ink/85 transition hover:text-ink"
                  >
                    <span className="grid size-8 place-items-center rounded-full ring-1 ring-ink/20 transition group-hover:bg-ink/10">
                      <Icon name="right" className="size-4 transition-transform group-hover:translate-x-0.5" />
                    </span>
                    {t('common.viewMenu')}
                  </Link>
                </div>
              </div>

              <aside
                className="mx-auto w-full max-w-sm animate-rise rounded-3xl border border-line bg-surface p-5 shadow-lift lg:max-w-none"
                style={{ animationDelay: '260ms' }}
              >
                <div className="mb-4 flex gap-4 border-b border-ink/10 text-sm font-semibold">
                  <span className="-mb-px border-b-2 border-[var(--accent)] pb-2 text-ink transition-colors duration-700">
                    {t('landing.about')}
                  </span>
                  <span className="pb-2 text-muted">{t('landing.details')}</span>
                </div>
                <div key={`c-${active.id}`} className="animate-fade">
                <div className="flex items-start gap-3">
                  <span
                    className="grid min-w-16 place-items-center rounded-2xl px-3 py-2 text-center text-white transition-[background-color] duration-700"
                    style={{ backgroundColor: accent }}
                  >
                    <span className="font-sans text-xl font-extrabold leading-none tabular-nums">
                      {Math.round(Number(active.price) / 1000)}
                    </span>
                    <span className="mt-0.5 whitespace-nowrap text-[10px] font-semibold uppercase tracking-wide opacity-85">
                      {t('common.thousand')} {t('common.currency')}
                    </span>
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-lg font-bold">{active.name}</div>
                    <div className="truncate text-xs text-muted">
                      {active.category}
                      {active.weight && ` · ${active.weight}`}
                    </div>
                  </div>
                </div>
                <p className="mt-4 line-clamp-3 h-[4.875em] text-sm leading-relaxed text-ink/70">{active.description}</p>
                <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
                  <div className="rounded-xl bg-ink/5 px-3 py-2">
                    <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted">{t('landing.price')}</dt>
                    <dd className="font-semibold tabular-nums">{fmtPrice(active.price)}</dd>
                  </div>
                  <div className="rounded-xl bg-ink/5 px-3 py-2">
                    <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted">{t('landing.weight')}</dt>
                    <dd className="font-semibold">{active.weight || '—'}</dd>
                  </div>
                </dl>
                </div>
              </aside>
            </div>
          ) : (
            <div className="mx-auto size-72 animate-pulse rounded-full bg-ink/5" />
          )}

          {count > 1 && (
            <div className="flex items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => go(index - 1)}
                aria-label={t('landing.prev')}
                className="grid size-10 shrink-0 place-items-center rounded-full text-ink/70 ring-1 ring-ink/15 transition hover:bg-ink/10 hover:text-ink"
              >
                <Icon name="left" className="size-5" />
              </button>
              <ul ref={strip} className="no-scrollbar relative flex flex-1 snap-x gap-2 overflow-x-auto py-1 sm:gap-3">
                {featured.map((d, i) => {
                  const on = i === index
                  return (
                    <li key={d.id} data-i={i} className="snap-center">
                      <button
                        type="button"
                        onClick={() => go(i)}
                        aria-pressed={on}
                        aria-label={d.name}
                        className={`relative flex w-24 flex-col items-center gap-2 overflow-hidden rounded-2xl px-2 pb-2.5 pt-3 transition duration-300 sm:w-28 ${
                          on ? 'bg-surface shadow-card ring-1 ring-line' : 'opacity-60 hover:bg-ink/5 hover:opacity-100'
                        }`}
                      >
                        <span
                          className={`block size-14 overflow-hidden rounded-full ring-2 transition duration-500 sm:size-16 ${
                            on ? 'scale-105 ring-[var(--accent)]' : 'ring-ink/10'
                          }`}
                        >
                          <DishImage src={d.image} name={d.name} seed={d.id} className="size-full" />
                        </span>
                        <span className="line-clamp-2 text-center text-xs font-semibold leading-tight">{d.name}</span>
                        {on && (
                          <span
                            key={cycle}
                            className="absolute inset-x-3 bottom-1 h-0.5 origin-left animate-progress rounded-full bg-[var(--accent)]"
                            style={{ animationDuration: `${SLIDE_MS}ms` }}
                          />
                        )}
                      </button>
                    </li>
                  )
                })}
              </ul>
              <button
                type="button"
                onClick={() => go(index + 1)}
                aria-label={t('landing.next')}
                className="grid size-10 shrink-0 place-items-center rounded-full text-ink/70 ring-1 ring-ink/15 transition hover:bg-ink/10 hover:text-ink"
              >
                <Icon name="right" className="size-5" />
              </button>
            </div>
          )}

          {c && (
            <ul className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-ink/70 lg:justify-start">
              {c.address && (
                <li className="flex items-center gap-1.5">
                  <Icon name="pin" className="size-4 text-[var(--accent)] transition-colors duration-700" />
                  {c.address}
                </li>
              )}
              <li className="flex items-center gap-1.5">
                <Icon name="clock" className="size-4 text-[var(--accent)] transition-colors duration-700" />
                {hhmm(c.opening_time)}–{hhmm(c.closing_time)}
              </li>
              {c.phone && (
                <li>
                  <a href={`tel:${c.phone}`} className="flex items-center gap-1.5 hover:text-ink">
                    <Icon name="phone" className="size-4 text-[var(--accent)] transition-colors duration-700" />
                    {c.phone}
                  </a>
                </li>
              )}
            </ul>
          )}
        </div>
      </section>

      <section id="perks" className="mt-10 grid scroll-mt-20 grid-cols-1 gap-3 sm:grid-cols-2">
        {perks.map((p, i) => (
          <div
            key={p.title}
            data-reveal
            style={{ transitionDelay: `${i * 90}ms` }}
            className={`${card} p-5 transition hover:-translate-y-1 hover:shadow-lift`}
          >
            <span className="mb-3 inline-grid size-10 place-items-center rounded-xl bg-brand-50 text-brand-600 ring-1 ring-brand-100">
              <Icon name={p.icon} className="size-5" />
            </span>
            <h3 className="font-semibold leading-snug">{t(p.title)}</h3>
            <p className="mt-1 text-sm leading-relaxed text-muted">{t(p.text)}</p>
          </div>
        ))}
      </section>

      <section
        data-reveal
        className="relative mt-10 flex flex-col items-start gap-4 overflow-hidden rounded-3xl border border-brand-100 bg-gradient-to-br from-brand-50 via-surface to-surface p-6 shadow-card sm:flex-row sm:items-center sm:justify-between sm:p-8"
      >
        <div>
          <h2 className="font-display text-2xl font-semibold tracking-tight">{t('landing.ctaTitle')}</h2>
          <p className="mt-1 text-sm text-muted">{t('landing.ctaText')}</p>
        </div>
        <Link to="/book" className={`${btn} shrink-0`}>
          <Icon name="calendar" className="size-4" />
          {t('common.bookTable')}
        </Link>
      </section>
    </div>
  )
}
