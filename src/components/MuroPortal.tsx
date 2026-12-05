'use client'
import React, { useCallback, useEffect, useRef, useState } from 'react'
import { fechaHora } from '@/lib/fecha'
import { REACCIONES } from '@/lib/muro'

const call = async (m: 'GET' | 'POST', qs = '', body?: any) => { const r = await fetch('/api/portal/muro' + qs, { method: m, headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined }); const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'Error'); return d }
const TIPO_ETQ: any = { comunicado: '📢 Comunicado', aviso: '⚠️ Aviso', evento: '📅 Evento', felicitacion: '🎉 Felicitación', encuesta: '📊 Encuesta', otro: '💬 Otro' }
// Reduce la foto antes de subirla (ahorra almacenamiento): máx. 1280 px, JPEG ≤ ~450 KB
async function comprimir(file: File): Promise<string> {
  const url = URL.createObjectURL(file); const img: HTMLImageElement = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('No se pudo leer la imagen')); i.src = url })
  const k = Math.min(1, 1280 / Math.max(img.width, img.height)); const cv = document.createElement('canvas'); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k)
  cv.getContext('2d')!.drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url)
  let q = 0.78, out = cv.toDataURL('image/jpeg', q); while (out.length * 0.75 > 450 * 1024 && q > 0.3) { q -= 0.1; out = cv.toDataURL('image/jpeg', q) }
  return out
}

function Comentarios({ post, adm, alCambiar }: { post: any; adm: boolean; alCambiar: () => void }) {
  const [lista, setLista] = useState<any[]>([]); const [t, setT] = useState(''); const [msg, setMsg] = useState('')
  const cargar = useCallback(() => { call('GET', '?comentarios=' + post.id).then(setLista).catch(e => setMsg(e.message)) }, [post.id])
  useEffect(() => { cargar() }, [cargar])
  const enviar = async () => { try { await call('POST', '', { accion: 'comentar', post_id: post.id, texto: t }); setT(''); cargar(); alCambiar() } catch (e: any) { setMsg(e.message) } }
  return <div style={{ marginTop: 8, borderTop: '1px solid var(--border)', paddingTop: 8 }}>
    {lista.map(k => <div key={k.id} style={{ marginBottom: 6, fontSize: 12.5, opacity: k.oculto ? .5 : 1 }}><b>{k.autor_nombre}</b> <span style={{ fontSize: 10, color: 'var(--text-3)' }}>{fechaHora(k.created_at)}</span>{k.oculto && <i style={{ fontSize: 10 }}> (oculto)</i>}<div style={{ background: 'var(--bg-panel)', borderRadius: 8, padding: '5px 9px', marginTop: 2 }}>{k.texto}</div>
      {(k.mio || adm) && !k.oculto && <button className="btn btn-sec" style={{ padding: '1px 6px', fontSize: 10, marginTop: 2 }} onClick={async () => { await call('POST', '', k.mio ? { accion: 'borrar-comentario', post_id: post.id, comentario_id: k.id } : { accion: 'ocultar', post_id: post.id, comentario_id: k.id, oculto: true }); cargar(); alCambiar() }}>{k.mio ? 'Eliminar mi comentario' : 'Ocultar'}</button>}</div>)}
    {post.comentarios_activos ? <div style={{ display: 'flex', gap: 6 }}><input placeholder="Escribe un comentario…" value={t} maxLength={1000} onChange={e => setT(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && t.trim()) enviar() }} /><button className="btn btn-primary" disabled={!t.trim()} onClick={enviar}>Enviar</button></div> : <div style={{ fontSize: 11, color: 'var(--text-3)' }}>Comentarios desactivados</div>}
    {msg && <div style={{ fontSize: 11, color: '#e55' }}>{msg}</div>}</div>
}

