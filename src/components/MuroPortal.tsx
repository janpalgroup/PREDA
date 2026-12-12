'use client'
import React, { useCallback, useEffect, useRef, useState } from 'react'
import { fechaHora } from '@/lib/fecha'
import { REACCIONES, enlaceSocial } from '@/lib/muro'

const call = async (m: 'GET' | 'POST', qs = '', body?: any) => { const r = await fetch('/api/portal/muro' + qs, { method: m, headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined }); const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'Error'); return d }
const TIPO_ETQ: any = { comunicado: '📢 Comunicado', aviso: '⚠️ Aviso', evento: '📅 Evento', felicitacion: '🎉 Felicitación', encuesta: '📊 Encuesta', otro: '💬 Otro' }
// Reduce la foto antes de subirla (ahorra almacenamiento): máx. 1280 px, JPEG ≤ ~450 KB
export async function comprimir(file: File, max = 1280, kb = 450): Promise<string> {
  const url = URL.createObjectURL(file); const img: HTMLImageElement = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('No se pudo leer la imagen')); i.src = url })
  const k = Math.min(1, max / Math.max(img.width, img.height)); const cv = document.createElement('canvas'); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k)
  cv.getContext('2d')!.drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url)
  let q = 0.78, out = cv.toDataURL('image/jpeg', q); while (out.length * 0.75 > kb * 1024 && q > 0.3) { q -= 0.1; out = cv.toDataURL('image/jpeg', q) }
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
    {adm && p.revision === 'pendiente' && <div className="info-box" style={{ marginTop: 8, borderColor: '#e8a31e' }}>🕓 <b>Importada de {p.origen}</b> · pendiente de aprobación (el personal aún no la ve). <button className="btn btn-ok" style={{ marginLeft: 6 }} onClick={() => accion('aprobar')}>✔ Aprobar y publicar</button> <button className="btn btn-danger" onClick={() => { if (confirm('¿Descartar esta publicación importada? (se conserva archivada)')) accion('archivar') }}>Descartar</button></div>}
    {p.tarjeta && ['cumple', 'aniversario', 'bienvenida'].includes(p.tarjeta.kind) && <div style={{ marginTop: 8, borderRadius: 12, padding: '18px 14px', textAlign: 'center', color: '#fff', background: p.tarjeta.kind === 'cumple' ? 'linear-gradient(135deg,#d6336c,#f08c00)' : p.tarjeta.kind === 'aniversario' ? 'linear-gradient(135deg,#1c7ed6,#5f3dc4)' : 'linear-gradient(135deg,#2b8a3e,#1098ad)' }}>
      {p.tarjeta.foto ? <img src={p.tarjeta.foto} alt="" style={{ width: 84, height: 84, borderRadius: '50%', objectFit: 'cover', border: '3px solid #fff' }} /> : <div style={{ width: 84, height: 84, borderRadius: '50%', background: 'rgba(255,255,255,.22)', margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 34, fontWeight: 800 }}>{String(p.tarjeta.nombre || '?').split(' ').slice(0, 2).map((x: string) => x[0]).join('')}</div>}
      <div style={{ fontSize: 40, marginTop: 4 }}>{p.tarjeta.kind === 'cumple' ? '🎂🎈' : p.tarjeta.kind === 'aniversario' ? '🏅🎉' : '👋🌟'}</div><div style={{ fontSize: 18, fontWeight: 800 }}>{p.tarjeta.nombre}</div><div style={{ fontSize: 12.5, opacity: .92 }}>{p.tarjeta.area}{p.tarjeta.kind === 'aniversario' ? ` · ${p.tarjeta.anios} año${p.tarjeta.anios > 1 ? 's' : ''} en la empresa` : ''}</div></div>}
    {p.tarjeta?.kind === 'frase' && <div style={{ marginTop: 8, borderRadius: 12, padding: '16px 14px', textAlign: 'center', color: '#fff', background: 'linear-gradient(135deg,#0b7285,#364fc7)', fontSize: 16, fontWeight: 600, fontStyle: 'italic', lineHeight: 1.5 }}>“{p.texto}”</div>}
    {p.tarjeta?.kind === 'noticia' && <a href={p.tarjeta.enlace} target="_blank" rel="noopener noreferrer" style={{ display: 'block', marginTop: 6, fontSize: 12.5 }}>📰 Leer la noticia completa en {p.tarjeta.fuente} →</a>}
    {p.titulo && <div style={{ fontSize: 15, fontWeight: 800, marginTop: 8 }}>{p.titulo}</div>}
    {p.texto && !(p.tarjeta && ['frase', 'cumple', 'aniversario', 'bienvenida'].includes(p.tarjeta.kind)) && <div style={{ fontSize: 13, lineHeight: 1.6, marginTop: 4, whiteSpace: 'pre-wrap' }}>{p.texto}</div>}
    {p.tarjeta && ['cumple', 'aniversario', 'bienvenida'].includes(p.tarjeta.kind) && p.texto && <div style={{ fontSize: 13, marginTop: 6, textAlign: 'center' }}>{p.texto}</div>}
    {p.imagenes.length > 0 && <div style={{ display: 'grid', gridTemplateColumns: p.imagenes.length === 1 ? '1fr' : '1fr 1fr', gap: 4, marginTop: 8 }}>{p.imagenes.map((u: string, i: number) => <img key={i} src={u} alt="" loading="lazy" onClick={() => setZoom(u)} style={{ width: '100%', maxHeight: 360, objectFit: 'cover', borderRadius: 8, cursor: 'zoom-in' }} />)}</div>}
    {p.video_archivo && <video src={p.video_archivo} controls playsInline preload="metadata" style={{ width: '100%', maxHeight: 460, marginTop: 8, borderRadius: 8, background: '#000' }} />}
    {p.video && <div style={{ position: 'relative', paddingTop: '56.25%', marginTop: 8 }}><iframe src={p.video} title="Video" allow="accelerometer; autoplay; encrypted-media; picture-in-picture" allowFullScreen style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0, borderRadius: 8 }} /></div>}
    {!p.video && p.video_enlace && <a href={p.video_enlace} target="_blank" rel="noopener noreferrer" style={{ display: 'block', marginTop: 8, fontSize: 12.5 }}>🎬 Ver video / enlace</a>}
    {p.social && (p.social.embed ? <div style={{ marginTop: 8, display: 'flex', justifyContent: 'center' }}><iframe src={p.social.embed} title={p.social.red} loading="lazy" allowFullScreen style={{ width: '100%', maxWidth: 500, height: p.social.alto, border: 0, borderRadius: 8, background: '#fff' }} /></div> : null)}
    {p.social && <a href={p.social.enlace} target="_blank" rel="noopener noreferrer" style={{ display: 'block', marginTop: 6, fontSize: 12.5 }}>🔗 Ver en {p.social.red === 'instagram' ? 'Instagram' : p.social.red === 'tiktok' ? 'TikTok' : 'Facebook'}</a>}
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

