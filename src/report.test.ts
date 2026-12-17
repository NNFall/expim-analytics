import initSqlJs, { type SqlJsStatic } from 'sql.js'
import { beforeAll, describe, expect, it } from 'vitest'
import { allDates, report, series } from './report'
import { seed } from './seed'

let SQL: SqlJsStatic
beforeAll(async () => { SQL = await initSqlJs() })

describe('SQL report', () => {
  it('сверяет финансовый итог и ежедневный остаток', () => {
    const data = report(SQL, seed, allDates(seed), 'all')
    expect(data.total).toEqual({ qty: 5, revenue: 690000, cost: 400000, expenses: 129000,
      commission: 69000, logistics: 27000, ads: 33000, profit: 161000 })
    expect(data.stock).toEqual({ qty: 4, value: 280000 })
    expect(series(data, 'day').map(p => p.stock)).toEqual([80000,80000,380000,680000,500000,400000,280000])
  })

  it('сохраняет исторический FIFO и общий склад при фильтрации', () => {
    const data = report(SQL, seed, { from: '2026-12-06', to: '2026-12-07' }, 'wb')
    expect(data.total).toMatchObject({ revenue: 150000, cost: 100000, expenses: 30000, profit: 20000 })
    expect(data.sales[0].allocations[0].receiptId).toBe('R-002')
    expect(series(data, 'day').map(p => p.stock)).toEqual([400000,280000])
    expect(data.receipts).toHaveLength(0)
  })

  it('фиксирует остаток на конец периода без продаж', () => {
    const data = report(SQL, seed, { from: '2026-12-02', to: '2026-12-03' }, 'all')
    expect(data.total.revenue).toBe(0)
    expect(data.stock).toEqual({ qty: 4, value: 380000 })
    expect(data.sales).toHaveLength(0)
  })
})
