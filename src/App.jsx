import { useEffect, useState, useMemo } from 'react'
import { getTab, appendRow, updateRow } from './api'

const hojeISO = () => new Date().toISOString().slice(0, 10)
const fmtData = (iso) => {
  const [y, m, d] = iso.split('-')
  return `${d}/${m}`
}

function PlateVisual({ kg }) {
  // Monta anilhas (só de um lado) a partir do peso, estilo carga real de academia
  const denom = [25, 20, 15, 10, 5]
  let rest = Math.max(0, Math.round((kg || 0) / 2)) // peso por lado, ignorando a barra
  const plates = []
  for (const p of denom) {
    while (rest >= p) { plates.push(p); rest -= p }
  }
  return (
    <div className="bar-visual">
      <div className="bar-line"></div>
      <div className="plates">
        {plates.map((p, i) => <div key={i} className={`plate p${p}`}></div>)}
        <div className="collar"></div>
      </div>
    </div>
  )
}

function ExercicioRow({ ex, cargas, onRegistrar }) {
  const historico = cargas.filter((c) => c.exercicio_id === ex.id).sort((a, b) => b.data.localeCompare(a.data))
  const ultimo = historico[0]
  const [valor, setValor] = useState(ultimo ? ultimo.peso_kg : '')

  return (
    <div className="exercise">
      <div className="exercise-top">
        <div className="exercise-name">{ex.nome}</div>
        <div className="exercise-target">{ex.series_alvo}×{ex.reps_alvo}</div>
      </div>
      <div className="load-row">
        <div className="kg-input-wrap">
          <input
            type="number"
            inputMode="decimal"
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            onBlur={() => valor && onRegistrar(ex, valor)}
          />
          <span className="kg-unit">kg</span>
        </div>
        <PlateVisual kg={Number(valor)} />
        {ultimo && <div className="last-time">ant. {ultimo.peso_kg}</div>}
      </div>
    </div>
  )
}

