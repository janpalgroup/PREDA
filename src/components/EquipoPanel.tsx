'use client'
import { useEffect, useState } from 'react'
import { MODULOS, TODAS, porDefectoRol } from '@/lib/permisos'
import PasswordInput from '@/components/PasswordInput'
import SolicitudesClave from '@/components/SolicitudesClave'
const ROLES: [string, string][] = [['analista', 'Analista'], ['supervisor', 'Supervisor'], ['gerencia', 'Gerencia'], ['planillero', 'Planillero'], ['colaborador', 'Colaborador']]
const post = async (b: any) => { const r = await fetch('/api/equipo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); const d = await r.json(); if (!r.ok) throw new Error(d.error || 'Error'); return d }
// Panel del administrador de empresa: crea y gestiona SOLO a los usuarios de su empresa, dentro de sus propios módulos
export default function EquipoPanel() {
  const [eq, setEq] = useState<any[]>([]); const [perm, setPerm] = useState<string[]>([]); const [f, setF] = useState<any>(null); const [msg, setMsg] = useState(''); const [cargando, setCargando] = useState(true); const [guardando, setGuardando] = useState(false)
  async function cargar() { try { const d = await (await fetch('/api/equipo', { cache: 'no-store' })).json(); if (d.error) setMsg(d.error); setEq(d.equipo || []); setPerm(d.permitidos || []) } catch (e: any) { setMsg(e.message) } setCargando(false) }
  useEffect(() => { cargar() }, [])
  const nuevo = () => setF({ nombre: '', email: '', password: '', rol: 'analista', activo: true, marc: porDefectoRol('analista').filter(k => perm.includes(k)) })
  const editar = (u: any) => setF({ id: u.id, nombre: u.nombre, email: u.email, password: '', rol: u.rol, activo: u.activo !== false, marc: (Array.isArray(u.permisos) ? u.permisos : porDefectoRol(u.rol)).filter((k: string) => perm.includes(k)) })
  const tog = (k: string) => setF((x: any) => ({ ...x, marc: x.marc.includes(k) ? x.marc.filter((y: string) => y !== k) : [...x.marc, k] }))
  const togMod = (id: string, on: boolean) => { const ks = TODAS.filter(k => k.startsWith(id + ':') && perm.includes(k)); setF((x: any) => ({ ...x, marc: on ? Array.from(new Set(x.marc.concat(ks))) : x.marc.filter((k: string) => !ks.includes(k)) })) }
  async function guardar() {
    setGuardando(true); setMsg('')
    try { const b: any = { nombre: f.nombre, rol: f.rol, activo: f.activo, permisos: f.marc }; if (f.id) b.id = f.id; else b.email = f.email; if (f.password) b.password = f.password
      await post(b); setF(null); setMsg('✅ Guardado. El usuario debe recargar la página (F5) para ver los cambios.'); await cargar() } catch (e: any) { setMsg('Error: ' + e.message) }
    setGuardando(false)
  }
  async function activo(u: any) { try { await post({ id: u.id, activo: u.activo === false }); await cargar() } catch (e: any) { setMsg('Error: ' + e.message) } }
  async function quitar(u: any) { if (!confirm('¿Quitar a «' + u.nombre + '» de su empresa? Perderá el acceso y su usuario se elimina del todo si no tiene otra empresa. Los datos de la empresa (ventas, historial) se conservan.')) return; try { await post({ id: u.id, quitar: true }); setMsg('✅ ' + u.nombre + ' ya no tiene acceso a su empresa.'); await cargar() } catch (e: any) { setMsg('Error: ' + e.message) } }
  if (cargando) return <div className="empty"><span className="spin" /></div>
  return <div>
    <SolicitudesClave />
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}><div className="card-title" style={{ margin: 0 }}>👥 Mi equipo ({eq.length})</div><button className="btn btn-primary" onClick={nuevo}>+ Nuevo usuario</button></div>
      <div style={{ fontSize: 12, color: 'var(--text-3)', margin: '6px 0 10px' }}>Usted crea a los usuarios de su empresa y decide qué módulos usa cada uno, dentro de los módulos que a usted le asignó el administrador general.</div>
      {msg && <div className="info-box" style={{ marginBottom: 8, color: msg.startsWith('Error') ? 'var(--err)' : 'var(--ok)' }}>{msg}</div>}
      <div style={{ overflowX: 'auto' }}><table><thead><tr><th>Nombre</th><th>Correo</th><th>Rol</th><th>Módulos</th><th>Estado</th><th></th></tr></thead><tbody>{eq.map(u => {
        const ef: string[] = Array.isArray(u.permisos) ? u.permisos : porDefectoRol(u.rol)
        return <tr key={u.id}><td><b>{u.nombre}</b></td><td style={{ fontSize: 12 }}>{u.email}</td><td>{u.rol}</td><td style={{ fontSize: 11, color: 'var(--text-3)' }}>{MODULOS.filter(m => ef.some(k => k.startsWith(m.id + ':'))).map(m => m.nombre.split(' ')[0]).join(', ') || '—'}</td>
          <td style={{ color: u.activo === false ? 'var(--err)' : 'var(--ok)' }}>{u.activo === false ? 'Inactivo' : 'Activo'}</td>
          <td style={{ whiteSpace: 'nowrap' }}><button className="btn btn-sec" style={{ fontSize: 11 }} onClick={() => editar(u)}>Editar</button> <button className="btn btn-sec" style={{ fontSize: 11 }} onClick={() => activo(u)}>{u.activo === false ? 'Activar' : 'Desactivar'}</button> <button className="btn btn-danger" style={{ fontSize: 11 }} onClick={() => quitar(u)}>Quitar</button></td></tr> })}
        {!eq.length && <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-3)' }}>Aún no hay usuarios. Cree el primero.</td></tr>}</tbody></table></div>
    </div>
    {f && <div className="modal-fondo"><div className="card" style={{ width: 640, maxWidth: '96vw', maxHeight: '92vh', overflow: 'auto', padding: 20 }}>
      <div className="card-title">{f.id ? 'Editar usuario' : 'Nuevo usuario'}</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <div className="field"><label>Nombre completo</label><input value={f.nombre} onChange={e => setF({ ...f, nombre: e.target.value })} /></div>
        <div className="field"><label>Correo</label><input value={f.email} disabled={!!f.id} onChange={e => setF({ ...f, email: e.target.value })} /></div>
        <div className="field"><label>{f.id ? 'Nueva contraseña (opcional)' : 'Contraseña'}</label><PasswordInput value={f.password} onChange={v => setF({ ...f, password: v })} medidor /></div>
        <div className="field"><label>Rol</label><select value={f.rol} onChange={e => setF({ ...f, rol: e.target.value, marc: f.id ? f.marc : porDefectoRol(e.target.value).filter(k => perm.includes(k)) })}>{ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div></div>
      <div style={{ fontSize: 12, fontWeight: 700, margin: '8px 0 4px' }}>Módulos y páginas que podrá usar</div>
      {MODULOS.map(m => { const ks = m.paginas.filter(p => perm.includes(m.id + ':' + p.k)); if (!ks.length) return null; const n = ks.filter(p => f.marc.includes(m.id + ':' + p.k)).length
        return <div key={m.id} style={{ border: '1px solid var(--border)', borderRadius: 8, padding: 8, marginBottom: 6 }}>
          <label style={{ display: 'flex', gap: 8, fontWeight: 700, fontSize: 13, cursor: 'pointer' }}><input type="checkbox" style={{ width: 'auto' }} checked={n === ks.length} onChange={e => togMod(m.id, e.target.checked)} />{m.nombre} <span style={{ fontWeight: 400, fontSize: 11, color: 'var(--text-3)' }}>({n}/{ks.length})</span></label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(170px,1fr))', gap: 3, marginTop: 6 }}>{ks.map(p => <label key={p.k} style={{ display: 'flex', gap: 6, fontSize: 12, cursor: 'pointer' }}><input type="checkbox" style={{ width: 'auto' }} checked={f.marc.includes(m.id + ':' + p.k)} onChange={() => tog(m.id + ':' + p.k)} />{p.l}</label>)}</div></div> })}
      {msg.startsWith('Error') && <div className="info-box" style={{ color: 'var(--err)', margin: '6px 0' }}>{msg}</div>}
      <div className="btn-row"><button className="btn btn-primary" disabled={guardando || !f.nombre || (!f.id && (!f.email || !f.password))} onClick={guardar}>{guardando ? 'Guardando…' : 'Guardar'}</button><button className="btn btn-sec" onClick={() => { setF(null); setMsg('') }}>Cancelar</button></div>
    </div></div>}
  </div>
}
