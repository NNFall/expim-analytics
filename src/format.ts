import type { ProductId, Platform, Period } from './types'
import type { Totals } from './report'

export const products: Record<ProductId, string> = { A: 'Товар А', B: 'Товар Б' }
export const markets: Record<Platform, string> = { ozon: 'Ozon', wb: 'Wildberries' }
export const expenseNames = { commission: 'Комиссия', ads: 'Реклама', logistics: 'Логистика' }
export const expenseKeys = Object.keys(expenseNames) as (keyof typeof expenseNames)[]
export const metrics = {
  profit: 'Прибыль', revenue: 'Выручка', expenses: 'Расходы', margin: 'Маржинальность', stock: 'Остатки'
}
export type Metric = keyof typeof metrics

const amounts = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 0, maximumFractionDigits: 2 })
export function money(value: number) {
  return amounts.format(value / 100).replace('-', '−') + ' ₽'
}

export function percent(n: number, total: number) {
  return total ? amounts.format(n / total * 100).replace('-', '−') + ' %' : '—'
}
export function margin(t: Totals) { return percent(t.profit, t.revenue) }

export function day(date: string, year = false) {
  return new Date(date).toLocaleDateString('ru-RU', {
    day: 'numeric', month: 'short', year: year ? 'numeric' : undefined, timeZone: 'UTC',
  }).replace(' г.', '')
}
export function rangeLabel({from, to}: Period) {
  if (from === to) return day(to, true)
  const start = from.slice(0,7) === to.slice(0,7) ? Number(from.slice(8)) : day(from, from.slice(0,4) !== to.slice(0,4))
  return start + ' – ' + day(to, true)
}

export function kopecks(input: string) {
  const clean = input.trim().replace(',', '.')
  if (!/^\d{1,12}(?:\.\d{1,2})?$/.test(clean)) throw new Error('Суммы вводятся в рублях, не более двух знаков после запятой.')
  const [whole, cents = ''] = clean.split('.')
  return Number(whole) * 100 + Number(cents.padEnd(2, '0'))
}
