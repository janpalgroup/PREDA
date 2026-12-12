// Apoyo para la declaración mensual PLAME (Formulario Virtual 601, PLAME Web de SUNAT).
// Datos en el orden que pide PLAME Web: trabajadores (T-Registro), jornada, ingresos, descuentos y aportes.
export const PASOS_PLAME = [
  { t: 'Verifique el T-Registro', d: 'En SUNAT Operaciones en Línea (Clave SOL) → T-Registro: las altas se registran hasta el día del ingreso y las bajas hasta el primer día hábil siguiente al cese. Los cambios de sueldo, cargo o régimen pensionario se actualizan en el mes en que rigen. Use la hoja «Altas y bajas» de este paquete.' },
  { t: 'Cierre la planilla del mes en PREDA', d: 'Calcule la planilla mensual y ciérrela. El paquete toma los datos de esa planilla.' },
  { t: 'Abra PLAME Web (Formulario 601)', d: 'SUNAT Operaciones en Línea → Declaración y Pago → PLAME Web / Formulario Virtual 601, elija el periodo.' },
  { t: 'Descargue los datos del T-Registro', d: 'Dentro de PLAME use la opción para obtener la información del T-Registro: trae a los trabajadores registrados. Compare con la hoja «Trabajadores».' },
  { t: 'Registre la jornada laboral', d: 'Por trabajador: días laborados, días no laborados o subsidiados, horas ordinarias y de sobretiempo. Use la hoja «Jornada».' },
  { t: 'Registre ingresos y descuentos', d: 'Por trabajador: remuneraciones (básico, asignación familiar, comisiones, bonos, horas extra) y descuentos (AFP/ONP, 5.ª categoría). Use las hojas «Ingresos» y «Descuentos». Cada concepto se elige del catálogo de SUNAT (tabla de conceptos de PLAME).' },
  { t: 'Verifique aportes y totales', d: 'Compare el EsSalud, AFP/ONP y 5.ª categoría que calcula PLAME con la hoja «Aportes» y el «Resumen». Si hay diferencias, revise antes de presentar.' },
  { t: 'Presente y pague', d: 'Genere la declaración, envíela con su Clave SOL, descargue la constancia de presentación y la guía de pago. El vencimiento depende del último dígito del RUC según el cronograma anual de SUNAT.' },
]
export type Aviso = { nivel: 'error' | 'aviso' | 'ok'; texto: string }
const nom = (e: any) => `${e?.apellidos || ''}, ${e?.nombres || ''}`
export function validarPlame(periodo: string, planilla: any, lineas: any[], emps: Record<string, any>): Aviso[] {
  const out: Aviso[] = []
  if (!planilla) return [{ nivel: 'error', texto: `No hay planilla mensual calculada para ${periodo}. Calcúlela en la pestaña de planilla.` }]
  if (planilla.estado !== 'cerrada') out.push({ nivel: 'aviso', texto: 'La planilla aún no está cerrada. Ciérrela antes de declarar para que los montos no cambien.' })
  for (const l of lineas) {
    const e = emps[l.empleado_id]; if (!e) continue; const p: string[] = []
    if (!e.dni) p.push('documento de identidad'); if (!e.tipo_doc) p.push('tipo de documento')
    if (!e.pension || /a[uú]n no/i.test(e.pension)) p.push('sistema pensionario'); else if (/afp/i.test(e.pension) && (!e.afp || /no aplica/i.test(e.afp))) p.push('nombre de la AFP')
    if (!e.fecha_ingreso) p.push('fecha de ingreso'); if (!(Number(e.sueldo_basico) > 0)) p.push('sueldo básico')
    if (p.length) out.push({ nivel: 'error', texto: `${nom(e)}: falta ${p.join(', ')}.` })
  }
  if (!out.some(x => x.nivel === 'error')) out.push({ nivel: 'ok', texto: 'Todos los trabajadores tienen sus datos básicos para declarar.' })
  return out
}
// Hojas de datos para cargar en PLAME Web (cada hoja = una pantalla de PLAME)
export function hojasPlame(periodo: string, lineas: any[], emps: Record<string, any>): { sheet: string; cols: string[]; filas: any[][] }[] {
  const ls = lineas.filter(l => emps[l.empleado_id]); const E = (l: any) => emps[l.empleado_id]; const D = (l: any) => l.detalle || {}
  const ini = periodo + '-01', fin = periodo + '-31'
  const trab = ls.map(l => { const e = E(l); return [e.tipo_doc || 'DNI', e.dni || '', e.apellidos || '', e.nombres || '', e.fecha_nacimiento || '', e.fecha_ingreso || '', e.fecha_cese || '', e.cargo || '', e.tipo_contrato || '', e.pension || '', e.afp || '', e.afp_comision || '', e.eps ? 'Sí' : 'No', Number(e.sueldo_basico || 0)] })
  const jor = ls.map(l => { const e = E(l), d = D(l), r = d.resumen_asistencia || {}; return [e.dni || '', nom(e), Number(d.dias || 0), Number(r.faltas || 0), Number(r.descanso_medico || 0), Number(r.vacaciones || 0), Number(r.licencia_sg || 0), Number(r.permisos || 0), Number(r.tardanza_min || 0), Number(r.he25 || 0), Number(r.he35 || 0)] })
  const filasConc = (k: 'ingresos' | 'descuentos' | 'aportes_empleador') => ls.flatMap(l => (D(l)[k] || []).map((x: any) => [E(l).dni || '', nom(E(l)), x.concepto, Number(x.monto || 0)]))
  const altas = Object.values(emps).filter((e: any) => e.fecha_ingreso >= ini && e.fecha_ingreso <= fin).map((e: any) => ['ALTA', e.dni || '', nom(e), e.fecha_ingreso, 'Registrar en T-Registro hasta el día del ingreso'])
  const bajas = Object.values(emps).filter((e: any) => e.fecha_cese && e.fecha_cese >= ini && e.fecha_cese <= fin).map((e: any) => ['BAJA', e.dni || '', nom(e), e.fecha_cese, 'Registrar baja en T-Registro hasta el primer día hábil siguiente al cese'])
  const suma = (a: any[][], j: number) => Math.round(a.reduce((s, f) => s + Number(f[j] || 0), 0) * 100) / 100
  const ing = filasConc('ingresos'), des = filasConc('descuentos'), apo = filasConc('aportes_empleador')
  return [
    { sheet: 'Trabajadores', cols: ['Tipo documento', 'N.º documento', 'Apellidos', 'Nombres', 'Fecha nacimiento', 'Fecha ingreso', 'Fecha cese', 'Cargo', 'Tipo de contrato', 'Sistema pensionario', 'AFP', 'Comisión AFP', 'EPS', 'Sueldo básico'], filas: trab },
    { sheet: 'Jornada', cols: ['N.º documento', 'Trabajador', 'Días laborados', 'Faltas injustificadas', 'Días descanso médico', 'Días vacaciones', 'Días licencia sin goce', 'Días permiso', 'Minutos de tardanza', 'Horas extra 25 %', 'Horas extra 35 %'], filas: jor },
    { sheet: 'Ingresos', cols: ['N.º documento', 'Trabajador', 'Concepto', 'Monto S/'], filas: ing },
    { sheet: 'Descuentos', cols: ['N.º documento', 'Trabajador', 'Concepto', 'Monto S/'], filas: des },
    { sheet: 'Aportes', cols: ['N.º documento', 'Trabajador', 'Concepto', 'Monto S/'], filas: apo },
    { sheet: 'Altas y bajas', cols: ['Movimiento', 'N.º documento', 'Trabajador', 'Fecha', 'Acción en T-Registro'], filas: [...altas, ...bajas] },
    { sheet: 'Resumen', cols: ['Concepto', 'Total S/'], filas: [['Trabajadores declarados', ls.length], ['Total ingresos', suma(ing, 3)], ['Total descuentos', suma(des, 3)], ['Aportes del empleador', suma(apo, 3)], ['Neto a pagar', Math.round(ls.reduce((s, l) => s + Number(l.neto || 0), 0) * 100) / 100]] },
  ]
}
