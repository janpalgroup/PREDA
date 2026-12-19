// Motor de planilla (Perú, régimen laboral privado). Funciones puras: reciben datos y parámetros, devuelven el detalle del cálculo.
// El resultado es una ayuda de cálculo: debe ser revisado por el contador / asesor laboral de la empresa antes de pagar o declarar.
import { Parametros } from './rrhh-parametros'
export type Regimen = 'general' | 'pequena' | 'micro'
export type Emp = {
  id: string; nombres?: string; apellidos?: string; dni?: string; fecha_ingreso: string; fecha_cese?: string | null
  sueldo_basico: number; asignacion_familiar?: boolean; pension?: string; afp?: string; afp_comision?: string; regimen?: Regimen
  jornada_horas?: number; movilidad_aplica?: boolean; movilidad_monto?: number; eps?: boolean; quinta_otros_ingresos?: number; quinta_otros_retenido?: number; exonerado_5ta?: boolean
}
export type Asis = { fecha: string; tipo: string; minutos_tarde?: number; horas_extra?: number; justificado?: boolean; min_salida_anticipada?: number; salida_anticipada_estado?: string | null }
export type Ajuste = { concepto: string; monto: number; tipo: 'ingreso' | 'descuento'; afecto?: boolean }
export type Linea = { concepto: string; monto: number }
export const r2 = (n: number) => Math.round((Number(n) + Number.EPSILON) * 100) / 100
const D = (s: string) => new Date(s.substring(0, 10) + 'T00:00:00')
const iso = (d: Date) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')

// ---------- Impuesto a la renta de 5.ª categoría ----------
export function impuestoAnual(rentaNeta: number, p: Parametros): number {
  let resto = Math.max(0, rentaNeta), prev = 0, imp = 0
  for (const [hastaUit, tasa] of p.tramos) {
    const tope = hastaUit === 0 ? Infinity : hastaUit * p.uit
    const tramo = Math.min(resto, tope - prev); if (tramo <= 0) break
    imp += tramo * tasa / 100; resto -= tramo; prev = tope; if (resto <= 0) break
  }
  return r2(imp)
}
// meses de retenciones previas que se acreditan, según SUNAT (art. 40 Reglamento LIR)
const CRED_HASTA: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 3, 5: 4, 6: 4, 7: 4, 8: 7, 9: 8, 10: 8, 11: 8, 12: 11 }
export type Ytd = { ingresos_afectos_previos: number; retenciones: Record<number, number> } // retenciones por mes (1-12) ya practicadas
export function quinta(opts: { mes: number; remFija: number; gratisRegimen: number; ytd: Ytd; extraMes: number; ingresoOrdinarioMes?: number; emp: Emp; p: Parametros }) {
  const { mes, remFija, ytd, extraMes, emp, p } = opts
  if (emp.exonerado_5ta) return { retencion: 0, adicional: 0, proyeccion: 0, renta_neta: 0, impuesto_anual: 0, divisor: 0, creditos: 0 }
  const f = (1 + (p.bonif_extra_afecta_ir ? p.bonif_extra_pct / 100 : 0))
  const gratiProy = (mes <= 7 ? remFija * opts.gratisRegimen * f : 0) + (mes <= 12 ? remFija * opts.gratisRegimen * f : 0)
  const mesesRestantes = 12 - mes + 1
  const otros = Number(emp.quinta_otros_ingresos || 0), otrosRet = Number(emp.quinta_otros_retenido || 0)
  const proy = ytd.ingresos_afectos_previos + remFija * mesesRestantes + gratiProy + otros
  const deduc = p.deduccion_uit * p.uit
  const neta = Math.max(0, proy - deduc)
  const imp = impuestoAnual(neta, p)
  let cred = otrosRet; for (let m = 1; m <= CRED_HASTA[mes]; m++) cred += Number(ytd.retenciones[m] || 0)
  let retencion: number, divisor = 0
  if (mes < 12) { divisor = p.divisores[String(mes)] || 12; retencion = Math.max(0, (imp - cred) / divisor) }
  else retencion = Math.max(0, imp - cred)
  // retención adicional por conceptos extraordinarios del mes (impuesto marginal)
  let adicional = 0
  if (extraMes > 0) adicional = Math.max(0, impuestoAnual(neta + extraMes, p) - imp)
  return { retencion: r2(retencion), adicional: r2(adicional), proyeccion: r2(proy), renta_neta: r2(neta), impuesto_anual: imp, divisor, creditos: r2(cred) }
}

