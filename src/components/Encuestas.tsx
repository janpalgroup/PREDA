'use client'
import { useEffect, useState } from 'react'
import { api, Tabla, csv } from '@/components/RrhhUi'
import { TIPOS_ENC, resumen } from '@/lib/encuestas'
// Encuestas de clima y de salida: se comparte un enlace anónimo y aquí se ven los resultados.
export default function Encuestas() {
  const [l, setL] = useState<any[]>([]); const [rs, setRs] = useState<any[]>([]); const [msg, setMsg] = useState(''); const [tipo, setTipo] = useState('clima'); const [ver, setVer] = useState('')
  const cargar = () => { api('encuestas').then(setL).catch(e => setMsg(e.message)); api('encuesta-resp').then(setRs).catch(() => {}) }
  useEffect(() => { cargar() }, [])
  const link = (t: string) => location.origin + '/encuesta/' + t
  const copiar = async (t: string) => { try { await navigator.clipboard.writeText(link(t)); setMsg('✅ Enlace copiado: compártalo por WhatsApp o correo') } catch { setMsg('Enlace: ' + link(t)) } }
  const crear = async () => { setMsg(''); try { await api('encuestas', 'POST', { tipo }); await cargar(); setMsg('✅ Encuesta creada. Copie el enlace y compártalo.') } catch (e: any) { setMsg(e.message) } }
  const e = l.find(x => x.id === ver); const resp = rs.filter(x => x.encuesta_id === ver); const res = e ? resumen(e.preguntas, resp) : []
  return <div className="card" style={{ marginTop: 14 }}>
    <div className="card-title">Encuestas de clima y de salida</div>
    <div style={{ fontSize: 12, color: 'var(--text-3)', marginBottom: 10 }}>Cree una encuesta y comparta el enlace: se responde sin iniciar sesión y es anónima. Clima: un enlace para todo el personal (15 días). Salida: un enlace de un solo uso para quien se va.</div>
    {msg && <div className="info-box" style={{ marginBottom: 8 }}>{msg}</div>}
    <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}><select value={tipo} onChange={x => setTipo(x.target.value)}>{Object.entries(TIPOS_ENC).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select><button className="btn btn-primary" onClick={crear}>+ Crear encuesta con enlace</button></div>
    <Tabla cols={['Encuesta', 'Tipo', 'Creada', 'Vence', 'Respuestas', 'Estado', '']} vacio="Aún no hay encuestas." filas={l.map(x => [x.titulo, TIPOS_ENC[x.tipo], String(x.created_at).substring(0, 10), x.expira ? String(x.expira).substring(0, 10) : '—', rs.filter(r => r.encuesta_id === x.id).length, x.activa ? 'Abierta' : 'Cerrada',
      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}><button className="btn btn-sec" onClick={() => copiar(x.token)}>Copiar enlace</button><button className="btn btn-sec" onClick={() => setVer(ver === x.id ? '' : x.id)}>Resultados</button>
        <button className="btn btn-sec" onClick={async () => { await api('encuestas', 'PUT', { id: x.id, activa: !x.activa }); cargar() }}>{x.activa ? 'Cerrar' : 'Reabrir'}</button>
        <button className="btn btn-sec" onClick={async () => { if (confirm('¿Eliminar la encuesta y sus respuestas? No se puede deshacer.')) { await api('encuestas', 'DELETE', null, '?id=' + x.id); cargar() } }}>Eliminar</button></div>])} />
    {e && <div style={{ marginTop: 12 }}><b>{e.titulo}</b> · {resp.length} respuesta(s)
      {resp.length < 5 && resp.length > 0 && <div className="info-box" style={{ margin: '6px 0' }}>Con menos de 5 respuestas el anonimato es débil; interprete con cuidado.</div>}
      <Tabla cols={['Pregunta', 'Promedio (1-5)', '% favorable (4-5)', 'Respuestas / comentarios']} filas={res.map(x => [x.q, x.prom ?? '—', x.favorable === null ? '—' : x.favorable + ' %', x.t === 'texto' ? (x.textos.length ? x.textos.map((t: string, i: number) => <div key={i} style={{ marginBottom: 4 }}>• {t}</div>) : '—') : x.n])} />
      <button className="btn btn-sec" style={{ marginTop: 8 }} onClick={() => csv(`encuesta_${e.tipo}.xlsx`, [['Pregunta', 'Respuestas', 'Promedio', '% favorable', 'Comentarios'], ...res.map(x => [x.q, x.n, x.prom ?? '', x.favorable ?? '', x.textos.join(' | ')])])}>⬇ Excel</button></div>}
  </div>
}