function Encuesta({ post, alCambiar }: { post: any; alCambiar: () => void }) {
  const e = post.encuesta; const [sel, setSel] = useState<number[]>(e.mis || []); const [msg, setMsg] = useState('')
  const votado = (e.mis || []).length > 0; const ver = votado || e.cerrada
  const alt = (i: number) => setSel(e.multiple ? (sel.includes(i) ? sel.filter(x => x !== i) : [...sel, i]) : [i])
  return <div style={{ background: 'var(--bg-panel)', borderRadius: 10, padding: 10, marginTop: 8 }}><div style={{ fontWeight: 700, fontSize: 13, marginBottom: 6 }}>📊 {e.pregunta}</div>
    {e.opciones.map((o: string, i: number) => { const pct = e.total ? Math.round(100 * e.votos[i] / e.total) : 0
      return ver ? <div key={i} style={{ marginBottom: 5, fontSize: 12.5 }}><div style={{ display: 'flex', justifyContent: 'space-between' }}><span>{(e.mis || []).includes(i) ? '✔ ' : ''}{o}</span><span>{e.votos[i]} · {pct}%</span></div><div className="sbar"><div className="sfill" style={{ width: pct + '%' }} /></div></div>
        : <label key={i} style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, marginBottom: 4, cursor: 'pointer' }}><input type={e.multiple ? 'checkbox' : 'radio'} style={{ width: 'auto' }} checked={sel.includes(i)} onChange={() => alt(i)} />{o}</label> })}
    {!ver && <button className="btn btn-primary" disabled={!sel.length} onClick={async () => { try { await call('POST', '', { accion: 'votar', post_id: post.id, opciones: sel }); alCambiar() } catch (x: any) { setMsg(x.message) } }}>Votar</button>}
    <div style={{ fontSize: 10, color: 'var(--text-3)', marginTop: 4 }}>{e.total} participante{e.total === 1 ? '' : 's'}{e.cierra ? ' · cierra el ' + e.cierra.split('-').reverse().join('-') : ''}{e.cerrada ? ' · cerrada' : ''}{votado && !e.cerrada ? ' · puede cambiar su voto votando de nuevo' : ''}</div>{msg && <div style={{ fontSize: 11, color: '#e55' }}>{msg}</div>}</div>
}

function Tarjeta({ p, adm, alCambiar }: { p: any; adm: boolean; alCambiar: () => void }) {
  const [com, setCom] = useState(false); const [lect, setLect] = useState<any>(null); const [zoom, setZoom] = useState('')
  const accion = async (a: string, extra: any = {}) => { try { await call('POST', '', { accion: a, post_id: p.id, ...extra }); alCambiar() } catch (e: any) { alert(e.message) } }
  return <div className="card" style={{ borderColor: p.importante ? '#e8a31e' : undefined, marginBottom: 12 }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
      <div><div style={{ fontSize: 13, fontWeight: 700 }}>{p.autor || 'Administración'}</div><div style={{ fontSize: 10.5, color: 'var(--text-3)' }}>{fechaHora(p.fecha)}{p.programado ? ' · 🕒 programada' : ''}{p.areas?.length ? ' · para: ' + p.areas.join(', ') : ''}</div></div>
      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', justifyContent: 'flex-end' }}>{p.fijado && <span className="tag-mini">📌 Fijado</span>}{p.importante && <span className="tag-mini" style={{ background: 'rgba(232,163,30,.18)', color: '#e8a31e' }}>❗ Importante</span>}<span className="tag-mini">{TIPO_ETQ[p.tipo] || p.tipo}</span></div></div>
    {p.titulo && <div style={{ fontSize: 15, fontWeight: 800, marginTop: 8 }}>{p.titulo}</div>}
    {p.texto && <div style={{ fontSize: 13, lineHeight: 1.6, marginTop: 4, whiteSpace: 'pre-wrap' }}>{p.texto}</div>}
    {p.imagenes.length > 0 && <div style={{ display: 'grid', gridTemplateColumns: p.imagenes.length === 1 ? '1fr' : '1fr 1fr', gap: 4, marginTop: 8 }}>{p.imagenes.map((u: string, i: number) => <img key={i} src={u} alt="" loading="lazy" onClick={() => setZoom(u)} style={{ width: '100%', maxHeight: 360, objectFit: 'cover', borderRadius: 8, cursor: 'zoom-in' }} />)}</div>}
    {p.video && <div style={{ position: 'relative', paddingTop: '56.25%', marginTop: 8 }}><iframe src={p.video} title="Video" allow="accelerometer; autoplay; encrypted-media; picture-in-picture" allowFullScreen style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0, borderRadius: 8 }} /></div>}
    {!p.video && p.video_enlace && <a href={p.video_enlace} target="_blank" rel="noopener noreferrer" style={{ display: 'block', marginTop: 8, fontSize: 12.5 }}>🎬 Ver video / enlace</a>}
    {p.encuesta && <Encuesta post={p} alCambiar={alCambiar} />}
    {p.pedir_lectura && <div style={{ marginTop: 8 }}>{p.leido ? <span style={{ fontSize: 12, color: 'var(--ok)' }}>✔ Leído y confirmado</span> : <button className="btn btn-ok" onClick={() => accion('leido')}>✔ Confirmo que leí este comunicado</button>}</div>}
    <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 10, alignItems: 'center' }}>
      {REACCIONES.map(r => <button key={r} className="btn btn-sec" style={{ padding: '2px 8px', fontSize: 13, borderColor: p.mi_reaccion === r ? 'var(--accent)' : undefined, background: p.mi_reaccion === r ? 'var(--adim)' : undefined }} onClick={() => accion('reaccionar', { tipo: p.mi_reaccion === r ? null : r })}>{r}{p.reacciones[r] ? ' ' + p.reacciones[r] : ''}</button>)}
      <button className="btn btn-sec" style={{ marginLeft: 'auto' }} onClick={() => setCom(!com)}>💬 {p.comentarios} comentario{p.comentarios === 1 ? '' : 's'}</button></div>
    {adm && <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 8, fontSize: 11 }}>
      <button className="btn btn-sec" onClick={() => accion('fijar')}>{p.fijado ? 'Quitar fijado' : '📌 Fijar'}</button><button className="btn btn-sec" onClick={() => accion('comentarios')}>{p.comentarios_activos ? '🔇 Desactivar comentarios' : '💬 Activar comentarios'}</button>
      {p.pedir_lectura && <button className="btn btn-sec" onClick={async () => setLect(await call('GET', '?lecturas=' + p.id))}>👁 Lecturas ({p.lecturas})</button>}
      <button className="btn btn-danger" onClick={() => { if (confirm('¿Archivar esta publicación? Dejará de mostrarse a los colaboradores (los datos se conservan).')) accion('archivar') }}>Archivar</button></div>}
    {lect && <div className="info-box" style={{ marginTop: 8 }}><b>Leyeron ({lect.leyeron.length}):</b> {lect.leyeron.join(' · ') || '—'}<br /><b>Faltan ({lect.faltan.length}):</b> {lect.faltan.join(' · ') || '—'}<br /><button className="btn btn-sec" style={{ marginTop: 4 }} onClick={() => setLect(null)}>Cerrar</button></div>}
    {com && <Comentarios post={p} adm={adm} alCambiar={alCambiar} />}
    {zoom && <div className="modal-fondo no-print" onClick={() => setZoom('')}><img src={zoom} alt="" style={{ maxWidth: '96vw', maxHeight: '92vh', borderRadius: 8, display: 'block', margin: '0 auto' }} /></div>}
  </div>
}

