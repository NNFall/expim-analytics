import { ArrowLeft, ChevronRight, Pencil, Trash2 } from 'lucide-react'
import { day, expenseKeys, expenseNames, margin, markets, metrics, money, products, rangeLabel } from './format'
import type { Breakdown } from './Overview'
import { sum, type Report } from './report'
import { Dialog, EntryList, Row, type Entry, type SelectEntry } from './ui'

type Detail = Breakdown | Entry
type Props = {
  data: Report
  stack: Detail[]
  show: (stack: Detail[]) => void
  edit: SelectEntry
  remove: SelectEntry
}

function Financials({ data, focus, select }: { data: Report; focus: Breakdown; select: SelectEntry }) {
  const sales = data.sales.filter(s => typeof focus === 'string' || s[focus.group] === focus.id)
  const total = sum(sales)
  if (focus === 'stock') return <>
    <p className="muted">Общий склад на {day(data.period.to, true)}</p>
    <Row label={data.stock.qty + ' шт.'} strong>{money(data.stock.value)}</Row>
    <h3>Открытые партии</h3>
    {data.lots.filter(l => l.remaining).map(l => <button key={l.id} className="allocation" onClick={() => select(l)}>
      <span>{products[l.product]} · {l.id}<small>{l.remaining} × {money(l.unitPrice)}</small></span>
      <b>{money(l.remaining * l.unitPrice)}</b><ChevronRight size={15}/>
    </button>)}
  </>
  return <>
    <p className="muted">{rangeLabel(data.period)} · {typeof focus === 'object' && focus.group === 'platform' ? focus.title :
      data.market === 'all' ? 'Все площадки' : markets[data.market]}</p>
    <Row label={`Выручка · ${total.qty} шт.`}>{money(total.revenue)}</Row>
    <Row label="Себестоимость по FIFO">{money(total.cost)}</Row>
    <Row label="Расходы">{money(total.expenses)}</Row>
    <div className="subrows">{expenseKeys.map(k => <Row key={k} label={expenseNames[k]}>{money(total[k])}</Row>)}</div>
    <Row label="Прибыль" strong>{money(total.profit)}</Row>
    <Row label="Маржинальность">{margin(total)}</Row>
    <div className="formula">Прибыль = выручка − себестоимость − расходы<br/>Маржинальность = прибыль / выручка × 100%</div>
    <h3>Продажи за период</h3>
    <EntryList entries={sales} select={select}/>
  </>
}

function Movement({ data, entry: e, select }: { data: Report; entry: Entry; select: SelectEntry }) {
  return <>
    <p className="muted">{day(e.date,true)} · {products[e.product]}{e.type === 'sale' && ' · ' + markets[e.platform]}</p>
    <Row label={e.qty + ' шт. × ' + money(e.unitPrice)} strong>{money(e.qty * e.unitPrice)}</Row>
    {e.type === 'sale' ? <>
      <h3>Списание по FIFO</h3>
      {e.allocations.map(a => <button className="allocation" key={a.receiptId}
        onClick={() => select(data.lots.find(l => l.id === a.receiptId)!)}>
        <span>{a.receiptId} · {day(a.date,true)}<small>{a.qty} шт. × {money(a.unitPrice)}</small></span>
        <b>{money(a.qty * a.unitPrice)}</b><ChevronRight size={15}/>
      </button>)}
      <Row label="Себестоимость" strong>{money(e.cost)}</Row>
      <h3>Расходы на продажу</h3>
      {expenseKeys.map(k => <Row label={expenseNames[k]} key={k}>{money(e[k])}</Row>)}
      <Row label="Всего расходов" strong>{money(e.expenses)}</Row>
      <div className="formula">{money(e.revenue)} − {money(e.cost)} − {money(e.expenses)} = {money(e.profit)}</div>
      <Row label="Прибыль" strong>{money(e.profit)}</Row>
      <Row label="Маржинальность">{margin(e)}</Row>
    </> : <>
      <Row label="Списано">{e.qty-e.remaining} шт.</Row>
      <Row label={'Остаток на ' + day(data.period.to, true)}>{e.remaining} шт.</Row>
      <Row label="Стоимость остатка" strong>{money(e.remaining * e.unitPrice)}</Row>
      <h3>Продажи из партии</h3>
      {e.qty === e.remaining && <p className="muted">Списаний пока нет</p>}
      {data.allSales.map(s => {
        const part = s.allocations.find(a => a.receiptId === e.id)
        if (!part) return null
        return <button key={s.id} className="allocation" onClick={() => select(s)}>
          <span>{s.id} · {day(s.date,true)} · {markets[s.platform]}
            <small>{part.qty} шт. × {money(s.unitPrice)}</small></span>
          <b>{money(part.qty * s.unitPrice)}</b><ChevronRight size={15}/>
        </button>
      })}
    </>}
  </>
}

export function Details({ data, stack, show, edit, remove }: Props) {
  const item = stack[stack.length-1]
  const select = (e: Entry) => show([...stack, e])
  const title = typeof item === 'string' ? metrics[item] : 'group' in item ? item.title :
    (item.type === 'sale' ? 'Продажа ' : 'Поступление ') + item.id
  return <Dialog title={title} close={() => show([])} drawer key={stack.length}>
    {stack.length > 1 && <button className="text-link back" onClick={() => show(stack.slice(0,-1))}><ArrowLeft size={15}/>Назад</button>}
    {typeof item === 'string' || 'group' in item ? <Financials data={data} focus={item} select={select}/> :
      <><Movement data={data} entry={item} select={select}/>
        <div className="actions">
          <button className="outline danger" onClick={() => remove(item)}><Trash2 size={16}/>Удалить</button>
          <button className="primary" onClick={() => edit(item)}><Pencil size={16}/>Изменить</button>
        </div></>}
  </Dialog>
}
