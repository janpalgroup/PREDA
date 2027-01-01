'use client'
import PasswordInput from '@/components/PasswordInput'
import { validarClave } from '@/lib/clave'
import { MONEDAS } from '@/lib/moneda'
import { useEffect, useState } from 'react'
import ModalBorrado from '@/components/ModalBorrado'
// Un solo lugar para crear y administrar EMPRESAS y sus USUARIOS. Cada empresa tiene sus propios usuarios operativos.
const ROLES: [string, string][] = [['admin_empresa', 'Administrador de la empresa (1 por empresa)'], ['analista', 'Analista (solo Selección)'], ['supervisor', 'Supervisor (todos los módulos)'], ['gerencia', 'Gerencia (todos los módulos)'], ['planillero', 'Planillero (RR.HH., planilla y comisiones)'], ['colaborador', 'Colaborador (solo su portal personal)']]
const api = async (url: string, b?: any) => { const r = await fetch(url, b ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) } : { cache: 'no-store' }); const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'Error ' + r.status); return d }
const VACIO_U = { nombre: '', email: '', password: '', rol: 'supervisor' }
export default function EmpresasUsuariosPanel() {
  const [emps, setEmps] = useState<any[]>([]); const [us, setUs] = useState<any[]>([]); const [cargando, setCargando] = useState(true)
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null); const [abierta, setAbierta] = useState<string>(''); const [nueva, setNueva] = useState(false)
  const [fe, setFe] = useState<any>({ nombre: '', ruc: '', sector: '', contacto: '', email: '' }); const [fu, setFu] = useState<any>({ ...VACIO_U }); const [conUsuario, setConUsuario] = useState(true)
  const [uNuevo, setUNuevo] = useState<any>({ ...VACIO_U }); const [edE, setEdE] = useState<string>(''); const [edF, setEdF] = useState<any>({}); const [pw, setPw] = useState<Record<string, string>>({}); const [busy, setBusy] = useState(false)
  const [borr, setBorr] = useState<{ emp: any; modo: 'datos' | 'empresa' } | null>(null)
  const [admForm, setAdmForm] = useState(false); const [adm, setAdm] = useState<any>({ nombre: '', email: '', password: '', rol: 'admin' })
  async function cargar() { setCargando(true); try { const [a, b] = await Promise.all([api('/api/empresas'), api('/api/usuarios')]); setEmps(a.empresas || []); setUs(b.usuarios || []) } catch (e: any) { setMsg({ t: e.message, ok: false }) } setCargando(false) }
  useEffect(() => { cargar() }, [])
  const ok = (t: string) => setMsg({ t, ok: true }); const ko = (t: string) => setMsg({ t, ok: false })
  const delEmp = (id: string) => us.filter(u => u.rol !== 'admin' && Array.isArray(u.empresas) && u.empresas.includes(id))
  const admins = us.filter(u => u.rol === 'admin'); const sinEmpresa = us.filter(u => u.rol !== 'admin' && (!Array.isArray(u.empresas) || !u.empresas.length))
  const puede = (u: any, e: any) => u.activo !== false && e.activa !== false && (u.rol === 'admin' || (Array.isArray(u.empresas) && u.empresas.includes(e.id)))
  async function crearUsuario(emp: any, f: any) {
    const r = await api('/api/usuarios', { ...f, empresas: [emp.id] })
    return r.verificado ? `✅ Usuario ${f.email} creado y verificado: ya puede ingresar eligiendo "${emp.nombre}" en el login.` : `⚠ Usuario creado, pero la verificación de acceso falló. Revise su estado abajo.`
  }
  async function crearEmpresa() {
    if (!fe.nombre.trim()) return ko('Escriba el nombre de la empresa')
    if (conUsuario && (!fu.nombre.trim() || !fu.email.trim() || !!validarClave(fu.password))) return ko(validarClave(fu.password) || 'Complete nombre y correo')
    setBusy(true); setMsg(null)
    try {
      const r = await api('/api/empresas', fe); const emp = r.empresa; let t = `✅ Empresa "${emp.nombre}" creada.`
      if (conUsuario) { try { t += ' ' + await crearUsuario(emp, fu) } catch (e: any) { t += ' ⚠ La empresa se creó pero el usuario no: ' + e.message } }
      ok(t); setFe({ nombre: '', ruc: '', sector: '', contacto: '', email: '' }); setFu({ ...VACIO_U }); setNueva(false); setAbierta(emp.id); await cargar()
    } catch (e: any) { ko(e.message) }
    setBusy(false)
  }
  async function agregarUsuario(emp: any) {
    if (!uNuevo.nombre.trim() || !uNuevo.email.trim() || !!validarClave(uNuevo.password)) return ko(validarClave(uNuevo.password) || 'Complete nombre y correo')
    setBusy(true); try { ok(await crearUsuario(emp, uNuevo)); setUNuevo({ ...VACIO_U }); await cargar() } catch (e: any) { ko(e.message) } setBusy(false)
  }
  async function upd(id: string, patch: any, texto?: string) { try { await api('/api/usuarios', { id, ...patch }); if (texto) ok(texto); await cargar() } catch (e: any) { ko(e.message) } }
  async function guardarEmp(id: string) { try { await api('/api/empresas', { id, ...edF }); setEdE(''); ok('Empresa actualizada'); await cargar() } catch (e: any) { ko(e.message) } }
  async function estadoEmp(e: any) { if (e.activa !== false && !confirm('¿Desactivar "' + e.nombre + '"? Nadie podrá ingresar a ella, pero sus datos se conservan.')) return; try { await api('/api/empresas', { id: e.id, activa: e.activa === false }); await cargar() } catch (x: any) { ko(x.message) } }
  const fila = (u: any, e?: any) => {
    const aprobado = e ? puede(u, e) : u.activo !== false
    return <div key={u.id} style={{ borderTop: '1px solid var(--border)', padding: '9px 0' }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 170 }}><div style={{ fontSize: 13, fontWeight: 600 }}>{u.nombre}</div><div style={{ fontSize: 11, color: 'var(--text-3)' }}>{u.email}</div></div>
        {u.rol !== 'admin' ? <select value={u.rol} onChange={x => upd(u.id, { rol: x.target.value })} style={{ width: 'auto', fontSize: 12 }}>{ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select> : <span style={{ fontSize: 11, color: 'var(--text-3)' }}>Administrador</span>}
        <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: aprobado ? 'rgba(26,173,110,.15)' : 'rgba(232,160,32,.18)', color: aprobado ? 'var(--ok)' : 'var(--warn)' }}>{aprobado ? '✔ puede ingresar' : u.activo === false ? 'desactivado' : '⚠ no puede ingresar'}</span>
        <button className="btn btn-sec" style={{ fontSize: 11, padding: '3px 8px' }} onClick={() => upd(u.id, { activo: u.activo === false })}>{u.activo === false ? 'Activar' : 'Desactivar'}</button>
        {e && u.rol !== 'admin' && <button className="btn btn-danger" style={{ fontSize: 11, padding: '3px 8px' }} onClick={() => { if (confirm('¿Quitar a «' + u.nombre + '» de «' + e.nombre + '»? Perderá el acceso. Si no tiene otra empresa, su usuario se elimina del todo (los datos de la empresa se conservan).')) upd(u.id, { quitar_de: e.id }, 'Usuario quitado de la empresa') }}>Quitar</button>}
      </div>
      <div style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ flex: 1, minWidth: 200 }}><PasswordInput value={pw[u.id] || ''} placeholder="Nueva contraseña (mín. 10)" onChange={v => setPw({ ...pw, [u.id]: v })} /></div>
        <button className="btn btn-sec" style={{ fontSize: 11, padding: '4px 9px' }} onClick={async () => { if (!!validarClave(pw[u.id] || '')) return ko(validarClave(pw[u.id] || '') || ''); await upd(u.id, { password: pw[u.id] }, 'Contraseña de ' + u.nombre + ' actualizada'); setPw({ ...pw, [u.id]: '' }) }}>🔑 Cambiar</button>
      </div>
      {u.rol !== 'admin' && <div style={{ marginTop: 6, fontSize: 11, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}><span style={{ color: 'var(--text-3)' }}>También con acceso a:</span>{emps.filter(x => x.activa !== false).map(x => { const on = Array.isArray(u.empresas) && u.empresas.includes(x.id); return <label key={x.id} style={{ display: 'inline-flex', gap: 4, alignItems: 'center', cursor: 'pointer' }}><input type="checkbox" style={{ width: 'auto' }} checked={on} onChange={() => { const cur: string[] = Array.isArray(u.empresas) ? u.empresas : []; const nuevo = on ? cur.filter(z => z !== x.id) : cur.concat(x.id); if (!nuevo.length) return ko('El usuario debe tener al menos una empresa'); upd(u.id, { empresas: nuevo }) }} />{x.nombre}</label> })}</div>}
    </div>
  }
  if (cargando && !emps.length) return <div className="empty"><span className="spin" /></div>
  return <div>
    {borr && <ModalBorrado emp={borr.emp} modo={borr.modo} onCerrar={() => setBorr(null)} onListo={t => { setBorr(null); ok(t); cargar() }} />}
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
      <div style={{ fontSize: 12, color: 'var(--text-3)', maxWidth: 640, lineHeight: 1.6 }}>Cada empresa tiene sus propios usuarios, procesos, candidatos y personal. Al iniciar sesión el usuario elige su empresa y solo ve los datos de esa empresa. Las empresas no se borran: se desactivan.</div>
      <button className="btn btn-primary" onClick={() => setNueva(!nueva)}>{nueva ? 'Cerrar' : '+ Nueva empresa'}</button>
    </div>
    {msg && <div className="info-box" style={{ marginBottom: 12, fontSize: 12, borderColor: msg.ok ? 'var(--ok)' : 'var(--err)', color: msg.ok ? 'var(--ok)' : 'var(--err)', cursor: 'pointer' }} onClick={() => setMsg(null)}>{msg.t}</div>}
    {nueva && <div className="card" style={{ marginBottom: 14, border: '1px solid var(--accent)' }}>
      <div className="card-title">Nueva empresa</div>
      <div className="g3" style={{ gap: 10 }}>{[['nombre', 'Nombre de la empresa *'], ['ruc', 'RUC'], ['sector', 'Sector'], ['contacto', 'Contacto'], ['email', 'Correo de contacto']].map(([k, l]) => <div className="field" key={k}><label>{l}</label><input value={fe[k]} onChange={x => setFe({ ...fe, [k]: x.target.value })} /></div>)}</div>
      <label className="chk"><input type="checkbox" style={{ width: 'auto' }} checked={conUsuario} onChange={x => setConUsuario(x.target.checked)} /> Crear también el primer usuario de esta empresa (recomendado)</label>
      {conUsuario && <div className="g3" style={{ gap: 10 }}>
        <div className="field"><label>Nombre del usuario *</label><input value={fu.nombre} onChange={x => setFu({ ...fu, nombre: x.target.value })} /></div>
        <div className="field"><label>Correo de ingreso *</label><input type="email" value={fu.email} onChange={x => setFu({ ...fu, email: x.target.value })} /></div>
        <div className="field"><label>Contraseña * (mín. 10, con mayúsculas, minúsculas y número)</label><PasswordInput value={fu.password} onChange={v => setFu({ ...fu, password: v })} medidor /></div>
        <div className="field"><label>Rol</label><select value={fu.rol} onChange={x => setFu({ ...fu, rol: x.target.value })}>{ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div></div>}
      <div className="btn-row"><button className="btn btn-primary" disabled={busy} onClick={crearEmpresa}>{busy ? 'Creando…' : 'Crear empresa' + (conUsuario ? ' y usuario' : '')}</button></div>
    </div>}
    {emps.map(e => { const u = delEmp(e.id); const abre = abierta === e.id
      return <div key={e.id} className="card" style={{ marginBottom: 10, opacity: e.activa === false ? .65 : 1 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', cursor: 'pointer' }} onClick={() => setAbierta(abre ? '' : e.id)}>
          <div style={{ fontSize: 20 }}>🏢</div>
          <div style={{ flex: 1, minWidth: 180 }}><div style={{ fontSize: 14, fontWeight: 700 }}>{e.nombre}</div><div style={{ fontSize: 11, color: 'var(--text-3)' }}>{[e.ruc && 'RUC ' + e.ruc, e.sector, e.ciudad].filter(Boolean).join(' · ')}</div></div>
          <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: 'var(--adim)', color: 'var(--accent2)' }}>{u.length} usuario(s)</span>
          <span style={{ fontSize: 10, fontWeight: 700, color: e.activa === false ? 'var(--err)' : 'var(--ok)' }}>{e.activa === false ? 'DESACTIVADA' : 'ACTIVA'}</span>
          <span style={{ color: 'var(--text-3)' }}>{abre ? '▲' : '▼'}</span>
        </div>
        {abre && <div style={{ marginTop: 10 }}>
          {edE === e.id ? <div style={{ marginBottom: 10 }}><div className="g3" style={{ gap: 8 }}>{[['nombre', 'Nombre'], ['ruc', 'RUC'], ['sector', 'Sector'], ['contacto', 'Contacto'], ['email', 'Correo'], ['ciudad', 'Ciudad']].map(([k, l]) => <div className="field" key={k}><label>{l}</label><input value={edF[k] ?? ''} onChange={x => setEdF({ ...edF, [k]: x.target.value })} /></div>)}<div className="field"><label>Moneda</label><select value={edF.moneda || 'PEN'} onChange={x => setEdF({ ...edF, moneda: x.target.value })}>{Object.entries(MONEDAS).map(([k, v]) => <option key={k} value={k}>{v.n}</option>)}</select></div></div><div className="btn-row"><button className="btn btn-primary" onClick={() => guardarEmp(e.id)}>Guardar</button><button className="btn btn-sec" onClick={() => setEdE('')}>Cancelar</button></div></div>
            : <div className="btn-row" style={{ marginTop: 0, marginBottom: 6 }}><button className="btn btn-sec" onClick={() => { setEdE(e.id); setEdF({ nombre: e.nombre, ruc: e.ruc || '', sector: e.sector || '', contacto: e.contacto || '', email: e.email || '', ciudad: e.ciudad || '', moneda: e.moneda || 'PEN' }) }}>✏️ Editar datos</button><button className="btn btn-sec" onClick={() => estadoEmp(e)}>{e.activa === false ? 'Activar empresa' : 'Desactivar empresa'}</button><button className="btn btn-sec" style={{ color: 'var(--err)' }} onClick={() => setBorr({ emp: e, modo: 'datos' })}>🧹 Limpiar datos de personal</button><button className="btn btn-sec" style={{ color: 'var(--err)' }} onClick={() => setBorr({ emp: e, modo: 'empresa' })}>🗑 Eliminar empresa</button></div>}
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: 1, margin: '8px 0 2px' }}>Usuarios de {e.nombre}</div>
          {!u.length && <div style={{ fontSize: 12, color: 'var(--warn)', padding: '6px 0' }}>Esta empresa aún no tiene usuarios. Cree el primero abajo.</div>}
          {u.map(x => fila(x, e))}
          <div style={{ borderTop: '1px solid var(--border)', marginTop: 8, paddingTop: 10 }}>
            <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>+ Nuevo usuario para {e.nombre}</div>
            <div className="g3" style={{ gap: 8 }}>
              <div className="field"><label>Nombre *</label><input value={uNuevo.nombre} onChange={x => setUNuevo({ ...uNuevo, nombre: x.target.value })} /></div>
              <div className="field"><label>Correo de ingreso *</label><input type="email" value={uNuevo.email} onChange={x => setUNuevo({ ...uNuevo, email: x.target.value })} /></div>
              <div className="field"><label>Contraseña * (mín. 10, con mayúsculas, minúsculas y número)</label><PasswordInput value={uNuevo.password} onChange={v => setUNuevo({ ...uNuevo, password: v })} medidor /></div>
              <div className="field"><label>Rol</label><select value={uNuevo.rol} onChange={x => setUNuevo({ ...uNuevo, rol: x.target.value })}>{ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div></div>
            <button className="btn btn-primary" disabled={busy} onClick={() => agregarUsuario(e)}>{busy ? 'Creando…' : 'Crear usuario'}</button>
          </div>
        </div>}
      </div> })}
    {sinEmpresa.length > 0 && <div className="card" style={{ marginBottom: 10, border: '1px solid var(--warn)' }}><div className="card-title" style={{ color: 'var(--warn)' }}>⚠ Usuarios sin empresa (no pueden ingresar)</div>
      {sinEmpresa.map(u => <div key={u.id} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', padding: '6px 0', borderTop: '1px solid var(--border)', fontSize: 12 }}><span style={{ flex: 1 }}>{u.nombre} · {u.email}</span><select defaultValue="" onChange={x => x.target.value && upd(u.id, { empresas: [x.target.value] }, 'Empresa asignada a ' + u.nombre)} style={{ width: 'auto', fontSize: 12 }}><option value="">Asignar empresa…</option>{emps.filter(x => x.activa !== false).map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select><button className="btn btn-danger" style={{ fontSize: 11, padding: '3px 8px' }} onClick={() => { if (confirm('¿Eliminar del todo el usuario «' + u.nombre + '»?')) upd(u.id, { eliminar_sin_empresa: true }, 'Usuario eliminado') }}>Eliminar</button></div>)}</div>}
    <div className="card"><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }} onClick={() => setAdmForm(!admForm)}><div className="card-title" style={{ margin: 0 }}>👑 Administradores (acceden a todas las empresas)</div><span style={{ color: 'var(--text-3)' }}>{admForm ? '▲' : '▼'}</span></div>
      {admForm && <div style={{ marginTop: 8 }}>{admins.map(u => fila(u))}
        <div style={{ borderTop: '1px solid var(--border)', marginTop: 8, paddingTop: 10 }}><div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>+ Nuevo administrador</div><div className="g3" style={{ gap: 8 }}>{[['nombre', 'Nombre'], ['email', 'Correo'], ['password', 'Contraseña (mín. 10, con mayúsculas, minúsculas y número)']].map(([k, l]) => <div className="field" key={k}><label>{l}</label>{k === 'password' ? <PasswordInput value={adm.password} onChange={v => setAdm({ ...adm, password: v })} medidor /> : <input autoComplete="off" value={adm[k]} onChange={x => setAdm({ ...adm, [k]: x.target.value })} />}</div>)}</div>
          <button className="btn btn-sec" disabled={busy} onClick={async () => { if (!adm.nombre || !adm.email || !!validarClave(adm.password)) return ko('Complete nombre, correo y contraseña (mín. 10, con mayúsculas, minúsculas y número)'); try { const r = await api('/api/usuarios', adm); ok(r.verificado ? '✅ Administrador creado y verificado' : 'Administrador creado'); setAdm({ nombre: '', email: '', password: '', rol: 'admin' }); await cargar() } catch (x: any) { ko(x.message) } }}>Crear administrador</button></div></div>}
    </div>
  </div>
}