const AYUDA: any = {
  facebook: 'ID de la página de Facebook y un token de acceso de página (Meta for Developers → Graph API Explorer → token de larga duración). Permisos: pages_show_list, pages_read_engagement.',
  instagram: 'ID de la cuenta de Instagram Business/Creator (vinculada a la página de Facebook) y un token de acceso con permiso instagram_basic.',
  tiktok: 'Client key y Client secret de su app en TikTok for Developers (Login Kit + Display API, permisos user.info.basic y video.list) y el refresh token de la cuenta.' }
function Conexion({ red, estado, alCambiar }: { red: string; estado: any; alCambiar: () => void }) {
  const [f, setF] = useState<any>({ cuenta: estado?.cuenta || '', token: '', client_key: '', client_secret: '', refresh_token: '', auto_publicar: !!estado?.auto_publicar, activo: estado ? estado.activo : true }); const [msg, setMsg] = useState('')
  const nombre = red === 'facebook' ? 'Facebook' : red === 'instagram' ? 'Instagram' : 'TikTok'
  const guardar = async (probar: boolean) => { try { const r = await call('POST', '/conexiones', { red, ...f, probar }); setMsg('✅ ' + (r.aviso || 'Guardado')); setF({ ...f, token: '', client_key: '', client_secret: '', refresh_token: '' }); alCambiar() } catch (e: any) { setMsg('❌ ' + e.message) } }
  return <div style={{ background: 'var(--bg-panel)', borderRadius: 10, padding: 10, marginBottom: 8 }}>
    <div style={{ fontWeight: 700, fontSize: 13 }}>{nombre} {estado?.con_claves ? <span className="tag-mini" style={{ color: estado.activo ? 'var(--ok)' : 'var(--text-3)' }}>{estado.activo ? 'conectado' : 'pausado'}</span> : <span className="tag-mini">sin conectar</span>}</div>
    <div style={{ fontSize: 11, color: 'var(--text-3)', margin: '3px 0 6px' }}>{AYUDA[red]}</div>
    {estado?.ultimo_sync && <div style={{ fontSize: 11, color: estado.ultimo_error ? '#e55' : 'var(--text-3)' }}>Última revisión: {fechaHora(estado.ultimo_sync)} · {estado.ultimo_error ? 'Error: ' + estado.ultimo_error : (estado.ultimo_total || 0) + ' nuevas'}</div>}
    <div className="g2" style={{ gap: 6 }}>
      {red !== 'tiktok' && <div className="field"><label>{red === 'facebook' ? 'ID de la página' : 'ID de la cuenta de Instagram'}</label><input value={f.cuenta} onChange={e => setF({ ...f, cuenta: e.target.value })} /></div>}
      {red !== 'tiktok' ? <div className="field"><label>Token de acceso {estado?.con_claves ? '(déjelo vacío para conservar el actual)' : ''}</label><input type="password" autoComplete="off" value={f.token} onChange={e => setF({ ...f, token: e.target.value })} /></div>
        : <><div className="field"><label>Client key</label><input type="password" autoComplete="off" value={f.client_key} onChange={e => setF({ ...f, client_key: e.target.value })} /></div><div className="field"><label>Client secret</label><input type="password" autoComplete="off" value={f.client_secret} onChange={e => setF({ ...f, client_secret: e.target.value })} /></div><div className="field"><label>Refresh token</label><input type="password" autoComplete="off" value={f.refresh_token} onChange={e => setF({ ...f, refresh_token: e.target.value })} /></div></>}</div>
    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}><label style={{ fontSize: 12, display: 'flex', gap: 5, alignItems: 'center' }}><input type="checkbox" style={{ width: 'auto' }} checked={f.auto_publicar} onChange={e => setF({ ...f, auto_publicar: e.target.checked })} />Publicar al instante (sin aprobación)</label>
      <label style={{ fontSize: 12, display: 'flex', gap: 5, alignItems: 'center' }}><input type="checkbox" style={{ width: 'auto' }} checked={f.activo} onChange={e => setF({ ...f, activo: e.target.checked })} />Activa</label>
      <button className="btn btn-primary" onClick={() => guardar(true)}>Guardar y probar</button></div>{msg && <div style={{ fontSize: 11.5, marginTop: 4 }}>{msg}</div>}</div>
}
function PanelFuentes({ alImportar }: { alImportar: () => void }) {
  const [lista, setLista] = useState<any[]>([]); const [f, setF] = useState<any>({ tipo: 'rss', nombre: '', url: '', auto_publicar: false }); const [msg, setMsg] = useState('')
  const cargar = useCallback(() => { call('GET', '/fuentes').then(setLista).catch(() => {}) }, [])
  useEffect(() => { cargar() }, [cargar])
  const llamar = async (body: any) => { const r = await fetch('/api/portal/muro/fuentes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'Error'); return d }
  return <div style={{ background: 'var(--bg-panel)', borderRadius: 10, padding: 10, marginBottom: 8 }}><div style={{ fontWeight: 700, fontSize: 13 }}>📰 Fuentes de noticias y páginas públicas</div>
    <div style={{ fontSize: 11, color: 'var(--text-3)', margin: '3px 0 6px' }}><b>Noticias (RSS):</b> se importan cada día como borrador para su aprobación, con enlace a la fuente. <b>Página de Facebook:</b> se muestra su línea de tiempo en vivo en el muro (por ejemplo, la página de una empresa aliada); no se copia ni almacena su contenido.</div>
    {lista.map(x => <div key={x.id} style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 12, marginBottom: 4, flexWrap: 'wrap' }}><span className="tag-mini">{x.tipo === 'rss' ? 'RSS' : 'Facebook'}</span><b>{x.nombre}</b><span style={{ color: x.ultimo_error ? '#e55' : 'var(--text-3)', fontSize: 11 }}>{x.ultimo_sync ? (x.ultimo_error ? 'Error: ' + x.ultimo_error : x.ultimo_total + ' nuevas') : ''}</span>
      <label style={{ fontSize: 11, display: 'flex', gap: 3, alignItems: 'center' }}><input type="checkbox" style={{ width: 'auto' }} checked={x.activo} onChange={async e => { await llamar({ id: x.id, activo: e.target.checked, auto_publicar: x.auto_publicar }); cargar() }} />Activa</label>
      {x.tipo === 'rss' && <label style={{ fontSize: 11, display: 'flex', gap: 3, alignItems: 'center' }}><input type="checkbox" style={{ width: 'auto' }} checked={x.auto_publicar} onChange={async e => { await llamar({ id: x.id, activo: x.activo, auto_publicar: e.target.checked }); cargar() }} />Publicar sin aprobación</label>}</div>)}
    <div className="g2" style={{ gap: 6 }}><div className="field"><label>Tipo</label><select value={f.tipo} onChange={e => setF({ ...f, tipo: e.target.value })}><option value="rss">Noticias (RSS)</option><option value="fb_pagina">Página pública de Facebook</option></select></div><div className="field"><label>Nombre (ej. Pandero)</label><input value={f.nombre} onChange={e => setF({ ...f, nombre: e.target.value })} /></div></div>
    <div className="field"><label>{f.tipo === 'rss' ? 'Dirección del RSS (https://…)' : 'Enlace de la página de Facebook (https://www.facebook.com/…)'}</label><input value={f.url} onChange={e => setF({ ...f, url: e.target.value })} /></div>
    <div className="btn-row"><button className="btn btn-primary" onClick={async () => { try { await llamar(f); setF({ ...f, nombre: '', url: '' }); setMsg('✅ Agregada'); cargar(); alImportar() } catch (e: any) { setMsg('❌ ' + e.message) } }}>Agregar fuente</button>
      <button className="btn btn-ok" onClick={async () => { try { const r = await llamar({ accion: 'sincronizar' }); setMsg(r.resultado.length ? r.resultado.map((x: any) => `${x.fuente}: ${x.error ? 'error — ' + x.error : x.nuevas + ' nuevas'}`).join(' · ') : 'No hay fuentes RSS activas'); cargar(); alImportar() } catch (e: any) { setMsg(e.message) } }}>🔄 Importar noticias ahora</button></div>{msg && <div style={{ fontSize: 11.5, marginTop: 4 }}>{msg}</div>}</div>
}
function PanelRedes({ alImportar }: { alImportar: () => void }) {
  const [abierto, setAbierto] = useState(false); const [cons, setCons] = useState<any[]>([]); const [msg, setMsg] = useState('')
  const cargar = useCallback(() => { call('GET', '/conexiones').then(setCons).catch(() => {}) }, [])
  useEffect(() => { if (abierto) cargar() }, [abierto, cargar])
  if (!abierto) return <div style={{ textAlign: 'right', marginBottom: 8 }}><button className="btn btn-sec" onClick={() => setAbierto(true)}>🔗 Redes sociales (importar automáticamente)</button></div>
  return <div className="card" style={{ marginBottom: 12 }}><div className="card-title">🔗 Redes sociales, noticias y páginas de la empresa</div>
    <div className="info-box">Opcional. Para compartir una publicación puntual no necesita conectar nada: pegue su enlace al publicar. Al conectar una cuenta, se importan sus publicaciones <b>públicas</b> (cada día o con «Revisar ahora») y llegan como <b>borrador</b> para su aprobación. Las claves se guardan cifradas y nunca se muestran de nuevo.</div>
    {['facebook', 'instagram', 'tiktok'].map(r => <Conexion key={r + (cons.find(c => c.red === r)?.ultimo_sync || '')} red={r} estado={cons.find(c => c.red === r)} alCambiar={cargar} />)}
    <PanelFuentes alImportar={alImportar} />
    <div className="btn-row"><button className="btn btn-ok" onClick={async () => { try { const r = await call('POST', '/conexiones', { accion: 'sincronizar' }); setMsg(r.resultado.length ? r.resultado.map((x: any) => `${x.red}: ${x.error ? 'error — ' + x.error : x.nuevas + ' nuevas'}`).join(' · ') : 'No hay cuentas conectadas'); cargar(); alImportar() } catch (e: any) { setMsg(e.message) } }}>🔄 Revisar ahora</button><button className="btn btn-sec" onClick={() => setAbierto(false)}>Cerrar</button></div>{msg && <div style={{ fontSize: 12, marginTop: 4 }}>{msg}</div>}</div>
}

