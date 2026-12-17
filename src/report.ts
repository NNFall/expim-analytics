import type { SqlJsStatic } from 'sql.js'
import { calculate } from './fifo'
import reportSql from './report.sql?raw'
import type { Operation, Period, Platform, ProductId, StockLot } from './types'

export type Market = Platform | 'all'
export type Totals = {
  qty: number
  revenue: number
  cost: number
  commission: number
  logistics: number
  ads: number
  expenses: number
  profit: number
}
type Row = Totals & { day: string; product: ProductId; platform: Platform }

export function sum(rows: Totals[]): Totals {
  const result = { qty: 0, revenue: 0, cost: 0, commission: 0, logistics: 0, ads: 0, expenses: 0, profit: 0 }
  for (const row of rows) {
    for (const key of Object.keys(result) as (keyof Totals)[]) {
      result[key] += row[key]
      if (!Number.isSafeInteger(result[key])) throw new Error('Сумма превышает допустимую точность')
    }
  }
  return result
}

export function inventory(lots: StockLot[]) {
  return lots.reduce((acc, lot) => ({
    qty: acc.qty + lot.remaining,
    value: acc.value + lot.remaining * lot.unitPrice,
  }), { qty: 0, value: 0 })
}

export function allDates(operations: Operation[]): Period {
  const days = operations.map(op => op.date).sort()
  const today = new Date().toISOString().slice(0, 10)
  return { from: days[0] ?? today, to: days.at(-1) ?? today }
}

export function report(SQL: SqlJsStatic, operations: Operation[], period: Period, market: Market) {
  // Closing inventory belongs to the whole business. A marketplace filter only
  // applies to sales, and must never change which lots funded those sales.
  const ledger = calculate(operations.filter(op => op.date <= period.to))
  const db = new SQL.Database()
  const rows: Row[] = []
  try {
    db.run(`CREATE TABLE sales (
      day TEXT, product TEXT, platform TEXT, qty INTEGER,
      revenue INTEGER, cost INTEGER, commission INTEGER, logistics INTEGER, ads INTEGER
    )`)
    const insert = db.prepare('INSERT INTO sales VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    for (const s of ledger.sales) {
      insert.run([s.date, s.product, s.platform, s.qty, s.revenue, s.cost, s.commission, s.logistics, s.ads])
    }
    insert.free()
    db.each(reportSql, { ':start': period.from, ':end': period.to, ':market': market },
      row => rows.push(row as Row), () => {})
  } finally {
    db.close()
  }
  const sales = ledger.sales.filter(s => s.date >= period.from && (market === 'all' || market === s.platform))
  const receipts = ledger.lots.filter(l => l.date >= period.from)
  return {
    lots: ledger.lots, allSales: ledger.sales, sales, receipts, rows, period, market,
    total: sum(rows), stock: inventory(ledger.lots),
  }
}

export type Report = ReturnType<typeof report>

export type Step = 'day' | 'week' | 'month' | 'year'
const dayMs = 86400000
export function steps(period: Period): Step[] {
  const days = (Date.parse(period.to) - Date.parse(period.from)) / dayMs + 1
  const options: Step[] = []
  if (days <= 90) options.push('day')
  if (days <= 560) options.push('week')
  if (days <= 3650) options.push('month')
  if (days > 365) options.push('year')
  return options
}

function nextBoundary(time: number, step: Step) {
  const date = new Date(time)
  if (step === 'year') return Date.UTC(date.getUTCFullYear() + 1, 0)
  if (step === 'month') return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1)
  if (step === 'week') return time + (7 - (date.getUTCDay() + 6) % 7) * dayMs
  return time + dayMs
}

export function series(data: Report, step: Step) {
  const { period, rows, allSales, lots } = data
  const end = Date.parse(period.to)
  // Reconstruct daily closing inventory backwards, including all channels.
  const changes = new Map<string, number>()
  function change(date: string, value: number) {
    changes.set(date, (changes.get(date) ?? 0) + value)
  }
  for (const lot of lots) {
    if (lot.date >= period.from) change(lot.date, lot.qty * lot.unitPrice)
  }
  for (const s of allSales) {
    if (s.date >= period.from) change(s.date, -s.cost)
  }
  const points = []
  let stock = data.stock.value
  for (let t = Date.parse(period.from); t <= end; t = nextBoundary(t, step)) {
    const from = new Date(t).toISOString().slice(0, 10)
    const to = new Date(Math.min(end, nextBoundary(t, step) - dayMs)).toISOString().slice(0, 10)
    const totals = sum(rows.filter(r => r.day >= from && r.day <= to))
    points.push({ from, to, ...totals, stock: 0 })
  }
  for (const point of [...points].reverse()) {
    point.stock = stock
    for (const [day, value] of changes) {
      if (day >= point.from && day <= point.to) stock -= value
    }
  }
  return points
}