function HojeView({ fichas, exercicios, cargas, pesoCorporal, reload }) {
  const fichasAtivas = fichas.filter((f) => f.ativa !== 'FALSE' && f.ativa !== false)
  const [fichaId, setFichaId] = useState(fichasAtivas[0]?.id)
  const ficha = fichas.find((f) => f.id === fichaId) || fichasAtivas[0]
  const exsDaFicha = exercicios.filter((e) => e.ficha_id === ficha?.id).sort((a, b) => (a.ordem || 0) - (b.ordem || 0))

  const [pesoHoje, setPesoHoje] = useState('')

  async function registrarCarga(ex, valor) {
    await appendRow('cargas', {
      exercicio_id: ex.id,
      data: hojeISO(),
      peso_kg: valor,
      series: ex.series_alvo,
      reps: ex.reps_alvo,
      obs: '',
    })
    reload()
  }

  async function registrarPeso() {
    if (!pesoHoje) return
    await appendRow('peso_corporal', { data: hojeISO(), peso_kg: pesoHoje, obs: '' })
    setPesoHoje('')
    reload()
  }

  const ultimoPeso = [...pesoCorporal].sort((a, b) => b.data.localeCompare(a.data))[0]

  if (!ficha) {
    return <div className="card"><div className="empty">Cadastre uma ficha na aba "Fichas" para começar.</div></div>
  }

  return (
    <>
      {fichasAtivas.length > 1 && (
        <div className="field">
          <label>Ficha</label>
          <select value={ficha.id} onChange={(e) => setFichaId(e.target.value)}>
            {fichasAtivas.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
          </select>
        </div>
      )}

      <div className="eyebrow">Ficha de hoje</div>
      <div className="card">
        <div className="card-title">{ficha.nome}</div>
        <div className="card-sub">{exsDaFicha.length} exercícios</div>
        {exsDaFicha.map((ex) => (
          <ExercicioRow key={ex.id} ex={ex} cargas={cargas} onRegistrar={registrarCarga} />
        ))}
        {exsDaFicha.length === 0 && <div className="empty">Sem exercícios nessa ficha ainda.</div>}
      </div>

      <div className="eyebrow">Peso corporal</div>
      <div className="card">
        <div className="load-row" style={{ marginBottom: ultimoPeso ? 8 : 0 }}>
          <div className="kg-input-wrap">
            <input type="number" inputMode="decimal" placeholder="—" value={pesoHoje} onChange={(e) => setPesoHoje(e.target.value)} />
            <span className="kg-unit">kg</span>
          </div>
          <button className="ghost" onClick={registrarPeso}>Registrar</button>
        </div>
        {ultimoPeso && <div className="last-time">último registro: {ultimoPeso.peso_kg}kg em {fmtData(ultimoPeso.data)}</div>}
      </div>
    </>
  )
}

function FichasView({ fichas, exercicios, reload }) {
  const [novaFicha, setNovaFicha] = useState({ nome: '', dia_semana: '' })
  const [novoEx, setNovoEx] = useState({})

  async function criarFicha() {
    if (!novaFicha.nome) return
    await appendRow('fichas', { ...novaFicha, ativa: 'TRUE' })
    setNovaFicha({ nome: '', dia_semana: '' })
    reload()
  }

  async function criarExercicio(fichaId) {
    const dados = novoEx[fichaId]
    if (!dados?.nome) return
    await appendRow('exercicios', {
      ficha_id: fichaId,
      nome: dados.nome,
      grupo_muscular: dados.grupo_muscular || '',
      series_alvo: dados.series_alvo || '',
      reps_alvo: dados.reps_alvo || '',
      ordem: exercicios.filter((e) => e.ficha_id === fichaId).length + 1,
    })
    setNovoEx({ ...novoEx, [fichaId]: {} })
    reload()
  }

  return (
    <>
      <div className="eyebrow">Nova ficha</div>
      <div className="card">
        <div className="field">
          <label>Nome</label>
          <input value={novaFicha.nome} onChange={(e) => setNovaFicha({ ...novaFicha, nome: e.target.value })} placeholder="Treino A — Peito/Tríceps" />
        </div>
        <div className="field">
          <label>Dia da semana</label>
          <input value={novaFicha.dia_semana} onChange={(e) => setNovaFicha({ ...novaFicha, dia_semana: e.target.value })} placeholder="Segunda" />
        </div>
        <button className="primary" onClick={criarFicha}>Criar ficha</button>
      </div>

      <div className="eyebrow">Suas fichas</div>
      {fichas.map((f) => (
        <div className="card" key={f.id}>
          <div className="card-title">{f.nome}</div>
          <div className="card-sub">{f.dia_semana}</div>
          {exercicios.filter((e) => e.ficha_id === f.id).map((e) => (
            <div className="list-row" key={e.id}>
              <span>{e.nome}</span>
              <span className="exercise-target">{e.series_alvo}×{e.reps_alvo}</span>
            </div>
          ))}
          <div style={{ marginTop: 14 }}>
            <div className="field">
              <input placeholder="Nome do exercício" value={novoEx[f.id]?.nome || ''}
                onChange={(e) => setNovoEx({ ...novoEx, [f.id]: { ...novoEx[f.id], nome: e.target.value } })} />
            </div>
            <div className="load-row" style={{ marginBottom: 10 }}>
              <input placeholder="séries" style={{ width: 70 }} value={novoEx[f.id]?.series_alvo || ''}
                onChange={(e) => setNovoEx({ ...novoEx, [f.id]: { ...novoEx[f.id], series_alvo: e.target.value } })} />
              <input placeholder="reps" style={{ width: 70 }} value={novoEx[f.id]?.reps_alvo || ''}
                onChange={(e) => setNovoEx({ ...novoEx, [f.id]: { ...novoEx[f.id], reps_alvo: e.target.value } })} />
            </div>
            <button className="ghost" onClick={() => criarExercicio(f.id)}>+ Adicionar exercício</button>
          </div>
        </div>
      ))}
    </>
  )
}

function Sparkline({ pontos }) {
  if (pontos.length < 2) return <div className="empty">Registre mais cargas para ver o gráfico.</div>
  const max = Math.max(...pontos)
  const min = Math.min(...pontos)
  const range = max - min || 1
  const step = 320 / (pontos.length - 1)
  const coords = pontos.map((v, i) => `${i * step},${60 - ((v - min) / range) * 55}`).join(' ')
  const last = pontos[pontos.length - 1]
  const lastY = 60 - ((last - min) / range) * 55
  return (
    <svg className="spark" viewBox="0 0 320 70" preserveAspectRatio="none">
      <polyline fill="none" stroke="#33373E" strokeWidth="1" points="0,60 320,60" />
      <polyline fill="none" stroke="#D9B23C" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" points={coords} />
      <circle cx={319} cy={lastY} r="4" fill="#D9B23C" />
    </svg>
  )
}

function HistoricoView({ exercicios, cargas, pesoCorporal }) {
  const [exId, setExId] = useState(exercicios[0]?.id)
  const historico = cargas.filter((c) => c.exercicio_id === exId).sort((a, b) => a.data.localeCompare(b.data))
  const pontos = historico.map((c) => Number(c.peso_kg))
  const pr = pontos.length ? Math.max(...pontos) : null

  const pesoHist = [...pesoCorporal].sort((a, b) => b.data.localeCompare(a.data)).slice(0, 8)

  return (
    <>
      <div className="eyebrow">Histórico de carga</div>
      <div className="card">
        <div className="field">
          <select value={exId} onChange={(e) => setExId(e.target.value)}>
            {exercicios.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
          </select>
        </div>
        <Sparkline pontos={pontos} />
        {pr !== null && <div className="pr-badge">★ recorde pessoal — {pr}kg</div>}
        {historico.slice().reverse().slice(0, 6).map((c) => (
          <div className="list-row" key={c.id}>
            <span>{fmtData(c.data)}</span>
            <span className="exercise-target">{c.peso_kg}kg · {c.series}×{c.reps}</span>
          </div>
        ))}
      </div>

      <div className="eyebrow">Peso corporal</div>
      <div className="card">
        {pesoHist.length === 0 && <div className="empty">Nenhum registro ainda.</div>}
        {pesoHist.map((p) => (
          <div className="list-row" key={p.id}>
            <span>{fmtData(p.data)}</span>
            <span className="exercise-target">{p.peso_kg}kg</span>
          </div>
        ))}
      </div>
    </>
  )
}

function RelatoriosView({ cargas, exercicios }) {
  const seteDiasAtras = useMemo(() => {
    const d = new Date(); d.setDate(d.getDate() - 7)
    return d.toISOString().slice(0, 10)
  }, [])
  const catorzeDiasAtras = useMemo(() => {
    const d = new Date(); d.setDate(d.getDate() - 14)
    return d.toISOString().slice(0, 10)
  }, [])

  const semanaAtual = cargas.filter((c) => c.data >= seteDiasAtras)
  const semanaAnterior = cargas.filter((c) => c.data >= catorzeDiasAtras && c.data < seteDiasAtras)

  const volume = (lista) => lista.reduce((soma, c) => soma + (Number(c.peso_kg) || 0) * (Number(c.series) || 0) * (Number(c.reps) || 0), 0)
  const volAtual = volume(semanaAtual)
  const volAnterior = volume(semanaAnterior)
  const variacao = volAnterior ? (((volAtual - volAnterior) / volAnterior) * 100).toFixed(1) : '—'

  const diasTreinados = new Set(semanaAtual.map((c) => c.data)).size

  const prsPorExercicio = exercicios.map((ex) => {
    const cs = cargas.filter((c) => c.exercicio_id === ex.id)
    const max = cs.length ? Math.max(...cs.map((c) => Number(c.peso_kg))) : null
    return { nome: ex.nome, max }
  }).filter((e) => e.max !== null).sort((a, b) => b.max - a.max)

  return (
    <>
      <div className="eyebrow">Últimos 7 dias</div>
      <div className="stats-grid">
        <div className="stat-box">
          <div className="stat-value">{diasTreinados}</div>
          <div className="stat-label">dias treinados</div>
        </div>
        <div className="stat-box">
          <div className="stat-value accent">{volAtual.toLocaleString('pt-BR')}</div>
          <div className="stat-label">kg volume</div>
        </div>
        <div className="stat-box">
          <div className="stat-value">{variacao === '—' ? '—' : `${variacao}%`}</div>
          <div className="stat-label">vs sem. anterior</div>
        </div>
      </div>

      <div className="eyebrow">Recordes pessoais</div>
      <div className="card">
        {prsPorExercicio.length === 0 && <div className="empty">Registre cargas para ver seus recordes.</div>}
        {prsPorExercicio.map((p, i) => (
          <div className="list-row" key={i}>
            <span>{p.nome}</span>
            <span className="exercise-target">{p.max}kg</span>
          </div>
        ))}
      </div>
    </>
  )
}

export default function App() {
  const [tab, setTab] = useState('hoje')
  const [fichas, setFichas] = useState([])
  const [exercicios, setExercicios] = useState([])
  const [cargas, setCargas] = useState([])
  const [pesoCorporal, setPesoCorporal] = useState([])
  const [loading, setLoading] = useState(true)

  async function reload() {
    const [f, e, c, p] = await Promise.all([
      getTab('fichas'), getTab('exercicios'), getTab('cargas'), getTab('peso_corporal'),
    ])
    setFichas(f); setExercicios(e); setCargas(c); setPesoCorporal(p)
    setLoading(false)
  }

  useEffect(() => { reload() }, [])

  const streak = useMemo(() => {
    const dias = new Set(cargas.map((c) => c.data))
    let n = 0
    const d = new Date()
    while (dias.has(d.toISOString().slice(0, 10))) { n++; d.setDate(d.getDate() - 1) }
    return n
  }, [cargas])

  return (
    <div className="app">
      <header className="top">
        <div>
          <div className="wordmark">CARGA<span>.</span></div>
          <div className="date-row">{new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })}</div>
        </div>
        <div className="streak">🔥 {streak} dias</div>
      </header>

      <main>
        {loading ? (
          <div className="empty">Carregando...</div>
        ) : (
          <>
            {tab === 'hoje' && <HojeView fichas={fichas} exercicios={exercicios} cargas={cargas} pesoCorporal={pesoCorporal} reload={reload} />}
            {tab === 'fichas' && <FichasView fichas={fichas} exercicios={exercicios} reload={reload} />}
            {tab === 'historico' && <HistoricoView exercicios={exercicios} cargas={cargas} pesoCorporal={pesoCorporal} />}
            {tab === 'relatorios' && <RelatoriosView cargas={cargas} exercicios={exercicios} />}
          </>
        )}
      </main>

      <nav>
        <button className={`nav-item ${tab === 'hoje' ? 'active' : ''}`} onClick={() => setTab('hoje')}>Hoje</button>
        <button className={`nav-item ${tab === 'fichas' ? 'active' : ''}`} onClick={() => setTab('fichas')}>Fichas</button>
        <button className={`nav-item ${tab === 'historico' ? 'active' : ''}`} onClick={() => setTab('historico')}>Histórico</button>
        <button className={`nav-item ${tab === 'relatorios' ? 'active' : ''}`} onClick={() => setTab('relatorios')}>Relatórios</button>
      </nav>
    </div>
  )
}
