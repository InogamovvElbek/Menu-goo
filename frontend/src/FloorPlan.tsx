import type { CSSProperties, HTMLAttributes, ReactNode, Ref } from 'react'
import { useT } from './i18n'
import type { TableSlot } from './types'

// All sizes are in cqw (percent of the room width), so the plan scales as one picture.
type Chair = { x: number; y: number; rot: number }
export type TableState = 'free' | 'booked' | 'small' | 'selected'
type State = TableState
type TableLike = Pick<TableSlot, 'number' | 'seats' | 'shape'>

const GAP = 2.3 // distance from table edge to chair centre

function tableSize(tb: TableLike): [number, number] {
  if (tb.shape === 'round') {
    const d = tb.seats <= 2 ? 7 : tb.seats <= 4 ? 8.5 : 10.5
    return [d, d]
  }
  if (tb.shape === 'square') {
    const s = tb.seats <= 2 ? 7 : 8.5
    return [s, s]
  }
  const ends = tb.seats >= 6 ? 2 : 0
  const perSide = Math.ceil((tb.seats - ends) / 2)
  return [Math.max(12, perSide * 4.4 + 2.4), 7.5]
}

function chairs(tb: TableLike, w: number, h: number): Chair[] {
  const n = Math.max(1, tb.seats)
  if (tb.shape === 'round') {
    const r = w / 2 + GAP
    return Array.from({ length: n }, (_, i) => {
      const a = -90 + (i * 360) / n
      const rad = (a * Math.PI) / 180
      return { x: r * Math.cos(rad), y: r * Math.sin(rad), rot: a + 90 }
    })
  }
  // seats per side: top, bottom, left, right
  let sides: [number, number, number, number]
  if (tb.shape === 'square') {
    sides = [0, 0, 0, 0]
    for (let i = 0; i < n; i++) sides[i % 4]++
  } else {
    const ends = n >= 6 ? 2 : 0
    const long = n - ends
    sides = [Math.ceil(long / 2), Math.floor(long / 2), ends ? 1 : 0, ends > 1 ? 1 : 0]
  }
  const out: Chair[] = []
  const spread = (m: number, len: number) => Array.from({ length: m }, (_, k) => -len / 2 + (len * (k + 0.5)) / m)
  spread(sides[0], w).forEach((x) => out.push({ x, y: -(h / 2 + GAP), rot: 0 }))
  spread(sides[1], w).forEach((x) => out.push({ x, y: h / 2 + GAP, rot: 180 }))
  spread(sides[2], h).forEach((y) => out.push({ x: -(w / 2 + GAP), y, rot: -90 }))
  spread(sides[3], h).forEach((y) => out.push({ x: w / 2 + GAP, y, rot: 90 }))
  return out
}

const topTone: Record<State, string> = {
  free: 'bg-surface text-ink ring-2 ring-leaf-500 shadow-[0_0.6cqw_1.6cqw_-0.4cqw_rgb(28_25_23/0.25)] group-hover:shadow-[0_0_0_0.8cqw_rgb(46_155_90/0.15),0_0.6cqw_1.6cqw_-0.4cqw_rgb(28_25_23/0.25)]',
  booked: 'bg-red-50 dark:bg-red-500/15 text-red-700/80 dark:text-red-300/80 ring-2 ring-red-300 dark:ring-red-500/50',
  small: 'bg-cream text-stone-400 outline-2 outline-dashed outline-ink/20',
  selected: 'bg-brand-600 text-white ring-2 ring-brand-200 shadow-[0_0_0_1cqw_rgb(224_89_43/0.18),0_1cqw_2.4cqw_-0.6cqw_rgb(204_75_31/0.6)]',
}

const chairTone: Record<State, string> = {
  free: 'bg-cream border-leaf-500/70 group-hover:border-leaf-500',
  booked: 'bg-red-50 dark:bg-red-500/15 border-red-300 dark:border-red-500/50',
  small: 'bg-cream border-ink/20',
  selected: 'bg-brand-100 border-brand-600',
}

/** Size + position for the element that holds a table (chairs overflow it). */
export function tableBox(tb: TableLike, x: number, y: number): CSSProperties {
  const [w, h] = tableSize(tb)
  return { left: `${x}%`, top: `${y}%`, width: `${w}cqw`, height: `${h}cqw` }
}

/** Chairs and table top; render inside an element styled with tableBox() and the `group` class. */
export function TableArt({ tb, state, caption }: { tb: TableLike; state: State; caption: string }) {
  const [w, h] = tableSize(tb)
  return (
    <>
      {chairs(tb, w, h).map((c, i) => (
        <span
          key={i}
          aria-hidden="true"
          style={{ left: `calc(50% + ${c.x}cqw)`, top: `calc(50% + ${c.y}cqw)`, transform: `translate(-50%,-50%) rotate(${c.rot}deg)` }}
          className={`absolute h-[2.1cqw] w-[3.3cqw] rounded-[0.6cqw] rounded-t-[1.2cqw] border border-t-[0.55cqw] transition-colors ${chairTone[state]}`}
        />
      ))}
      <span
        className={`absolute inset-0 flex flex-col items-center justify-center leading-none transition ${tb.shape === 'round' ? 'rounded-full' : 'rounded-[1.2cqw]'} ${topTone[state]}`}
      >
        <span className="font-display text-[clamp(13px,2.6cqw,22px)] font-semibold">{tb.number}</span>
        <span className="mt-[0.3cqw] text-[clamp(8px,1.3cqw,11px)] font-semibold opacity-75">{caption}</span>
      </span>
    </>
  )
}