// ---------- Días del período ----------
export function diasLaborados(emp: Emp, periodo: string, p: Parametros): number {
  const [a, m] = periodo.split('-').map(Number); const ini = new Date(a, m - 1, 1), fin = new Date(a, m, 0)
  const di = D(emp.fecha_ingreso), dc = emp.fecha_cese ? D(emp.fecha_cese) : null
  const desde = di > ini ? di : ini, hasta = dc && dc < fin ? dc : fin
  if (hasta < desde) return 0
  const dias = Math.round((hasta.getTime() - desde.getTime()) / 864e5) + 1
  const completo = desde.getTime() === ini.getTime() && hasta.getTime() === fin.getTime()
  return completo ? p.dias_mes : Math.min(dias, p.dias_mes)
}
export function resumenAsistencia(asis: Asis[], p: Parametros) {
  const o = { cumpleanos: 0, faltas: 0, licencia_sg: 0, descanso_medico: 0, vacaciones: 0, permisos: 0, tardanza_min: 0, he25: 0, he35: 0 }
  for (const x of asis) {
    const t = x.tipo
    if (t === 'falta' && !x.justificado) o.faltas++
    else if (t === 'falta' && x.justificado) o.permisos++
    else if (t === 'licencia_sg') o.licencia_sg++
    else if (t === 'descanso_medico') o.descanso_medico++
    else if (t === 'vacaciones') o.vacaciones++
    else if (t === 'permiso') o.permisos++
    else if (t === 'cumpleanos') o.cumpleanos++   // día libre pagado: no genera descuento
    if (t === 'tardanza' || Number(x.minutos_tarde) > 0) o.tardanza_min += Number(x.minutos_tarde || 0)
    if (x.salida_anticipada_estado === 'rechazada') o.tardanza_min += Number(x.min_salida_anticipada || 0)   // salida anticipada NO aprobada se descuenta como tardanza
    const he = Number(x.horas_extra || 0); if (he > 0) { o.he25 += Math.min(2, he); o.he35 += Math.max(0, he - 2) }
  }
  return o
}
export const factorGrati = (r?: Regimen) => r === 'micro' ? 0 : r === 'pequena' ? 0.5 : 1
export const factorCts = (r?: Regimen) => r === 'micro' ? 0 : r === 'pequena' ? 0.5 : 1

