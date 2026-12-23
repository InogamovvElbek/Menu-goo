import type { Lang } from './i18n'

export type Translations = Partial<Record<Lang, Partial<Record<'name' | 'description' | 'weight', string>>>>

export interface Page<T> {
  count: number
  next: string | null
  previous: string | null
  results: T[]
}

export interface Dish {
  id: number
  name: string
  description: string
  price: string
  image: string | null
  weight: string
}

export interface MenuCategory {
  id: number
  name: string
  order: number
  dishes: Dish[]
}

export interface PublicSettings {
  name: string
  phone: string
  address: string
  opening_time: string
  closing_time: string
  booking_days_ahead: number
  booking_duration_minutes: number
  slot_step_minutes: number
  floor_plan_image: string | null
  deposit_amount: string
}

export type Shape = 'round' | 'square' | 'rectangle'

export interface TableSlot {
  id: number
  number: number
  seats: number
  floor: number
  zone: string
  pos_x: number
  pos_y: number
  shape: Shape
  is_booked: boolean
  is_suitable: boolean
}

export type BookingStatus = 'pending' | 'confirmed' | 'cancelled' | 'completed' | 'no_show'

export const STATUSES: BookingStatus[] = ['pending', 'confirmed', 'cancelled', 'completed', 'no_show']

export interface MyBooking {
  id: number
  table: number
  table_number: number
  full_name: string
  phone_number: string
  telegram_username: string
  guests_count: number
  booking_date: string
  start_time: string
  end_time: string
  status: BookingStatus
  status_label: string
  can_edit: boolean
  comment: string
  deposit_paid: string | null
}

export interface OrderItem {
  dish: number
  dish_name: string
  quantity: number
  unit_price: string
}

export interface Order {
  id: number
  comment: string
  total_price: string
  items: OrderItem[]
  updated_at?: string
}

export interface AdminBooking {
  id: number
  email: string
  full_name: string
  phone_number: string
  telegram_username: string
  guests_count: number
  booking_date: string
  start_time: string
  end_time: string
  table: number
  table_number: number
  status: BookingStatus
  comment: string
  admin_note: string
  paid_amount: string | null
  deposit_paid: string | null
  deposit_paid_at: string | null
  order: Order | null
  created_at: string
}

export interface AdminCategory {
  id: number
  name: string
  order: number
  is_active: boolean
  translations: Translations
}

export interface AdminDish {
  id: number
  category: number
  name: string
  description: string
  price: string
  image: string | null
  weight: string
  is_available: boolean
  order: number
  translations: Translations
}

export interface AdminTable {
  id: number
  number: number
  seats: number
  floor: number
  zone: string
  pos_x: number
  pos_y: number
  shape: Shape
  is_active: boolean
}

export interface RevenueDay {
  date: string
  total: number
  count: number
}

export interface Revenue {
  date_from: string
  date_to: string
  total: number
  count: number
  average: number
  today: RevenueDay
  days: RevenueDay[]
}

export interface WaiterBooking {
  id: number
  full_name: string
  guests_count: number
  booking_date: string
  start_time: string
  end_time: string
  status: BookingStatus
  comment: string
  table_number: number
  table_floor: number
  paid_amount: string | null
  deposit_paid: string | null
  order: Order | null
}

export interface Waiter {
  id: number
  email: string
  first_name: string
  last_name: string
  work_days: number[]
  work_start: string | null
  work_end: string | null
  salary: string | null
}

