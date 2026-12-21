// Reglas de alertas de RR.HH. Función pura: recibe datos ya cargados y devuelve la lista priorizada.
import { vacacionesDevengadas } from './planilla'
import { Parametros } from './rrhh-parametros'
export type Nivel = 'vencido' | 'urgente' | 'proximo' | 'info'
export type Alerta = { id: string; nivel: Nivel; categoria: string; clave: string; titulo: string; detalle: string; fecha?: string | null; empleado_id?: string; href: string }
const dif = (a: string, b: string) => Math.round((new Date(b + 'T00:00:00').getTime() - new Date(a + 'T00:00:00').getTime()) / 864e5)
const sumMeses = (f: string, n: number) => { const d = new Date(f + 'T00:00:00'); d.setMonth(d.getMonth() + n); return d.toISOString().substring(0, 10) }
const nombre = (e: any) => `${e.apellidos}, ${e.nombres}`
function nivelPorDias(d: number): Nivel { return d < 0 ? 'vencido' : d <= 7 ? 'urgente' : 'proximo' }
export type Entrada = {
  hoy: string; p: Parametros; empleados: any[]; planillas: any[]; vacaciones: any[]; documentos: any[]; asistencia: any[]
  comisiones?: { pagosProximos: { fecha: string; total: number; personas: number }[]; inicialIncompleta: number } | null
}
export function generarAlertas(x: Entrada): Alerta[] {
  const out: Alerta[] = []; const { hoy, p } = x; const a = p.alertas; const anio = Number(hoy.substring(0, 4))
  const act = x.empleados.filter(e => e.estado === 'activo')
  const docs = (e: any, cat: string) => x.documentos.some(d => d.empleado_id === e.id && d.categoria === cat)
  for (const e of act) {
    if (e.fecha_fin_contrato && e.tipo_contrato !== 'indeterminado') { const d = dif(hoy, e.fecha_fin_contrato)
      if (d <= a.contrato) out.push({ id: 'ctr-' + e.id, nivel: nivelPorDias(d), categoria: 'Contratos', clave: 'empleados', titulo: d < 0 ? `Contrato VENCIDO: ${nombre(e)}` : `Contrato por vencer: ${nombre(e)}`, detalle: d < 0 ? `Venció hace ${-d} día(s) (${e.fecha_fin_contrato}). Renueve, prorrogue o registre el cese.` : `Vence el ${e.fecha_fin_contrato} (en ${d} día(s)). Decida renovación o cese.`, fecha: e.fecha_fin_contrato, empleado_id: e.id, href: '/rrhh/documentos' }) }
    const fp = sumMeses(e.fecha_ingreso, 3); const dp = dif(hoy, fp)
    if (dp >= 0 && dp <= a.prueba) out.push({ id: 'pru-' + e.id, nivel: dp <= 7 ? 'urgente' : 'proximo', categoria: 'Periodo de prueba', clave: 'empleados', titulo: `Fin del periodo de prueba: ${nombre(e)}`, detalle: `Termina el ${fp} (3 meses desde el ingreso). Evalúe su continuidad antes de esa fecha.`, fecha: fp, empleado_id: e.id, href: '/rrhh/empleados' })
    if (e.tipo_contrato === 'plazo_fijo') { const f5 = sumMeses(e.fecha_ingreso, 60); const d5 = dif(hoy, f5)
      if (d5 <= 90) out.push({ id: 'l5-' + e.id, nivel: d5 < 0 ? 'vencido' : 'proximo', categoria: 'Contratos', clave: 'empleados', titulo: `Contratos a plazo fijo cerca del límite de 5 años: ${nombre(e)}`, detalle: `Cumple 5 años desde el ingreso el ${f5}. Los contratos de modalidad tienen topes de duración: consulte a su asesor si debe pasar a plazo indeterminado.`, fecha: f5, empleado_id: e.id, href: '/rrhh/empleados' }) }
    const reciente = dif(e.fecha_ingreso, hoy) <= 60
    if (reciente && !docs(e, 'contrato')) out.push({ id: 'sc-' + e.id, nivel: dif(e.fecha_ingreso, hoy) > 7 ? 'urgente' : 'proximo', categoria: 'Ingreso', clave: 'empleados', titulo: `Sin contrato emitido: ${nombre(e)}`, detalle: `Ingresó el ${e.fecha_ingreso} y no hay contrato generado. Si es de modalidad, recuerde su registro ante la autoridad de trabajo (confirme el plazo con su asesor).`, fecha: e.fecha_ingreso, empleado_id: e.id, href: '/rrhh/documentos' })
    if (dif(e.fecha_ingreso, hoy) <= 30 && !docs(e, 'incorporacion')) out.push({ id: 'inc-' + e.id, nivel: 'proximo', categoria: 'Ingreso', clave: 'empleados', titulo: `Documentos de incorporación pendientes: ${nombre(e)}`, detalle: 'No se generaron declaraciones juradas, cargo de RIT/SST ni autorización de datos. Verifique también el alta en T-Registro.', fecha: e.fecha_ingreso, empleado_id: e.id, href: '/rrhh/documentos' })
    const t = x.vacaciones.filter(v => v.empleado_id === e.id && v.estado !== 'cancelada').reduce((s, v) => s + Number(v.dias || 0), 0)
    const vd = vacacionesDevengadas(e, hoy, p, 0, t)
    if (vd.saldo >= p.dias_vac_anual + a.vacaciones / 2 || vd.saldo >= 2 * p.dias_vac_anual) out.push({ id: 'vac-' + e.id, nivel: vd.saldo >= 2 * p.dias_vac_anual ? 'urgente' : 'proximo', categoria: 'Vacaciones', clave: 'vacaciones', titulo: `Vacaciones acumuladas: ${nombre(e)}`, detalle: `Saldo de ${vd.saldo} días (devengadas ${vd.generadas}, programadas/gozadas ${t}). Programe el descanso para evitar la triple remuneración.`, empleado_id: e.id, href: '/rrhh/vacaciones' })
  }
  // datos que bloquean la planilla
  const agrupar = (id: string, titulo: string, detalle: string, lista: any[], clave: string, href: string) => { if (lista.length) out.push({ id, nivel: 'proximo', categoria: 'Datos del personal', clave, titulo: `${titulo} (${lista.length})`, detalle: detalle + ' ' + lista.slice(0, 6).map(nombre).join('; ') + (lista.length > 6 ? '…' : ''), href }) }
  agrupar('sin-dni', 'Empleados sin DNI', 'Necesario para T-Registro y PLAME.', act.filter(e => !e.dni), 'empleados', '/rrhh/empleados')
  agrupar('sin-afp', 'AFP sin entidad elegida', 'Elija la AFP para calcular aportes y comisión.', act.filter(e => e.pension === 'AFP' && !e.afp), 'empleados', '/rrhh/empleados')
  agrupar('sin-cta', 'Sin cuenta bancaria de sueldo', 'Necesaria para el pago de planilla.', act.filter(e => !e.cuenta && !e.cci), 'empleados', '/rrhh/empleados')
  agrupar('sin-cts', 'Sin cuenta CTS', 'Necesaria para el depósito semestral.', act.filter(e => !e.cuenta_cts), 'planilla', '/rrhh/empleados')
  // CTS y gratificaciones: fechas límite de depósito/pago y planillas sin cerrar
  const plazos: [string, string, string, string, string][] = [[`${anio}-05-15`, 'cts', `${anio}-05`, 'CTS de mayo', 'Depósito de CTS (período nov–abr)'], [`${anio}-11-15`, 'cts', `${anio}-11`, 'CTS de noviembre', 'Depósito de CTS (período may–oct)'], [`${anio}-07-15`, 'gratificacion', `${anio}-07`, 'Gratificación de julio', 'Pago de gratificación de fiestas patrias'], [`${anio}-12-15`, 'gratificacion', `${anio}-12`, 'Gratificación de diciembre', 'Pago de gratificación de navidad'], [`${anio + 1}-05-15`, 'cts', `${anio + 1}-05`, 'CTS de mayo', 'Depósito de CTS (período nov–abr)']]
  for (const [f, tipo, per, nom, det] of plazos) {
    const d = dif(hoy, f); if (d > a.pagos || d < -10) continue
    const hecho = x.planillas.some(pl => pl.tipo === tipo && pl.periodo === per && pl.estado === 'cerrada')
    if (!hecho) out.push({ id: 'pago-' + tipo + per, nivel: nivelPorDias(d), categoria: 'Pagos de ley', clave: 'planilla', titulo: `${nom}: ${d < 0 ? 'plazo vencido' : 'vence el ' + f}`, detalle: `${det}. Fecha límite ${f}${d >= 0 ? ` (en ${d} día(s))` : ` (venció hace ${-d} día(s))`}. Calcule y cierre este concepto en Planilla.`, fecha: f, href: '/rrhh/planilla' })
  }
  const mesAct = hoy.substring(0, 7), mesAnt = sumMeses(hoy.substring(0, 8) + '01', -1).substring(0, 7)
  if (!x.planillas.some(pl => pl.tipo === 'mensual' && pl.periodo === mesAnt && pl.estado === 'cerrada') && act.length) out.push({ id: 'pl-ant', nivel: 'urgente', categoria: 'Pagos de ley', clave: 'planilla', titulo: `Planilla de ${mesAnt} sin cerrar`, detalle: 'El mes anterior no está calculado/cerrado. Recuerde plazos de PLAME y pago de aportes.', href: '/rrhh/planilla' })
  if (Number(hoy.substring(8, 10)) >= 22 && !x.planillas.some(pl => pl.tipo === 'mensual' && pl.periodo === mesAct) && act.length) out.push({ id: 'pl-act', nivel: 'proximo', categoria: 'Pagos de ley', clave: 'planilla', titulo: `Planilla de ${mesAct} aún no calculada`, detalle: 'Registre asistencia y calcule la planilla antes del cierre del mes.', href: '/rrhh/planilla' })
  // ceses
  for (const e of x.empleados.filter(e => e.estado !== 'activo' && e.fecha_cese)) { const d = dif(e.fecha_cese, hoy)
    if (d >= 0 && d <= 30 && !docs(e, 'desvinculacion')) out.push({ id: 'ces-' + e.id, nivel: d <= 2 ? 'urgente' : 'proximo', categoria: 'Ceses', clave: 'empleados', titulo: `Cese sin documentos ni liquidación: ${nombre(e)}`, detalle: `Cesó el ${e.fecha_cese}. Los beneficios sociales se pagan dentro de las 48 horas; genere la liquidación y el certificado de trabajo.`, fecha: e.fecha_cese, empleado_id: e.id, href: '/rrhh/documentos' }) }
  // descansos médicos
  for (const e of act) { const n = x.asistencia.filter(s => s.empleado_id === e.id && s.tipo === 'descanso_medico' && dif(s.fecha, hoy) <= 30 && dif(s.fecha, hoy) >= 0).length
    if (n >= 10) out.push({ id: 'dm-' + e.id, nivel: 'info', categoria: 'Salud', clave: 'asistencia', titulo: `Descanso médico prolongado: ${nombre(e)}`, detalle: `${n} días en los últimos 30. Pasados los 20 días del año el subsidio lo cubre EsSalud: tramite el CITT.`, empleado_id: e.id, href: '/rrhh/asistencia' }) }
  // comisiones
  if (x.comisiones) {
    for (const pp of x.comisiones.pagosProximos) { const d = dif(hoy, pp.fecha); out.push({ id: 'com-' + pp.fecha, nivel: nivelPorDias(d), categoria: 'Comisiones', clave: 'comisiones', titulo: `Comisiones por pagar el ${pp.fecha}`, detalle: `${pp.personas} persona(s), total S/ ${pp.total.toFixed(2)}. Llévelas a la planilla del mes.`, fecha: pp.fecha, href: '/comisiones/panel' }) }
    if (x.comisiones.inicialIncompleta) out.push({ id: 'com-ini', nivel: 'proximo', categoria: 'Comisiones', clave: 'comisiones', titulo: `Minutas con inicial incompleta hace más de 30 días (${x.comisiones.inicialIncompleta})`, detalle: 'Sus comisiones siguen sin pagarse hasta regularizar la inicial.', href: '/comisiones/panel' })
  }
  const orden: Record<Nivel, number> = { vencido: 0, urgente: 1, proximo: 2, info: 3 }
  return out.sort((x1, y) => orden[x1.nivel] - orden[y.nivel] || (x1.fecha || '9').localeCompare(y.fecha || '9'))
}