// ---------- Planilla mensual ----------
export function calcularMensual(a: { emp: Emp; periodo: string; asis: Asis[]; ajustes?: Ajuste[]; p: Parametros; ytd: Ytd; descansoMedicoAnual?: number }) {
  const { emp, periodo, p } = a; const mes = Number(periodo.split('-')[1]); const aj = a.ajustes || []
  const dias = diasLaborados(emp, periodo, p); const res = resumenAsistencia(a.asis, p)
  const sueldo = Number(emp.sueldo_basico || 0); const jh = Number(emp.jornada_horas || p.jornada_horas_dia)
  const ing: Linea[] = [], des: Linea[] = [], apo: Linea[] = []
  const basico = r2(sueldo * dias / p.dias_mes); ing.push({ concepto: 'Remuneración básica', monto: basico })
  const asig = emp.asignacion_familiar ? r2(p.rmv * p.asig_fam_pct / 100 * dias / p.dias_mes) : 0
  if (asig) ing.push({ concepto: 'Asignación familiar', monto: asig })
  // Movilidad = condición de trabajo (no remunerativa): se paga proporcional a los días laborados; no afecta aportes, 5.ª, gratificación ni CTS
  const mov = emp.movilidad_aplica ? r2(Number(emp.movilidad_monto || 0) * dias / p.dias_mes) : 0
  if (mov) ing.push({ concepto: 'Movilidad (condición de trabajo)', monto: mov })
  const remFija = sueldo + (emp.asignacion_familiar ? p.rmv * p.asig_fam_pct / 100 : 0)
  const vh = remFija / p.dias_mes / jh
  const he = r2(vh * (1 + p.he_pct_1 / 100) * res.he25 + vh * (1 + p.he_pct_2 / 100) * res.he35)
  if (he) ing.push({ concepto: `Horas extras (${res.he25 + res.he35} h)`, monto: he })
  // descuentos que reducen la remuneración
  const dFalta = r2(sueldo / p.dias_mes * res.faltas); if (dFalta) des.push({ concepto: `Faltas injustificadas (${res.faltas} d)`, monto: dFalta })
  const dLic = r2(sueldo / p.dias_mes * res.licencia_sg); if (dLic) des.push({ concepto: `Licencia sin goce (${res.licencia_sg} d)`, monto: dLic })
  // descanso médico: el empleador paga hasta 20 días por año; el resto lo cubre EsSalud (subsidio) y se descuenta
  const prev = a.descansoMedicoAnual || 0; const exceso = Math.max(0, prev + res.descanso_medico - 20) - Math.max(0, prev - 20)
  const dSub = r2(sueldo / p.dias_mes * Math.min(exceso, res.descanso_medico)); if (dSub) des.push({ concepto: `Subsidio EsSalud por descanso médico (${Math.min(exceso, res.descanso_medico)} d)`, monto: dSub })
  const dTar = r2(vh / 60 * res.tardanza_min); if (dTar) des.push({ concepto: `Tardanzas (${res.tardanza_min} min)`, monto: dTar })
  let extraAfecto = 0, otrosAfectos = 0
  for (const x of aj) {
    const m = r2(Number(x.monto) || 0); if (!m) continue
    if (x.tipo === 'ingreso') { ing.push({ concepto: x.concepto, monto: m }); if (x.afecto !== false) { otrosAfectos += m; extraAfecto += m } }
    else des.push({ concepto: x.concepto, monto: m })
  }
  const totalIngresos = r2(ing.reduce((s, l) => s + l.monto, 0))
  const rebajas = r2(dFalta + dLic + dSub + dTar)
  // Base de aportes (remuneración asegurable): ingresos afectos pagados, ya rebajadas faltas y tardanzas
  const base = Math.max(0, r2(basico + asig + he + otrosAfectos - rebajas))
  // Sistema pensionario
  const pension = (emp.pension || 'ONP').toUpperCase()
  let descPens = 0, pensDet = ''
  if (pension === 'ONP') { descPens = r2(base * p.onp_pct / 100); des.push({ concepto: `ONP (${p.onp_pct}%)`, monto: descPens }); pensDet = 'ONP' }
  else if (pension === 'AFP') {
    const tasa = p.afp[emp.afp || ''] || { flujo: 0, mixta: 0 }; const mixta = (emp.afp_comision || 'flujo') === 'mixta'
    const aporte = r2(base * p.afp_aporte_pct / 100), prima = r2(Math.min(base, p.mra) * p.afp_prima_pct / 100), com = mixta ? 0 : r2(base * tasa.flujo / 100)
    des.push({ concepto: `AFP aporte obligatorio (${p.afp_aporte_pct}%)`, monto: aporte }, { concepto: `AFP prima de seguro (${p.afp_prima_pct}%)`, monto: prima })
    if (com) des.push({ concepto: `AFP comisión sobre flujo (${tasa.flujo}%)`, monto: com })
    descPens = r2(aporte + prima + com); pensDet = (emp.afp || 'AFP') + (mixta ? ' (comisión mixta: se cobra sobre saldo)' : '')
  }
  // 5.ª categoría
  const q = quinta({ mes, remFija, gratisRegimen: factorGrati(emp.regimen) > 0 ? 1 * factorGrati(emp.regimen) : 0, ytd: a.ytd, extraMes: he + extraAfecto, emp, p })
  const ret5 = r2(q.retencion + q.adicional)
  if (ret5 > 0) des.push({ concepto: 'Impuesto a la renta 5.ª categoría', monto: ret5 })
  // Aportes del empleador
  const baseEs = dias >= p.dias_mes ? Math.max(base, p.rmv) : base
  const esPct = emp.eps ? p.essalud_eps_pct : p.essalud_pct
  const essalud = r2(baseEs * esPct / 100); apo.push({ concepto: `EsSalud (${esPct}%)`, monto: essalud })
  const totalDesc = r2(des.reduce((s, l) => s + l.monto, 0))
  const neto = r2(totalIngresos - totalDesc)
  return {
    dias, resumen_asistencia: res, ingresos: ing, descuentos: des, aportes_empleador: apo,
    total_ingresos: totalIngresos, total_descuentos: totalDesc, neto, base_aportes: base, pension: pensDet, descuento_pension: descPens,
    quinta: { ...q, retencion_total: ret5 }, ingreso_afecto_mes: r2(basico + asig + he + otrosAfectos), costo_empleador: r2(totalIngresos + essalud),
  }
}

