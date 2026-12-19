// Libro de Excel "Respaldo PREDA": TODA la información de una empresa, ordenada, con encabezados en español y hojas con nombre claro.
// No incluye contraseñas ni secretos de doble factor (nunca se exportan); sí los accesos: usuario, rol, permisos y empresas.
import { reunirRespaldo } from '@/lib/respaldo'
import { aVista, fechaHora } from '@/lib/fecha'

export const HOJAS: Record<string, string> = {
  preda_empleados: 'Empleados', preda_asistencia: 'Asistencia', preda_marcaciones: 'Marcaciones', preda_vacaciones: 'Vacaciones', preda_solicitudes: 'Solicitudes', preda_aprobaciones: 'Aprobaciones',
  preda_planillas: 'Planillas', preda_planilla_lineas: 'Planilla detalle', preda_documentos: 'Documentos emitidos', preda_plantillas_doc: 'Plantillas', preda_rrhh_config: 'Config RRHH', preda_sedes: 'Sedes',
  preda_eval360: 'Evaluaciones 360', preda_talento: 'Talento 9-box', preda_encuestas: 'Encuestas', preda_encuesta_resp: 'Encuestas respuestas', preda_objetivos: 'Objetivos', preda_capacitaciones: 'Capacitaciones', preda_presupuesto: 'Presupuesto planilla', preda_tareas_ciclo: 'Ingreso y salida', preda_movimientos: 'Movimientos personal', preda_prestamos: 'Préstamos y adelantos', preda_bonos_programados: 'Bonos programados', preda_bonos_resultados: 'Bonos resultados', preda_com_config: 'Com Configuración', preda_com_proyectos: 'Com Proyectos', preda_com_ventas: 'Com Ventas', preda_com_pagos: 'Com Pagos', preda_com_cierres: 'Com Cierres',
  preda_procesos: 'Sel Procesos', preda_candidatos: 'Sel Candidatos', preda_entrevistas: 'Sel Entrevistas', preda_entrev_remotas: 'Emp Entrev Remotas', preda_informes: 'Sel Informes', preda_evaluaciones: 'Sel Evaluaciones',
  preda_expedientes: 'Emp Expedientes', preda_postulaciones: 'Emp Postulaciones', preda_seguimiento: 'Emp Seguimiento', preda_agenda: 'Agenda', preda_auditoria: 'Auditoría',
}
// Columnas principales (en este orden y con este encabezado); el resto de campos se agrega a continuación sin perder nada.
const PRINCIPAL: Record<string, [string, string][]> = {
  preda_empleados: [['apellidos', 'Apellidos'], ['nombres', 'Nombres'], ['dni', 'DNI'], ['estado', 'Estado'], ['cargo', 'Cargo'], ['area', 'Área'], ['sede', 'Sede'], ['jefe_inmediato', 'Jefe inmediato'], ['fecha_ingreso', 'Fecha de ingreso'], ['fecha_cese', 'Fecha de cese'], ['motivo_cese', 'Motivo de cese'], ['tipo_contrato', 'Tipo de contrato'], ['fecha_fin_contrato', 'Fin de contrato'], ['sueldo_basico', 'Sueldo básico'], ['email', 'Correo'], ['telefono', 'Teléfono'], ['direccion', 'Dirección'], ['distrito', 'Distrito'], ['ciudad', 'Ciudad'], ['fecha_nacimiento', 'Fecha de nacimiento'], ['sexo', 'Sexo'], ['estado_civil', 'Estado civil'], ['banco', 'Banco'], ['cuenta', 'N.º de cuenta'], ['cci', 'CCI']],
  preda_asistencia: [['empleado', 'Empleado'], ['fecha', 'Fecha'], ['tipo', 'Tipo'], ['hora_ingreso', 'Ingreso'], ['hora_salida', 'Salida'], ['minutos_tarde', 'Min. tarde'], ['horas_extra', 'Horas extra'], ['justificado', 'Justificado'], ['observacion', 'Observación']],
  preda_marcaciones: [['empleado', 'Empleado'], ['fecha', 'Fecha'], ['hora', 'Hora'], ['tipo', 'Tipo'], ['sede', 'Sede'], ['lat', 'Latitud'], ['lng', 'Longitud'], ['distancia_m', 'Distancia (m)'], ['dentro', 'Dentro de sede'], ['motivo_fuera', 'Motivo fuera']],
  preda_vacaciones: [['empleado', 'Empleado'], ['desde', 'Desde'], ['hasta', 'Hasta'], ['dias', 'Días'], ['estado', 'Estado'], ['observacion', 'Observación']],
  preda_solicitudes: [['empleado', 'Empleado'], ['tipo', 'Tipo'], ['desde', 'Desde'], ['hasta', 'Hasta'], ['dias', 'Días'], ['motivo', 'Motivo'], ['estado', 'Estado'], ['aprobador', 'Resuelto por'], ['respuesta', 'Respuesta']],
  preda_planillas: [['periodo', 'Periodo'], ['tipo', 'Tipo'], ['estado', 'Estado'], ['totales', 'Totales']],
  preda_planilla_lineas: [['periodo', 'Periodo'], ['tipo_planilla', 'Tipo planilla'], ['empleado', 'Empleado']],
  preda_documentos: [['empleado', 'Empleado'], ['categoria', 'Categoría'], ['titulo', 'Título'], ['fecha', 'Fecha'], ['estado', 'Estado'], ['contenido', 'Contenido']],
}
const OCULTAS = new Set(['empresa_id', 'foto_path', 'password', 'totp_secret'])
const humano = (k: string) => { const t = k.replace(/_id$/, '').replace(/_/g, ' ').trim(); return t.charAt(0).toUpperCase() + t.slice(1) }
const nombreEmp = (e: any) => e ? `${e.apellidos || ''}, ${e.nombres || ''}`.trim() : ''
export function texto(v: any): string | number {
  if (v === null || v === undefined) return ''
  if (typeof v === 'number') return v
  if (typeof v === 'boolean') return v ? 'Sí' : 'No'
  if (Array.isArray(v) && v.length && v.every(x => x && typeof x === 'object' && 'concepto' in x)) return v.map(x => `${x.concepto}: ${x.monto ?? ''}`).join('; ').slice(0, 32000)
  if (typeof v === 'object') return JSON.stringify(v).slice(0, 32000)
  const s = String(v)
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return aVista(s)
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) return fechaHora(s)
  return s.length > 32000 ? s.slice(0, 32000) : s
}
type Hoja = { sheet: string; cols: string[]; filas: (string | number)[][] }
function armar(nombre: string, claves: [string, string][], filas: any[]): Hoja {
  const usadas = new Set(claves.map(c => c[0])); const extra: [string, string][] = []
  for (const r of filas) for (const k of Object.keys(r)) if (!usadas.has(k) && !OCULTAS.has(k) && k !== 'id' && !extra.find(e => e[0] === k)) extra.push([k, humano(k)])
  const cols = [...claves.filter(c => filas.some(r => r[c[0]] !== undefined) || !filas.length), ...extra, ...(filas.some(r => r.id) ? [['id', 'ID'] as [string, string]] : [])]
  return { sheet: nombre.slice(0, 31), cols: cols.map(c => c[1]), filas: filas.map(r => cols.map(c => texto(r[c[0]]))) }
}
function anios(desde: string, hasta: Date) {
  const d = new Date(desde + 'T00:00:00'); if (isNaN(+d)) return ''
  let a = hasta.getFullYear() - d.getFullYear(), m = hasta.getMonth() - d.getMonth(), dd = hasta.getDate() - d.getDate()
  if (dd < 0) { m--; dd += 30 } if (m < 0) { a--; m += 12 }
  return `${a} años, ${m} meses, ${dd} días`
}
export async function construirRespaldo(db: any, empresa: { id: string; nombre: string }) {
  const eid = empresa.id
  const TABLAS = ['preda_marcaciones', 'preda_sedes', 'preda_aprobaciones', 'preda_eval360']
  const base = await reunirRespaldo(db, eid)
  const extra: Record<string, any[]> = {}
  for (const t of TABLAS) { if (base[t]) continue; const todas: any[] = []; for (let d = 0; d < 200000; d += 1000) { const { data, error } = await db.from(t).select('*').eq('empresa_id', eid).range(d, d + 999); if (error) break; todas.push(...(data || [])); if (!data || data.length < 1000) break } extra[t] = todas }
  const datos: Record<string, any[]> = { ...base, ...extra }
  const emps = datos.preda_empleados || []; const porEmp: Record<string, any> = {}; emps.forEach(e => { porEmp[e.id] = e })
  const sedes: Record<string, string> = {}; (datos.preda_sedes || []).forEach(s => { sedes[s.id] = s.nombre })
  const planillas: Record<string, any> = {}; (datos.preda_planillas || []).forEach(p => { planillas[p.id] = p })
  // usuarios con acceso a la empresa (sin contraseñas ni secretos 2FA)
  const { data: us } = await db.from('preda_usuarios').select('id,nombre,email,rol,activo,permisos,empresas,totp_activo,created_at')
  const { data: ems } = await db.from('preda_empresas').select('id,nombre'); const nomEmp: Record<string, string> = {}; (ems || []).forEach((x: any) => { nomEmp[x.id] = x.nombre })
  const usuarios = (us || []).filter((u: any) => u.rol === 'admin' || !Array.isArray(u.empresas) || u.empresas.includes(eid))
  const porUsuario: Record<string, any> = {}; emps.forEach(e => { if (e.usuario_id) porUsuario[e.usuario_id] = e })
  const hojas: Hoja[] = []
  const hoy = new Date()
  // 1. Resumen
  const resumen: (string | number)[][] = [['Empresa', empresa.nombre], ['Generado', fechaHora(hoy.toISOString())], ['Empleados registrados', emps.length], ['Empleados activos', emps.filter(e => e.estado === 'activo').length], ['', ''], ['AVISO', 'Contiene datos personales y de remuneración: guárdelo en un lugar seguro. Las contraseñas no se exportan por seguridad (si el sistema se reconstruye, se restablecen).'], ['', ''], ['Hoja', 'Registros']]
  // 2. Empleados + derivados
  const emp = armar('Empleados', PRINCIPAL.preda_empleados, emps.map(e => ({ ...e, supervisor_id: nombreEmp(porEmp[e.supervisor_id]) || '', usuario_id: porUsuario ? (us || []).find((u: any) => u.id === e.usuario_id)?.email || '' : '', datos_extra: e.datos_extra ? JSON.stringify(e.datos_extra) : '' })))
  hojas.push(emp)
  const hijos: (string | number)[][] = []; emps.forEach(e => { (Array.isArray(e.datos_extra?.hijos) ? e.datos_extra.hijos : []).forEach((h: any) => hijos.push([nombreEmp(e), e.dni || '', h.nombre || h.nombres || '', texto(h.fecha_nacimiento || ''), h.sexo || '', texto(h.dni || '')])) })
  hojas.push({ sheet: 'Familia (hijos)', cols: ['Empleado', 'DNI', 'Hijo(a)', 'Fecha de nacimiento', 'Sexo', 'DNI del hijo(a)'], filas: hijos })
  hojas.push({ sheet: 'Tiempo de servicio', cols: ['Empleado', 'DNI', 'Estado', 'Cargo', 'Área', 'Fecha de ingreso', 'Fecha de cese', 'Tiempo de servicio'], filas: emps.map(e => [nombreEmp(e), e.dni || '', e.estado || '', e.cargo || '', e.area || '', texto(e.fecha_ingreso), texto(e.fecha_cese), anios(String(e.fecha_ingreso || ''), e.fecha_cese ? new Date(e.fecha_cese + 'T00:00:00') : hoy)]) })
  hojas.push({ sheet: 'Accesos', cols: ['Nombre', 'Correo (usuario)', 'Rol', 'Activo', 'Accesos / permisos', 'Empresas permitidas', 'Doble factor', 'Empleado vinculado', 'Creado'], filas: usuarios.map((u: any) => [u.nombre, u.email, u.rol, u.activo ? 'Sí' : 'No', u.permisos ? (Array.isArray(u.permisos) ? u.permisos.join(', ') : JSON.stringify(u.permisos)) : '(por defecto del rol)', u.rol === 'admin' || !u.empresas ? 'Todas' : (u.empresas as string[]).map(i => nomEmp[i] || i).join(', '), u.totp_activo ? 'Sí' : 'No', nombreEmp(porUsuario[u.id]), texto(u.created_at)]) })
  // 3. Resto de tablas
  const orden = ['preda_asistencia', 'preda_marcaciones', 'preda_vacaciones', 'preda_solicitudes', 'preda_aprobaciones', 'preda_planillas', 'preda_planilla_lineas', 'preda_documentos']
  const resto = Object.keys(HOJAS).filter(t => t !== 'preda_empleados')
  for (const t of [...orden, ...resto.filter(x => !orden.includes(x))]) {
    const filas = (datos[t] || []).map((r: any) => { const o: any = { ...r }
      if (o.empleado_id !== undefined) { o.empleado = nombreEmp(porEmp[o.empleado_id]) || ''; delete o.empleado_id }
      if (o.sede_id !== undefined) { o.sede = sedes[o.sede_id] || ''; delete o.sede_id }
      if (t === 'preda_planilla_lineas') { const p = planillas[o.planilla_id]; o.periodo = p?.periodo || ''; o.tipo_planilla = p?.tipo || ''; delete o.planilla_id }
      return o })
    if (t === 'preda_documentos') filas.forEach((r: any) => { r.contenido = String(r.contenido || '') })
    const claves = (PRINCIPAL[t] || []).map(c => c)
    const rows = filas.sort((a: any, b: any) => String(b.fecha || b.periodo || b.created_at || '').localeCompare(String(a.fecha || a.periodo || a.created_at || '')))
    hojas.push(armar(HOJAS[t], claves, rows))
  }
  hojas.forEach(h => resumen.push([h.sheet, h.filas.length]))
  return { resumen, hojas }
}
export async function respaldoLibro(db: any, empresa: { id: string; nombre: string }): Promise<Buffer> {
  const { resumen, hojas } = await construirRespaldo(db, empresa)
  const m: any = await import('write-excel-file/node'); const w = m.default || m
  const cab = (v: string) => ({ type: String, value: v, fontWeight: 'bold', textColor: '#FFFFFF', backgroundColor: '#1F4E9E', align: 'center', alignVertical: 'center', wrap: true })
  const cel = (v: string | number, i: number) => typeof v === 'number' ? { type: Number, value: v, backgroundColor: i % 2 ? '#F3F6FC' : undefined } : { type: String, value: v, backgroundColor: i % 2 ? '#F3F6FC' : undefined, wrap: String(v).length > 60 && String(v).length < 400 }
  const hojasX: any[] = [{
    sheet: 'Resumen', columns: [{ width: 34 }, { width: 90 }], data: [[{ type: String, value: 'RESPALDO PREDA', fontWeight: 'bold', fontSize: 16, textColor: '#1F4E9E' }], [], ...resumen.map((r, i) => i === 7 ? [cab(String(r[0])), cab(String(r[1]))] : [{ type: String, value: String(r[0]), fontWeight: 'bold' }, typeof r[1] === 'number' ? { type: Number, value: r[1], align: 'left' } : { type: String, value: String(r[1]), wrap: true }])],
  }]
  for (const h of hojas) {
    const anch = h.cols.map((c, j) => Math.min(48, Math.max(11, c.length + 3, ...h.filas.slice(0, 200).map(f => String(f[j] ?? '').length + 1))))
    hojasX.push({ sheet: h.sheet, stickyRowsCount: 1, columns: anch.map(width => ({ width })), data: h.filas.length ? [h.cols.map(cab), ...h.filas.map((f, i) => f.map(v => cel(v, i)))] : [h.cols.map(cab), [{ type: String, value: '(sin registros)', textColor: '#888888' }]] })
  }
  return Buffer.from(await w(hojasX).toBuffer())
}
