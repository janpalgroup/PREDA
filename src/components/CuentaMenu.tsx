'use client'
import PasswordInput from '@/components/PasswordInput'
import { validarClave } from '@/lib/clave'
import { useEffect, useState } from 'react'
// Boton "Contraseña" + ventana para cambiar la contraseña propia (disponible para todos los usuarios)
export default function CuentaMenu() {
  const [abierto, setAbierto] = useState(false)
  const [menu, setMenu] = useState(false)
  const [tema, setTema] = useState<'light' | 'dark'>('dark')
  useEffect(() => { setTema(document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark') }, [])
  function alternarTema() { const t = tema === 'light' ? 'dark' : 'light'; setTema(t); document.documentElement.setAttribute('data-theme', t); try { localStorage.setItem('preda_tema', t) } catch {} }
  const [emp, setEmp] = useState<any>(null)
  useEffect(() => { fetch('/api/auth/session').then(r => r.json()).then(d => setEmp(d.user || null)).catch(() => {}) }, [])
  const [actual, setActual] = useState(''); const [nueva, setNueva] = useState(''); const [conf, setConf] = useState('')
  const [dos, setDos] = useState(false); const [dosAct, setDosAct] = useState(false); const [qr, setQr] = useState<any>(null); const [cod, setCod] = useState(''); const [pw2, setPw2] = useState(''); const [m2, setM2] = useState('')
  const abrir2fa = async () => { setMenu(false); setDos(true); setM2(''); setQr(null); setCod(''); setPw2(''); const d = await fetch('/api/auth/2fa').then(r => r.json()).catch(() => ({})); setDosAct(!!d.activo) }
  const post2 = async (b: any) => { const r = await fetch('/api/auth/2fa', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); const d = await r.json(); if (!r.ok) { setM2(d.error || 'Error'); return null } return d }
  const [msg, setMsg] = useState(''); const [ok, setOk] = useState(false); const [guardando, setGuardando] = useState(false)
  function cerrar() { setAbierto(false); setActual(''); setNueva(''); setConf(''); setMsg(''); setOk(false) }
  async function guardar() {
    setMsg('')
    const e = validarClave(nueva); if (e) { setMsg(e); return }
    if (nueva !== conf) { setMsg('La confirmación no coincide'); return }
    setGuardando(true)
    try {
      const r = await fetch('/api/auth/change-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ current: actual, nueva }) })
      const d = await r.json()
      if (r.ok && d.ok) { setOk(true); setMsg('Contraseña actualizada correctamente'); setActual(''); setNueva(''); setConf('') }
      else setMsg(d.error || 'No se pudo cambiar la contraseña')
    } catch (e: any) { setMsg(e.message) }
    setGuardando(false)
  }
  return (
    <>
      <div style={{ position: 'relative' }} className="no-print">
        <button className="btn btn-sec" style={{ fontSize: 11, padding: '4px 9px' }} onClick={() => setMenu(!menu)} title="Configuración">⚙ <span className="hide-sm">Configuración</span></button>
        {menu && <>
          <div onClick={() => setMenu(false)} style={{ position: 'fixed', inset: 0, zIndex: 998 }} />
          <div className="menu-pop" style={{ zIndex: 999 }}>
            {emp?.empresa && <div style={{ fontSize: 11, color: 'var(--text-3)', padding: '6px 10px 8px', borderBottom: '1px solid var(--border)', marginBottom: 4 }}>🏢 {emp.empresa}<div style={{ fontSize: 10 }}>{emp.nombre}</div></div>}
            <button className="navbtn" onClick={() => { setMenu(false); setAbierto(true) }}>🔑 Cambiar contraseña</button>
            <button className="navbtn" onClick={abrir2fa}>🛡️ Verificación en 2 pasos</button>
            <button className="navbtn" onClick={alternarTema}>{tema === 'light' ? '🌙 Modo oscuro' : '☀️ Modo claro'}</button>
          </div>
        </>}
      </div>
      {abierto && (
        <div className="no-print" onClick={cerrar} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.6)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div className="card" onClick={e => e.stopPropagation()} style={{ width: '100%', maxWidth: 380, margin: 0 }}>
            <div className="card-title">Cambiar mi contraseña</div>
            <div className="field"><label>Contraseña actual</label><PasswordInput value={actual} onChange={setActual} autoComplete="current-password" /></div>
            <div className="field"><label>Nueva contraseña</label><PasswordInput value={nueva} onChange={setNueva} medidor /></div>
            <div className="field"><label>Repite la nueva contraseña</label><PasswordInput value={conf} onChange={setConf} onEnter={guardar} />{conf && <div style={{ fontSize: 11, marginTop: 3, color: conf === nueva ? 'var(--ok)' : 'var(--err)' }}>{conf === nueva ? '✓ Las contraseñas coinciden' : '✕ No coinciden'}</div>}</div>
            {msg && <div style={{ fontSize: 12, marginBottom: 8, color: ok ? 'var(--ok)' : 'var(--err)' }}>{msg}</div>}
            <div className="btn-row" style={{ marginTop: 0 }}>
              <button className="btn btn-primary" onClick={guardar} disabled={guardando || ok}>{guardando ? 'Guardando...' : 'Cambiar contraseña'}</button>
              <button className="btn btn-sec" onClick={cerrar}>{ok ? 'Cerrar' : 'Cancelar'}</button>
            </div>
          </div>
        </div>
      )}
      {dos && <div className="modal-fondo"><div className="card" style={{ width: 400, maxWidth: '94vw', padding: 20 }}>
        <div className="card-title">🛡️ Verificación en 2 pasos</div>
        {dosAct ? <><div className="info-box">Está <b>activa</b>. Al ingresar se pedirá el código de su aplicación autenticadora. Para desactivarla confirme su contraseña y un código vigente.</div>
          <div className="field"><label>Contraseña</label><PasswordInput value={pw2} onChange={setPw2} autoComplete="current-password" /></div>
          <div className="field"><label>Código actual</label><input inputMode="numeric" value={cod} onChange={e => setCod(e.target.value)} /></div>
          {m2 && <div style={{ color: 'var(--err)', fontSize: 12 }}>{m2}</div>}
          <div className="btn-row"><button className="btn btn-danger" onClick={async () => { if (await post2({ accion: 'desactivar', password: pw2, codigo: cod })) { setDosAct(false); setM2(''); setCod(''); setPw2('') } }}>Desactivar</button><button className="btn btn-sec" onClick={() => setDos(false)}>Cerrar</button></div></>
        : !qr ? <><div style={{ fontSize: 12.5, marginBottom: 10 }}>Protege su cuenta con un código que cambia cada 30 segundos. Necesita Google Authenticator, Microsoft Authenticator o Authy en su celular.</div>{m2 && <div style={{ color: 'var(--err)', fontSize: 12 }}>{m2}</div>}<div className="btn-row"><button className="btn btn-primary" onClick={async () => { const d = await post2({ accion: 'iniciar' }); if (d) { setQr(d); setM2('') } }}>Activar</button><button className="btn btn-sec" onClick={() => setDos(false)}>Cancelar</button></div></>
        : <><div style={{ fontSize: 13 }}>1. Escanee este código con la aplicación.<br />2. Escriba el código de 6 dígitos que muestra.</div><div style={{ textAlign: 'center', margin: 10 }}><img src={qr.qr} alt="QR" width={200} height={200} style={{ background: '#fff', borderRadius: 8 }} /><div style={{ fontSize: 10, color: 'var(--text-3)', wordBreak: 'break-all' }}>Clave manual: {qr.secret}</div></div>
          <div className="field"><label>Código de 6 dígitos</label><input inputMode="numeric" value={cod} onChange={e => setCod(e.target.value)} /></div>{m2 && <div style={{ color: 'var(--err)', fontSize: 12 }}>{m2}</div>}
          <div className="btn-row"><button className="btn btn-primary" onClick={async () => { if (await post2({ accion: 'activar', codigo: cod })) { setDosAct(true); setQr(null); setCod(''); setM2('') } }}>Confirmar y activar</button><button className="btn btn-sec" onClick={() => setDos(false)}>Cancelar</button></div></>}
      </div></div>}
    </>
  )
}