// ---------- Gratificación (julio / diciembre) ----------
export function calcularGratificacion(a: { emp: Emp; anio: number; semestre: 1 | 2; faltasInjust: number; promedioVariable?: number; p: Parametros }) {
  const { emp, anio, semestre, p } = a
  const ini = new Date(anio, semestre === 1 ? 0 : 6, 1), fin = new Date(anio, semestre === 1 ? 6 : 12, 0)
  const di = D(emp.fecha_ingreso), dc = emp.fecha_cese ? D(emp.fecha_cese) : null
  let meses = 0
  for (let m = 0; m < 6; m++) {
    const m0 = new Date(ini.getFullYear(), ini.getMonth() + m, 1), m1 = new Date(ini.getFullYear(), ini.getMonth() + m + 1, 0)
    if (di <= m0 && (!dc || dc >= m1)) meses++
  }
  const R = Number(emp.sueldo_basico || 0) + (emp.asignacion_familiar ? p.rmv * p.asig_fam_pct / 100 : 0) + Number(a.promedioVariable || 0)
  const f = factorGrati(emp.regimen)
  const bruta = r2(R * f * meses / 6)
  const dFaltas = r2(R * f / 6 / 30 * a.faltasInjust)
  const grati = Math.max(0, r2(bruta - dFaltas))
  const bonifPct = emp.eps ? p.essalud_eps_pct : p.essalud_pct
  const bonif = r2(grati * bonifPct / 100)
  const ing: Linea[] = [{ concepto: `Gratificación (${meses}/6 meses)`, monto: bruta }]; if (bonif) ing.push({ concepto: `Bonificación extraordinaria Ley 30334 (${bonifPct}%)`, monto: bonif })
  const des: Linea[] = []; if (dFaltas) des.push({ concepto: `Descuento por faltas injustificadas (${a.faltasInjust} d)`, monto: dFaltas })
  const total = r2(ing.reduce((s, l) => s + l.monto, 0)), td = r2(des.reduce((s, l) => s + l.monto, 0))
  return { meses_computables: meses, remuneracion_computable: r2(R), ingresos: ing, descuentos: des, aportes_empleador: [] as Linea[], total_ingresos: total, total_descuentos: td, neto: r2(total - td), base_aportes: 0, grati_neta: grati, bonif_extra: bonif, pension: '', descuento_pension: 0, quinta: null as any, costo_empleador: total, nota: 'Inafecta a aportes de ONP, AFP y EsSalud (Ley 30334). La retención de 5.ª categoría ya se considera dentro del cálculo mensual.' }
}

// ---------- CTS (depósito de mayo y noviembre) ----------
export function calcularCts(a: { emp: Emp; anio: number; deposito: 'mayo' | 'noviembre'; faltasInjust: number; ultimaGratificacion: number; promedioVariable?: number; p: Parametros }) {
  const { emp, anio, deposito, p } = a
  const ini = deposito === 'mayo' ? new Date(anio - 1, 10, 1) : new Date(anio, 4, 1)
  const fin = deposito === 'mayo' ? new Date(anio, 3, 30) : new Date(anio, 9, 31)
  const di = D(emp.fecha_ingreso), dc = emp.fecha_cese ? D(emp.fecha_cese) : null
  const desde = di > ini ? di : ini, hasta = dc && dc < fin ? dc : fin
  let dias = 0
  if (hasta >= desde) { // meses completos * 30 + días sobrantes (año comercial)
    let m = (hasta.getFullYear() - desde.getFullYear()) * 12 + hasta.getMonth() - desde.getMonth()
    let dd = hasta.getDate() - desde.getDate() + 1; if (dd < 0) { m--; dd += 30 }
    if (dd >= 30) { m++; dd = 0 }
    dias = Math.min(180, m * 30 + dd)
  }
  const dEfect = Math.max(0, dias - a.faltasInjust)
  const R = Number(emp.sueldo_basico || 0) + (emp.asignacion_familiar ? p.rmv * p.asig_fam_pct / 100 : 0) + Number(a.promedioVariable || 0)
  const comp = R + a.ultimaGratificacion / 6
  const f = factorCts(emp.regimen)
  const cts = r2(comp / 360 * dEfect * f)
  return { dias_computables: dEfect, remuneracion_computable: r2(comp), cts, periodo: `${iso(desde)} al ${iso(hasta)}`, nota: 'La CTS no está afecta a aportes ni a 5.ª categoría. Se deposita en la entidad financiera elegida por el trabajador (hasta el 15 de mayo / 15 de noviembre).' }
}

