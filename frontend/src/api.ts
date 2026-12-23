import axios, { AxiosError } from 'axios'
import type { InternalAxiosRequestConfig } from 'axios'
import { getLang, t } from './i18n'

export type Area = 'guest' | 'admin' | 'waiter'
export interface Tokens {
  access: string
  refresh: string
}

const key = (a: Area) => `menugo_${a}_tokens`

export function getTokens(a: Area): Tokens | null {
  try {
    const s = localStorage.getItem(key(a))
    return s ? (JSON.parse(s) as Tokens) : null
  } catch {
    return null
  }
}

export function setTokens(a: Area, t: Tokens | null) {
  try {
    if (t) localStorage.setItem(key(a), JSON.stringify(t))
    else localStorage.removeItem(key(a))
  } catch {
    /* storage unavailable */
  }
  window.dispatchEvent(new Event('menugo-auth'))
}

const areaOf = (url?: string): Area => (url?.startsWith('/admin/') ? 'admin' : url?.startsWith('/waiter/') ? 'waiter' : 'guest')

export const api = axios.create({ baseURL: '/api/v1' })

api.interceptors.request.use((config) => {
  const tokens = getTokens(areaOf(config.url))
  if (tokens) config.headers.Authorization = `Bearer ${tokens.access}`
  config.headers['Accept-Language'] = getLang()
  return config
})

type Retryable = InternalAxiosRequestConfig & { _retry?: boolean }

api.interceptors.response.use(
  (r) => r,
  async (error: AxiosError) => {
    const config = error.config as Retryable | undefined
    if (error.response?.status === 401 && config && !config._retry) {
      const area = areaOf(config.url)
      const tokens = getTokens(area)
      if (tokens && !config.url?.includes('/auth/')) {
        config._retry = true
        try {
          const r = await axios.post<{ access: string }>('/api/v1/auth/refresh/', { refresh: tokens.refresh })
          setTokens(area, { ...tokens, access: r.data.access })
          return api(config)
        } catch {
          setTokens(area, null)
        }
      }
    }
    return Promise.reject(error)
  },
)

/** Flatten a DRF error body into one readable message. */
export function errMsg(e: unknown): string {
  if (axios.isAxiosError(e)) {
    const d: unknown = e.response?.data
    const code = d && typeof d === 'object' ? (d as { code?: unknown }).code : undefined
    if (code === 'dish_in_use' || code === 'table_in_use' || code === 'category_in_use' || code === 'slot_taken' || code === 'deposit_required') return t(`err.${code}`)
    if (typeof d === 'string') return d
    if (Array.isArray(d)) return d.map(String).join(' ')
    if (d && typeof d === 'object') {
      return Object.entries(d as Record<string, unknown>)
        .map(([k, v]) => {
          const text = Array.isArray(v) ? v.join(' ') : String(v)
          return k === 'detail' || k === 'non_field_errors' ? text : `${k}: ${text}`
        })
        .join('\n')
    }
    if (!e.response) return t('err.network')
  }
  return t('err.generic')
}

export const fmtNum = (v: string | number) => Math.round(Number(v)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0')

export const fmtPrice = (v: string | number) => `${fmtNum(v)} ${t('common.currency')}`

export const hhmm = (t: string) => t.slice(0, 5)

export const localDate = (d: Date) => d.toLocaleDateString('en-CA')

const MONTHS = {
  uz: ['yan', 'fev', 'mar', 'apr', 'may', 'iyun', 'iyul', 'avg', 'sen', 'okt', 'noy', 'dek'],
  ru: ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
}
const WEEKDAYS = {
  uz: ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh'],
  ru: ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
}

export function parseDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const fmtDay = (iso: string) => {
  const d = parseDate(iso)
  const l = getLang()
  const month = MONTHS[l][d.getMonth()]
  const sep = l === 'uz' ? '-' : ' '
  return `${d.getDate()}${sep}${month}, ${WEEKDAYS[l][d.getDay()]}`
}
export const dayParts = (iso: string) => {
  const d = parseDate(iso)
  const l = getLang()
  return { day: d.getDate(), month: MONTHS[l][d.getMonth()], weekday: WEEKDAYS[l][d.getDay()] }
}

/** Fetch a file with the user's token (a plain link cannot send it) and hand it to the browser as a download. */