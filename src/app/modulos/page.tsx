'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { tieneModulo, primeraRuta } from '@/lib/permisos'
import CuentaMenu from '@/components/CuentaMenu'
export default function ModulosPage() {
  const router = useRouter()
  const [user, setUser] = useState<any>(null); const [pend, setPend] = useState(0)
  useEffect(()=>{
    fetch('/api/auth/session').then(r=>r.json()).then(d=>{
      if(!d.user){router.push('/');return}
      setUser(d.user)
      fetch('/api/portal/pendientes').then(r=>r.ok?r.json():{n:0}).then(j=>setPend(j.n||0)).catch(()=>{})
    })
  },[])
  async function logout(){await fetch('/api/auth/logout',{method:'POST'});try{localStorage.removeItem('preda_proceso')}catch{};router.push('/')}
  if(!user)return<div className="empty"><span className="spin"/></div>
  const perms:string[]=user.permisos||[]
  const tiene=(m:string)=>tieneModulo(perms,m)
  const rutaDe=(m:string)=>primeraRuta(perms,m)||'/modulos'
  const sinEmpresa=user.rol==='admin'&&!user.empresa_id
  async function entrarA(id:string){const r=await fetch('/api/auth/empresa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({empresa_id:id})});if(r.ok){try{localStorage.setItem('preda_empresa',id);localStorage.removeItem('preda_proceso')}catch{};location.reload()}else alert((await r.json().catch(()=>({}))).error||'Error')}
  return(
    <div style={{minHeight:'100vh',background:'var(--bg)',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',padding:32}}>
      <div style={{position:'fixed',top:12,right:14,zIndex:60}}><CuentaMenu/></div>
      <div style={{textAlign:'center',marginBottom:32}}>
        <img src="/logo-preda-sf.png" alt="PREDA" style={{width:110,height:'auto',margin:'0 auto 6px',display:'block'}}/>
        <div style={{fontSize:11,color:'var(--text-2)',letterSpacing:1.5,marginBottom:3,fontWeight:600,maxWidth:560}}>PLATAFORMA DE RECURSOS ESTRATÉGICOS Y DESARROLLO ANALÍTICO</div><div style={{fontSize:10,color:'var(--text-3)',letterSpacing:2,marginBottom:10}}>SUITE INTEGRAL DE GESTIÓN DEL TALENTO</div>
        <div style={{fontSize:13,color:'var(--text-3)'}}>Buenos días, <b style={{color:'var(--text-1)'}}>{user.nombre}</b> <span style={{fontSize:10,padding:'1px 7px',borderRadius:10,background:'var(--adim)',color:'var(--accent2)',textTransform:'uppercase'}}>{user.rol}</span></div>
      </div>
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(118px,150px))',justifyContent:'center',gap:10,maxWidth:900,width:'100%',marginBottom:14}}>
        {[
          {emoji:'👔',title:'Selección de Personal',desc:'Gestiona procesos de reclutamiento, analiza CVs con IA, realiza entrevistas y genera reportes ejecutivos.',tags:['Procesos','CV+ATS','Candidatos','Entrevista IA','Shortlist','Verificaciones'],color:'var(--accent)',path:'seleccion'},
          {emoji:'💼',title:'Empleabilidad',desc:'Acompaña al candidato: CV Harvard, búsqueda automática de ofertas reales con compatibilidad IA y seguimiento CRM.',tags:['Expediente CRM','CV Harvard','Buscar Ofertas','Postulaciones','Seguimiento','Pre-Entrevista'],color:'var(--ok)',path:'empleabilidad'},
          {emoji:'🧑‍💼',title:'Personal Activo / RR.HH.',desc:'Planilla peruana (AFP/ONP, 5.ª categoría, gratificación, CTS), asistencia, contratos, documentos de ingreso y cese, memos y panel 360.',tags:['Empleados','Planilla','Boletas','Contratos','Memos','Reportes'],color:'var(--warn,#e8a31e)',path:'rrhh'},
          {emoji:'🏷️',title:'Comisiones comerciales',desc:'Supervisores, jefes de venta y asesores registran minutas y ven sus comisiones, bonos y calendario de pagos según el rubro de la empresa.',tags:['Minutas','Bonos','Calendario de pagos','Equipo','Cuotas'],color:'var(--ok)',path:'comisiones'},
          {emoji:'🪪',title:'Mi portal',desc:'Sus boletas de pago, saldo de vacaciones, solicitudes de vacaciones y permisos, documentos personales y aprobaciones de su equipo.',tags:['Boletas','Vacaciones','Permisos','Aprobaciones'],color:'var(--accent)',path:'portal'},
        ].filter(m=>!sinEmpresa&&tiene(m.path)).map(m=>(
          <div key={m.title} title={m.desc} onClick={()=>router.push(rutaDe(m.path))} style={{background:'var(--card)',border:'1px solid var(--border)',borderRadius:10,padding:'9px 10px',cursor:'pointer',textAlign:'center',transition:'.18s'}}
            onMouseOver={e=>{(e.currentTarget as HTMLElement).style.borderColor=m.color;(e.currentTarget as HTMLElement).style.transform='translateY(-3px)'}}
            onMouseOut={e=>{(e.currentTarget as HTMLElement).style.borderColor='var(--border)';(e.currentTarget as HTMLElement).style.transform='none'}}>
            <div style={{fontSize:20,marginBottom:3,display:'flex',justifyContent:'center',alignItems:'center',gap:4}}>{m.emoji}{m.path==='portal'&&pend>0&&<span title="Solicitudes por aprobar" style={{background:'#e84040',color:'#fff',fontSize:9.5,fontWeight:700,borderRadius:10,padding:'1px 6px'}}>🔔 {pend}</span>}</div>
            <div style={{fontSize:11.5,fontWeight:700,marginBottom:2,lineHeight:1.25}}>{m.title}</div>
            <div style={{color:m.color,fontSize:10.5,fontWeight:600}}>Ingresar →</div>
          </div>
        ))}
      </div>
      {sinEmpresa&&<div className="card" style={{maxWidth:720,width:'100%',marginBottom:14}}>
        <div className="card-title">Administrador general — sin empresa</div>
        <div style={{fontSize:12,color:'var(--text-3)',marginBottom:10}}>Tu usuario no pertenece a ninguna empresa. Usa Administración del Sistema, o entra a una empresa para trabajar en sus módulos:</div>
        <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>{(user.empresas||[]).map((e:any)=><button key={e.id} className="btn btn-sec" style={{fontSize:12}} onClick={()=>entrarA(e.id)}>🏢 {e.nombre}</button>)}{!(user.empresas||[]).length&&<span style={{fontSize:12}}>Aún no hay empresas: créalas en Administración.</span>}</div>
      </div>}
      {user.rol==='admin'&&user.empresa_id&&<div style={{maxWidth:720,width:'100%',marginBottom:10,fontSize:12,color:'var(--text-3)'}}>Estás dentro de <b>{user.empresa}</b>. <button className="btn btn-sec" style={{fontSize:11}} onClick={()=>entrarA('__admin')}>Salir de la empresa (modo sin empresa)</button> {(user.empresas||[]).filter((e:any)=>e.id!==user.empresa_id).map((e:any)=><button key={e.id} className="btn btn-sec" style={{fontSize:11,marginLeft:4}} onClick={()=>entrarA(e.id)}>→ {e.nombre}</button>)}</div>}
      <div style={{display:'flex',gap:10,maxWidth:720,width:'100%'}}>
        {(user.rol==='admin'||user.rol==='admin_empresa')&&(
        <div onClick={()=>router.push(user.rol==='admin'?'/administracion/config':'/administracion/equipo')} style={{flex:1,background:'var(--card)',border:'1px solid var(--border)',borderRadius:10,padding:'9px 14px',cursor:'pointer',display:'flex',alignItems:'center',gap:10,transition:'.15s'}}
          onMouseOver={e=>(e.currentTarget as HTMLElement).style.borderColor='var(--warn)'}
          onMouseOut={e=>(e.currentTarget as HTMLElement).style.borderColor='var(--border)'}>
          <span style={{fontSize:20}}>⚙️</span>
          <div style={{flex:1}}><div style={{fontSize:13,fontWeight:600}}>{user.rol==='admin'?'Administración del Sistema':'Administración de mi empresa'}</div><div style={{fontSize:11,color:'var(--text-3)',marginTop:2}}>{user.rol==='admin'?'Usuarios · API Keys · Plantilla CV · Configuración':'Mi equipo · Accesos · Contraseñas'}</div></div>
          <span style={{color:'var(--warn)',fontSize:12,fontWeight:600}}>→</span>
        </div>
        )}
        <button className="btn btn-sec" onClick={logout} style={{fontSize:11.5}}>Cerrar sesión</button>
      </div>
    </div>
  )
}