// ---------- Vacaciones ----------
export function vacacionesDevengadas(emp: Emp, hasta: string, p: Parametros, saldoInicial = 0, tomadas = 0): { generadas: number; saldo: number } {
  const di = D(emp.fecha_ingreso), h = D(hasta)
  const meses = Math.max(0, (h.getFullYear() - di.getFullYear()) * 12 + h.getMonth() - di.getMonth() - (h.getDate() < di.getDate() ? 1 : 0))
  const gen = r2(meses * p.dias_vac_anual / 12)
  return { generadas: gen, saldo: r2(gen + saldoInicial - tomadas) }
}

// ---------- Liquidación de beneficios sociales (cese) ----------
export function calcularLiquidacion(a: { emp: Emp; fechaCese: string; ultimaGratificacion: number; vacacionesPendientesDias: number; promedioVariable?: number; ctsPeriodoIni: string; gratiFaltas?: number; diasRemPendiente: number; p: Parametros; despidoArbitrario?: boolean; fechaFinContrato?: string | null; indeterminado?: boolean }) {
  const { emp, p } = a
  const R = Number(emp.sueldo_basico || 0) + (emp.asignacion_familiar ? p.rmv * p.asig_fam_pct / 100 : 0) + Number(a.promedioVariable || 0)
  const ing: Linea[] = []
  const remPend = r2(Number(emp.sueldo_basico || 0) / p.dias_mes * a.diasRemPendiente); if (remPend) ing.push({ concepto: `Remuneración pendiente (${a.diasRemPendiente} d)`, monto: remPend })
  // CTS trunca
  const di = D(a.ctsPeriodoIni), dc = D(a.fechaCese)
  let m = (dc.getFullYear() - di.getFullYear()) * 12 + dc.getMonth() - di.getMonth(); let dd = dc.getDate() - di.getDate() + 1; if (dd < 0) { m--; dd += 30 } if (dd >= 30) { m++; dd = 0 }
  const ctsDias = Math.max(0, m * 30 + dd); const cts = r2((R + a.ultimaGratificacion / 6) / 360 * ctsDias * factorCts(emp.regimen))
  if (cts) ing.push({ concepto: `CTS trunca (${m} m ${dd} d)`, monto: cts })
  // Vacaciones truncas (periodo en curso) + no gozadas
  const dv = D(emp.fecha_ingreso); const aniv = new Date(dc.getFullYear(), dv.getMonth(), dv.getDate()); const inicioPer = aniv > dc ? new Date(dc.getFullYear() - 1, dv.getMonth(), dv.getDate()) : aniv
  let vm = (dc.getFullYear() - inicioPer.getFullYear()) * 12 + dc.getMonth() - inicioPer.getMonth(); let vd = dc.getDate() - inicioPer.getDate() + 1; if (vd < 0) { vm--; vd += 30 } if (vd >= 30) { vm++; vd = 0 }
  const diasVacTrunc = r2((vm * 30 + vd) / 360 * p.dias_vac_anual)
  const vacFactor = emp.regimen === 'general' || !emp.regimen ? 1 : 0.5
  const vTrunca = r2(R / 30 * diasVacTrunc * vacFactor); if (vTrunca) ing.push({ concepto: `Vacaciones truncas (${diasVacTrunc} d)`, monto: vTrunca })
  const vPend = r2(R / 30 * a.vacacionesPendientesDias * vacFactor); if (vPend) ing.push({ concepto: `Vacaciones no gozadas (${a.vacacionesPendientesDias} d)`, monto: vPend })
  // Gratificación trunca (semestre en curso)
  const sem = dc.getMonth() < 6 ? 1 : 2; const semIni = new Date(dc.getFullYear(), sem === 1 ? 0 : 6, 1)
  let gm = 0; for (let k = 0; k < 6; k++) { const m0 = new Date(semIni.getFullYear(), semIni.getMonth() + k, 1), m1 = new Date(semIni.getFullYear(), semIni.getMonth() + k + 1, 0); if (D(emp.fecha_ingreso) <= m0 && dc >= m1) gm++ }
  const grati = r2(R * factorGrati(emp.regimen) * gm / 6); if (grati) ing.push({ concepto: `Gratificación trunca (${gm}/6)`, monto: grati })
  const bon = r2(grati * (emp.eps ? p.essalud_eps_pct : p.essalud_pct) / 100); if (bon) ing.push({ concepto: 'Bonificación extraordinaria Ley 30334', monto: bon })
  // Indemnización por despido arbitrario (solo si aplica)
  let indem = 0
  if (a.despidoArbitrario) {
    const dingreso = D(emp.fecha_ingreso); const anios = (dc.getTime() - dingreso.getTime()) / (365.25 * 864e5)
    if (a.indeterminado) { const tope = 12 * R; indem = Math.min(tope, r2(1.5 * R * (Math.floor(anios) + ((anios % 1) * 12 >= 1 ? Math.floor((anios % 1) * 12) / 12 : 0)))); if (anios < 1) indem = r2(1.5 * R * anios) }
    else if (a.fechaFinContrato) { const rest = Math.max(0, (D(a.fechaFinContrato).getTime() - dc.getTime()) / (30 * 864e5)); indem = Math.min(12 * R, r2(1.5 * R * Math.floor(rest))) }
    if (indem) ing.push({ concepto: 'Indemnización por despido arbitrario', monto: r2(indem) })
  }
  // Descuentos: pensión sobre remuneración pendiente y vacaciones (afectas)
  const baseAfecta = remPend + vTrunca + vPend; const des: Linea[] = []
  const pension = (emp.pension || 'ONP').toUpperCase()
  if (pension === 'ONP') des.push({ concepto: `ONP (${p.onp_pct}%)`, monto: r2(baseAfecta * p.onp_pct / 100) })
  else if (pension === 'AFP') { const t = p.afp[emp.afp || ''] || { flujo: 0, mixta: 0 }; const mx = (emp.afp_comision || 'flujo') === 'mixta'; des.push({ concepto: 'AFP (aporte + prima' + (mx ? '' : ' + comisión') + ')', monto: r2(baseAfecta * (p.afp_aporte_pct + (mx ? 0 : t.flujo)) / 100 + Math.min(baseAfecta, p.mra) * p.afp_prima_pct / 100) }) }
  const total = r2(ing.reduce((s, l) => s + l.monto, 0)), td = r2(des.reduce((s, l) => s + l.monto, 0))
  return { ingresos: ing, descuentos: des, total_ingresos: total, total_descuentos: td, neto: r2(total - td), remuneracion_computable: r2(R), nota: 'Los beneficios deben pagarse dentro de las 48 horas del cese. Revise la 5.ª categoría de regularización con su contador.' }
}

