// Motor de comisiones comerciales. Funciones puras, parametrizadas por empresa (rubro + esquema).
export type Esquema = {
  rubro: string; base_label: string
  pct_asesor: number; pct_supervisor: number; pct_jefe: number; pct_propia_jefatura: number // % sobre el precio de venta (minuta)
  pct_firma: number; pct_desembolso: number                                                  // reparto cuando la inicial está incompleta o en canal exclusivo
  multi_inicial_completa_pct_firma: number                                                    // multiproducto con inicial completa: % a la firma (100)
  exclusivo_sin_inicial_paga: boolean                                                         // false = no se paga nada hasta regularizar la inicial
  dias_desembolso_inmediato: number; bono_desembolso_inmediato: number; bono_feria: number
  corte_dia: number; pago_dia_siguiente: number
  catalogo_bonos?: { id: string; nombre: string; monto: number; descripcion?: string; activo?: boolean; meta_proyecto_id?: string }[]   // bonos disponibles para marcar al registrar una venta
  igv_pct?: number                                                                            // las comisiones se calculan sobre el valor SIN IGV (por defecto 18 %)
}
export const ESQUEMA_INMOBILIARIA: Esquema = { rubro: 'inmobiliaria', base_label: 'Precio de venta (minuta)', pct_asesor: 0.4, pct_supervisor: 0.1, pct_jefe: 0, pct_propia_jefatura: 0.5, pct_firma: 70, pct_desembolso: 30, multi_inicial_completa_pct_firma: 100, exclusivo_sin_inicial_paga: false, dias_desembolso_inmediato: 30, bono_desembolso_inmediato: 0, bono_feria: 0, corte_dia: 15, pago_dia_siguiente: 15 }
export const RUBROS: Record<string, { nombre: string; esquema: Esquema }> = {
  inmobiliaria: { nombre: 'Inmobiliaria (venta de lotes / departamentos)', esquema: ESQUEMA_INMOBILIARIA },
  seguros: { nombre: 'Seguros', esquema: { ...ESQUEMA_INMOBILIARIA, rubro: 'seguros', base_label: 'Prima / monto de venta', pct_asesor: 0, pct_supervisor: 0, pct_propia_jefatura: 0 } },
  retail: { nombre: 'Retail / comercio', esquema: { ...ESQUEMA_INMOBILIARIA, rubro: 'retail', base_label: 'Monto de venta', pct_asesor: 0, pct_supervisor: 0, pct_propia_jefatura: 0 } },
  automotriz: { nombre: 'Automotriz', esquema: { ...ESQUEMA_INMOBILIARIA, rubro: 'automotriz', base_label: 'Precio de venta', pct_asesor: 0, pct_supervisor: 0, pct_propia_jefatura: 0 } },
  financiero: { nombre: 'Financiero / créditos', esquema: { ...ESQUEMA_INMOBILIARIA, rubro: 'financiero', base_label: 'Monto colocado', pct_asesor: 0, pct_supervisor: 0, pct_propia_jefatura: 0 } },
  telecom: { nombre: 'Telecomunicaciones', esquema: { ...ESQUEMA_INMOBILIARIA, rubro: 'telecom', base_label: 'Valor del contrato', pct_asesor: 0, pct_supervisor: 0, pct_propia_jefatura: 0 } },
  educacion: { nombre: 'Educación', esquema: { ...ESQUEMA_INMOBILIARIA, rubro: 'educacion', base_label: 'Valor de matrícula / programa', pct_asesor: 0, pct_supervisor: 0, pct_propia_jefatura: 0 } },
  otro: { nombre: 'Otro (definir manualmente)', esquema: { ...ESQUEMA_INMOBILIARIA, rubro: 'otro', base_label: 'Monto de venta', pct_asesor: 0, pct_supervisor: 0, pct_propia_jefatura: 0 } },
}
export const mezclarEsquema = (g: any): Esquema => ({ ...ESQUEMA_INMOBILIARIA, ...(g || {}) })
const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100
const pad = (n: number) => String(n).padStart(2, '0')
// Fecha de pago según corte: 1–15 → último día del mes; 16–fin → día 15 del mes siguiente
export function fechaPago(f: string, e: Pick<Esquema, 'corte_dia' | 'pago_dia_siguiente'>): string {
  const [a, m, d] = f.substring(0, 10).split('-').map(Number)
  if (d <= e.corte_dia) return `${a}-${pad(m)}-${pad(new Date(a, m, 0).getDate())}`
  const mm = m === 12 ? 1 : m + 1, aa = m === 12 ? a + 1 : a
  return `${aa}-${pad(mm)}-${pad(e.pago_dia_siguiente)}`
}
export type Venta = { id: string; fecha_minuta: string; proyecto_id?: string | null; canal: 'exclusivo' | 'multiproducto'; unidad?: string; precio_minuta: number; vendedor_id: string; inicial_completa: boolean; fecha_regularizacion_inicial?: string | null; fecha_desembolso?: string | null; feria?: boolean; bono_extra_monto?: number; bono_extra_concepto?: string; bonos_extra?: { concepto: string; monto: number }[]; firmo_minuta?: boolean; comentarios?: string; anulada?: boolean; tipo_credito?: string; plazo_meses?: number; inicial_monto?: number; inicial_exigida_pct?: number }
export const TIPOS_CREDITO: Record<string, string> = { tradicional: 'Hipotecario tradicional', ahorro_casa: 'Ahorro Casa', directo: 'Crédito directo (Cosapi)' }
// Ahorro Casa: el desembolso llega al terminar los meses de ahorro. Directo: al terminar las cuotas (3 a 6). Fecha ESTIMADA = minuta + plazo.
export function desembolsoEstimado(v: Pick<Venta, 'fecha_minuta' | 'tipo_credito' | 'plazo_meses'>): string | null {
  if (!v.tipo_credito || v.tipo_credito === 'tradicional' || !(Number(v.plazo_meses) > 0)) return null
  const [a, m, d] = String(v.fecha_minuta).substring(0, 10).split('-').map(Number); const t = new Date(Date.UTC(a, m - 1 + Number(v.plazo_meses), 1)); const ult = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate()
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(Math.min(d, ult)).padStart(2, '0')}`
}
export type Persona = { id: string; puesto_comercial?: string; supervisor_id?: string | null }
export type Tramo = { llave: string; venta_id: string; beneficiario_id: string; rol: string; concepto: string; monto: number; fecha_pago: string | null; pendiente?: string; tramo?: string; pct?: number; total?: number }
const dias = (a: string, b: string) => Math.round((new Date(b).getTime() - new Date(a).getTime()) / 864e5)
// «¿Firmó minuta?» y «Comentarios» viven en columnas propias (SQL 009); si esas columnas aún no existen se guardan dentro de bonos_extra como un registro interno, para que nada se pierda.
// ¿Puede ser jefe/responsable de otros? Puestos comerciales de jefatura o cualquier cargo de dirección escrito en la ficha (gerente comercial, gerente general, gerente de operaciones, director, coordinador…)
export const esJefatura = (x: any) => !!x && (['supervisor', 'jefe', 'gerente'].includes(x.puesto_comercial) || /gerent|director|jefe|supervis|coordinad|administrador|subgerent|responsable/i.test(String(x.cargo || '')))
export const etiquetaPersona = (x: any) => [x.nombres, x.apellidos].filter(Boolean).join(' ') + (x.cargo ? ' — ' + x.cargo : x.puesto_comercial ? ' (' + x.puesto_comercial + ')' : '')
export const metaVenta = (v: any): { firmo_minuta?: boolean; comentarios?: string; inicial_exigida_pct?: number } => (Array.isArray(v?.bonos_extra) ? v.bonos_extra : []).find((x: any) => x && x._meta) || {}
export function normalizarVenta<T extends any>(v: T): T { const x: any = v; if (!x) return v; const m = metaVenta(x); return { ...x, firmo_minuta: m.firmo_minuta ?? x.firmo_minuta ?? true, comentarios: m.comentarios ?? x.comentarios ?? '', inicial_exigida_pct: m.inicial_exigida_pct ?? x.inicial_exigida_pct ?? 0, ...(Array.isArray(x.bonos_extra) ? { bonos_extra: x.bonos_extra.filter((b: any) => !b?._meta) } : {}) } }
// Estado de la inicial frente a lo que EXIGE el banco (ese % lo decide el banco: 10 %, 20 % o más). Sin % exigido se usa el check manual «inicial completa».
// Ahorro Casa: la «primera estación» es pagar el 50 % de la inicial exigida (con eso se cobra el 70 %); el 30 % restante exige la inicial COMPLETA y el desembolso.
export function estadoInicial(v: any) {
  const exigPct = Number(v?.inicial_exigida_pct) || 0, exigido = exigPct > 0 ? r2(Number(v.precio_minuta || 0) * exigPct / 100) : 0, pagado = Number(v?.inicial_monto) || 0
  const completa = exigido > 0 ? pagado >= exigido - 0.005 : !!v?.inicial_completa, primera = exigido > 0 ? pagado >= exigido * 0.5 - 0.005 : !!v?.inicial_completa
  return { exigido, pagado, completa, primera, falta: Math.max(0, r2(exigido - pagado)), faltaPrimera: Math.max(0, r2(exigido * 0.5 - pagado)) }
}
export function calcularVenta(v: Venta, personas: Record<string, Persona>, e: Esquema, proyectos: Record<string, Proyecto> = {}): Tramo[] {
  if (v.anulada) return []
  v = normalizarVenta(v)
  const out: Tramo[] = []; const vend = personas[v.vendedor_id]; if (!vend) return out
  const puesto = vend.puesto_comercial || 'asesor'
  // fechas de cada tramo
  const firmaFecha = v.fecha_minuta
  type T = { k: string; pct: number; fecha: string | null; pend?: string }
  let t: T[]
  const des = v.fecha_desembolso ? fechaPago(v.fecha_desembolso, e) : null
  const est = desembolsoEstimado(v)
  const pendDes = v.tipo_credito === 'ahorro_casa' ? 'Pendiente: fin del periodo de ahorro' + (est ? ' (est. ' + est + ')' : '') : v.tipo_credito === 'directo' ? 'Pendiente: pago de las cuotas del crédito directo' + (est ? ' (est. ' + est + ')' : '') : 'Pendiente de desembolso'
  const ini = estadoInicial(v), mon = (n: number) => 'S/ ' + n.toFixed(2)
  if (v.tipo_credito === 'ahorro_casa') {   // tanto en multiproducto como en exclusivo: 70 % con la primera estación y 30 % al desembolso (con la inicial exigida completa)
    const pendPrim = 'Pendiente: pagar el 50 % de la inicial exigida por el banco' + (ini.exigido > 0 ? ` (faltan ${mon(ini.faltaPrimera)})` : '')
    const reg = ini.primera ? (v.fecha_regularizacion_inicial && v.fecha_regularizacion_inicial > firmaFecha ? v.fecha_regularizacion_inicial : firmaFecha) : null
    const pendD = !ini.completa ? 'Pendiente: completar la inicial exigida por el banco' + (ini.exigido > 0 ? ` (faltan ${mon(ini.falta)})` : '') : pendDes
    t = [{ k: 'firma', pct: e.pct_firma, fecha: reg ? fechaPago(reg, e) : null, pend: pendPrim }, { k: 'desembolso', pct: e.pct_desembolso, fecha: reg && ini.completa ? des : null, pend: reg ? pendD : pendPrim }]
  } else if (v.canal === 'multiproducto') {
    if (ini.completa) { const p1 = e.multi_inicial_completa_pct_firma; t = [{ k: 'firma', pct: p1, fecha: fechaPago(firmaFecha, e) }]; if (p1 < 100) t.push({ k: 'desembolso', pct: 100 - p1, fecha: des, pend: pendDes }) }
    else t = [{ k: 'firma', pct: e.pct_firma, fecha: fechaPago(firmaFecha, e) }, { k: 'desembolso', pct: e.pct_desembolso, fecha: des, pend: pendDes }]
  } else {
    const reg = ini.completa ? firmaFecha : (v.fecha_regularizacion_inicial || null)
    const base = reg ? (reg > firmaFecha ? reg : firmaFecha) : null
    t = [{ k: 'firma', pct: e.pct_firma, fecha: base ? fechaPago(base, e) : null, pend: 'Inicial incompleta: sin comisión hasta regularizar' }, { k: 'desembolso', pct: e.pct_desembolso, fecha: base ? des : null, pend: base ? pendDes : 'Inicial incompleta: sin comisión hasta regularizar' }]
  }
  if (v.firmo_minuta === false) t.forEach(x => { x.fecha = null; x.pend = 'Pendiente: la minuta aún no se firma' })   // sin firma de minuta no se paga ni la firma ni el desembolso
  const pcts: [string, string, number][] = [[v.vendedor_id, puesto === 'asesor' ? 'asesor' : puesto, puesto === 'asesor' ? e.pct_asesor : e.pct_propia_jefatura]]
  // Quien cobra la comisión de supervisión: SIEMPRE el supervisor encargado del asesor (su supervisor directo), sea cual sea el proyecto.
  // El responsable del proyecto solo asigna la encargatura de jefatura; únicamente se usa como respaldo si el asesor no tiene supervisor asignado.
  const rp = v.proyecto_id && proyectos[v.proyecto_id]?.responsable_id
  const respId = (vend.supervisor_id && personas[vend.supervisor_id]) ? vend.supervisor_id : ((rp && rp !== v.vendedor_id && personas[rp]) ? rp : undefined)
  const sup = respId && respId !== v.vendedor_id ? personas[respId] : undefined
  if (sup && puesto === 'asesor' && e.pct_supervisor) pcts.push([sup.id, (sup.puesto_comercial === 'gerente' ? 'gerente' : sup.puesto_comercial === 'jefe' ? 'jefe de ventas' : 'supervisor') + ' responsable (sobre ventas del asesor)', e.pct_supervisor])
  const jefeId = puesto === 'asesor' ? sup?.supervisor_id : null   // ventas propias de supervisor/jefe: solo ellos ganan (0.5 %), nadie más
  if (jefeId && personas[jefeId] && e.pct_jefe && !(puesto === 'asesor' && sup?.id === jefeId)) pcts.push([jefeId, 'jefe de ventas (sobre equipo)', e.pct_jefe])
  const baseSinIgv = r2(Number(v.precio_minuta) / (1 + (Number(e.igv_pct ?? 18) || 0) / 100))   // el % se aplica al valor del departamento menos IGV
  for (const [ben, rol, pct] of pcts) {
    const total = r2(baseSinIgv * pct / 100); if (!total) continue
    let acum = 0
    t.forEach((x, i) => { const m = i === t.length - 1 ? r2(total - acum) : r2(total * x.pct / 100); acum = r2(acum + m); out.push({ llave: `${v.id}|${ben}|${x.k}`, venta_id: v.id, beneficiario_id: ben, rol, concepto: `Comisión ${pct}% — ${x.k === 'firma' ? 'a la firma de minuta' : 'al desembolso'} (${x.pct}%)`, monto: m, fecha_pago: x.fecha, pendiente: x.fecha ? undefined : x.pend, tramo: x.k, pct, total }) })
  }
  // bonos del vendedor (canales exclusivos)
  if (v.canal === 'exclusivo') {
    if (v.fecha_desembolso && dias(firmaFecha, v.fecha_desembolso) <= e.dias_desembolso_inmediato && e.bono_desembolso_inmediato) out.push({ llave: `${v.id}|${v.vendedor_id}|b_desemb`, venta_id: v.id, beneficiario_id: v.vendedor_id, rol: puesto, concepto: `Bono desembolso inmediato (≤ ${e.dias_desembolso_inmediato} días)`, monto: e.bono_desembolso_inmediato, fecha_pago: des })
    if (v.feria && e.bono_feria) out.push({ llave: `${v.id}|${v.vendedor_id}|b_feria`, venta_id: v.id, beneficiario_id: v.vendedor_id, rol: puesto, concepto: 'Bono por feria', monto: e.bono_feria, fecha_pago: t[0].fecha, pendiente: t[0].fecha ? undefined : t[0].pend })
  }
  if (Number(v.bono_extra_monto) > 0) out.push({ llave: `${v.id}|${v.vendedor_id}|b_extra`, venta_id: v.id, beneficiario_id: v.vendedor_id, rol: puesto, concepto: 'Bono extraordinario' + (v.bono_extra_concepto ? ': ' + v.bono_extra_concepto : ''), monto: r2(Number(v.bono_extra_monto)), fecha_pago: t[0].fecha, pendiente: t[0].fecha ? undefined : t[0].pend })
  // bonos personalizados (cualquier cantidad) de esta venta, para quien la vendió. La movilidad NO es bono: es condición de trabajo del empleado (ficha, junto al sueldo básico)
  const pagoBase = { fecha_pago: t[0].fecha, pendiente: t[0].fecha ? undefined : t[0].pend }
  ;(Array.isArray(v.bonos_extra) ? v.bonos_extra : []).forEach((b, i) => { if (Number(b?.monto) > 0) out.push({ llave: `${v.id}|${v.vendedor_id}|bx${i}`, venta_id: v.id, beneficiario_id: v.vendedor_id, rol: puesto, concepto: 'Bono: ' + (b.concepto || 'personalizado'), monto: r2(Number(b.monto)), ...pagoBase }) })
  return out.map(x => x.tramo ? x : { ...x, tramo: 'bono' })
}
// Bono por cumplimiento de cuota de proyecto exclusivo en un mes (YYYY-MM): se paga POR CADA minuta válida del proyecto en ese mes (no un monto único por vendedor)
export type Proyecto = { id: string; nombre: string; canal: string; responsable_id?: string | null; cuota_ventas?: number; cuota_monto?: number; bono_cuota?: number }
export function bonosCuota(ventas: Venta[], proyectos: Proyecto[], mes: string, e: Esquema): Tramo[] {
  const out: Tramo[] = []
  for (const p of proyectos) {
    // Bonos que se activan solos al cumplir la meta: los del catálogo ligados a este proyecto (+ el monto antiguo «bono_cuota» si existiera)
    const ligados = (e.catalogo_bonos || []).filter(k => k.activo !== false && k.meta_proyecto_id === p.id && Number(k.monto) > 0)
    if (!ligados.length && !Number(p.bono_cuota)) continue
    const vs = ventas.filter(v => !v.anulada && v.firmo_minuta !== false && v.proyecto_id === p.id && v.fecha_minuta.startsWith(mes) && (v.inicial_completa || v.fecha_regularizacion_inicial))
    const n = vs.length, monto = vs.reduce((s, v) => s + Number(v.precio_minuta), 0)
    const ok = (Number(p.cuota_ventas) > 0 && n >= Number(p.cuota_ventas)) || (Number(p.cuota_monto) > 0 && monto >= Number(p.cuota_monto))
    if (!ok) continue   // sin cuota o cuota no cumplida: los bonos se asignan a mano desde el catálogo al registrar la venta
    const fin = `${mes}-${pad(new Date(Number(mes.split('-')[0]), Number(mes.split('-')[1]), 0).getDate())}`
    // Al cumplirse la meta se activan para TODOS los que vendieron en el proyecto (asesores, supervisores, jefes): un bono por cada minuta
    for (const v of vs) {
      const rol = v.vendedor_id ? 'vendedor' : 'vendedor'
      if (Number(p.bono_cuota)) out.push({ llave: `cuota|${p.id}|${v.id}`, venta_id: v.id, beneficiario_id: v.vendedor_id, rol, concepto: `Bono cuota cumplida ${p.nombre} (${mes}) — minuta ${v.unidad || v.id.substring(0, 6)}`, monto: Number(p.bono_cuota), fecha_pago: fechaPago(fin, e) })
      for (const k of ligados) out.push({ llave: `cuota|${p.id}|${k.id}|${v.id}`, venta_id: v.id, beneficiario_id: v.vendedor_id, rol, concepto: `Bono: ${String(k.nombre).trim()} — meta ${p.nombre} (${mes}) — minuta ${v.unidad || v.id.substring(0, 6)}`, monto: Number(k.monto), fecha_pago: fechaPago(fin, e) })
    }
  }
  return out
}
