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
  const [pideEmp, setPideEmp] = useState(false); const [empCargado, setEmpCargado] = useState(false); const [olvido, setOlvido] = useState(false); const [olvMsg, setOlvMsg] = useState('')
  useEffect(() => {
    fetch('/api/auth/session').then(r=>r.json()).then(d=>{ if(d.user) router.push('/modulos') })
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
      const res = await fetch('/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:email.trim(),password,codigo,empresa_id:pideEmp?empresaId:''})})
      const d = await res.json()
      if (d.ok) { try{localStorage.setItem('preda_empresa',empresaId);localStorage.removeItem('preda_proceso')}catch{}; router.push('/modulos') }
      else if (d.requiere_empresa) { setEmpresas(d.empresas||[]); setEmpresaId((d.empresas||[])[0]?.id||''); setPideEmp(true); setError('') }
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
    <div className="lg">
      <div className="lg-bg" aria-hidden="true"><i className="lg-orb o1"/><i className="lg-orb o2"/><i className="lg-orb o3"/><i className="lg-grid"/></div>
      <section className="lg-hero">
        <img src="/logo-preda-sf.png" alt="PREDA" className="lg-img"/>
        <div className="lg-tag"><b>Plataforma de Recursos Estratégicos y Desarrollo Analítico</b><br/>Suite integral de gestión del talento</div>
        <h1 className="lg-h1">Todo tu talento,<br/><em>en una sola plataforma</em></h1>
        <div className="lg-feats">
          {[['👔','Selección con IA'],['💼','Empleabilidad'],['🧑‍💼','RR.HH. y planilla'],['🏷️','Comisiones'],['🪪','Mi portal']].map(f=><span key={f[1]} className="lg-chip"><b>{f[0]}</b>{f[1]}</span>)}
        </div>
        <div className="lg-stats"><div><b>IA</b><span>análisis de CV y entrevistas</span></div><div><b>360°</b><span>del candidato al colaborador</span></div><div><b>100%</b><span>multi-empresa y seguro</span></div></div>
      </section>
      <section className="lg-panel">
        <div className="lg-card">
          <div className="lg-card-t">Bienvenido</div>
          <div className="lg-card-s">Inicia sesión para continuar</div>
          <form onSubmit={login}>
            <div className="field"><label>Correo electrónico</label><input type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="username" placeholder="correo@empresa.com"/></div>
            <div className="field"><label>Contraseña</label><PasswordInput value={password} onChange={setPassword} autoComplete="current-password"/></div>
            {pideEmp&&<div className="field"><label>Empresa</label>
            <select value={empresaId} onChange={e=>setEmpresaId(e.target.value)}>
              {empresas.map(e=><option key={e.id} value={e.id}>{e.nombre}</option>)}
            </select>
            <div style={{fontSize:11,color:'var(--text-3)',marginTop:5}}>Elige la empresa a la que vas a ingresar y pulsa de nuevo «Ingresar».</div>
          </div>}
          {pide2fa&&<div className="field"><label>Código de verificación (6 dígitos)</label><input inputMode="numeric" autoFocus maxLength={7} value={codigo} onChange={e=>setCodigo(e.target.value)} autoComplete="one-time-code" placeholder="123456"/></div>}
            {error&&<div style={{color:'var(--err)',fontSize:12,marginBottom:10,padding:'8px 10px',background:'rgba(232,64,64,.1)',borderRadius:6,border:'1px solid rgba(232,64,64,.3)'}}>{error}</div>}
            <button type="submit" className="btn btn-primary" disabled={loading||(pideEmp&&!empresaId)} style={{width:'100%',justifyContent:'center',padding:'11px',fontSize: 12.5}}>
              {loading?<><span className="spin"/> Ingresando...</>:'Ingresar a PREDA'}
            </button>
          </form>
        <div style={{textAlign:'center',marginTop:12}}>
          <button type="button" onClick={olvide} style={{background:'none',border:'none',color:'var(--accent2)',fontSize:12,cursor:'pointer',textDecoration:'underline'}}>¿Olvidó su contraseña?</button>
          {olvMsg&&<div style={{fontSize:11,color:'var(--text-3)',marginTop:8,lineHeight:1.5}}>{olvMsg}</div>}
        </div>
        </div>
        <div className="lg-foot">PREDA Suite · Datos protegidos · Powered by Groq AI</div>
      </section>
    </div>
  )
}