function Puntualidad({ p }: { p: any }) {
  const max = Math.max(1, ...p.temprano.map((t: any) => t.adelanto))
  return <div className="card" style={{ marginBottom: 12, borderColor: 'var(--accent)' }}>
    <div className="card-title">{p.fase === 'manana' ? '📊 Puntualidad de hoy' : '🌇 Cierre del día'} <span style={{ fontSize: 11, color: 'var(--text-3)', fontWeight: 400 }}>· ingreso {p.ingreso}</span></div>
    <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginBottom: 8 }}><div><div style={{ fontSize: 26, fontWeight: 800, color: 'var(--accent2)' }}>{p.pct}%</div><div style={{ fontSize: 11, color: 'var(--text-3)' }}>marcó su ingreso ({p.marcaron} de {p.total})</div></div>
      {p.fase === 'cierre' && <div><div style={{ fontSize: 26, fontWeight: 800, color: 'var(--ok)' }}>{p.salieron}</div><div style={{ fontSize: 11, color: 'var(--text-3)' }}>marcaron su salida</div></div>}</div>
    {p.temprano.length > 0 && <><div style={{ fontSize: 12, fontWeight: 700, margin: '4px 0' }}>🏆 Los que llegaron primero</div>
      {p.temprano.map((t: any, i: number) => <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, marginBottom: 3 }}><span style={{ width: 18, textAlign: 'right', color: 'var(--text-3)' }}>{i + 1}</span><span style={{ width: 130, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.nombre}</span>
        <div className="sbar" style={{ flex: 1 }}><div className="sfill" style={{ width: Math.max(6, Math.round(100 * Math.max(0, t.adelanto) / max)) + '%', background: 'var(--ok)' }} /></div><span style={{ width: 42, textAlign: 'right' }}>{t.hora}</span></div>)}</>}
    <div style={{ fontSize: 12, fontWeight: 700, margin: '8px 0 4px' }}>Por área</div>
    {p.areas.map((a: any) => { const pc = Math.round(100 * a.marcaron / a.total); return <div key={a.area} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, marginBottom: 3 }}><span style={{ width: 130, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.area}</span><div className="sbar" style={{ flex: 1 }}><div className="sfill" style={{ width: pc + '%', background: pc >= 90 ? 'var(--ok)' : pc >= 60 ? '#e8a31e' : '#e55' }} /></div><span style={{ width: 70, textAlign: 'right' }}>{pc}% · {a.marcaron}/{a.total}</span></div> })}
  </div>
}

