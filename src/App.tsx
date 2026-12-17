import { useEffect, useMemo, useState } from 'react'
import { ArrowLeftRight, Boxes, Check, ChevronDown, Download, LayoutDashboard, Plus, RotateCcw, Store, X } from 'lucide-react'
import type { SqlJsStatic } from 'sql.js'
import { calculate } from './fifo'
import { seed } from './seed'
import { markets, products } from './format'
import { allDates, report, type Market, type Report } from './report'
import type { Operation, Period } from './types'
import { persist, restore, watch } from './state'
import { type Breakdown, Overview } from './Overview'
import { Journal, Warehouse } from './Journal'
import { Details } from './Details'
import { Confirm, DateFilter, Editor } from './Forms'
import type { Entry } from './ui'

const pages = [
  { title: 'Обзор бизнеса', name: 'Обзор', icon: LayoutDashboard },
  { title: 'Журнал операций', name: 'Операции', icon: ArrowLeftRight },
  { title: 'Остатки товаров', name: 'Склад', icon: Boxes },
]
type Modal = { kind: 'edit'; original?: Operation } | { kind: 'remove'; original: Operation } | { kind: 'reset' }

function download(data: Report, warehouse: boolean) {
  const rub = (v: number) => (v/100).toFixed(2).replace('.', ',')
  const rows = warehouse
    ? [['Дата', 'Партия','Товар','Количество','Цена, руб.','Остаток, шт.','Стоимость остатка, руб.'],
        ...data.lots.map(l => [l.date,l.id,products[l.product],l.qty,rub(l.unitPrice),l.remaining,rub(l.remaining*l.unitPrice)])]
    : [['Дата','Продажа','Товар','Площадка','Количество','Цена','Выручка','Себестоимость FIFO','Комиссия','Логистика','Реклама','Расходы','Прибыль','Маржинальность, %'],
        ...data.sales.map(s => [s.date,s.id,products[s.product],markets[s.platform],s.qty,rub(s.unitPrice),rub(s.revenue),rub(s.cost),
          rub(s.commission),rub(s.logistics),rub(s.ads),rub(s.expenses),rub(s.profit),(100*s.profit/s.revenue).toFixed(2).replace('.',',')])]
  const csv = rows.map(row => row.join(';')).join('\r\n')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob(['\ufeff',csv], { type:'text/csv;charset=utf-8' }))
  link.download = `expim-${warehouse ? 'stock' : 'sales'}-${data.period.to}.csv`
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

export function App({ SQL }: { SQL: SqlJsStatic }) {
  const [{operations, saved, warning}, setJournal] = useState(restore)
  const [custom, setPeriod] = useState<Period | null>(null)
  const [market, setMarket] = useState<Market>('all')
  const [page, go] = useState(0)
  const [stack, show] = useState<(Breakdown | Entry)[]>([])
  const [modal, setModal] = useState<Modal | null>(null)
  const [notice, notify] = useState('')
  const period = useMemo(() => custom ?? allDates(operations), [custom, operations])
  const data = useMemo(() => report(SQL, operations, period, market), [SQL, operations, period, market])
  useEffect(() => {
    if (!notice) return
    const id = setTimeout(() => notify(''), 3500)
    return () => clearTimeout(id)
  }, [notice])
  useEffect(() => {
    function sync() {
      if (modal) return
      const current = restore()
      if (current.saved !== saved) {
        setJournal(current)
        show([])
        notify('Журнал обновлён в другой вкладке')
      }
    }
    sync()
    return watch(sync)
  }, [modal, saved])
  async function commit(next: Operation[], message: string) {
    calculate(next)
    let updated
    try { updated = await persist(next, saved, modal?.kind === 'reset') }
    catch (ex) {
      if (ex instanceof DOMException) throw new Error('Невозможно сохранить журнал. Проверьте доступ к хранилищу браузера.')
      throw ex
    }
    setJournal({ operations: next, saved: updated, warning: '' })
    setModal(null)
    show([])
    notify(message)
  }
  async function save(op: Operation) {
    const changed = operations.some(e => e.id === op.id)
    const next = changed ? operations.map(e => e.id === op.id ? op : e) : [...operations, op]
    const outside = op.date < period.from || op.date > period.to
    const hidden = page !== 2 && market !== 'all' && (op.type === 'receipt' ? page === 1 : op.platform !== market)
    const resetPeriod = custom && outside
    await commit(next, (changed ? 'Операция изменена' : 'Операция добавлена') + (resetPeriod || hidden ? ' · Фильтр изменён' : ''))
    if (resetPeriod) setPeriod(null)
    if (hidden) setMarket('all')
  }
  async function confirm() {
    if (modal?.kind === 'reset') {
      await commit(seed, 'Исходные данные восстановлены')
      setMarket('all')
      setPeriod(null)
      go(0)
    } else if (modal?.kind === 'remove') {
      await commit(operations.filter(e => e.id !== modal.original.id), 'Операция удалена')
    }
  }
  const exportLabel = page === 2 ? 'Скачать остатки в CSV' : 'Скачать отчёт о продажах в CSV'
  return <>
    <header className="top"><div className="wrap">
      <a className="brand" href="./" aria-label="EXPIM, обзор" onClick={e => {e.preventDefault(); go(0)}}>
        <img src="./mark.svg" alt="" width="34" height="34"/>EXPIM
      </a>
      <nav aria-label="Разделы">{pages.map(({name,icon: Icon},i) =>
        <button key={name} onClick={() => go(i)} aria-current={page === i ? 'page' : undefined}><Icon size={18}/>{name}</button>
      )}</nav>
      <div className="toolbar">
        <span className="demo"><i/>Демоданные</span>
        <button className="icon" title="Вернуть исходные данные" aria-label="Вернуть исходные данные" onClick={() => setModal({kind:'reset'})}><RotateCcw size={18}/></button>
        <button className="icon" title={exportLabel} aria-label={exportLabel} onClick={() => download(data, page === 2)}><Download size={18}/></button>
      </div>
    </div></header>
    <main className="wrap">
      <div className="page-head">
        <h1>{pages[page].title}</h1>
        <div className="filters">
          {page !== 2 && <label className="outline market">
            <Store size={17}/><select aria-label="Фильтр площадки" value={market} onChange={e => setMarket(e.target.value as Market)}>
              <option value="all">Все площадки</option><option value="ozon">Ozon</option><option value="wb">Wildberries</option>
            </select><ChevronDown size={15}/>
          </label>}
          <DateFilter period={period} set={setPeriod}/>
          <button className="primary create" onClick={() => setModal({kind:'edit'})}><Plus size={19}/>Добавить операцию</button>
        </div>
      </div>
      {warning && <p className="error">{warning}</p>}
      {page === 0 && <Overview data={data} drill={item => show([item])}/>}
      {page === 1 && <Journal data={data} select={item => show([item])}/>}
      {page === 2 && <Warehouse data={data} select={item => show([item])}/>}
    </main>
    {notice && <div className="toast" role="status"><Check size={18}/>{notice}<button className="icon" aria-label="Скрыть" onClick={() => notify('')}><X size={15}/></button></div>}
    {!!stack.length && !modal && <Details data={data} stack={stack} show={show}
      edit={original => setModal({kind:'edit',original})} remove={original => setModal({kind:'remove',original})}/>}
    {modal && (modal.kind === 'edit' ?
      <Editor operations={operations} defaultDate={period.to} initial={modal.original} save={save} close={() => setModal(null)}/> :
      <Confirm reset={modal.kind === 'reset'} close={() => setModal(null)} confirm={confirm}/>)}
  </>
}