function Table({ tb, state, label, onPick }: { tb: TableSlot; state: State; label: string; onPick: () => void }) {
  const { t } = useT()
  const disabled = state === 'booked' || state === 'small'
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onPick}
      aria-label={label}
      aria-pressed={state === 'selected'}
      title={label}
      style={tableBox(tb, tb.pos_x, tb.pos_y)}
      className={`group absolute -translate-x-1/2 -translate-y-1/2 transition duration-200 disabled:cursor-not-allowed ${
        state === 'selected' ? 'z-10 scale-110' : state === 'free' ? 'hover:z-10 hover:scale-105' : ''
      } ${state === 'small' ? 'opacity-50' : ''}`}
    >
      <TableArt tb={tb} state={state} caption={state === 'booked' ? t('book.booked') : t('common.seats', { n: tb.seats })} />
    </button>
  )
}

function Plant({ style }: { style: CSSProperties }) {
  return (
    <span aria-hidden="true" style={style} className="absolute size-[4.2cqw] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#d9c7b2] ring-1 ring-black/10">
      <span className="absolute inset-[0.4cqw] rounded-full bg-[radial-gradient(circle_at_35%_35%,#5fa86e,#2f6b3e_55%,#1d4428)] shadow-[0_0.4cqw_0.8cqw_rgb(28_25_23/0.2)]" />
      <span className="absolute left-[18%] top-[22%] size-[1.4cqw] rounded-full bg-[#7cc48a]/60" />
    </span>
  )
}

/** The restaurant hall: walls, wood floor, windows, entrance, bar. Tables go in as children (positioned in %). */
export function Room({
  image,
  floor = 1,
  roomRef,
  className = '',
  children,
  ...rest
}: { image: string | null; floor?: number; roomRef?: Ref<HTMLDivElement>; children: ReactNode } & HTMLAttributes<HTMLDivElement>) {
  const { t } = useT()
  const wall = 'bg-[var(--fp-wall)]'

  return (
    <div className="no-scrollbar -mx-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
      <div className="min-w-[560px] [container-type:inline-size]">
      <div
        ref={roomRef}
        {...rest}
        className={`relative aspect-[4/3] w-full overflow-hidden rounded-3xl border-[0.9cqw] border-[var(--fp-wall)] bg-cover bg-center shadow-card ${className}`}
        style={
          image
            ? { backgroundImage: `url(${image})` }
            : {
                backgroundColor: 'var(--fp-floor-1)',
                backgroundImage: [
                  'radial-gradient(ellipse at 50% 0%, var(--fp-daylight), transparent 65%)',
                  'repeating-linear-gradient(90deg, var(--fp-plank) 0 1px, transparent 1px 6.5cqw)',
                  'repeating-linear-gradient(90deg, rgb(120 90 60 / 0.035) 0 3.2cqw, transparent 3.2cqw 6.5cqw)',
                  'linear-gradient(180deg, var(--fp-floor-1), var(--fp-floor-2))',
                ].join(','),
              }
        }
      >
        {!image && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 select-none">
            {/* windows on the top wall, with daylight falling in */}
            {[10, 36, 62].map((x) => (
              <span key={x} className="absolute top-0" style={{ left: `${x}%`, width: '16%' }}>
                <span className="absolute inset-x-0 top-[-0.9cqw] h-[0.9cqw] bg-[linear-gradient(90deg,#9cc3d8,#d7ecf5,#9cc3d8)] opacity-70 shadow-[0_0_1.6cqw_rgb(190_225_245/0.6)]">
                  <span className="absolute inset-y-0 left-1/2 w-px bg-[var(--fp-wall)]" />
                </span>
                <span className="absolute inset-x-[-10%] top-0 h-[16cqw] bg-[linear-gradient(180deg,var(--fp-daylight),transparent)] [clip-path:polygon(8%_0,92%_0,100%_100%,0_100%)]" />
              </span>
            ))}
            <span className="absolute left-[10%] top-[1.2cqw] text-[clamp(8px,1.2cqw,10px)] font-semibold uppercase tracking-[0.2em] text-[#5d8aa3]/70">
              {t('book.window')}
            </span>

            {floor === 1 ? (
              <>
            {/* entrance on the left wall */}
            <span className="absolute left-[-0.9cqw] top-[60%] h-[13%] w-[0.9cqw] bg-[var(--fp-floor-1)]" />
            <span className={`absolute left-0 top-[60%] h-[0.5cqw] w-[6.5cqw] origin-left rotate-[38deg] rounded-full ${wall}`} />
            <span className="absolute left-0 top-[60%] size-[13cqw] -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-[#a48b72]/40 [clip-path:inset(50%_0_0_50%)]" />
            <span className="absolute left-[1.4cqw] top-[66.5%] flex -translate-y-1/2 items-center gap-[0.6cqw] rounded-full bg-surface/80 px-[1.2cqw] py-[0.5cqw] text-[clamp(8px,1.3cqw,11px)] font-semibold uppercase tracking-[0.15em] text-ink/60 ring-1 ring-ink/10">
              → {t('book.entrance')}
            </span>

            {/* bar counter with stools on the right wall */}
            <span className="absolute right-[1.2cqw] top-[12%] flex h-[48%] w-[5cqw] items-center justify-center rounded-[1cqw] bg-gradient-to-l from-[#8f6a4b] to-[#b08865] shadow-[inset_0.4cqw_0_0_rgb(255_255_255/0.18),0_0.8cqw_1.6cqw_rgb(28_25_23/0.2)] ring-1 ring-black/10">
              <span className="rotate-90 whitespace-nowrap font-display text-[clamp(10px,1.8cqw,15px)] font-semibold tracking-[0.3em] text-white/85">
                {t('book.bar')}
              </span>
            </span>
            {[18, 27, 36, 45, 54].map((y) => (
              <span
                key={y}
                className="absolute right-[7.6cqw] size-[2.4cqw] translate-x-1/2 -translate-y-1/2 rounded-full border border-black/10 bg-[radial-gradient(circle_at_40%_35%,#c9a988,#8f6a4b)] shadow-[0_0.3cqw_0.6cqw_rgb(28_25_23/0.2)]"
                style={{ top: `${y}%` }}
              />
            ))}
              </>
            ) : (
              <>
            {/* staircase on the left wall (upper floors) */}
            <span className="absolute left-0 top-[56%] flex h-[20%] w-[7cqw] flex-col overflow-hidden rounded-r-[0.8cqw] border border-l-0 border-ink/15 bg-cream/80">
              {Array.from({ length: 7 }, (_, i) => (
                <span key={i} className="flex-1 border-b border-ink/10 last:border-b-0" />
              ))}
            </span>
            <span className="absolute left-[8cqw] top-[66%] flex -translate-y-1/2 items-center gap-[0.6cqw] rounded-full bg-surface/80 px-[1.2cqw] py-[0.5cqw] text-[clamp(8px,1.3cqw,11px)] font-semibold uppercase tracking-[0.15em] text-ink/60 ring-1 ring-ink/10">
              ↕ {t('book.stairs')}
            </span>
              </>
            )}

            <Plant style={{ left: '95%', top: '91%' }} />
            <Plant style={{ left: '4.5%', top: '92%' }} />
            <Plant style={{ left: '95%', top: '6%' }} />
            <Plant style={{ left: '4.5%', top: '6%' }} />
          </div>
        )}

        {children}
      </div>
      </div>
    </div>
  )
}

