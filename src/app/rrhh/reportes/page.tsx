'use client'
import { useEffect, useMemo, useState } from 'react'
import { api, Pagina, Tabla, S, nomC, csv } from '@/components/RrhhUi'
import { NIVELES, nivelDe, ordenarPorNivel, type Nivel } from '@/lib/nivel'
import { dmy } from '@/lib/comisiones-detalle'
const unicos = (l: any[], k: string) => Array.from(new Set(l.map(e => String(e[k] || '').trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b))
// Reporte de personal: ordenado por nivel (gerentes, jefaturas, supervisores, asesores, otros) con filtros por estado, nivel, área, cargo, sede y contrato.
export default function Rep() {
  const [l, setL] = useState<any[]>([]); const [cargando, setCargando] = useState(true)
  const [estado, setEstado] = useState<'activo' | 'baja' | 'todos'>('activo'); const [nivel, setNivel] = useState<Nivel | ''>(''); const [area, setArea] = useState(''); const [cargo, setCargo] = useState(''); const [sede, setSede] = useState(''); const [contrato, setContrato] = useState(''); const [q, setQ] = useState('')
  useEffect(() => { api('empleados').then(d => setL(Array.isArray(d) ? d : [])).catch(() => setL([])).finally(() => setCargando(false)) }, [])
  const porEstado = l.filter(e => estado === 'todos' || (estado === 'activo' ? e.estado === 'activo' : e.estado !== 'activo'))
  const f = useMemo(() => ordenarPorNivel(porEstado.filter(e => (!nivel || nivelDe(e) === nivel) && (!area || e.area === area) && (!cargo || e.cargo === cargo) && (!sede || e.sede === sede) && (!contrato || e.tipo_contrato === contrato) && (!q || (nomC(e) + ' ' + (e.dni || '')).toLowerCase().includes(q.toLowerCase())))), [l, estado, nivel, area, cargo, sede, contrato, q])   // eslint-disable-line react-hooks/exhaustive-deps
  const cuenta = (n: Nivel) => porEstado.filter(e => nivelDe(e) === n).length
  const cols = ['Nivel', 'Empleado', 'DNI', 'Cargo', 'Área', 'Sede', 'Ingreso', 'Contrato', 'Sueldo', 'Estado']
  const filas = f.map(e => [NIVELES.find(n => n.k === nivelDe(e))!.singular, nomC(e), e.dni || '', e.cargo || '', e.area || '', e.sede || '', dmy(e.fecha_ingreso), e.tipo_contrato || '', Number(e.sueldo_basico || 0), e.estado === 'activo' ? 'Activo' : 'Baja ' + dmy(e.fecha_cese || '')])
  const limpiar = () => { setNivel(''); setArea(''); setCargo(''); setSede(''); setContrato(''); setQ('') }
  const filtrado = !!(nivel || area || cargo || sede || contrato || q)
  return <Pagina titulo="Reportes de personal" sub="Ordenado: gerentes, jefaturas, supervisores y asesores" acciones={<><button className="btn btn-sec" disabled={!f.length} onClick={() => csv('personal_' + estado + '.xlsx', [cols, ...filas])}>⬇ Excel</button><button className="btn btn-primary" onClick={() => window.print()}>🖨 PDF</button></>}>
    <div className="card no-print" style={{ marginBottom: 12 }}>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
        {([['activo', 'Activos'], ['baja', 'De baja'], ['todos', 'Todos']] as const).map(([k, t]) => <button key={k} className={estado === k ? 'btn btn-primary' : 'btn btn-sec'} onClick={() => setEstado(k)}>{t}</button>)}
        <span style={{ width: 14 }} />
        <button className={!nivel ? 'btn btn-primary' : 'btn btn-sec'} onClick={() => setNivel('')}>Todos los niveles ({porEstado.length})</button>
        {NIVELES.map(n => <button key={n.k} className={nivel === n.k ? 'btn btn-primary' : 'btn btn-sec'} onClick={() => setNivel(n.k)}>{n.plural} ({cuenta(n.k)})</button>)}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 10, alignItems: 'end' }}>
        {([['Área', area, setArea, unicos(l, 'area')], ['Cargo', cargo, setCargo, unicos(l, 'cargo')], ['Sede', sede, setSede, unicos(l, 'sede')], ['Contrato', contrato, setContrato, unicos(l, 'tipo_contrato')]] as any[]).map(([t, v, set, ops]) => <div key={t} className="field" style={{ margin: 0 }}><label>{t}</label><select value={v} onChange={e => set(e.target.value)}><option value="">Todos</option>{ops.map((o: string) => <option key={o} value={o}>{o}</option>)}</select></div>)}
        <div className="field" style={{ margin: 0 }}><label>Buscar nombre o DNI</label><input value={q} onChange={e => setQ(e.target.value)} placeholder="Ej.: Hector" /></div>
        {filtrado && <button className="btn btn-sec" onClick={limpiar}>Quitar filtros</button>}
      </div>
    </div>
    <div className="card"><div className="card-title">{estado === 'activo' ? 'Personal activo' : estado === 'baja' ? 'Personal de baja' : 'Todo el personal'} ({f.length})</div>
      {cargando ? <span className="spin" /> : <Tabla cols={cols} filas={filas.map(r => r.map((x, i) => i === 8 ? S(x as number) : x))} vacio="No hay personal con esos filtros." />}</div>
  </Pagina>
}
