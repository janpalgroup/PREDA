'use client'
import { useState } from 'react'
type Svc = { id: string; clave: string; nombre: string; req: boolean; uso: string; enlace: string; extra?: { clave: string; label: string; enlace: string }; patron?: RegExp; ph: string }
const SVCS: Svc[] = [
  { id: 'groq', clave: 'groq_api_key', nombre: 'Groq (IA gratuita)', req: true, uso: 'Análisis de CV, entrevistas, informes y pruebas. Es la única indispensable.', enlace: 'groq', patron: /^gsk_[A-Za-z0-9]{20,}$/, ph: 'gsk_…' },
  { id: 'decolecta', clave: 'decolecta_token', nombre: 'Decolecta (DNI / RUC)', req: false, uso: 'Autocompleta datos por DNI o RUC (RENIEC / SUNAT). Plan gratuito con cuota.', enlace: 'decolecta', ph: 'Token' },
  { id: 'jooble', clave: 'jooble_api_key', nombre: 'Jooble (ofertas laborales)', req: false, uso: 'Búsqueda de ofertas reales en Empleabilidad.', enlace: 'jooble', patron: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, ph: 'xxxxxxxx-xxxx-…' },
  { id: 'google', clave: 'google_api_key', nombre: 'Google Custom Search (opcional)', req: false, uso: 'Fuente extra de ofertas. Google la cierra a cuentas nuevas: omítala si no tenía acceso.', enlace: 'google_key', extra: { clave: 'google_cse_id', label: 'ID del buscador (cx)', enlace: 'google_cse' }, patron: /^AIza[0-9A-Za-z_-]{30,}$/, ph: 'AIza…' },
  { id: 'whatsapp', clave: 'wa_token', nombre: 'WhatsApp Cloud API (avisos automáticos)', req: false, uso: 'Envía solos los avisos por WhatsApp (solicitudes, boletas, ventas). API oficial de Meta: las conversaciones iniciadas por la empresa tienen costo por mensaje. Cree una plantilla de categoría «Utilidad» llamada preda_aviso, idioma español, con el cuerpo: «PREDA: {{1}}». Para enviar reportes en Excel por WhatsApp cree una segunda plantilla «preda_reporte» (Utilidad, español) con ENCABEZADO de tipo Documento y el cuerpo «PREDA: {{1}}».', enlace: 'whatsapp', extra: { clave: 'wa_phone_id', label: 'ID del número de teléfono', enlace: 'whatsapp' }, ph: 'Token permanente (EAA…)' },
]
export default function ApiAsistente({ config, setConfig, enlaces }: { config: Record<string, string>; setConfig: (f: (p: any) => any) => void; enlaces: any[] }) {
  const [vals, setVals] = useState<Record<string, string>>({}); const [res, setRes] = useState<Record<string, { ok: boolean; msg: string } | 'probando'>>({}); const [pegado, setPegado] = useState(''); const [aviso, setAviso] = useState('')
  const url = (id: string) => enlaces.find(e => e.id === id)?.url || '#'
  const guardar = async (clave: string, valor: string) => { const r = await fetch('/api/config-sistema', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ clave, valor }) }); const d = await r.json(); if (d.ok) setConfig(p => ({ ...p, [clave]: valor })); return !!d.ok }
  const probar = async (s: Svc) => { setRes(p => ({ ...p, [s.id]: 'probando' })); const r = await fetch('/api/config-sistema/probar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ servicio: s.id }) }); const d = await r.json(); setRes(p => ({ ...p, [s.id]: { ok: !!d.ok, msg: d.msg || d.error } })) }
  const guardarYProbar = async (s: Svc) => { const v = (vals[s.clave] ?? '').trim(); if (v) await guardar(s.clave, v); const x = (vals[s.extra?.clave || ''] ?? '').trim(); if (s.extra && x) await guardar(s.extra.clave, x); setVals(p => ({ ...p, [s.clave]: '', [s.extra?.clave || '_']: '' })); await probar(s) }
  const probarTodas = async () => { for (const s of SVCS) if (config[s.clave]) await probar(s) }
  const procesarPegado = async () => { const n: string[] = []; const lineas = pegado.split(/[\n;,]+/).map(x => x.trim().replace(/^[A-Z_]+\s*[=:]\s*/i, '').replace(/^["']|["']$/g, '')).filter(Boolean)
    for (const l of lineas) { const s = SVCS.find(x => x.patron?.test(l)); if (s) { if (await guardar(s.clave, l)) n.push(s.nombre) } }
    setAviso(n.length ? 'Guardadas y reconocidas: ' + n.join(', ') + '. Presione "Probar todas".' : 'No se reconoció ninguna clave. Las de Decolecta y el ID cx de Google no tienen formato fijo: péguelas en su casilla.'); setPegado('') }
  const faltan = SVCS.filter(s => s.req && !config[s.clave]).length
  return <div className="card" style={{ marginBottom: 18, border: '1px solid var(--accent)' }}>
    <div className="card-title">🔑 Asistente de APIs — configure todo desde aquí</div>
    <div className="info-box" style={{ fontSize: 12, marginBottom: 10 }}>Las claves las emite cada proveedor al crear su cuenta, por eso el sistema no puede crearlas solo. Para hacerlo rápido: abra cada página con su botón, copie la clave, péguela abajo (o todas juntas en el cuadro de “Pegar todo”) y se guarda y se prueba la conexión al instante. {faltan > 0 ? <b style={{ color: 'var(--warn)' }}> Falta la clave indispensable (Groq).</b> : <b style={{ color: 'var(--ok)' }}> Lo indispensable está configurado.</b>}</div>
    <div className="field"><label>Pegar todo (una o varias claves, cada una en su línea; se reconocen por su formato)</label><textarea rows={3} value={pegado} onChange={e => setPegado(e.target.value)} placeholder={'gsk_…\nxxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx\nAIza…'} /></div>
    <div className="btn-row" style={{ marginBottom: 12 }}><button className="btn btn-primary" disabled={!pegado.trim()} onClick={procesarPegado}>Guardar claves pegadas</button><button className="btn btn-sec" onClick={probarTodas}>Probar todas las conexiones</button>{aviso && <span style={{ fontSize: 12, color: 'var(--accent2)' }}>{aviso}</span>}</div>
    {SVCS.map(s => { const ok = !!config[s.clave]; const r = res[s.id]
      return <div key={s.id} style={{ borderTop: '1px solid var(--border)', padding: '10px 0' }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><b style={{ fontSize: 13 }}>{s.nombre}</b><span style={{ fontSize: 10, padding: '1px 8px', borderRadius: 20, background: s.req ? 'rgba(232,160,32,.15)' : 'var(--adim)', color: s.req ? 'var(--warn)' : 'var(--accent2)', fontWeight: 700 }}>{s.req ? 'INDISPENSABLE' : 'OPCIONAL'}</span><span style={{ fontSize: 10, color: ok ? 'var(--ok)' : 'var(--text-3)', fontWeight: 700 }}>{ok ? '● guardada' : '○ sin configurar'}</span></div>
        <div style={{ fontSize: 11, color: 'var(--text-3)', margin: '3px 0 6px' }}>{s.uso}</div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <a className="btn btn-sec" style={{ fontSize: 12, textDecoration: 'none' }} href={url(s.enlace)} target="_blank" rel="noreferrer">1. Abrir página oficial ↗</a>
          {s.extra && <a className="btn btn-sec" style={{ fontSize: 12, textDecoration: 'none' }} href={url(s.extra.enlace)} target="_blank" rel="noreferrer">{s.id === 'whatsapp' ? 'Abrir guía ↗' : 'Abrir buscador (cx) ↗'}</a>}
          <input type="password" style={{ flex: 1, minWidth: 180 }} value={vals[s.clave] || ''} placeholder={ok ? '•••••• (ya guardada)' : s.ph} onChange={e => setVals({ ...vals, [s.clave]: e.target.value })} />
          {s.extra && <input style={{ width: 180 }} value={vals[s.extra.clave] ?? ''} placeholder={config[s.extra.clave] ? 'cx guardado' : s.extra.label} onChange={e => setVals({ ...vals, [s.extra!.clave]: e.target.value })} />}
          <button className="btn btn-primary" style={{ fontSize: 12 }} disabled={r === 'probando' || (!(vals[s.clave] || '').trim() && !ok)} onClick={() => guardarYProbar(s)}>{r === 'probando' ? 'Probando…' : (vals[s.clave] || '').trim() ? '2. Guardar y probar' : 'Probar'}</button></div>
        {r && r !== 'probando' && <div style={{ fontSize: 12, marginTop: 6, color: r.ok ? 'var(--ok)' : 'var(--err)' }}>{r.ok ? '✅ ' : '❌ '}{r.msg}</div>}
      </div> })}
  </div>
}