export function FloorPlan({
  tables,
  selectedId,
  image,
  floor = 1,
  onPick,
}: {
  tables: TableSlot[]
  selectedId: number | null
  image: string | null
  floor?: number
  onPick: (id: number) => void
}) {
  const { t } = useT()
  return (
    <Room image={image} floor={floor}>
      {tables.map((tb) => {
        const state: State = tb.id === selectedId ? 'selected' : tb.is_booked ? 'booked' : !tb.is_suitable ? 'small' : 'free'
        const label = [
          t('common.table', { n: tb.number }),
          t('common.seats', { n: tb.seats }),
          tb.zone,
          state === 'booked' ? t('book.booked') : state === 'small' ? t('book.tooSmall') : '',
        ]
          .filter(Boolean)
          .join(', ')
        return <Table key={tb.id} tb={tb} state={state} label={label} onPick={() => onPick(tb.id)} />
      })}
    </Room>
  )
}

/** Floor switcher above a plan; `onAdd` (admin only) opens an empty new floor. */
export function FloorTabs({
  floors,
  value,
  onChange,
  onAdd,
}: {
  floors: number[]
  value: number
  onChange: (floor: number) => void
  onAdd?: () => void
}) {
  const { t } = useT()
  return (
    <div role="tablist" className="no-scrollbar mb-3 flex gap-1.5 overflow-x-auto">
      {floors.map((f) => (
        <button
          key={f}
          type="button"
          role="tab"
          aria-selected={f === value}
          onClick={() => onChange(f)}
          className={`min-h-10 shrink-0 rounded-full px-4 text-sm font-semibold transition ${
            f === value ? 'bg-ink text-paper' : 'bg-surface text-muted ring-1 ring-line hover:text-ink'
          }`}
        >
          {t('floor.n', { n: f })}
        </button>
      ))}
      {onAdd && (
        <button
          type="button"
          onClick={onAdd}
          className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-full px-3.5 text-sm font-semibold text-brand-600 border border-dashed border-brand-500/50 hover:bg-brand-50"
        >
          + {t('floor.add')}
        </button>
      )}
    </div>
  )
}
