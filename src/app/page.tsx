'use client'
import { useState, useEffect } from 'react'
import PasswordInput from '@/components/PasswordInput'
import { useRouter } from 'next/navigation'
export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState(''); const [codigo, setCodigo] = useState(''); const [pide2fa, setPide2fa] = useState(false)
  const [error, setError]       = useState('')
  const [loading, setLoading]   = useState(false)
  const [empresas, setEmpresas] = useState<any[]>([])
  const [empresaId, setEmpresaId] = useState('')
  const [empAviso, setEmpAviso] = useState('')
  const [empCargado, setEmpCargado] = useState(false); const [olvido, setOlvido] = useState(false); const [olvMsg, setOlvMsg] = useState('')
  useEffect(() => {
    fetch('/api/auth/session').then(r=>r.json()).then(d=>{ if(d.user&&d.user.empresa_id) router.push('/modulos') })
    fetch('/api/auth/empresas?t='+Date.now(),{cache:'no-store'}).then(r=>r.json()).then(d=>{
      const e=d.empresas||[]; setEmpresas(e); setEmpCargado(true)
      setEmpAviso(d.error?d.error:d.migracion_pendiente?'La base de datos aún no está actualizada: ejecuta ejecutar_en_supabase_v20.sql en Supabase (SQL Editor) y recarga.':e.length===0?'No hay empresas creadas.':'')
      let ult=''; try{ult=localStorage.getItem('preda_empresa')||''}catch{}
      setEmpresaId(e.find((x:any)=>x.id===ult)?.id||e[0]?.id||'')
    }).catch(()=>{setEmpCargado(true);setEmpAviso('No se pudo conectar con el servidor. Revisa tu conexión y las variables de Supabase en Vercel.')})
  },[])
  async function login(e: any) {
    e.preventDefault(); setLoading(true); setError('')
    try {
      const res = await fetch('/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:email.trim(),password,codigo,empresa_id:empresaId})})
      const d = await res.json()
      if (d.ok) { try{localStorage.setItem('preda_empresa',empresaId);localStorage.removeItem('preda_proceso')}catch{}; router.push('/modulos') }
      else { if (d.requiere_2fa) setPide2fa(true); setError(d.error||'Error de autenticación') }
    } catch(ex:any){ setError('Error: '+ex.message) }
    setLoading(false)
  }
  async function olvide(){
    if(!/^\S+@\S+\.\S+$/.test(email.trim())){setOlvMsg('Escriba su correo en el campo de arriba.');return}
    setOlvMsg('Enviando…')
    try{await fetch('/api/auth/olvide',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:email.trim(),empresa_id:empresaId})})}catch{}
    setOlvMsg('Si el correo está registrado, se envió la solicitud al administrador de su empresa. Cuando la apruebe recibirá un enlace para crear su nueva contraseña.')
  }
  return (
    <div style={{minHeight:'100vh',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',background:'var(--bg)',padding:20}}>
      <div style={{marginBottom:24,textAlign:'center'}}>
        <div style={{fontSize:32,fontWeight:800,letterSpacing:4,marginBottom:4}}>PRE<span style={{color:'var(--accent)'}}>DA</span></div>
        <div style={{fontSize:11,color:'var(--text-3)',letterSpacing:2,textTransform:'uppercase'}}>Suite Integral de Gestión del Talento</div>
      </div>
      <div className="card" style={{width:'100%',maxWidth:380}}>
        <div style={{fontSize:12,fontWeight:600,color:'var(--text-3)',letterSpacing:1,textTransform:'uppercase',marginBottom:16,textAlign:'center'}}>Iniciar Sesión</div>
        <form onSubmit={login}>
          <div className="field"><label>Empresa</label>
            <select value={empresaId} onChange={e=>setEmpresaId(e.target.value)}>
              {empresas.length===0&&<option value="">{empCargado?'Sin empresas disponibles':'Cargando empresas...'}</option>}
              {empresas.map(e=><option key={e.id} value={e.id}>{e.nombre}</option>)}
            </select>
            {empAviso&&<div style={{fontSize:11,color:'var(--warn)',marginTop:5,lineHeight:1.5}}>{empAviso}</div>}
          </div>
          <div className="field"><label>Correo electrónico</label><input type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="username" placeholder="correo@empresa.com"/></div>
          <div className="field"><label>Contraseña</label><PasswordInput value={password} onChange={setPassword} autoComplete="current-password"/></div>
          {pide2fa&&<div className="field"><label>Código de verificación (6 dígitos)</label><input inputMode="numeric" autoFocus maxLength={7} value={codigo} onChange={e=>setCodigo(e.target.value)} autoComplete="one-time-code" placeholder="123456"/></div>}
          {error&&<div style={{color:'var(--err)',fontSize:12,marginBottom:10,padding:'8px 10px',background:'rgba(232,64,64,.1)',borderRadius:6,border:'1px solid rgba(232,64,64,.3)'}}>{error}</div>}
          <button type="submit" className="btn btn-primary" disabled={loading||!empresaId} style={{width:'100%',justifyContent:'center',padding:'11px',fontSize: 12.5}}>
            {loading?<><span className="spin"/> Ingresando...</>:'Ingresar a PREDA'}
          </button>
        </form>
        <div style={{textAlign:'center',marginTop:12}}>
          <button type="button" onClick={olvide} style={{background:'none',border:'none',color:'var(--accent2)',fontSize:12,cursor:'pointer',textDecoration:'underline'}}>¿Olvidó su contraseña?</button>
          {olvMsg&&<div style={{fontSize:11,color:'var(--text-3)',marginTop:8,lineHeight:1.5}}>{olvMsg}</div>}
        </div>
      </div>
      <div style={{marginTop:24,fontSize:11,color:'var(--text-3)'}}>PREDA Suite v2 · Powered by Groq AI</div>
    </div>
  )
}
