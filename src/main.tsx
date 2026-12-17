import { createRoot } from 'react-dom/client'
import initSqlJs from 'sql.js'
import wasm from 'sql.js/dist/sql-wasm.wasm?url'
import '@fontsource-variable/inter'
import '@fontsource-variable/manrope'
import './styles.css'
import { App } from './App'

const root = createRoot(document.getElementById('root')!)
root.render(<div className="loading">Собираем отчёт…</div>)
initSqlJs({ locateFile: () => wasm })
  .then(SQL => root.render(<App SQL={SQL}/>))
  .catch(() => root.render(<div className="loading">Не удалось загрузить SQLite.
    <button className="outline" onClick={() => location.reload()}>Повторить</button></div>))
