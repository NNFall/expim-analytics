import { useState } from 'react'
import { ArrowDown, ArrowUp, ArrowUpRight, ArrowUpDown, ChartNoAxesCombined, ChevronRight, Coins, Package, Percent, Wallet } from 'lucide-react'
import type { Report, Totals } from './report'
import { sum } from './report'
import { ExpenseChart, Trends } from './Charts'
import { Empty, MarketName, Product } from './ui'
import { day, margin, markets, metrics, money, products, type Metric } from './format'
import type { Platform, ProductId } from './types'

const symbols = { profit: ChartNoAxesCombined, revenue: Wallet, expenses: Coins, margin: Percent, stock: Package }
export type Group = 'product' | 'platform'
export type Focus = { title: string; group: Group; id: string }
export type Breakdown = Metric | Focus
type OverviewProps = { data: Report; drill: (focus: Breakdown) => void }

function Indicators({ data, drill }: OverviewProps) {
  const { total, stock } = data
  const values = { profit: money(total.profit), revenue: money(total.revenue), expenses: money(total.expenses),
    margin: margin(total), stock: money(stock.value) }
  const descriptions = {
    profit: 'За вычетом затрат', revenue: 'Продано ' + total.qty + ' шт.', expenses: 'Без себестоимости',
    margin: 'От выручки', stock: stock.qty + ' шт. на ' + day(data.period.to)
  }
  return <section className="indicators" aria-label="Ключевые показатели">
    {(Object.keys(metrics) as Metric[]).map(key => {
      const Icon = symbols[key]
      return <button key={key} className={'indicator ' + key} onClick={() => drill(key)}>
        <span className="metric-name"><Icon size={17}/>{metrics[key]}<ArrowUpRight size={15}/></span>
        <strong className={values[key].length > 11 ? 'long' : ''}>{values[key]}</strong>
        <span className="subtitle">{descriptions[key]}</span>
      </button>
    })}
  </section>
}

const columns = { qty: 'Продано', revenue: 'Выручка', cost: 'Себестоимость', expenses: 'Расходы', profit: 'Прибыль', margin: 'Маржа, %' }
type Column = keyof typeof columns
const score = (t: Totals, key: Column) => key === 'margin' ? t.profit / t.revenue : t[key]

function Figures({ value }: { value: Totals }) {
  return <>
    <td>{value.qty} шт.</td><td>{money(value.revenue)}</td><td>{money(value.cost)}</td>
    <td>{money(value.expenses)}</td><td className={value.profit < 0 ? 'negative' : 'positive'}>{money(value.profit)}</td>
    <td><span className={'badge' + (value.profit < 0 ? ' loss' : '')}>{margin(value)}</span></td>
  </>
}

function Performance({ data, drill }: OverviewProps) {
  const [group, setGroup] = useState<Group>('product')
  const [sort, setSort] = useState<{key: Column; dir: number}>({ key: 'profit', dir: -1 })
  const groups = group === 'product' ? products : markets
  const rows = Object.entries(groups).map(([id,title]) => ({
    id, title, value: sum(data.rows.filter(r => r[group] === id)),
  })).filter(r => r.value.qty).sort((a,b) => sort.dir * (score(a.value, sort.key) - score(b.value, sort.key)))
  return <section className="panel performance">
    <div className="panel-heading">
      <h2>Эффективность</h2>
      <div className="switch">
        <button aria-pressed={group === 'product'} onClick={() => setGroup('product')}>По товарам</button>
        <button aria-pressed={group === 'platform'} onClick={() => setGroup('platform')}>По площадкам</button>
      </div>
    </div>
    {!rows.length ? <Empty/> : <div className="table-scroll">
      <table><thead><tr>
        <th>{group === 'product' ? 'Товар' : 'Площадка'}</th>
        {(Object.keys(columns) as Column[]).map(key => {
          const Arrow = sort.key !== key ? ArrowUpDown : sort.dir === 1 ? ArrowUp : ArrowDown
          return <th key={key} aria-sort={sort.key !== key ? 'none' : sort.dir > 0 ? 'ascending' : 'descending'}>
            <button onClick={() => setSort({ key, dir: sort.key === key ? -sort.dir : -1 })}>{columns[key]}<Arrow size={13}/></button></th>
        })}<th aria-label="Расчёт"/>
      </tr></thead>
      <tbody>{rows.map(({ id, title, value }) =>
        <tr key={id} onClick={() => drill({ id, title, group })}>
          <td><button className="row-button">{group === 'product' ? <Product id={id as ProductId}/> : <MarketName id={id as Platform}/>}</button></td>
          <Figures value={value}/><td><ChevronRight size={16}/></td>
        </tr>)}</tbody>
      <tfoot><tr><td>Итого</td><Figures value={data.total}/><td/></tr></tfoot>
      </table>
    </div>}
  </section>
}

export function Overview({ data, drill }: OverviewProps) {
  return <>
    <Indicators data={data} drill={drill}/>
    <div className="charts"><Trends data={data}/><ExpenseChart total={data.total} open={() => drill('expenses')}/></div>
    <Performance data={data} drill={drill}/>
  </>
}
