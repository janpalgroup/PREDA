'use client'
import { aVista } from '@/lib/fecha'
import { M } from '@/lib/moneda'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Pagina } from '@/components/RrhhUi'
const COL: any = { vencido: ['#e84040', 'Vencido'], urgente: ['#f07a1a', 'Urgente (≤ 7 días)'], proximo: ['#e8a31e', 'Próximo'], info: ['#2a8fff', 'Informativo'] }
export default function Alertas() {
  const router = useRouter(); const [d, setD] = useState<any>(null); const [niv, setNiv] = useState(''); const [cat, setCat] = useState(''); const [e, setE] = useState('')
  useEffect(() => { fetch('/api/rrhh/alertas').then(async r => { const j = await r.json(); if (!r.ok) setE(j.error); else setD(j) }).catch(x => setE(x.message)) }, [])
  if (e) return <Pagina titulo="Alertas de RR.HH."><div className="info-box">{e}</div></Pagina>
  if (!d) return <Pagina titulo="Alertas de RR.HH."><div className="spin" /></Pagina>
  const cats = Array.from(new Set<string>(d.alertas.map((a: any) => a.categoria)))
  const lista = d.alertas.filter((a: any) => (!niv || a.nivel === niv) && (!cat || a.categoria === cat))
  return <Pagina titulo="Alertas de RR.HH." sub={`${d.total} alerta(s) · ${d.criticas} vencidas o urgentes · al ${aVista(d.hoy)}`} acciones={<><select value={niv} onChange={x => setNiv(x.target.value)}><option value="">Todos los niveles</option>{Object.entries<any>(COL).map(([k, v]) => <option key={k} value={k}>{v[1]}</option>)}</select><select value={cat} onChange={x => setCat(x.target.value)}><option value="">Todas las categorías</option>{cats.map(c => <option key={c}>{c}</option>)}</select></>}>
    {!lista.length ? <div className="card"><div className="empty"><div className="empty-ico">✅</div>Sin alertas pendientes</div></div> :
      lista.map((a: any) => <div key={a.id} className="card" onClick={() => router.push(a.href)} style={{ marginBottom: 8, padding: '12px 14px', cursor: 'pointer', borderLeft: '4px solid ' + COL[a.nivel][0] }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}><b style={{ fontSize: 13 }}>{M(a.titulo)}</b><span style={{ fontSize: 10, color: COL[a.nivel][0], fontWeight: 700, textTransform: 'uppercase' }}>{COL[a.nivel][1]} · {a.categoria}</span></div>
        <div style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 4, lineHeight: 1.6 }}>{M(a.detalle)}</div></div>)}
  </Pagina>
}