// ---------- Número a letras (contratos y boletas) ----------
const U = ['', 'UN', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE', 'DIEZ', 'ONCE', 'DOCE', 'TRECE', 'CATORCE', 'QUINCE', 'DIECISÉIS', 'DIECISIETE', 'DIECIOCHO', 'DIECINUEVE', 'VEINTE', 'VEINTIÚN', 'VEINTIDÓS', 'VEINTITRÉS', 'VEINTICUATRO', 'VEINTICINCO', 'VEINTISÉIS', 'VEINTISIETE', 'VEINTIOCHO', 'VEINTINUEVE']
const DEC = ['', '', '', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA']
const CEN = ['', 'CIENTO', 'DOSCIENTOS', 'TRESCIENTOS', 'CUATROCIENTOS', 'QUINIENTOS', 'SEISCIENTOS', 'SETECIENTOS', 'OCHOCIENTOS', 'NOVECIENTOS']
function menor1000(n: number): string {
  if (n === 0) return ''; if (n === 100) return 'CIEN'
  const c = Math.floor(n / 100), r = n % 100; let s = CEN[c]
  if (r > 0) { s += (s ? ' ' : ''); if (r < 30) s += U[r]; else { s += DEC[Math.floor(r / 10)]; if (r % 10) s += ' Y ' + U[r % 10] } }
  return s
}
export function enLetras(n: number): string {
  n = Math.floor(n); if (n === 0) return 'CERO'
  const mill = Math.floor(n / 1e6), mil = Math.floor((n % 1e6) / 1000), res = n % 1000; const out: string[] = []
  if (mill) out.push(mill === 1 ? 'UN MILLÓN' : menor1000(mill) + ' MILLONES')
  if (mil) out.push(mil === 1 ? 'MIL' : menor1000(mil).replace(/UN$/, 'UN') + ' MIL')
  if (res) out.push(menor1000(res))
  return out.join(' ')
}
export function montoEnLetras(m: number, moneda = 'SOLES'): string { const e = Math.floor(m); const c = Math.round((m - e) * 100); return `${enLetras(e)} CON ${String(c).padStart(2, '0')}/100 ${moneda}` }
