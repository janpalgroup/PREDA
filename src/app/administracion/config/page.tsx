'use client'
import { fechaHora } from '@/lib/fecha'
import SolicitudesClave from '@/components/SolicitudesClave'
import AccesosPanel from '@/components/AccesosPanel'
import EmpresasUsuariosPanel from '@/components/EmpresasUsuariosPanel'
import PlanesPanel from '@/components/PlanesPanel'
import ApiAsistente from '@/components/ApiAsistente'
import SeguridadEstado from '@/components/SeguridadEstado'
import AuditoriaPanel from '@/components/AuditoriaPanel'
import { useEffect, useState } from 'react'
export default function ConfigPage() {
  const[config,setConfig]=useState<Record<string,string>>({})
  const[loading,setLoading]=useState(true)
  const[saving,setSaving]=useState<string|null>(null)
  const[msgs,setMsgs]=useState<Record<string,string>>({})
  const[groqSt,setGroqSt]=useState<'idle'|'testing'|'ok'|'err'>('idle')
  const[groqMsg,setGroqMsg]=useState('')
  const[enlaces,setEnlaces]=useState<any[]>([]);const[ultima,setUltima]=useState<string|null>(null);const[verif,setVerif]=useState(false)
  async function verificarEnlaces(){setVerif(true);try{const r=await fetch('/api/enlaces-api',{method:'POST'});const d=await r.json();if(d.enlaces){setEnlaces(d.enlaces);setUltima(d.ultima)}}catch{}setVerif(false)}
  useEffect(()=>{fetch('/api/enlaces-api').then(r=>r.json()).then(d=>{if(d.enlaces){setEnlaces(d.enlaces);setUltima(d.ultima);if(!d.ultima||Date.now()-new Date(d.ultima).getTime()>864e5)verificarEnlaces()}}).catch(()=>{})},[])
  function Enl({id,t}:{id:string;t:string}){const e=enlaces.find(x=>x.id===id);const url=e?.url||'#';const col=!e?'var(--text-3)':e.estado==='caido'?'var(--err)':e.estado==='actualizado'||e.estado==='respaldo'?'var(--warn)':e.estado==='sin_verificar'?'var(--text-3)':'var(--ok)'
    return <a href={url} target="_blank" rel="noopener noreferrer" title={e?.nota||''} className="btn btn-sec" style={{fontSize:12,textDecoration:'none',padding:'6px 12px'}}><span style={{width:8,height:8,borderRadius:'50%',background:col,display:'inline-block'}}/>{t} ↗</a>}
  useEffect(()=>{fetch('/api/config-sistema').then(r=>r.json()).then(d=>{if(d.config)setConfig(d.config);setLoading(false)})},[])
  async function save(clave:string,valor:string){setSaving(clave);const res=await fetch('/api/config-sistema',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({clave,valor})});const d=await res.json();if(d.ok){setConfig(prev=>({...prev,[clave]:valor}));setMsgs(prev=>({...prev,[clave]:'Guardado'}));setTimeout(()=>setMsgs(prev=>({...prev,[clave]:''})),2500)}else setMsgs(prev=>({...prev,[clave]:'Error: '+d.error}));setSaving(null)}
  async function testGroq(){const key=(document.getElementById('f_groq') as HTMLInputElement)?.value||config.groq_api_key||'';if(!key){setGroqSt('err');setGroqMsg('Ingresa la API Key primero');return};setGroqSt('testing');setGroqMsg('Probando conexion...')
    try{const res=await fetch('/api/ai',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({prompt:'Responde solo: OK',system:'Responde solo la palabra OK',max_tokens:10})});const d=await res.json();if(res.ok&&d.result){setGroqSt('ok');setGroqMsg('Conectado — llama-3.3-70b-versatile activo')}else{setGroqSt('err');setGroqMsg('Error: '+(d.error||'sin respuesta'))}}catch(e:any){setGroqSt('err');setGroqMsg('Error: '+e.message)}}
  function Saved({k}:{k:string}){return msgs[k]?<span style={{fontSize:12,color:msgs[k].startsWith('Error')?'var(--err)':'var(--ok)'}}>{msgs[k]}</span>:null}
  const DEFAULT_PLANTILLA='NOMBRE\nCARGO | CARGO\nTelefono · Email · LinkedIn\n\nRESUMEN EJECUTIVO\n\nPALABRAS CLAVE / COMPETENCIAS\n\nEXPERIENCIA PROFESIONAL\n\nEDUCACION\n\nCAPACITACIONES Y CERTIFICACIONES\n\nINFORMACION ADICIONAL\nIdiomas:\nTecnologia:\nDisponibilidad:'
  const[tab,setTab]=useState('empresas')
  const TABS:[string,string][]=[['empresas','🏢 Empresas y usuarios'],['accesos','🔐 Accesos por usuario'],['planes','💳 Planes'],['apis','🔑 APIs'],['seleccion','⚙️ Selección y CV'],['auditoria','📜 Auditoría']]
  if(loading)return<div className="empty"><span className="spin"/></div>
  return(
    <div style={{flex:1,display:'flex',flexDirection:'column',overflow:'hidden'}}>
      <div style={{padding:'14px 26px 0',borderBottom:'1px solid var(--border)'}}>
        <div style={{fontSize:20,fontWeight:600}}>Configuración del sistema</div>
        <div style={{display:'flex',gap:4,marginTop:10,overflowX:'auto'}}>{TABS.map(([k,l])=><button key={k} onClick={()=>setTab(k)} style={{background:'none',border:'none',borderBottom:'3px solid '+(tab===k?'var(--accent)':'transparent'),color:tab===k?'var(--text-1)':'var(--text-3)',fontWeight:tab===k?700:500,fontSize:13,padding:'8px 14px',cursor:'pointer',whiteSpace:'nowrap'}}>{l}</button>)}</div>
      </div>
      <div style={{flex:1,overflowY:'auto',padding:'18px 26px'}}>
        {tab==='empresas'&&<SolicitudesClave/>}
        {tab==='empresas'&&<EmpresasUsuariosPanel/>}
        {tab==='accesos'&&<AccesosPanel/>}
        {tab==='planes'&&<PlanesPanel/>}
        {tab==='apis'&&<div style={{maxWidth:900}}><ApiAsistente config={config} setConfig={setConfig as any} enlaces={enlaces}/><div className="btn-row" style={{alignItems:'center'}}><button className="btn btn-sec" style={{fontSize:12}} disabled={verif} onClick={verificarEnlaces}>{verif?<><span className="spin"/> Verificando...</>:'Verificar enlaces oficiales ahora'}</button>{ultima&&<span style={{fontSize:11,color:'var(--text-3)'}}>Última revisión: {fechaHora(ultima)} · los enlaces se verifican y actualizan solos</span>}</div></div>}
        {tab==='seleccion'&&<div style={{maxWidth:900}}>
        {/* PARAMETROS ATS */}
        <div style={{fontSize:11,fontWeight:700,color:'var(--warn)',marginBottom:8,textTransform:'uppercase',letterSpacing:1}}>Parámetros ATS</div>
        <div className="card" style={{marginBottom:18}}>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:14}}>
            {[{k:'umbral_ats',l:'Puntaje minimo ATS',ph:'60'},{k:'umbral_ofertas',l:'Compatibilidad min %',ph:'90'},{k:'dias_alerta',l:'Dias sin contacto',ph:'3'}].map(f=>(
              <div key={f.k}><div style={{fontSize:12,fontWeight:600,marginBottom:5}}>{f.l}</div>
                <input id={'f_'+f.k} type="number" defaultValue={config[f.k]||f.ph} style={{width:'100%',marginBottom:6}}/>
                <div style={{display:'flex',gap:6,alignItems:'center'}}><button className="btn btn-primary" style={{fontSize:11,padding:'4px 9px'}} disabled={saving===f.k} onClick={()=>{const v=(document.getElementById('f_'+f.k) as HTMLInputElement).value;save(f.k,v)}}>{saving===f.k?<><span className="spin"/>...</>:'Guardar'}</button><Saved k={f.k}/></div>
              </div>
            ))}
          </div>
        </div>

        {/* PLANTILLA CV */}
        <div style={{fontSize:11,fontWeight:700,color:'var(--warn)',marginBottom:8,textTransform:'uppercase',letterSpacing:1}}>Plantilla CV Harvard</div>
        <div className="card">
          <div className="card-title">Estructura del CV</div>
          <div style={{fontSize:12,color:'var(--text-3)',marginBottom:8}}>La IA rellenara esta plantilla. Competencias en parrafo corrido separado por · (compatible ATS).</div>
          <textarea id="f_plantilla" defaultValue={config.cv_plantilla||DEFAULT_PLANTILLA} style={{minHeight:200,fontFamily:'monospace',fontSize:12,marginBottom:8}}/>
          <div className="btn-row">
            <button className="btn btn-primary" style={{fontSize: 12.5}} disabled={saving==='cv_plantilla'} onClick={()=>{const v=(document.getElementById('f_plantilla') as HTMLTextAreaElement).value;save('cv_plantilla',v)}}>{saving==='cv_plantilla'?<><span className="spin"/> Guardando...</>:'Guardar plantilla'}</button>
            <button className="btn btn-sec" style={{fontSize:12}} onClick={()=>{const el=document.getElementById('f_plantilla') as HTMLTextAreaElement;if(el)el.value=DEFAULT_PLANTILLA}}>Restaurar default</button>
            <Saved k="cv_plantilla"/>
          </div>
        </div>
        </div>}
        {tab==='auditoria'&&<><SeguridadEstado/><AuditoriaPanel/></>}
      </div>
    </div>
  )
}
