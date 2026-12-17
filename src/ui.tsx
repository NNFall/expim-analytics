import { useEffect, useRef, type ReactNode } from 'react'
import { ArrowDownLeft, ArrowUpRight, ChevronRight, Package, X } from 'lucide-react'
import type { CalculatedSale, ProductId, Platform, StockLot } from './types'
import { day, markets, money, products } from './format'

export type Entry = CalculatedSale | StockLot
export type SelectEntry = (entry: Entry) => void

export function Product({ id }: { id: ProductId }) {
  return <span className="identity"><span className={'product ' + id}><Package size={18}/></span>{products[id]}</span>
}
export function MarketName({ id }: { id: Platform }) {
  return <span className="identity"><span className={'channel ' + id}>{id === 'ozon' ? 'O' : 'WB'}</span>{markets[id]}</span>
}
export function Empty({ text = 'За этот период нет продаж' }: { text?: string }) {
  return <div className="empty">{text}</div>
}

export function Dialog({ title, children, close, drawer = false }: {
  title: string; children: ReactNode; close: () => void; drawer?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const node = ref.current!
    node.showModal()
    return () => node.close()
  }, [])
  return <dialog className={drawer ? 'drawer' : ''} ref={ref} aria-label={title} onCancel={close}
    onClick={e => { if (e.target === e.currentTarget) close() }}>
    <div className="modal-body">
      <header className="modal-head"><h2>{title}</h2><button className="icon" aria-label="Закрыть" onClick={close}><X size={20}/></button></header>
      {children}
    </div>
  </dialog>
}

export function Row({ label, children, strong = false }: { label: ReactNode; children: ReactNode; strong?: boolean }) {
  return <div className={'detail-row' + (strong ? ' strong' : '')}><span>{label}</span><b>{children}</b></div>
}

export function EntryList({ entries, select }: { entries: Entry[]; select: SelectEntry }) {
  return entries.length ? <div className="entry-list">{entries.map(op => <button key={op.id} onClick={() => select(op)}>
    {op.type === 'sale' ? <ArrowUpRight size={17}/> : <ArrowDownLeft size={17}/>}
    <span>{op.id} · {products[op.product]}<small>{day(op.date, true)} · {op.type === 'sale' ? markets[op.platform] : 'Поступление'}</small></span>
    <b>{money(op.qty * op.unitPrice)}<small>{op.qty} шт.</small></b><ChevronRight size={16}/>
  </button>)}</div> : <Empty text="Нет операций"/>
}