const VACIO = { enlace_social: '', tipo: 'comunicado', titulo: '', texto: '', importante: false, fijado: false, pedir_lectura: false, comentarios_activos: true, video_url: '', areas: [] as string[], publicar_desde: '', conEncuesta: false, pregunta: '', opciones: ['', ''], multiple: false, cierra: '' }
function Publicador({ areas, alPublicar }: { areas: string[]; alPublicar: () => void }) {
  const [abierto, setAbierto] = useState(false); const [f, setF] = useState<any>(VACIO); const [imgs, setImgsE] = useState<string[]>([]); const imgsRef = useRef<string[]>([]); const setImgs = (v: string[]) => { imgsRef.current = v; setImgsE(v) }; const [msg, setMsg] = useState(''); const [ocup, setOcup] = useState(false); const fi = useRef<HTMLInputElement>(null); const [vid, setVid] = useState<any>(null); const [arrastrando, setArrastrando] = useState(false)
  const subirVideo = async (file: File) => {
    try { setMsg(''); const t = file.type || (/\.mp4$/i.test(file.name) ? 'video/mp4' : /\.mov$/i.test(file.name) ? 'video/quicktime' : /\.webm$/i.test(file.name) ? 'video/webm' : '')
      const r = await call('POST', '', { accion: 'video-url', tipo: t, size: file.size }); setVid({ nombre: file.name, pct: 0, path: '' })
      await new Promise<void>((ok, no) => { const x = new XMLHttpRequest(); x.open('PUT', r.url); x.upload.onprogress = e => { if (e.lengthComputable) setVid({ nombre: file.name, pct: Math.round(100 * e.loaded / e.total), path: '' }) }; x.onload = () => (x.status < 300 ? ok() : no(new Error('No se pudo subir el video (' + x.status + ')'))); x.onerror = () => no(new Error('Falló la subida del video')); x.setRequestHeader('x-upsert', 'false'); const fd = new FormData(); fd.append('cacheControl', '3600'); fd.append('', file); x.send(fd) })
      setVid({ nombre: file.name, pct: 100, path: r.path }) } catch (e: any) { setVid(null); setMsg(e.message) } }
  const agregar = async (lista: File[]) => { for (const f of lista) { if (f.type.startsWith('video/') || /\.(mp4|mov|webm)$/i.test(f.name)) { await subirVideo(f) } else if (f.type.startsWith('image/')) { try { if (imgsRef.current.length < 6) { const d = await comprimir(f); imgsRef.current = [...imgsRef.current, d]; setImgs(imgsRef.current) } } catch (e: any) { setMsg(e.message) } } } }
  if (!abierto) return <div className="card" style={{ marginBottom: 12, cursor: 'pointer', color: 'var(--text-3)', fontSize: 13 }} onClick={() => setAbierto(true)}>✍️ Publicar un comunicado, aviso, foto, video o encuesta…</div>
  const publicar = async () => { setOcup(true); setMsg('')
    try { await call('POST', '', { accion: 'publicar', tipo: f.conEncuesta ? 'encuesta' : f.tipo, titulo: f.titulo, texto: f.texto, importante: f.importante, fijado: f.fijado, pedir_lectura: f.pedir_lectura, comentarios_activos: f.comentarios_activos, video_url: f.video_url, video_archivo: vid?.path || undefined, enlace_social: f.enlace_social, areas: f.areas, publicar_desde: f.publicar_desde ? new Date(f.publicar_desde).toISOString() : undefined, imagenes: imgs,
      encuesta: f.conEncuesta ? { pregunta: f.pregunta, opciones: f.opciones, multiple: f.multiple, cierra: f.cierra } : null }); setF(VACIO); setImgs([]); setVid(null); setAbierto(false); alPublicar() } catch (e: any) { setMsg(e.message) } setOcup(false) }
  const sw = (k: string, l: string) => <label style={{ display: 'flex', gap: 5, alignItems: 'center', fontSize: 12 }}><input type="checkbox" style={{ width: 'auto' }} checked={!!f[k]} onChange={e => setF({ ...f, [k]: e.target.checked })} />{l}</label>
  return <div className="card" style={{ marginBottom: 12 }}><div className="card-title">Nueva publicación</div>
    <div className="g2" style={{ gap: 8 }}><div className="field"><label>Tipo</label><select value={f.tipo} onChange={e => setF({ ...f, tipo: e.target.value })}>{Object.entries(TIPO_ETQ).map(([k, v]) => <option key={k} value={k}>{v as string}</option>)}</select></div>
      <div className="field"><label>Título (opcional)</label><input maxLength={150} value={f.titulo} onChange={e => setF({ ...f, titulo: e.target.value })} /></div></div>
    <div className="field"><label>Mensaje</label><textarea rows={4} maxLength={5000} value={f.texto} onChange={e => setF({ ...f, texto: e.target.value })} placeholder="Escribe el comunicado…" /></div>
    <div className="field"><label>Video (enlace de YouTube, Vimeo o Google Drive)</label><input placeholder="https://…" value={f.video_url} onChange={e => setF({ ...f, video_url: e.target.value })} /></div>
    <div className="field"><label>Enlace de una publicación de Facebook, Instagram o TikTok (opcional)</label><input placeholder="https://www.instagram.com/p/…  ·  https://www.tiktok.com/@cuenta/video/…  ·  https://www.facebook.com/…" value={f.enlace_social} onChange={e => setF({ ...f, enlace_social: e.target.value })} />
      {f.enlace_social && (enlaceSocial(f.enlace_social) ? <div style={{ fontSize: 11, color: 'var(--ok)' }}>✔ Se mostrará la publicación de {enlaceSocial(f.enlace_social)!.red} dentro del muro{enlaceSocial(f.enlace_social)!.embed ? '' : ' (solo como enlace: use el enlace largo del video para verlo incrustado)'}.</div> : <div style={{ fontSize: 11, color: '#e55' }}>Enlace no reconocido (debe empezar con https:// y ser de Facebook, Instagram o TikTok)</div>)}</div>
    <input ref={fi} type="file" accept="image/*,video/mp4,video/webm,video/quicktime" multiple style={{ display: 'none' }} onChange={e => { agregar(Array.from(e.target.files || [])); e.target.value = '' }} />
    <div onClick={() => fi.current?.click()} onDragOver={e => { e.preventDefault(); setArrastrando(true) }} onDragLeave={() => setArrastrando(false)} onDrop={e => { e.preventDefault(); setArrastrando(false); agregar(Array.from(e.dataTransfer.files)) }} onPaste={e => { const fs = Array.from(e.clipboardData.files); if (fs.length) { e.preventDefault(); agregar(fs) } }} tabIndex={0}
      style={{ border: '2px dashed ' + (arrastrando ? 'var(--accent)' : 'var(--border)'), background: arrastrando ? 'var(--adim)' : 'var(--bg-panel)', borderRadius: 10, padding: '14px 10px', textAlign: 'center', cursor: 'pointer', fontSize: 12.5, color: 'var(--text-3)', marginBottom: 8 }}>
      📎 <b>Arrastre aquí fotos o un video</b>, péguelos (Ctrl+V) o haga clic para buscarlos<div style={{ fontSize: 10.5, marginTop: 2 }}>Fotos: hasta 6 (se reducen solas) · Video: 1 archivo MP4/WebM/MOV de hasta 45 MB</div></div>
    {(imgs.length > 0 || vid) && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 8 }}>
      {imgs.map((u, i) => <span key={i} style={{ position: 'relative' }}><img src={u} alt="" style={{ height: 54, borderRadius: 6 }} /><button onClick={() => setImgs(imgs.filter((_, j) => j !== i))} style={{ position: 'absolute', top: -5, right: -5, border: 0, borderRadius: 9, background: '#e55', color: '#fff', fontSize: 10, cursor: 'pointer' }}>✕</button></span>)}
      {vid && <div style={{ background: 'var(--bg-panel)', borderRadius: 8, padding: '6px 10px', fontSize: 12, minWidth: 180 }}>🎬 {vid.nombre}<div className="sbar"><div className="sfill" style={{ width: vid.pct + '%' }} /></div><span style={{ fontSize: 10.5 }}>{vid.path ? '✔ Listo' : 'Subiendo… ' + vid.pct + '%'}</span> {vid.path && <button className="btn btn-sec" style={{ padding: '1px 6px', fontSize: 10 }} onClick={() => setVid(null)}>Quitar</button>}</div>}</div>}
    {sw('conEncuesta', '📊 Agregar encuesta')}
    {f.conEncuesta && <div style={{ background: 'var(--bg-panel)', borderRadius: 8, padding: 10, margin: '6px 0' }}><div className="field"><label>Pregunta</label><input value={f.pregunta} onChange={e => setF({ ...f, pregunta: e.target.value })} /></div>
      {f.opciones.map((o: string, i: number) => <div key={i} style={{ display: 'flex', gap: 5, marginBottom: 4 }}><input placeholder={'Opción ' + (i + 1)} value={o} onChange={e => setF({ ...f, opciones: f.opciones.map((x: string, j: number) => j === i ? e.target.value : x) })} />{f.opciones.length > 2 && <button className="btn btn-sec" onClick={() => setF({ ...f, opciones: f.opciones.filter((_: any, j: number) => j !== i) })}>✕</button>}</div>)}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>{f.opciones.length < 10 && <button className="btn btn-sec" onClick={() => setF({ ...f, opciones: [...f.opciones, ''] })}>+ Opción</button>}{sw('multiple', 'Permitir varias respuestas')}<label style={{ fontSize: 12 }}>Cierra el: <input type="date" style={{ width: 'auto' }} value={f.cierra} onChange={e => setF({ ...f, cierra: e.target.value })} /></label></div></div>}
    <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', margin: '8px 0' }}>{sw('importante', '❗ Importante')}{sw('fijado', '📌 Fijar arriba')}{sw('pedir_lectura', '✔ Pedir confirmación de lectura')}{sw('comentarios_activos', '💬 Permitir comentarios')}</div>
    <div className="g2" style={{ gap: 8 }}><div className="field"><label>Dirigido a (vacío = todos)</label><select multiple value={f.areas} onChange={e => setF({ ...f, areas: Array.from(e.target.selectedOptions).map(o => o.value) })} style={{ height: 70 }}>{areas.map(a => <option key={a} value={a}>{a}</option>)}</select></div>
      <div className="field"><label>Programar publicación (opcional)</label><input type="datetime-local" value={f.publicar_desde} onChange={e => setF({ ...f, publicar_desde: e.target.value })} /></div></div>
    {msg && <div className="info-box" style={{ color: '#e55' }}>{msg}</div>}
    <div className="btn-row"><button className="btn btn-primary" disabled={ocup || (!!vid && !vid.path)} onClick={publicar}>{ocup ? 'Publicando…' : '📣 Publicar'}</button><button className="btn btn-sec" onClick={() => setAbierto(false)}>Cancelar</button></div></div>
}

export default function MuroPortal({ onSinLeer }: { onSinLeer?: (n: number) => void }) {
  const [d, setD] = useState<any>(null); const [err, setErr] = useState('')
  const cargar = useCallback(() => { call('GET').then(r => { setD(r); onSinLeer?.(r.sin_leer || 0) }).catch(e => setErr(e.message)) }, [onSinLeer])
  useEffect(() => { cargar() }, [cargar])
  if (err) return <div className="info-box">{err}</div>
  if (!d) return <div className="empty">Cargando muro…</div>
  return <div style={{ maxWidth: 680, margin: '0 auto' }}>
    {d.puntualidad && <Puntualidad p={d.puntualidad} />}
    {d.adm && (d.sin_foto || []).length > 0 && <div className="info-box" style={{ marginBottom: 10, borderColor: '#e8a31e' }}>📷 <b>{d.sin_foto.length} colaborador{d.sin_foto.length > 1 ? 'es' : ''} sin foto de perfil</b>: no saldrán en las tarjetas de cumpleaños, aniversario y bienvenida hasta que la suban (ellos mismos en Mi perfil, o RR.HH. desde la ficha). <details><summary style={{ cursor: 'pointer' }}>Ver lista</summary><div style={{ fontSize: 11.5, marginTop: 4 }}>{d.sin_foto.join(' · ')}</div></details></div>}
    {d.adm && <PanelRedes alImportar={cargar} />}
    {d.adm && <Publicador areas={d.areas || []} alPublicar={cargar} />}
    {(d.fuentes_fb || []).map((x: any) => <div key={x.url} className="card" style={{ marginBottom: 12 }}><div className="card-title">📘 {x.nombre} en Facebook</div><div style={{ display: 'flex', justifyContent: 'center' }}><iframe title={x.nombre} loading="lazy" src={'https://www.facebook.com/plugins/page.php?href=' + encodeURIComponent(x.url) + '&tabs=timeline&width=500&height=520&small_header=true&adapt_container_width=true&hide_cover=false&show_facepile=false'} style={{ width: '100%', maxWidth: 500, height: 520, border: 0, background: '#fff', borderRadius: 8 }} /></div></div>)}
    {d.posts.length === 0 ? <div className="empty">Aún no hay publicaciones.{d.adm ? ' Publica la primera arriba.' : ''}</div> : d.posts.map((p: any) => <Tarjeta key={p.id} p={p} adm={d.adm} alCambiar={cargar} />)}
  </div>
}
