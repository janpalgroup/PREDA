'use client'
import { aVista } from '@/lib/fecha'
import { FechaInput } from '@/components/Campos'
import { Kpi, Tabla } from '@/components/RrhhUi'
import MuroPortal from '@/components/MuroPortal'
import { AvisoFoto, AvisoMarcacion, EquipoHoy, MiFoto } from '@/components/PortalExtras'
import { useEffect, useState } from 'react'
import { M, dinero } from '@/lib/moneda'
const api = async (r: string, body?: any) => { const x = await fetch('/api/portal/' + r, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined); const d = await x.json(); if (!x.ok) throw new Error(d.error || 'Error'); return d }
const hoy = () => new Date().toISOString().substring(0, 10)
export default function Portal() {
  const [tab, setTab] = useState('muro'); const [yo, setYo] = useState<any>(null); const [err, setErr] = useState(''); const [msg, setMsg] = useState('')
  const [bol, setBol] = useState<any[]>([]); const [sol, setSol] = useState<any[]>([]); const [docs, setDocs] = useState<any[]>([]); const [apr, setApr] = useState<any[]>([]); const [verB, setVerB] = useState<any>(null)
  const [f, setF] = useState<any>({ tipo: 'vacaciones', desde: hoy(), hasta: hoy(), motivo: '' })
  const cargar = async () => {
    try { setYo(await api('yo')); setBol(await api('boletas')); setSol(await api('solicitudes')); setDocs(await api('documentos')) } catch (e: any) { setErr(e.message) }
    try { setApr(await api('por-aprobar')) } catch {}
  }
  useEffect(() => { cargar() }, [])
  const [sinLeer, setSinLeer] = useState(0); const [esJefe, setEsJefe] = useState(false)
  useEffect(() => { fetch('/api/portal/equipo-hoy').then(r => r.ok ? r.json() : null).then(j => j && setEsJefe((j.equipo || []).length > 0)).catch(() => {}) }, [])
  useEffect(() => { fetch('/api/portal/muro').then(r => r.ok ? r.json() : null).then(j => j && setSinLeer(j.sin_leer || 0)).catch(() => {}) }, [])
  const pend = apr.filter(s => s.estado === 'pendiente')
  const T = (id: string, ic: string, l: string, n?: number) => <button key={id} onClick={() => setTab(id)} title={l} className={'rs-tab' + (tab === id ? ' act' : '')}><span className="rs-ic">{ic}</span><span className="rs-l">{l}</span>{n ? <span className="rs-n">{n}</span> : null}</button>
  const badge = (e: string) => <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 10, background: e === 'aprobada' ? 'rgba(30,200,120,.15)' : e === 'rechazada' ? 'rgba(230,80,80,.15)' : 'rgba(232,163,30,.15)', color: e === 'aprobada' ? 'var(--ok)' : e === 'rechazada' ? '#e55' : '#e8a31e' }}>{e}</span>
  const ini = String(yo?.nombre || '?').split(' ').filter(Boolean).slice(0, 2).map((x: string) => x[0]).join('').toUpperCase()
  return <div className="portal-wrap" style={{ padding: 0, maxWidth: 1000, margin: '0 auto' }}>
    <div className="rs-barra no-print">
      <div className="rs-top"><a href="/modulos" className="rs-vol" title="Volver a módulos">←</a><div className="rs-logo">Mi portal</div><div className="rs-user"><span className="rs-av">{ini}</span><span className="rs-nom">{yo?.nombre || ''}</span></div></div>
      <div className="rs-nav">{T('muro', '📣', 'Muro', sinLeer)}{T('resumen', '👤', 'Mi perfil')}{T('boletas', '🧾', 'Boletas')}{T('solicitudes', '📝', 'Solicitudes')}{T('docs', '📁', 'Documentos')}{(apr.length > 0 || esJefe) && T('equipo', '👥', 'Mi equipo')}{apr.length > 0 && T('aprobar', '✅', 'Por aprobar', pend.length)}<a href="/portal/mi/marcar" className="rs-tab rs-marcar" title="Marcar asistencia"><span className="rs-ic">📍</span><span className="rs-l">Marcar</span></a></div>
    </div>
    {yo && <AvisoMarcacion />}
    {yo && !yo.foto && tab !== 'resumen' && <AvisoFoto onIr={() => setTab('resumen')} />}
    <div style={{ padding: '14px 14px 20px' }}>
    {err && <div className="info-box" style={{ marginBottom: 10 }}>{err}</div>}
    {msg && <div className="info-box" style={{ marginBottom: 10 }}>{msg}</div>}
    {pend.length > 0 && tab !== 'aprobar' && <div className="info-box" style={{ marginBottom: 10, cursor: 'pointer', borderColor: '#e8a31e' }} role="button" onClick={() => setTab('aprobar')}>🔔 Tiene <b>{pend.length}</b> solicitud{pend.length > 1 ? 'es' : ''} de su equipo por aprobar. <u>Revisar ahora →</u></div>}
    {sinLeer > 0 && tab !== 'muro' && <div className="info-box" style={{ marginBottom: 10, cursor: 'pointer', borderColor: '#e8a31e' }} role="button" onClick={() => setTab('muro')}>📣 Tiene <b>{sinLeer}</b> comunicado{sinLeer > 1 ? 's' : ''} por confirmar lectura. <u>Ver en el muro →</u></div>}
    {tab === 'equipo' && <EquipoHoy />}
    {tab === 'muro' && <MuroPortal onSinLeer={setSinLeer} />}
    {tab === 'resumen' && yo && <div className="card"><div className="card-title">{yo.nombre}</div>
      <div className="g3" style={{ gap: 10, fontSize: 13 }}>{[['Cargo', yo.cargo], ['Área', yo.area], ['Ingreso', yo.fecha_ingreso], ['Contrato', yo.tipo_contrato + (yo.fecha_fin_contrato ? ' · vence ' + yo.fecha_fin_contrato : '')], ['Jefe inmediato', yo.jefe]].map(([k, v]) => <div key={k as string}><div style={{ fontSize: 11, color: 'var(--text-3)' }}>{k}</div><b>{v || '—'}</b></div>)}</div>
      <div className="kpis" style={{ marginTop: 14 }}>{[['Vacaciones ganadas', yo.vacaciones.ganados, ''], ['Tomadas / programadas', yo.vacaciones.tomados, ''], ['Saldo (días)', yo.vacaciones.saldo, 'var(--ok)']].map(([k, v, c]) => <Kpi key={k as string} l={k} v={v} c={c || undefined} onClick={() => setTab('solicitudes')} />)}</div></div>}
    {tab === 'resumen' && yo && <MiFoto yo={yo} alCambiar={cargar} />}
    {tab === 'boletas' && (verB ? <div className="card"><button className="btn btn-sec no-print" onClick={() => setVerB(null)}>← Volver</button> <button className="btn btn-primary no-print" onClick={() => window.print()}>Imprimir / PDF</button>
      <div style={{ fontWeight: 800, margin: '12px 0' }}>Boleta de pago · {verB.periodo}</div>
      <div className="g2" style={{ gap: 16 }}><div><b>Ingresos</b>{verB.ingresos.map((x: any, i: number) => <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}><span>{M(x.concepto)}</span><span>{dinero(x.monto)}</span></div>)}</div><div><b>Descuentos</b>{verB.descuentos.map((x: any, i: number) => <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}><span>{M(x.concepto)}</span><span>{dinero(x.monto)}</span></div>)}</div></div>
      <div style={{ textAlign: 'right', fontWeight: 800, marginTop: 14 }}>Total ingresos {dinero(verB.total_ingresos ?? verB.neto)} · Descuentos {dinero(verB.total_descuentos)} · NETO {dinero(verB.neto)}</div></div>
      : <div className="card">{!bol.length ? <div className="empty">Aún no hay boletas publicadas (se muestran cuando RR.HH. cierra la planilla)</div> : <Tabla cols={['Periodo', 'Tipo', 'Neto', '']} filas={bol.map(b => [b.periodo, b.tipo, dinero(b.neto), <button className="btn btn-sec" onClick={() => setVerB(b)}>Ver boleta</button>])} />}</div>)}
    {tab === 'solicitudes' && <><div className="card" style={{ marginBottom: 12 }}><div className="card-title">Nueva solicitud</div>
      <div className="g3" style={{ gap: 10 }}><div className="field"><label>Tipo</label><select value={f.tipo} onChange={e => setF({ ...f, tipo: e.target.value })}><option value="vacaciones">Vacaciones</option><option value="permiso">Permiso</option><option value="otro">Otro</option></select></div><div className="field"><label>Desde</label><FechaInput value={f.desde} onChange={e => setF({ ...f, desde: e.target.value })} /></div><div className="field"><label>Hasta</label><FechaInput value={f.hasta} onChange={e => setF({ ...f, hasta: e.target.value })} /></div></div>
      <div className="field"><label>Motivo / comentario</label><input value={f.motivo} onChange={e => setF({ ...f, motivo: e.target.value })} /></div>
      <button className="btn btn-primary" onClick={async () => { try { const r: any = await api('solicitud', f); setMsg(r.aviso ? '⚠️ ' + r.aviso : '✅ Solicitud enviada a su jefe inmediato'); setF({ ...f, motivo: '' }); cargar() } catch (e: any) { setMsg(e.message) } }}>Enviar solicitud</button></div>
      <div className="card"><div className="card-title">Mis solicitudes</div>{!sol.length ? <div className="empty">Sin solicitudes</div> : <Tabla cols={['Tipo', 'Desde', 'Hasta', 'Días', 'Estado', 'Respuesta']} filas={sol.map(s => [s.tipo, aVista(s.desde), aVista(s.hasta), s.dias, badge(s.estado), s.respuesta || '—'])} />}</div></>}
    {tab === 'docs' && <div className="card">{!docs.length ? <div className="empty">Sin documentos</div> : <Tabla cols={['Fecha', 'Categoría', 'Título']} filas={docs.map(d => [aVista(d.fecha), d.categoria, d.titulo])} />}</div>}
    {tab === 'aprobar' && <div className="card"><div className="card-title">Solicitudes de su equipo</div>{!apr.length ? <div className="empty">Nada por aprobar</div> : <Tabla cols={['Empleado', 'Tipo', 'Desde', 'Hasta', 'Días', 'Motivo', 'Estado', '']} filas={apr.map(s => [s.empleado, s.tipo, aVista(s.desde), aVista(s.hasta), s.dias, s.motivo || '—', badge(s.estado), s.estado === 'pendiente' && <span style={{ display: 'flex', gap: 4 }}>{(['aprobada', 'rechazada'] as const).map(e => <button key={e} className={'btn ' + (e === 'aprobada' ? 'btn-ok' : 'btn-danger')} onClick={async () => { const r = e === 'rechazada' ? (prompt('Motivo del rechazo (opcional)') || '') : ''; try { await api('resolver', { id: s.id, estado: e, respuesta: r }); cargar() } catch (x: any) { setMsg(x.message) } }}>{e === 'aprobada' ? 'Aprobar' : 'Rechazar'}</button>)}</span>])} />}</div>}
  </div></div>
}
