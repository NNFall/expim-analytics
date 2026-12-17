import { useState, type FormEvent } from 'react'
import { AlertCircle, CalendarDays, ChevronDown } from 'lucide-react'
import type { Operation, Period, Platform, ProductId } from './types'
import { Dialog } from './ui'
import { kopecks, markets, products, rangeLabel } from './format'
import { nextId } from './state'

function Message({ text }: {text: string}) {
  return text && <p className="error" role="alert"><AlertCircle size={18}/>{text}</p>
}

type EditProps = {
  operations: Operation[]
  initial?: Operation
  defaultDate: string
  close: () => void
  save: (op: Operation) => Promise<void>
}
export function Editor({operations, initial, defaultDate, close, save}: EditProps) {
  const [type, setType] = useState(initial?.type ?? 'sale')
  const [error,setError] = useState('')
  const sale = initial?.type === 'sale' ? initial : undefined
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const field = (name: string) => String(form.get(name) ?? '').trim()
    try {
      const base = {
        id: initial?.id ?? nextId(operations, type), date: field('date'), product: field('product') as ProductId,
        qty: Number(field('qty')), unitPrice: kopecks(field('price')),
      }
      if (!base.unitPrice) throw new Error('Цена должна быть больше нуля.')
      if (type === 'receipt') await save({ ...base, type })
      else await save({ ...base, type, platform: field('platform') as Platform,
        commission: kopecks(field('commission') || '0'), logistics: kopecks(field('logistics') || '0'), ads: kopecks(field('ads') || '0'),
      })
    } catch (ex) { setError((ex as Error).message) }
  }
  return <Dialog title={initial ? 'Изменить ' + initial.id : 'Новая операция'} close={close}>
    {!initial && <div className="switch wide">{(['sale','receipt'] as const).map(t =>
      <button key={t} aria-pressed={t === type} onClick={() => {setType(t); setError('')}}>{t === 'sale' ? 'Продажа' : 'Поступление'}</button>)}</div>}
    <form onSubmit={submit}>
      <div className="fields">
        <label>Дата<input name="date" type="date" min="2000-01-01" max="2100-12-31" required defaultValue={initial?.date ?? defaultDate}/></label>
        <label>Товар<select name="product" defaultValue={initial?.product}>{Object.entries(products).map(([k,v]) => <option value={k} key={k}>{v}</option>)}</select></label>
        {type === 'sale' && <label className="full">Площадка<select name="platform" defaultValue={sale?.platform}>
          {Object.entries(markets).map(([k,v]) => <option value={k} key={k}>{v}</option>)}
        </select></label>}
        <label>Количество, шт.<input name="qty" type="number" min="1" max="1000000" required defaultValue={initial?.qty ?? 1}/></label>
        <label>Цена за шт., ₽<input name="price" inputMode="decimal" placeholder="0,00" required defaultValue={initial ? initial.unitPrice/100 : ''}/></label>
      </div>
      {type === 'sale' && <>
        <h3>Расходы на всю продажу</h3>
        <div className="fields expenses-input">{(['commission','logistics','ads'] as const).map((field,index) =>
          <label key={field}>{['Комиссия','Логистика','Реклама'][index]}, ₽
            <input name={field} inputMode="decimal" placeholder="0,00" defaultValue={sale ? sale[field]/100 : ''}/>
          </label>)}</div>
      </>}
      <Message text={error}/>
      <div className="actions"><button type="button" className="outline" onClick={close}>Отмена</button>
        <button className="primary" type="submit">{initial ? 'Сохранить' : type === 'sale' ? 'Добавить продажу' : 'Добавить поступление'}</button>
      </div>
    </form>
  </Dialog>
}

export function DateFilter({ period, set }: {period: Period; set: (period: Period | null) => void}) {
  const [visible, show] = useState(false)
  const [error, setError] = useState('')
  function change(range: Period | null) {set(range); show(false); setError('')}
  function apply(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const from = String(form.get('from')), to = String(form.get('to'))
    if (from > to) return setError('Начало периода должно быть не позже конца.')
    change({from, to})
  }
  return <>
    <button className="outline range" onClick={() => {show(true); setError('')}} aria-label={'Период ' + rangeLabel(period)}>
      <CalendarDays size={17}/>{rangeLabel(period)}<ChevronDown size={15}/></button>
    {visible && <Dialog title="Период отчёта" close={() => show(false)}>
      <form onSubmit={apply}>
        <div className="fields">
          <label>С даты<input name="from" type="date" min="2000-01-01" max="2100-12-31" defaultValue={period.from} required/></label>
          <label>По дату<input name="to" type="date" min="2000-01-01" max="2100-12-31" defaultValue={period.to} required/></label>
        </div>
        <Message text={error}/>
        <div className="actions"><button type="button" className="outline" onClick={() => change(null)}>Весь период</button><button className="primary">Применить</button></div>
      </form>
    </Dialog>}
  </>
}

export function Confirm({ reset, close, confirm }: {reset: boolean; close: () => void; confirm: () => Promise<void>}) {
  const [error,setError] = useState('')
  return <Dialog title={reset ? 'Вернуть исходные данные?' : 'Удалить операцию?'} close={close}>
    <p>{reset ? 'Изменения в этом браузере будут удалены. В журнале останутся шесть исходных операций.' : 'После удаления изменятся остатки и финансовые показатели. Отменить удаление нельзя.'}</p>
    <Message text={error}/>
    <div className="actions">
      <button className="outline" onClick={close}>Отмена</button>
      <button className="primary danger-fill" onClick={() => confirm().catch(ex => setError(ex.message))}>{reset ? 'Вернуть данные' : 'Удалить'}</button>
    </div>
  </Dialog>
}
