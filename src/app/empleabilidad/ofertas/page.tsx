'use client'
import { fechaHora, fechaCorta, aVista } from '@/lib/fecha'
import { enlacesBusqueda } from '@/lib/ofertas-enlaces'
import { SelectorPrecision, InsigniaPrecision } from '@/components/Precision'
import Ubigeo, { distritosDe } from '@/components/Ubigeo'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useExpediente } from '@/hooks/useExpediente'

export default function OfertasPage() {
  const router = useRouter()
  const { exp, cargando } = useExpediente()
  const [cargos, setCargos] = useState<string[]>([])
  const [extra, setExtra] = useState('')
  const [sector, setSector] = useState('privado')
  const [pais, setPais] = useState('Peru')
  const [depto, setDepto] = useState('Lima'); const [prov, setProv] = useState('')
  const [distritos, setDistritos] = useState<string[]>([]); const [dias, setDias] = useState(30); const [incluirOtras, setIncluirOtras] = useState(false); const [rango, setRango] = useState('todos'); const [orden, setOrden] = useState('compat'); const [solo, setSolo] = useState(''); const [empresasF, setEmpresasF] = useState<string[]>([]); const [empTxt, setEmpTxt] = useState(''); const [modal, setModal] = useState<string[]>(['Presencial', 'Hibrido', 'Remoto'])
  const [buscando, setBuscando] = useState(false)
  const [res, setRes] = useState<any>(null)
  const [fecha, setFecha] = useState('')
  const [error, setError] = useState('')
  const [plat, setPlat] = useState('Todas')
  const [minCompat, setMinCompat] = useState(40)
  const [soloVerif, setSoloVerif] = useState(false)
  const [niveles, setNiveles] = useState<number[]>([1, 2, 3]); const [nivSel, setNivSel] = useState(0)
  const [postuladas, setPostuladas] = useState<Record<string, string>>({})
  const [copiado, setCopiado] = useState('')
  const [alertas, setAlertas] = useState<any[]>([]); const [aEmail, setAEmail] = useState(''); const [aFrec, setAFrec] = useState('cada3'); const [aMin, setAMin] = useState(70); const [aMsg, setAMsg] = useState('')
  const cargarAlertas = () => { if (exp?.id) fetch('/api/alertas-empleo?expediente_id=' + exp.id).then(r => r.json()).then(d => setAlertas(d.alertas || [])).catch(() => {}) }
  useEffect(() => { if (exp) { setAEmail(exp.email || ''); cargarAlertas() } }, [exp?.id])
  async function crearAlerta() {
    setAMsg(''); const r = await fetch('/api/alertas-empleo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ expediente_id: exp.id, email: aEmail, cargos, departamento: depto, provincia: prov, distritos, sector, modalidades: modal, empresas: empresasF, dias: Math.min(dias, 30), min_compat: aMin, frecuencia: aFrec }) })
    const d = await r.json(); if (!r.ok) { setAMsg('⚠ ' + d.error); return }
    setAMsg('✅ Alerta creada. Recibirá por correo solo las convocatorias nuevas que calcen con el CV mejorado.'); cargarAlertas()
  }
  async function accionAlerta(id: string, body: any) { const r = await fetch('/api/alertas-empleo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, ...body }) }); const d = await r.json(); setAMsg(r.ok ? (body.accion === 'probar' ? '✅ Correo de prueba enviado' : '✅ Actualizado') : '⚠ ' + d.error); cargarAlertas() }

  const sugeridos: string[] = Array.from(new Set([...(exp?.cargos_objetivo || []), ...((exp?.analisis_perfil?.posiciones || []).map((p: any) => p.cargo))])) as string[]

  useEffect(() => {
    if (!exp) return
    setCargos((exp.cargos_objetivo || []).slice(0, 4)); setDepto(exp.ciudad || 'Lima'); setDistritos(exp.distrito ? [exp.distrito] : []); setPais(exp.pais || 'Peru')
    fetch('/api/informes?tipo=busqueda_ofertas&expediente_id=' + exp.id).then(r => r.json()).then(d => {
      const u = (d.informes || [])[0]; if (u?.datos) { setRes(u.datos); setFecha(u.created_at) }
    })
    fetch('/api/postulaciones?expediente_id=' + exp.id).then(r => r.json()).then(d => {
      const m: Record<string, string> = {}; (d.postulaciones || []).forEach((p: any) => { if (p.link) m[p.link] = p.id }); setPostuladas(m)
    })
  }, [exp?.id])

  const toggle = (c: string) => setCargos(p => p.includes(c) ? p.filter(x => x !== c) : p.length >= 4 ? p : [...p, c])

  async function buscar() {
    if (!cargos.length) { setError('Elige al menos un cargo (máximo 4)'); return }
    if (!exp?.cv_texto) { setError('El candidato no tiene CV. Cárgalo en “Perfil a Buscar”.'); return }
    setBuscando(true); setError(''); setRes(null)
    try {
      const r = await fetch('/api/buscar-ofertas', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cargos, niveles, pais, departamento: depto, provincia: prov, distritos, dias, incluir_otras: incluirOtras, empresas: empresasF, cvTexto: exp.cv_mejorado || exp.cv_texto, sector, perfil: { rubros: exp.rubros, modalidad: exp.modalidad, pretension: exp.pretension_salarial, disponibilidad: exp.disponibilidad } }) })
      const d = await r.json()
      if (!r.ok || d.error) throw new Error(d.error || 'Error en la búsqueda')
      setRes(d); setFecha(new Date().toISOString()); setPlat('Todas')
      if (d.ok && d.ofertas) fetch('/api/informes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tipo: 'busqueda_ofertas', expediente_id: exp.id, titulo: 'Ofertas: ' + cargos.join(', '), contenido: d.total + ' ofertas', datos: d }) })
    } catch (e: any) { setError(e.message) }
    setBuscando(false)
  }

  async function marcarPostulada(o: any) {
    const id = postuladas[o.link_postular]
    if (id) {
      if (!confirm('¿Quitar esta oferta de las postulaciones?')) return
      await fetch('/api/postulaciones', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) })
      setPostuladas(p => { const n = { ...p }; delete n[o.link_postular]; return n }); return
    }
    const r = await fetch('/api/postulaciones', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ expediente_id: exp.id, plataforma: o.plataforma, empresa: o.empresa, cargo: o.titulo, link: o.link_postular, compatibilidad: o.compatibilidad, fecha_postulacion: fechaCorta(new Date()), estado: 'postulado' }) })
    const d = await r.json(); if (d.postulacion) setPostuladas(p => ({ ...p, [o.link_postular]: d.postulacion.id }))
  }
  // Postulación asistida: descarga el CV mejorado, copia un texto de presentación, abre el aviso y deja registrada la postulación.
  async function postularAsistido(o: any) {
    const ventana = window.open('about:blank', '_blank')
    try {
      const r = await fetch('/api/cv-download', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ formato: 'docx', nombre: exp.nombre || 'Candidato', cargos: [o.titulo], phone: exp.telefono || '', email: exp.email || '', linkedin: exp.linkedin || '', ubicacion: exp.ubicacion || exp.ciudad || '', keywords: '', cvText: exp.cv_mejorado || exp.cv_texto }) })
      if (r.ok) { const blob = await r.blob(); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'CV ' + (exp.nombre || '') + ' - ' + String(o.titulo).substring(0, 40) + '.docx'; a.click() }
    } catch {}
    const texto = 'Estimados ' + (o.empresa || 'señores') + ':\n\nMe dirijo a ustedes para postular a la posición de ' + o.titulo + '. Cuento con experiencia y habilidades alineadas a lo que solicitan y estaré encantado/a de ampliar mi perfil en una entrevista. Adjunto mi CV actualizado.\n\nSaludos cordiales,\n' + (exp.nombre || '') + (exp.telefono ? '\nCel. ' + exp.telefono : '')
    try { await navigator.clipboard.writeText(texto) } catch {}
    if (ventana) ventana.location.href = o.link_postular
    if (!postuladas[o.link_postular]) await marcarPostulada(o)
    alert('Listo: se descargó su CV mejorado y se copió el texto de presentación. En la página del aviso suba el CV y pegue el texto (Ctrl+V). La postulación quedó registrada en su seguimiento.')
  }
  function copiar(link: string) { navigator.clipboard.writeText(link); setCopiado(link); setTimeout(() => setCopiado(''), 1500) }

  if (cargando) return <div className="empty"><span className="spin" /></div>
  if (!exp) return <div style={{ padding: 40 }}><div className="card" style={{ maxWidth: 520 }}><div className="card-title">Primero elige al candidato</div><button className="btn btn-ok" onClick={() => router.push('/empleabilidad/expediente')}>Ir a Mi Expediente</button></div></div>

  const ofertas: any[] = (res?.ofertas || []).filter((o: any) => (plat === 'Todas' || o.plataforma === plat) && (o.compatibilidad || 0) >= minCompat && (!soloVerif || o.estado_link === 'verificado') && (!nivSel || o.nivel === nivSel) && (rango === 'todos' || o.rango === rango) && (!solo || o.zona === solo) && modal.includes(o.modalidad))
  ofertas.sort((a: any, b: any) => orden === 'reciente' ? (a.dias_publicado ?? 999) - (b.dias_publicado ?? 999) || b.compatibilidad - a.compatibilidad : b.compatibilidad - a.compatibilidad || (a.dias_publicado ?? 999) - (b.dias_publicado ?? 999))
  const cc = (c: number) => c >= 80 ? 'var(--ok)' : c >= 60 ? 'var(--warn)' : 'var(--err)'

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <div style={{ padding: '14px 26px 10px', borderBottom: '1px solid var(--border)' }}>
        <div style={{ fontSize: 20, fontWeight: 600 }}>Buscar Ofertas</div>
        <div style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 4 }}>Candidato: <b style={{ color: 'var(--ok)' }}>{exp.nombre}</b> — cada resultado trae el enlace exacto del aviso, listo para postular con un clic</div>
      </div>
      <div style={{ flex: 1, overflowY: 'auto', padding: '16px 26px' }}>
        <div className="card">
          <div className="card-title">Qué buscar</div>
          <div style={{ fontSize: 12, color: 'var(--text-3)', marginBottom: 6 }}>Cargos (máx. 4) — salen del perfil y del análisis del CV</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
            {Array.from(new Set([...sugeridos, ...cargos])).map(c => <span key={c} onClick={() => toggle(c)} style={{ cursor: 'pointer', padding: '5px 12px', borderRadius: 20, fontSize: 12, border: '1px solid ' + (cargos.includes(c) ? 'var(--ok)' : 'var(--border)'), background: cargos.includes(c) ? 'rgba(26,173,110,.15)' : 'transparent', color: cargos.includes(c) ? 'var(--ok)' : 'var(--text-2)', fontWeight: cargos.includes(c) ? 700 : 400 }}>{cargos.includes(c) ? '✔ ' : ''}{c}</span>)}
          </div>
          <div style={{ display: 'flex', gap: 6, maxWidth: 380, marginBottom: 12 }}>
            <input value={extra} onChange={e => setExtra(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && extra.trim()) { toggle(extra.trim()); setExtra('') } }} placeholder="Otro cargo + Enter" style={{ fontSize: 13 }} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))', gap: '0 12px' }}>
            <div className="field"><label>Sector</label><select value={sector} onChange={e => setSector(e.target.value)}><option value="privado">Empresas privadas</option><option value="estatal">Entidades estatales (CAS, SERVIR…)</option><option value="ambos">Ambos</option></select></div>
            <div className="field"><label>País</label><input value={pais} onChange={e => setPais(e.target.value)} /></div>
            <Ubigeo v={{ departamento: depto, provincia: prov, distrito: '' }} onChange={u => { if (u.departamento !== depto || u.provincia !== prov) setDistritos(u.distrito ? [u.distrito] : []); else if (u.distrito && !distritos.includes(u.distrito)) setDistritos([...distritos, u.distrito].slice(0, 6)); setDepto(u.departamento); setProv(u.provincia) }} />
          </div>
          {prov && <div style={{ margin: '4px 0 10px' }}>
            <div style={{ fontSize: 12, color: 'var(--text-3)', marginBottom: 6 }}>Distritos de búsqueda (hasta 6; si no marca ninguno se busca en toda la provincia de {prov}). Solo se mostrarán ofertas de estos distritos.</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, maxHeight: 130, overflowY: 'auto' }}>{distritosDe(depto, prov).map(d => <span key={d} onClick={() => setDistritos(p => p.includes(d) ? p.filter(x => x !== d) : p.length >= 6 ? p : [...p, d])} style={{ cursor: 'pointer', padding: '3px 10px', borderRadius: 16, fontSize: 11.5, border: '1px solid ' + (distritos.includes(d) ? 'var(--ok)' : 'var(--border)'), background: distritos.includes(d) ? 'rgba(26,173,110,.15)' : 'transparent', color: distritos.includes(d) ? 'var(--ok)' : 'var(--text-2)' }}>{d}</span>)}</div>
          </div>}
          <div style={{ margin: '0 0 12px' }}>
            <div style={{ fontSize: 12, color: 'var(--text-3)', marginBottom: 6 }}>Empresas específicas (opcional, hasta 5). Si lo deja vacío, la búsqueda es normal en todas las empresas.</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              {empresasF.map(e => <span key={e} onClick={() => setEmpresasF(empresasF.filter(x => x !== e))} title="Quitar" style={{ cursor: 'pointer', padding: '4px 10px', borderRadius: 16, fontSize: 12, border: '1px solid var(--ok)', background: 'rgba(26,173,110,.15)', color: 'var(--ok)' }}>{e} ✕</span>)}
              <input value={empTxt} onChange={e => setEmpTxt(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && empTxt.trim().length >= 2 && empresasF.length < 5) { setEmpresasF([...empresasF, empTxt.trim()]); setEmpTxt('') } }} placeholder="Nombre de la empresa + Enter (ej. BCP, Alicorp)" style={{ maxWidth: 320, fontSize: 13 }} />
            </div>
          </div>
          <div style={{ margin: '0 0 10px' }}>
            <div style={{ fontSize: 12, color: 'var(--text-3)', marginBottom: 6 }}>Modalidad de trabajo</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{[['Presencial', '🏢 Presencial'], ['Hibrido', '🔀 Híbrido'], ['Remoto', '🏠 Remoto']].map(([k, t]) => <span key={k} onClick={() => setModal(p => p.includes(k) ? (p.length > 1 ? p.filter(x => x !== k) : p) : [...p, k])} style={{ cursor: 'pointer', padding: '5px 14px', borderRadius: 20, fontSize: 12.5, border: '1px solid ' + (modal.includes(k) ? 'var(--ok)' : 'var(--border)'), background: modal.includes(k) ? 'rgba(26,173,110,.15)' : 'transparent', color: modal.includes(k) ? 'var(--ok)' : 'var(--text-2)' }}>{t}</span>)}</div>
          </div>
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center', marginBottom: 10 }}>
            <label style={{ margin: 0, fontSize: 12 }}>Publicadas en los últimos <select value={dias} onChange={e => setDias(Number(e.target.value))} style={{ width: 'auto', fontSize: 12 }}>{[3, 7, 15, 30, 60].map(d => <option key={d} value={d}>{d} días</option>)}</select></label>
            <label className="chk"><input type="checkbox" checked={incluirOtras} onChange={e => setIncluirOtras(e.target.checked)} style={{ width: 'auto' }} />Incluir también ofertas de otras zonas (se marcan)</label>
          </div>
          <SelectorPrecision niveles={niveles} setNiveles={setNiveles} />
          {exp.cv_mejorado ? <div className="info-box" style={{ marginBottom: 8 }}>✔ Se buscará con su <b>CV mejorado (Harvard/ATS)</b>.</div> : exp.cv_texto && <div className="info-box" style={{ marginBottom: 8, color: 'var(--warn)' }}>Aún no mejoró su CV: se buscará con el CV original. Para mejores resultados, mejórelo primero en «CV Harvard / ATS».</div>}
          {!exp.cv_texto && <div className="info-box" style={{ color: 'var(--warn)' }}>Este candidato no tiene CV. Cárgalo en “Perfil a Buscar”.</div>}
          <button className="btn btn-ok" onClick={buscar} disabled={buscando || !cargos.length} style={{ fontSize: 12.5, padding: '5px 12px' }}>{buscando ? <><span className="spin" /> Buscando y verificando avisos (hasta 1 min)...</> : 'Buscar ofertas con enlace directo'}</button>
          {error && <div style={{ color: 'var(--err)', fontSize: 13, marginTop: 8 }}>{error}</div>}
        </div>

        <div id="alertas-correo" className="card" style={{ marginBottom: 14, border: '1px solid var(--ok)' }}>
          <div className="card-title">🔔 Alertas de empleo por correo</div>
          <div style={{ fontSize: 12, color: 'var(--text-3)', marginBottom: 8, lineHeight: 1.6 }}>Cada día PREDA busca con el <b>CV mejorado</b> y le escribe solo las convocatorias <b>nuevas</b> que calzan, con los cargos y distritos elegidos arriba. Cada correo trae un enlace para darse de baja.</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <div className="field" style={{ margin: 0, minWidth: 220 }}><label>Correo</label><input value={aEmail} onChange={e => setAEmail(e.target.value)} placeholder="correo@ejemplo.com" /></div>
            <div className="field" style={{ margin: 0 }}><label>Frecuencia</label><select value={aFrec} onChange={e => setAFrec(e.target.value)}><option value="cada3">Cada 3 días (recomendado)</option><option value="diaria">Diaria</option><option value="semanal">Semanal</option></select></div>
            <div className="field" style={{ margin: 0 }}><label>Compat. mínima</label><select value={aMin} onChange={e => setAMin(Number(e.target.value))}>{[60, 70, 75, 80, 90].map(n => <option key={n} value={n}>{n} %</option>)}</select></div>
            <button className="btn btn-ok" style={{ fontSize: 12.5 }} onClick={crearAlerta} disabled={!cargos.length}>Activar alerta con estos filtros</button>
          </div>
          {aMsg && <div className="info-box" style={{ marginTop: 8 }}>{aMsg}</div>}
          {alertas.map(a => <div key={a.id} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', borderTop: '1px solid var(--border)', marginTop: 8, paddingTop: 8, fontSize: 12 }}>
            <span style={{ flex: 1, minWidth: 220 }}><b>{(a.cargos || []).join(', ')}</b> · {(a.distritos || []).length ? a.distritos.join(', ') : (a.provincia || a.departamento)} · {a.frecuencia === 'cada3' ? 'cada 3 días' : a.frecuencia} · ≥{a.min_compat}% · {a.email}{a.ultima_envio ? ' · último: ' + fechaCorta(new Date(a.ultima_envio)) : ''}</span>
            <span style={{ color: a.activa ? 'var(--ok)' : 'var(--text-3)', fontWeight: 700 }}>{a.activa ? 'ACTIVA' : 'PAUSADA'}</span>
            <button className="btn btn-sec" style={{ fontSize: 11 }} onClick={() => accionAlerta(a.id, { activa: !a.activa })}>{a.activa ? 'Pausar' : 'Reactivar'}</button>
            <button className="btn btn-sec" style={{ fontSize: 11 }} onClick={() => accionAlerta(a.id, { accion: 'probar' })}>Enviar prueba</button>
            <button className="btn btn-danger" style={{ fontSize: 11 }} onClick={async () => { if (confirm('¿Eliminar esta alerta?')) { await fetch('/api/alertas-empleo?id=' + a.id, { method: 'DELETE' }); cargarAlertas() } }}>Eliminar</button>
          </div>)}
        </div>

        {cargos.length > 0 && <div className="card" style={{ marginBottom: 14, border: '1px solid var(--accent)' }}>
          <div className="card-title">🔗 Buscar directamente en cada plataforma</div>
          <div style={{ fontSize: 12, color: 'var(--text-3)', marginBottom: 10, lineHeight: 1.6 }}>Abre cada portal con el cargo y la ciudad ya aplicados: Computrabajo, Bumeran, Laborum, Indeed, LinkedIn (empleos y publicaciones con <b>“hiring”</b> o <b>“estamos buscando”</b>) y más. Elija el cargo:</div>
          {cargos.map(c => <div key={c} style={{ marginBottom: 10 }}>
            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>{c}</div>
            {['Portales de empleo', 'Empleo estatal', 'LinkedIn', 'Búsqueda abierta (Google)'].map(gr => <div key={gr} style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginBottom: 5 }}><span style={{ fontSize: 10, color: 'var(--text-3)', width: 150, textTransform: 'uppercase', letterSpacing: .5 }}>{gr}</span>
              {enlacesBusqueda(c, (distritos[0] ? distritos[0] + ', ' : '') + depto, pais === 'Peru' ? 'Perú' : pais).filter(x => x.grupo === gr).map(x => <a key={x.nombre} href={x.url} target="_blank" rel="noopener noreferrer" className="btn btn-sec" style={{ fontSize: 11, padding: '4px 10px', textDecoration: 'none' }} title={x.nota || ''}>{x.nombre} ↗</a>)}</div>)}
          </div>)}
        </div>}
        {res?.sin_api && <div className="card" style={{ border: '1px solid var(--warn)' }}><div style={{ fontSize: 13, whiteSpace: 'pre-wrap' }}>{res.mensaje}</div></div>}
        {res?.ok && (
          <>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', margin: '4px 0 10px' }}>
              <b style={{ fontSize: 14 }}>{res.total} ofertas con enlace directo</b>
              <span style={{ fontSize: 12, color: 'var(--ok)' }}>✔ {res.verificadas || 0} verificadas</span>
              {fecha && <span style={{ fontSize: 11, color: 'var(--text-3)' }}>Búsqueda del {fechaHora(fecha)} (guardada)</span>}
              <div style={{ width: '100%', display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 8, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, padding: 10 }}>
                <div className="field" style={{ margin: 0 }}><label>Plataforma</label><select value={plat} onChange={e => setPlat(e.target.value)} style={{ fontSize: 12 }}><option>Todas</option>{(res.plataformas || []).map((p: string) => <option key={p}>{p}</option>)}</select></div>
                <div className="field" style={{ margin: 0 }}><label>Compatibilidad mínima %</label><input type="number" value={minCompat} onChange={e => setMinCompat(Number(e.target.value))} style={{ fontSize: 12 }} /></div>
                <div className="field" style={{ margin: 0 }}><label>Rango</label><select value={rango} onChange={e => setRango(e.target.value)} style={{ fontSize: 12 }}><option value="todos">Todos</option><option value="90-100">90 a 100 %</option><option value="75-89">75 a 89 %</option><option value="60-74">60 a 74 %</option><option value="<60">Menos de 60 %</option></select></div>
                <div className="field" style={{ margin: 0 }}><label>Nivel de precisión</label><select value={nivSel} onChange={e => setNivSel(Number(e.target.value))} style={{ fontSize: 12 }}><option value={0}>Todos</option>{[1, 2, 3, 4].map(n => <option key={n} value={n}>Solo nivel {n}</option>)}</select></div>
                <div className="field" style={{ margin: 0 }}><label>Ubicación</label><select value={solo} onChange={e => setSolo(e.target.value)} style={{ fontSize: 12 }}><option value="">Toda</option><option value="zona">Solo en mi zona</option><option value="sin_dato">Sin confirmar</option><option value="otra">Otras zonas</option></select></div>
                <div className="field" style={{ margin: 0 }}><label>Ordenar por</label><select value={orden} onChange={e => setOrden(e.target.value)} style={{ fontSize: 12 }}><option value="compat">Mayor compatibilidad</option><option value="reciente">Más recientes</option></select></div>
                <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center' }}>
                  <span style={{ fontSize: 12, color: 'var(--text-3)' }}>Modalidad:</span>{[['Presencial', 'Presencial'], ['Hibrido', 'Híbrido'], ['Remoto', 'Remoto']].map(([k, t]) => <label key={k} className="chk" style={{ margin: 0 }}><input type="checkbox" checked={modal.includes(k)} onChange={() => setModal(p => p.includes(k) ? (p.length > 1 ? p.filter(x => x !== k) : p) : [...p, k])} style={{ width: 'auto' }} />{t}</label>)}
                  <label className="chk" style={{ margin: 0 }}><input type="checkbox" checked={soloVerif} onChange={e => setSoloVerif(e.target.checked)} style={{ width: 'auto' }} />Solo verificadas</label>
                  <button className="btn btn-sec" style={{ fontSize: 11 }} onClick={() => { setPlat('Todas'); setRango('todos'); setNivSel(0); setSolo(''); setOrden('compat'); setModal(['Presencial', 'Hibrido', 'Remoto']); setSoloVerif(false); setMinCompat(60) }}>Limpiar filtros</button>
                  <button className="btn btn-ok" style={{ fontSize: 11 }} onClick={() => document.getElementById('alertas-correo')?.scrollIntoView({ behavior: 'smooth' })}>🔔 Avisarme por correo de ofertas como estas</button>
                </div>
              </div>
            </div>
            {res.empresas?.length > 0 && <div className="info-box" style={{ fontSize: 12 }}>Filtrando por empresa: <b>{res.empresas.join(', ')}</b> ({res.fuera_empresa || 0} avisos de otras empresas excluidos). Si salen pocos, el portal aún no publicó avisos de esa empresa para estos filtros.</div>}
            {(res.fuera_zona > 0 || res.viejas > 0 || res.repetidas > 0) && <div style={{ fontSize: 11, color: 'var(--text-3)', marginBottom: 6 }}>Filtros aplicados: {res.fuera_zona || 0} ofertas de otras zonas, {res.viejas || 0} con más de {res.dias} días y {res.repetidas || 0} repetidas fueron excluidas.</div>}
            {(res.descartados > 0 || res.caidos > 0) && <div style={{ fontSize: 11, color: 'var(--text-3)', marginBottom: 10 }}>Se descartaron {res.descartados || 0} resultados que no eran el enlace de un aviso concreto (listas, buscadores o portadas){res.caidos ? ' y ' + res.caidos + ' avisos que ya no están vigentes' : ''}.</div>}
            {res.sin_google && <div className="info-box" style={{ fontSize: 12, borderLeft: '3px solid var(--warn)' }}><b>Indeed, Laborum, Aptitus y Trabajando.pe no están incluidos en esta búsqueda.</b> Esos portales bloquean la lectura automática; la vía segura y permitida es el buscador oficial de Google. Para activarlo (gratis, 100 consultas al día) vaya a Administración → Configuración → APIs y registre la <i>API Key de Google</i> y el <i>ID del buscador (CSE)</i>. Mientras tanto, use los botones «Buscar directamente en cada plataforma» (ya filtrados por cargo y distrito) y luego «Postular con CV mejorado» desde allí.</div>}
            {res.aviso && <div className="info-box">{res.aviso}</div>}
            {(res.fuentes || res.errores_fuentes?.length > 0) && <div className="info-box" style={{ fontSize: 11 }}>
              <b>Fuentes consultadas:</b> {Object.keys(res.fuentes || {}).length ? Object.entries(res.fuentes).map(([k, v]) => k + ' (' + v + ')').join(' · ') : 'ninguna devolvió resultados'}
              {res.errores_fuentes?.length > 0 && <div style={{ color: 'var(--err)', marginTop: 4 }}>⚠ {res.errores_fuentes.join(' | ')}</div>}
              <div style={{ color: 'var(--text-3)', marginTop: 3 }}>Las ofertas con compatibilidad menor a {minCompat}% están ocultas; baje «Compat. mín» para verlas.</div></div>}
            <div style={{ maxHeight: '70vh', overflowY: 'auto', paddingRight: 6, marginBottom: 8 }}>
            {ofertas.map((o: any) => {
              const post = !!postuladas[o.link_postular]
              return (
                <div key={o.id || o.link_postular} className="card" style={{ margin: '0 0 10px', border: post ? '1px solid var(--ok)' : '1px solid var(--border)' }}>
                  <div style={{ display: 'flex', gap: 12 }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginBottom: 5 }}>
                        <span style={{ padding: '2px 9px', borderRadius: 20, fontSize: 11, background: 'var(--adim)', color: 'var(--accent2)', fontWeight: 700 }}>{o.plataforma}</span>
                        <span style={{ padding: '2px 8px', borderRadius: 20, fontSize: 11, border: '1px solid var(--border)', color: 'var(--text-3)' }}>{o.modalidad}</span>
                        {o.estado_link === 'verificado' ? <span title={o.detalle_link} style={{ fontSize: 11, color: 'var(--ok)', fontWeight: 700 }}>✔ Aviso verificado</span> : <span title={o.detalle_link} style={{ fontSize: 11, color: 'var(--warn)' }}>Enlace directo (no verificable automáticamente)</span>}
                        <span style={{ fontSize: 11, fontWeight: 700, color: o.zona === 'zona' ? 'var(--ok)' : o.zona === 'otra' ? 'var(--err)' : 'var(--warn)' }}>{o.zona === 'zona' ? '📍 En tu zona' + (o.zona_lugar ? ': ' + o.zona_lugar : '') : o.zona === 'otra' ? '📍 Otra zona' + (o.zona_lugar ? ': ' + o.zona_lugar : '') : '📍 Ubicación sin confirmar'}</span>
                        {o.dias_publicado != null && <span style={{ fontSize: 11, color: 'var(--text-3)' }}>Hace {o.dias_publicado} día{o.dias_publicado !== 1 ? 's' : ''}</span>}
                        {o.valido_hasta && <span style={{ fontSize: 11, color: 'var(--text-3)' }}>Vigente hasta {aVista(o.valido_hasta)}</span>}
                      </div>
                      <div style={{ fontSize: 15, fontWeight: 700 }}>{o.titulo}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-2)' }}>{o.empresa || 'Empresa no indicada'}{o.ubicacion ? ' · ' + o.ubicacion : ''}</div>
                      {o.salario && o.salario !== 'No especificado' && <div style={{ fontSize: 12, color: 'var(--ok)', fontWeight: 600 }}>{o.salario}</div>}
                      {o.descripcion && <div style={{ fontSize: 12, color: 'var(--text-3)', lineHeight: 1.6, marginTop: 3 }}>{o.descripcion}</div>}
                      {o.razon && <div style={{ fontSize: 12, color: cc(o.compatibilidad), fontStyle: 'italic', marginTop: 3 }}>{o.razon}</div>}<InsigniaPrecision o={o} />
                    </div>
                    <div style={{ textAlign: 'center', minWidth: 70 }}>
                      <div style={{ fontSize: 24, fontWeight: 800, color: cc(o.compatibilidad) }}>{o.compatibilidad}%</div>
                      <div style={{ fontSize: 10, color: 'var(--text-3)' }}>COMPAT.</div>
                      <div style={{ fontSize: 9.5, color: 'var(--text-3)', lineHeight: 1.5, marginTop: 3 }} title="Total = 65 % contenido (cargo, habilidades e IA) + 20 % ubicación + 15 % antigüedad del aviso">Cargo {o.compat_cargo ?? '—'}%<br />Perfil {o.compat_contenido ?? '—'}%<br />Zona {o.zona === 'zona' ? 100 : o.zona === 'otra' ? 0 : 55}%</div>
                      <div style={{ fontSize: 10, fontWeight: 600, marginTop: 2, color: o.recomendacion?.includes('Postular') ? 'var(--ok)' : o.recomendacion?.includes('Mejorar') ? 'var(--warn)' : 'var(--err)' }}>{o.recomendacion}</div>
                    </div>
                  </div>
                  <div className="btn-row" style={{ marginTop: 8, alignItems: 'center' }}>
                    <button className="btn btn-ok" style={{ fontSize: 12.5, padding: '5px 12px' }} onClick={() => postularAsistido(o)}>Postular con CV mejorado</button>
                    <a href={o.link_postular} target="_blank" rel="noopener noreferrer" className="btn btn-ok" style={{ textDecoration: 'none', fontSize: 12.5, padding: '5px 12px' }}>Postular ahora →</a>
                    <button className="btn btn-sec" style={{ fontSize: 12 }} onClick={() => copiar(o.link_postular)}>{copiado === o.link_postular ? '¡Copiado!' : 'Copiar enlace'}</button>
                    <button className="btn btn-sec" style={{ fontSize: 12, color: post ? 'var(--ok)' : undefined }} onClick={() => marcarPostulada(o)}>{post ? '✔ Postulada (clic para quitar)' : 'Marcar como postulada'}</button>
                    <span style={{ fontSize: 10, color: 'var(--text-3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 360 }} title={o.link_postular}>{o.link_postular.replace(/^https?:\/\/(www\.)?/, '')}</span>
                  </div>
                </div>
              )
            })}
            </div>
            {ofertas.length === 0 && res.total > 0 && <div className="empty">Ninguna oferta cumple los filtros actuales</div>}
          </>
        )}
      </div>
    </div>
  )
}
