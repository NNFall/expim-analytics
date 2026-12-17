import { useState } from 'react'
import { ChartNoAxesCombined, ChevronDown } from 'lucide-react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { series, steps, type Report, type Step, type Totals } from './report'
import { day, expenseKeys, expenseNames, money, rangeLabel } from './format'
import { Empty } from './ui'

const lines = [
  { id: 'stock', title: 'Остатки', color: '#8263e6' },
  { id: 'revenue', title: 'Выручка', color: '#00a680' },
  { id: 'profit', title: 'Прибыль', color: '#f19639' },
] as const
const labels = { day: 'По дням', week: 'По неделям', month: 'По месяцам', year: 'По годам' }

function tick(value: number) {
  if (Math.abs(value) >= 1e8) return +(value / 1e8).toFixed(2) + ' млн'
  if (Math.abs(value) >= 1e6) return +(value / 1e5).toFixed(1) + ' тыс.'
  return money(value).replace(' ₽', '')
}

export function Trends({ data }: { data: Report }) {
  const options = steps(data.period)
  const [chosen, setChosen] = useState<Step>('day')
  const [hidden, setHidden] = useState<string[]>([])
  const step = options.includes(chosen) ? chosen : options[0]
  const points = series(data, step)
  const active = lines.filter(l => !hidden.includes(l.id))
  const short = (s: string) => {
    if (step === 'year') return s.slice(0, 4)
    if (step === 'month') return s.slice(5, 7) + '.' + s.slice(2, 4)
    return day(s).replace('.', '')
  }
  return <section className="panel trend">
    <div className="panel-heading">
      <h2>Динамика показателей</h2>
      <label className="step-select"><select aria-label="Группировка по времени" value={step} onChange={e => setChosen(e.target.value as Step)}>
        {options.map(o => <option key={o} value={o}>{labels[o]}</option>)}
      </select><ChevronDown size={15}/></label>
    </div>
    <div className="legend">
      {lines.map(l => <button key={l.id} aria-pressed={!hidden.includes(l.id)}
        onClick={() => setHidden(hidden.includes(l.id) ? hidden.filter(k => k !== l.id) : active.length === 1 ? [] : [...hidden, l.id])}>
        <i style={{ background: l.color }}/>{l.title}</button>)}
    </div>
    <div className="plot">
      {points.every(p => active.every(l => !p[l.id])) ? <div className="no-chart"><ChartNoAxesCombined/><Empty text="Нет данных за период"/></div> :
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <AreaChart data={points} margin={{ top: 10, left: 0, right: 24, bottom: 0 }}>
          <defs>{lines.map(l => <linearGradient key={l.id} id={l.id} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={l.color} stopOpacity={0.19}/>
            <stop offset="100%" stopColor={l.color} stopOpacity={0.012}/>
          </linearGradient>)}</defs>
          <CartesianGrid vertical={false} strokeDasharray="4 4" stroke="#e5e9ec"/>
          <XAxis dataKey="from" tickFormatter={short} tickLine={false} tickMargin={10}
            axisLine={false} minTickGap={20} interval="preserveStartEnd" padding={{left: 4, right: 2}}/>
          <YAxis width={50} tickFormatter={tick} axisLine={false} tickLine={false} tickMargin={10} tickCount={5}/>
          <Tooltip isAnimationActive={false} cursor={{ strokeDasharray: '3 3', stroke: '#92a4b0' }}
            content={({ active: show, payload }) => {
              const p = payload?.[0]?.payload
              if (!p || !show) return null
              return <div className="plot-tip"><b>{rangeLabel(p)}</b>{active.map(l =>
                <div key={l.id}><i style={{background:l.color}}/>{l.title}<b>{money(p[l.id])}</b></div>)}</div>
            }}/>
          {active.map(l => <Area key={l.id} type="monotone" dataKey={l.id} name={l.title}
            stroke={l.color} strokeWidth={2.6} fill={'url(#' + l.id + ')'} isAnimationActive={false}
            dot={points.length <= 14 ? {r: 3.6, fill: '#fff', strokeWidth: 2.2} : false}
            activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }}/>)}
        </AreaChart>
      </ResponsiveContainer>}
    </div>
  </section>
}

export function ExpenseChart({ total, open }: { total: Totals; open: () => void }) {
  const colors = { commission: '#8263e6', ads: '#0db998', logistics: '#ffb452' }
  const [hover, setHover] = useState<keyof typeof colors | null>(null)
  const weights = expenseKeys.map(k => total.expenses ? total[k] / total.expenses * 100 : 0)
  return <section className="panel breakdown">
    <div className="panel-heading"><h2>Структура расходов</h2>
      <button className="text-link" onClick={open}>Подробнее</button>
    </div>
    <div className="expense-body">
      <div className="ring">
        <svg viewBox="0 0 120 120" role="img" aria-label="Доли расходов">
          {!total.expenses && <circle cx="60" cy="60" r="52" stroke="#e6edef" fill="none" strokeWidth="14"/>}
          {expenseKeys.map((k, i) => {
            const size = weights[i]
            const gap = size === 100 ? 0 : Math.min(size / 2, 0.65)
            return size ? <circle key={k} cx="60" cy="60" r="52" fill="none" stroke={colors[k]}
              strokeWidth={hover === k ? 16 : 14} pathLength={100} transform="rotate(-90 60 60)"
              strokeDasharray={`${size-gap} ${100-size+gap}`} strokeDashoffset={-weights.slice(0,i).reduce((a,b)=>a+b,0)-gap/2}
              onMouseEnter={() => setHover(k)} onMouseLeave={() => setHover(null)}/> : null
          })}
        </svg>
        <div><small>{hover ? expenseNames[hover] : 'Всего'}</small><strong>{money(hover ? total[hover] : total.expenses)}</strong></div>
      </div>
      <div className="expense-legend">{expenseKeys.map((k,i) => <button key={k}
        onMouseEnter={() => setHover(k)} onMouseLeave={() => setHover(null)} onClick={open}>
        <i style={{background: colors[k]}}/><span>{expenseNames[k]}</span>
        <b>{money(total[k])}</b><small>{weights[i].toLocaleString('ru-RU', {maximumFractionDigits:1})}%</small>
      </button>)}</div>
    </div>
  </section>
}
