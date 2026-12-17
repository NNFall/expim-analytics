import { calculate } from './fifo'
import { seed } from './seed'
import type { Operation } from './types'

const key = 'expim.demo.operations.v1'

export function restore() {
  try {
    const saved = localStorage.getItem(key)
    const operations: Operation[] = saved === null ? seed : JSON.parse(saved)
    calculate(operations)
    return { operations, saved, warning: '' }
  } catch {
    return { operations: seed, saved: undefined, warning: 'Не удалось прочитать журнал. Открыты исходные данные. Сохранение отключено до сброса данных.' }
  }
}

export async function persist(operations: Operation[], expected: string | null | undefined, reset: boolean) {
  function write() {
    if (expected === undefined && !reset) throw new Error('Сначала верните исходные данные через кнопку сброса.')
    if (expected !== undefined && localStorage.getItem(key) !== expected) {
      throw new Error('Журнал изменён в другой вкладке. Закройте форму и повторите операцию.')
    }
    const saved = JSON.stringify(operations)
    localStorage.setItem(key, saved)
    return saved
  }
  return navigator.locks ? navigator.locks.request(key, write) : write()
}

export function watch(onChange: () => void) {
  function receive(event: StorageEvent) {
    if (event.key === key || event.key === null) onChange()
  }
  window.addEventListener('storage', receive)
  return () => window.removeEventListener('storage', receive)
}

export function nextId(operations: Operation[], type: Operation['type']) {
  const prefix = type === 'sale' ? 'S-' : 'R-'
  const max = operations.filter(o => o.type === type).reduce((n, o) => Math.max(n, Number(o.id.slice(2)) || 0), 0)
  return prefix + String(max + 1).padStart(3, '0')
}
