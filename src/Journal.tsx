import { useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, ChevronRight, Search } from 'lucide-react'
import { day, markets, money, products } from './format'
import { inventory, type Report } from './report'
import { Empty, MarketName, Product, type Entry, type SelectEntry } from './ui'
import type { ProductId } from './types'

type Props = { data: Report; select: SelectEntry }

export function Journal({ data, select }: Props) {
  const [mode, setMode] = useState('Все')
  const [query, setQuery] = useState('')
  const entries: Entry[] = [
    ...(mode !== 'Поступления' ? data.sales : []),
    ...(mode !== 'Продажи' && data.market === 'all' ? data.receipts : [])
  ].filter(e => [e.id, products[e.product], e.type === 'sale' ? markets[e.platform] : '', day(e.date, true)].join(' ')
    .toLowerCase().includes(query.trim().toLowerCase())).reverse().sort((a,b) => b.date.localeCompare(a.date))

  return <section className="panel journal">
    <div className="panel-heading">
      <div className="switch">{['Все','Продажи','Поступления'].map(label =>
        <button key={label} aria-pressed={mode === label} onClick={() => setMode(label)}>{label}</button>)}</div>
      <label className="search"><Search size={16}/><input aria-label="Поиск операций" type="search" placeholder="Поиск операций" value={query} onChange={e => setQuery(e.target.value)}/></label>
    </div>
    {!entries.length ? <Empty text={mode === 'Поступления' && data.market !== 'all'
      ? 'Поступления относятся ко всем площадкам' : 'Операции не найдены'}/> :
    <div className="table-scroll"><table><thead><tr>
      <th>Операция</th><th>Дата</th><th>Товар</th><th>Площадка</th><th>Кол-во</th><th>Цена за шт.</th><th>Сумма</th><th>Прибыль</th><th aria-label="Расчёт"/>
    </tr></thead><tbody>
      {entries.map(e => <tr key={e.id} onClick={() => select(e)}>
        <td><button className="row-button">
          {e.type === 'sale' ? <ArrowUpRight size={18} className="teal"/> : <ArrowDownLeft size={18} className="violet"/>}
          <span>{e.type === 'sale' ? 'Продажа' : 'Поступление'}<small>{e.id}</small></span></button></td>
        <td>{day(e.date,true)}</td><td>{products[e.product]}</td>
        <td>{e.type === 'sale' ? <MarketName id={e.platform}/> : '—'}</td>
        <td>{e.qty} шт.</td><td>{money(e.unitPrice)}</td><td>{money(e.qty * e.unitPrice)}</td>
        <td className={e.type === 'receipt' ? '' : e.profit < 0 ? 'negative' : 'positive'}>{e.type === 'sale' ? money(e.profit) : '—'}</td>
        <td><ChevronRight size={16}/></td></tr>)}
    </tbody></table></div>}
  </section>
}

export function Warehouse({ data, select }: Props) {
  const [filter, setFilter] = useState<'all' | ProductId>('all')
  const items = data.lots.filter(l => filter === 'all' || l.product === filter)
  return <>
    <div className="stock-summary">
      {(['all','A','B'] as const).map(id => {
        const { qty, value } = inventory(data.lots.filter(l => id === 'all' || l.product === id))
        return <button className="stock-filter" key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>
          {id === 'all' ? 'Весь склад' : <Product id={id}/>}<strong>{money(value)}</strong><small>{qty} шт.</small>
        </button>
      })}
    </div>
    <section className="panel">
      <div className="panel-heading"><h2>Партии на складе</h2><span className="muted">На {day(data.period.to,true)}</span></div>
      {!items.length ? <Empty text="На эту дату нет поступлений"/> :
      <div className="table-scroll"><table><thead><tr>
        <th>Партия</th><th>Поступление</th><th>Товар</th><th>Закупка за шт.</th><th>Получено</th><th>Списано</th><th>Остаток</th><th>Стоимость остатка</th><th aria-label="Расчёт"/>
      </tr></thead><tbody>
        {items.map(l => <tr key={l.id} onClick={() => select(l)}>
          <td><button className="row-button">{l.id}</button></td><td>{day(l.date,true)}</td>
          <td>{products[l.product]}</td><td>{money(l.unitPrice)}</td><td>{l.qty} шт.</td><td>{l.qty-l.remaining} шт.</td>
          <td>{l.remaining} шт.</td><td>{money(l.unitPrice*l.remaining)}</td><td><ChevronRight size={16}/></td>
        </tr>)}
      </tbody></table></div>}
    </section>
  </>
}
