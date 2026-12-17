import { describe, expect, it } from 'vitest'
import { calculate } from './fifo'
import { seed } from './seed'
import type { Operation, Receipt, Sale } from './types'

const receipt: Receipt = {
  id: 'R', type: 'receipt', date: '2026-12-05', product: 'A', qty: 1, unitPrice: 100,
}
const sale: Sale = {
  id: 'S', type: 'sale', date: '2026-12-05', product: 'A', platform: 'ozon',
  qty: 1, unitPrice: 300, commission: 0, logistics: 0, ads: 0,
}
const max = Number.MAX_SAFE_INTEGER

describe('calculate', () => {
  it('возвращает пустой журнал для пустого списка', () => {
    expect(calculate([])).toEqual({ sales: [], lots: [] })
  })

  it('воспроизводит продажи и остатки из задания в копейках', () => {
    const { sales, lots } = calculate([...seed].reverse())
    expect(sales).toMatchObject([
      { id: 'S-001', revenue: 300_000, cost: 180_000, expenses: 55_000, profit: 65_000 },
      { id: 'S-002', revenue: 150_000, cost: 100_000, expenses: 30_000, profit: 20_000 },
      { id: 'S-003', revenue: 240_000, cost: 120_000, expenses: 44_000, profit: 76_000 },
    ])
    expect(lots).toMatchObject([
      { id: 'R-001', remaining: 0 },
      { id: 'R-002', remaining: 1 },
      { id: 'R-003', remaining: 3 },
    ])
    expect(sales.reduce((sum, s) => sum + s.profit, 0)).toBe(161_000)
    expect(lots.reduce((sum, lot) => sum + lot.remaining * lot.unitPrice, 0)).toBe(280_000)
  })

  it('сначала приходует все партии дня и списывает общий остаток Ozon и WB в исходном порядке', () => {
    const ozon = { ...sale, id: 'S-2' }
    const wb: Sale = { ...sale, id: 'S-1', platform: 'wb', qty: 2 }
    const first = { ...receipt, id: 'R-2', qty: 2 }
    const second = { ...receipt, id: 'R-1', unitPrice: 201 }
    const operations = [ozon, first, wb, second]
    const original = structuredClone(operations)

    const { sales, lots } = calculate(operations)
    expect(operations).toEqual(original)
    expect(lots).toEqual([{ ...first, remaining: 0 }, { ...second, remaining: 0 }])
    const fromFirst = { receiptId: 'R-2', date: first.date, qty: 1, unitPrice: 100 }
    const fromSecond = { receiptId: 'R-1', date: second.date, qty: 1, unitPrice: 201 }
    expect(sales).toEqual([
      { ...ozon, allocations: [fromFirst], revenue: 300, cost: 100, expenses: 0, profit: 200 },
      { ...wb, allocations: [fromFirst, fromSecond], revenue: 600, cost: 301, expenses: 0, profit: 299 },
    ])
  })

  it('пересчитывает списания при добавлении более ранней партии задним числом', () => {
    const earlier = { ...receipt, id: 'R-old', date: '2026-11-30', unitPrice: 405 }
    expect(calculate([receipt, sale]).sales[0]).toMatchObject({ profit: 200 })
    const { sales, lots } = calculate([receipt, sale, earlier])
    expect(sales[0]).toMatchObject({ cost: 405, profit: -105, allocations: [{ receiptId: 'R-old' }] })
    expect(lots.map(lot => lot.remaining)).toEqual([0, 1])
  })

  it('не покрывает дефицит на дату продажи будущим поступлением или другим товаром', () => {
    const operations: Operation[] = [
      { ...receipt, id: 'R-late', date: '2026-12-06' },
      { ...receipt, id: 'R-B', product: 'B' },
      receipt,
      { ...sale, id: 'S-short', qty: 2 },
    ]
    expect(() => calculate(operations)).toThrow(/S-short.*недостаточно товара A.*2026-12-05.*1 шт/)
  })
})

describe('проверка операций', () => {
  it('проверяет формат журнала и его записей до сортировки', () => {
    expect(() => calculate(null as unknown as Operation[])).toThrow(/массив операций/)
    expect(() => calculate([receipt, null as unknown as Operation])).toThrow(/объектом/)
  })

  it('принимает граничные даты, високосный день и допустимые максимумы', () => {
    const { lots } = calculate([
      { ...receipt, date: '2000-01-01', qty: 1_000_000, unitPrice: 1 },
      { ...receipt, id: 'R-2', date: '2000-02-29', unitPrice: 1 },
      { ...receipt, id: 'R-3', date: '2100-12-31', unitPrice: max - 1_000_001 },
    ])
    expect(lots).toHaveLength(3)
  })

  it.each([
    '1999-12-31', '2101-01-01', '2100-02-29', '2026-04-31', '2026-13-01',
    '2026-2-01', '2026-01-01T00:00:00Z', '',
  ])('отклоняет дату "%s"', date => {
    expect(() => calculate([{ ...receipt, date }])).toThrow(/дата/)
  })

  it('проверяет уникальность ID между поступлениями и продажами', () => {
    expect(() => calculate([receipt, { ...sale, id: receipt.id }])).toThrow(/Повторяющийся ID/)
  })

  it.each<[string, unknown, RegExp]>([
    ['id', '  ', /ID/],
    ['id', 42, /ID/],
    ['type', 'return', /тип/],
    ['date', undefined, /дата/],
    ['product', 'C', /товар/],
    ['platform', 'other', /площадка/],
    ['qty', 0, /количество/],
    ['qty', 1.5, /количество/],
    ['qty', 1_000_001, /количество/],
    ['qty', '1', /количество/],
    ['unitPrice', 0, /цена/],
    ['unitPrice', -1, /цена/],
    ['unitPrice', 1.5, /цена/],
    ['unitPrice', NaN, /цена/],
    ['unitPrice', max + 1, /цена/],
    ['commission', -1, /комиссия/],
    ['logistics', 0.5, /логистика/],
    ['ads', undefined, /реклама/],
    ['ads', max + 1, /реклама/],
  ])('отклоняет поле %s со значением %s', (field, value, message) => {
    expect(() => calculate([receipt, { ...sale, [field]: value }])).toThrow(message)
  })

  const pair = { ...receipt, qty: 2 }
  const nextSale = { ...sale, id: 'S-2' }
  it.each<[string, Operation[]]>([
    ['стоимость партии', [{ ...pair, unitPrice: max }]],
    ['выручка', [pair, { ...sale, qty: 2, unitPrice: max }]],
    ['расходы', [receipt, { ...sale, commission: max, ads: 1 }]],
    ['убыток', [{ ...receipt, unitPrice: max }, { ...sale, commission: max }]],
    ['итог закупок', [{ ...receipt, unitPrice: max }, { ...receipt, id: 'R-2' }]],
    ['итог выручки', [pair, { ...sale, unitPrice: max }, nextSale]],
    ['итог расходов', [pair, { ...sale, commission: max }, { ...nextSale, ads: 1 }]],
    ['итог убытка', [pair, { ...sale, commission: max, unitPrice: 100 }, { ...nextSale, unitPrice: 1 }]],
  ])('выявляет переполнение: %s', (_, operations) => {
    expect(() => calculate(operations)).toThrow(/переполнение/)
  })
})
