import type { Operation } from './types'

export const seed: Operation[] = [
  { id: 'R-001', type: 'receipt', date: '2026-12-01', product: 'A', qty: 1, unitPrice: 80_000 },
  { id: 'R-002', type: 'receipt', date: '2026-12-03', product: 'A', qty: 3, unitPrice: 100_000 },
  { id: 'R-003', type: 'receipt', date: '2026-12-04', product: 'B', qty: 5, unitPrice: 60_000 },
  {
    id: 'S-001', type: 'sale', date: '2026-12-05', platform: 'ozon', product: 'A',
    qty: 2, unitPrice: 150_000, commission: 30_000, logistics: 10_000, ads: 15_000,
  },
  {
    id: 'S-002', type: 'sale', date: '2026-12-06', platform: 'wb', product: 'A',
    qty: 1, unitPrice: 150_000, commission: 15_000, logistics: 5_000, ads: 10_000,
  },
  {
    id: 'S-003', type: 'sale', date: '2026-12-07', platform: 'ozon', product: 'B',
    qty: 2, unitPrice: 120_000, commission: 24_000, logistics: 12_000, ads: 8_000,
  },
]