const VACIO = { tipo: 'comunicado', titulo: '', texto: '', importante: false, fijado: false, pedir_lectura: false, comentarios_activos: true, video_url: '', areas: [] as string[], publicar_desde: '', conEncuesta: false, pregunta: '', opciones: ['', ''], multiple: false, cierra: '' }
function Publicador({ areas, alPublicar }: { areas: string[]; alPublicar: () => void }) {
  const [abierto, setAbierto] = useState(false); const [f, setF] = useState<any>(VACIO); const [imgs, setImgs] = useState<string[]>([]); const [msg, setMsg] = useState(''); const [ocup, setOcup] = useState(false); const fi = useRef<HTMLInputElement>(null)
  if (!abierto) return <div className="card" style={{ marginBottom: 12, cursor: 'pointer', color: 'var(--text-3)', fontSize: 13 }} onClick={() => setAbierto(true)}>✍️ Publicar un comunicado, aviso, foto, video o encuesta…</div>
  const publicar = async () => { setOcup(true); setMsg('')
    try { await call('POST', '', { accion: 'publicar', tipo: f.conEncuesta ? 'encuesta' : f.tipo, titulo: f.titulo, texto: f.texto, importante: f.importante, fijado: f.fijado, pedir_lectura: f.pedir_lectura, comentarios_activos: f.comentarios_activos, video_url: f.video_url, areas: f.areas, publicar_desde: f.publicar_desde ? new Date(f.publicar_desde).toISOString() : undefined, imagenes: imgs,
      encuesta: f.conEncuesta ? { pregunta: f.pregunta, opciones: f.opciones, multiple: f.multiple, cierra: f.cierra } : null }); setF(VACIO); setImgs([]); setAbierto(false); alPublicar() } catch (e: any) { setMsg(e.message) } setOcup(false) }
  const sw = (k: string, l: string) => <label style={{ display: 'flex', gap: 5, alignItems: 'center', fontSize: 12 }}><input type="checkbox" style={{ width: 'auto' }} checked={!!f[k]} onChange={e => setF({ ...f, [k]: e.target.checked })} />{l}</label>
  return <div className="card" style={{ marginBottom: 12 }}><div className="card-title">Nueva publicación</div>
    <div className="g2" style={{ gap: 8 }}><div className="field"><label>Tipo</label><select value={f.tipo} onChange={e => setF({ ...f, tipo: e.target.value })}>{Object.entries(TIPO_ETQ).map(([k, v]) => <option key={k} value={k}>{v as string}</option>)}</select></div>
      <div className="field"><label>Título (opcional)</label><input maxLength={150} value={f.titulo} onChange={e => setF({ ...f, titulo: e.target.value })} /></div></div>
    <div className="field"><label>Mensaje</label><textarea rows={4} maxLength={5000} value={f.texto} onChange={e => setF({ ...f, texto: e.target.value })} placeholder="Escribe el comunicado…" /></div>
    <div className="field"><label>Video (enlace de YouTube, Vimeo o Google Drive)</label><input placeholder="https://…" value={f.video_url} onChange={e => setF({ ...f, video_url: e.target.value })} /></div>
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginBottom: 8 }}><input ref={fi} type="file" accept="image/*" multiple style={{ display: 'none' }} onChange={async e => { try { const fs = Array.from(e.target.files || []).slice(0, 6 - imgs.length); setImgs([...imgs, ...await Promise.all(fs.map(comprimir))]) } catch (x: any) { setMsg(x.message) } e.target.value = '' }} />
      <button className="btn btn-sec" onClick={() => fi.current?.click()} disabled={imgs.length >= 6}>🖼 Agregar fotos ({imgs.length}/6)</button>{imgs.map((u, i) => <span key={i} style={{ position: 'relative' }}><img src={u} alt="" style={{ height: 44, borderRadius: 6 }} /><button onClick={() => setImgs(imgs.filter((_, j) => j !== i))} style={{ position: 'absolute', top: -5, right: -5, border: 0, borderRadius: 9, background: '#e55', color: '#fff', fontSize: 10, cursor: 'pointer' }}>✕</button></span>)}</div>
    {sw('conEncuesta', '📊 Agregar encuesta')}
    {f.conEncuesta && <div style={{ background: 'var(--bg-panel)', borderRadius: 8, padding: 10, margin: '6px 0' }}><div className="field"><label>Pregunta</label><input value={f.pregunta} onChange={e => setF({ ...f, pregunta: e.target.value })} /></div>
      {f.opciones.map((o: string, i: number) => <div key={i} style={{ display: 'flex', gap: 5, marginBottom: 4 }}><input placeholder={'Opción ' + (i + 1)} value={o} onChange={e => setF({ ...f, opciones: f.opciones.map((x: string, j: number) => j === i ? e.target.value : x) })} />{f.opciones.length > 2 && <button className="btn btn-sec" onClick={() => setF({ ...f, opciones: f.opciones.filter((_: any, j: number) => j !== i) })}>✕</button>}</div>)}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>{f.opciones.length < 10 && <button className="btn btn-sec" onClick={() => setF({ ...f, opciones: [...f.opciones, ''] })}>+ Opción</button>}{sw('multiple', 'Permitir varias respuestas')}<label style={{ fontSize: 12 }}>Cierra el: <input type="date" style={{ width: 'auto' }} value={f.cierra} onChange={e => setF({ ...f, cierra: e.target.value })} /></label></div></div>}
    <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', margin: '8px 0' }}>{sw('importante', '❗ Importante')}{sw('fijado', '📌 Fijar arriba')}{sw('pedir_lectura', '✔ Pedir confirmación de lectura')}{sw('comentarios_activos', '💬 Permitir comentarios')}</div>
    <div className="g2" style={{ gap: 8 }}><div className="field"><label>Dirigido a (vacío = todos)</label><select multiple value={f.areas} onChange={e => setF({ ...f, areas: Array.from(e.target.selectedOptions).map(o => o.value) })} style={{ height: 70 }}>{areas.map(a => <option key={a} value={a}>{a}</option>)}</select></div>
      <div className="field"><label>Programar publicación (opcional)</label><input type="datetime-local" value={f.publicar_desde} onChange={e => setF({ ...f, publicar_desde: e.target.value })} /></div></div>
    {msg && <div className="info-box" style={{ color: '#e55' }}>{msg}</div>}
    <div className="btn-row"><button className="btn btn-primary" disabled={ocup} onClick={publicar}>{ocup ? 'Publicando…' : '📣 Publicar'}</button><button className="btn btn-sec" onClick={() => setAbierto(false)}>Cancelar</button></div></div>
}

export default function MuroPortal({ onSinLeer }: { onSinLeer?: (n: number) => void }) {
  const [d, setD] = useState<any>(null); const [err, setErr] = useState('')
  const cargar = useCallback(() => { call('GET').then(r => { setD(r); onSinLeer?.(r.sin_leer || 0) }).catch(e => setErr(e.message)) }, [onSinLeer])
  useEffect(() => { cargar() }, [cargar])
  if (err) return <div className="info-box">{err}</div>
  if (!d) return <div className="empty">Cargando muro…</div>
  return <div style={{ maxWidth: 680, margin: '0 auto' }}>
    {d.adm && <Publicador areas={d.areas || []} alPublicar={cargar} />}
    {d.posts.length === 0 ? <div className="empty">Aún no hay publicaciones.{d.adm ? ' Publica la primera arriba.' : ''}</div> : d.posts.map((p: any) => <Tarjeta key={p.id} p={p} adm={d.adm} alCambiar={cargar} />)}
  </div>
}
