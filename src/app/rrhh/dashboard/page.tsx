'use client'
import { useEffect, useState } from 'react'
import { api, Pagina, Kpi, S, Tabla } from '@/components/RrhhUi'
export default function Dash() {
  const [d, setD] = useState<any>(null); const [e, setE] = useState(''); const [al, setAl] = useState<any>(null)
  useEffect(() => { fetch('/api/rrhh/alertas').then(r => r.json()).then(j => j.alertas && setAl(j)).catch(() => {}) }, [])
  useEffect(() => { api('dashboard').then(setD).catch(x => setE(x.message)) }, [])
  if (e) return <Pagina titulo="Panel 360 de RR.HH."><div className="info-box">{e}. ¿Ejecutó el SQL v23 en Supabase?</div></Pagina>
  if (!d) return <Pagina titulo="Panel 360 de RR.HH."><div className="spin" /></Pagina>
  const max = Math.max(1, ...Object.values<number>(d.por_area))
  return <Pagina titulo="Panel 360 de RR.HH." sub="Vista integral del personal de la empresa seleccionada">
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(140px,1fr))', gap: 10, marginBottom: 16 }}>
      <Kpi l="Personal activo" v={d.activos} href="/rrhh/empleados" /><Kpi l="Personal de baja" v={d.bajas} href="/rrhh/empleados" c="var(--danger,#e84040)" /><Kpi l="Ingresos del año" v={d.ingresos_anio} href="/rrhh/empleados" c="var(--ok)" />
      <Kpi l="Ceses del año" v={d.ceses_anio} href="/rrhh/empleados" c="#e8a31e" /><Kpi l="Rotación anual" v={d.rotacion_pct + '%'} /><Kpi l="Masa salarial básica" v={S(d.masa_salarial)} href="/rrhh/planilla" /><Kpi l="Sueldo promedio" v={S(d.sueldo_promedio)} href="/rrhh/planilla" /><Kpi l="Memos emitidos" v={d.memos} href="/rrhh/memos" />
    </div>
    {al && al.total > 0 && <div className="card" style={{ marginBottom: 14 }}><div className="card-title">🔔 Alertas prioritarias ({al.criticas} vencidas o urgentes de {al.total})</div>{al.alertas.slice(0, 5).map((a: any) => <div key={a.id} style={{ fontSize: 12, padding: '5px 0', borderBottom: '1px solid var(--border)' }}><b>{a.titulo}</b> <span style={{ color: 'var(--text-3)' }}>— {a.categoria}</span></div>)}<a href="/rrhh/alertas" style={{ fontSize: 12, color: 'var(--accent2)' }}>Ver todas →</a></div>}
    <div className="g2" style={{ gap: 14 }}>
      <div className="card" style={{ gridColumn: '1/-1' }}><div className="card-title">Indicadores gerenciales</div><div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <Kpi l="Ausentismo (30 días)" v={d.indicadores.ausentismo_pct + '%'} href="/rrhh/asistencia" c={d.indicadores.ausentismo_pct > 5 ? '#e8a31e' : 'var(--ok)'} /><Kpi l="Costo laboral mensual (est.)" v={S(d.indicadores.costo_laboral_mensual)} href="/rrhh/planilla" /><Kpi l="Costo por empleado (est.)" v={S(d.indicadores.costo_por_empleado)} />
        <Kpi l="Días para cubrir una vacante" v={d.indicadores.dias_cobertura ?? '—'} /><Kpi l="Antigüedad promedio (años)" v={d.indicadores.antiguedad_prom_anios} /><Kpi l="Contratados desde Selección" v={d.indicadores.contratados_desde_seleccion} /><Kpi l="Solicitudes por aprobar" v={d.indicadores.solicitudes_pendientes} href="/rrhh/vacaciones" c={d.indicadores.solicitudes_pendientes ? '#e8a31e' : undefined} /></div>
        <div style={{ fontSize: 10, color: 'var(--text-3)', marginTop: 6 }}>El costo laboral es una estimación para régimen general (sueldo básico + EsSalud 9 % + gratificaciones, CTS y vacaciones provisionadas). Los días de cobertura se miden desde que se abrió el proceso de Selección hasta el ingreso del candidato.</div></div>
      <div className="card"><div className="card-title">Personal por área</div>{Object.entries<number>(d.por_area).map(([a, n]) => <div key={a} style={{ marginBottom: 8, fontSize: 12 }}><div style={{ display: 'flex', justifyContent: 'space-between' }}><span>{a}</span><b>{n}</b></div><div className="sbar"><div className="sfill" style={{ width: (n / max * 100) + '%' }} /></div></div>)}{!Object.keys(d.por_area).length && <div className="empty">Sin empleados</div>}</div>
      <div className="card"><div className="card-title">Alertas</div>
        {d.sin_dni > 0 && <div className="info-box" style={{ marginBottom: 8 }}>⚠️ {d.sin_dni} empleado(s) sin DNI registrado</div>}
        <div style={{ fontSize: 12, fontWeight: 700, margin: '6px 0' }}>Contratos por vencer (45 días)</div>
        <Tabla cols={['Empleado', 'Vence']} filas={d.por_vencer.map((x: any) => [x.nombre, x.fin])} vacio="Ninguno" />
        <div style={{ fontSize: 12, fontWeight: 700, margin: '12px 0 6px' }}>🎂 Cumpleaños del mes</div>
        <Tabla cols={['Empleado', 'Día']} filas={d.cumpleanos.map((x: any) => [x.nombre, x.dia])} vacio="Ninguno" />
      </div>
    </div>
  </Pagina>
}
