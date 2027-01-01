'use client'
import { useEffect, useState } from 'react'
import { CiudadSelect } from '@/components/Ubigeo'
import { api, Pagina, Campo, Aviso } from '@/components/RrhhUi'
import WhatsAppPanel from '@/components/WhatsAppPanel'
import { PARAM_DEF } from '@/lib/rrhh-parametros'
const NUM: [string, string][] = [['uit', 'UIT (S/)'], ['rmv', 'RMV (S/)'], ['asig_fam_pct', 'Asignación familiar (% RMV)'], ['onp_pct', 'ONP %'], ['essalud_pct', 'EsSalud %'], ['afp_aporte_pct', 'AFP aporte %'], ['afp_prima_pct', 'AFP prima %'], ['mra', 'Remuneración máx. asegurable AFP (S/)'], ['he_pct_1', 'Horas extra: primeras 2 h (%)'], ['he_pct_2', 'Horas extra: desde la 3.ª h (%)'], ['bonif_extra_pct', 'Bonif. extraordinaria grati (%)'], ['deduccion_uit', 'Deducción 5.ª (UIT)']]
export default function Cfg() {
  const [p, setP] = useState<any>(PARAM_DEF); const [d, setD] = useState<any>({}); const [m, setM] = useState('')
  useEffect(() => { api('config').then(x => { setP(x.parametros); setD(x.datos_empresa) }).catch(e => setM(e.message)) }, [])
  return <Pagina titulo="Configuración RR.HH." sub="Datos de la empresa y parámetros legales (editables cuando cambie la norma)">
    <Aviso />{m && <div className="info-box" style={{ marginBottom: 10 }}>{m}</div>}
    <div className="card" style={{ marginBottom: 14 }}><div className="card-title">Datos de la empresa (para contratos y documentos)</div><div className="g3" style={{ gap: 10 }}>
      {[['razon_social', 'Razón social'], ['ruc', 'RUC'], ['domicilio', 'Domicilio'], ['rep_nombre', 'Representante legal'], ['rep_dni', 'DNI del representante'], ['partida', 'Partida registral']].map(([k, l]) => <Campo key={k} l={l}><input value={d[k] || ''} onChange={e => setD({ ...d, [k]: e.target.value })} /></Campo>)}<CiudadSelect label="Ciudad" value={d.ciudad || ''} onChange={v => setD({ ...d, ciudad: v })} /></div></div>
    <div className="card"><div className="card-title">Parámetros legales {p.anio}</div><div className="g3" style={{ gap: 10 }}>
      {NUM.map(([k, l]) => <Campo key={k} l={l}><input type="number" step="0.01" value={p[k]} onChange={e => setP({ ...p, [k]: Number(e.target.value) })} /></Campo>)}</div>
      <div style={{ fontSize: 12, fontWeight: 700, margin: '14px 0 6px' }}>Comisión AFP sobre flujo (%)</div><div className="g3" style={{ gap: 10 }}>{Object.keys(p.afp).map(a => <Campo key={a} l={a}><input type="number" step="0.01" value={p.afp[a].flujo} onChange={e => setP({ ...p, afp: { ...p.afp, [a]: { ...p.afp[a], flujo: Number(e.target.value) } } })} /></Campo>)}</div></div>
    <WhatsAppPanel />
    <div className="card" style={{ marginTop: 14 }}><div className="card-title">Días de anticipación de alertas</div><div className="g3" style={{ gap: 10 }}>
      {[['contrato', 'Vencimiento de contratos'], ['prueba', 'Fin de periodo de prueba'], ['pagos', 'CTS y gratificaciones'], ['vacaciones', 'Vacaciones acumuladas (margen)']].map(([k, l]) => <Campo key={k} l={l}><input type="number" value={p.alertas?.[k] ?? 0} onChange={e => setP({ ...p, alertas: { ...PARAM_DEF.alertas, ...(p.alertas || {}), [k]: Number(e.target.value) } })} /></Campo>)}</div></div>
    <div className="btn-row" style={{ marginTop: 14 }}><button className="btn btn-primary" onClick={async () => { try { await api('config', 'POST', { parametros: p, datos_empresa: d }); setM('Guardado') } catch (e: any) { setM(e.message) } }}>Guardar</button><button className="btn btn-sec" onClick={() => setP(PARAM_DEF)}>Restablecer valores 2026</button></div>
  </Pagina>
}
