import type { Allocation, CalculatedSale, Ledger, Operation, ProductId, StockLot } from './types'

function isValidDate(date: string): boolean {
  if (typeof date !== 'string' || !/^(?:20\d{2}|2100)-\d{2}-\d{2}$/.test(date)) return false
  const time = Date.parse(date)
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === date
}

function validateMoney(value: number, id: string, field: string, min = 0) {
  if (!Number.isSafeInteger(value) || value < min) {
    throw new Error(`Операция ${id}: ${field} должна быть целым числом копеек от ${min} до ${Number.MAX_SAFE_INTEGER}`)
  }
}

function validate(operations: readonly Operation[]) {
  const ids = new Set<string>()
  for (const op of operations) {
    if (!op || typeof op !== 'object' || Array.isArray(op)) {
      throw new Error('Каждая операция должна быть объектом')
    }
    const { id } = op
    if (typeof id !== 'string' || !id.trim()) throw new Error('У операции нет корректного ID')
    if (ids.has(id)) throw new Error(`Повторяющийся ID операции: ${id}`)
    ids.add(id)

    if (op.type !== 'receipt' && op.type !== 'sale') {
      throw new Error(`Операция ${id}: неизвестный тип операции`)
    }
    if (!isValidDate(op.date)) {
      throw new Error(`Операция ${id}: неверная дата, ожидается ГГГГ-ММ-ДД за 2000-2100 годы`)
    }
    if (op.product !== 'A' && op.product !== 'B') {
      throw new Error(`Операция ${id}: неизвестный товар`)
    }
    if (!Number.isInteger(op.qty) || op.qty < 1 || op.qty > 1_000_000) {
      throw new Error(`Операция ${id}: количество должно быть целым числом от 1 до 1 000 000`)
    }
    validateMoney(op.unitPrice, id, 'цена', 1)
    if (op.type === 'sale') {
      if (op.platform !== 'ozon' && op.platform !== 'wb') {
        throw new Error(`Продажа ${id}: неизвестная площадка`)
      }
      validateMoney(op.commission, id, 'комиссия')
      validateMoney(op.logistics, id, 'логистика')
      validateMoney(op.ads, id, 'реклама')
    }
  }
}

function checked(amount: number, id: string): number {
  if (!Number.isSafeInteger(amount)) throw new Error(`Операция ${id}: переполнение суммы в копейках`)
  return amount
}

export function calculate(operations: readonly Operation[]): Ledger {
  if (!Array.isArray(operations)) throw new Error('Ожидается массив операций')
  const ordered: Operation[] = [...operations]
  validate(ordered)
  ordered.sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1
    if (a.type === b.type) return 0
    return a.type === 'receipt' ? -1 : 1
  })

  const lots: StockLot[] = []
  const sales: CalculatedSale[] = []
  const queues: Record<ProductId, StockLot[]> = { A: [], B: [] }
  const next = { A: 0, B: 0 }
  const totals = { purchases: 0, revenue: 0, expenses: 0, profit: 0 }

  for (const op of ordered) {
    const { id, product, qty, unitPrice } = op
    const queue = queues[product]
    if (op.type === 'receipt') {
      // Общая стоимость закупок ограничивает и себестоимость списаний, и стоимость остатков.
      totals.purchases = checked(totals.purchases + qty * unitPrice, id)
      const lot = { ...op, remaining: qty }
      lots.push(lot)
      queue.push(lot)
      continue
    }

    const allocations: Allocation[] = []
    let needed = qty
    let cost = 0
    while (needed > 0) {
      const lot = queue[next[product]]
      if (!lot) {
        throw new Error(`Продажа ${id}: недостаточно товара ${product} на ${op.date}, не хватает ${needed} шт.`)
      }
      const taken = Math.min(needed, lot.remaining)
      allocations.push({ receiptId: lot.id, date: lot.date, qty: taken, unitPrice: lot.unitPrice })
      cost += taken * lot.unitPrice
      needed -= taken
      lot.remaining -= taken
      if (lot.remaining === 0) next[product]++
    }

    const revenue = qty * unitPrice
    const expenses = op.commission + op.logistics + op.ads
    totals.revenue = checked(totals.revenue + revenue, id)
    totals.expenses = checked(totals.expenses + expenses, id)
    const profit = checked(revenue - cost - expenses, id)
    totals.profit = checked(totals.profit + profit, id)
    sales.push({ ...op, allocations, revenue, cost, expenses, profit })
  }

  return { sales, lots }
}
