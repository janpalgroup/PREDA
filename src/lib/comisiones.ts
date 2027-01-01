// Motor de comisiones comerciales. Funciones puras, parametrizadas por empresa (rubro + esquema).
// Bonos (no computan para beneficios) y premios (sí computan: nivel de la escala, remuneración variable y/o ingreso afecto a descuentos; se definen en Configuración)
export type ItemCatalogo = { id: string; nombre: string; monto: number; descripcion?: string; activo?: boolean; meta_proyecto_id?: string; tipo?: 'bono' | 'premio'; computa_nivel?: boolean; computa_beneficios?: boolean; afecto_descuentos?: boolean }
export type Certificado = { id: string; plan: string; valor: number; plazo?: number; comision_pct?: number }   // fila de la tabla de certificados
// Escala de comisión por nivel de cumplimiento del mes (cantidad de ventas o monto facturado)
export type NivelEscala = { desde: number; asesor: number; supervisor: number; jefe: number }
export type Escala = { activa: boolean; medida: 'cantidad' | 'monto'; aplicacion: 'todo_mes' | 'marginal'; unidad: 'monto' | 'pct'; niveles: NivelEscala[] }
export type Esquema = {
  certificados?: Certificado[]; cert_parte1_pct?: number; cert_parte1_dia?: number; cert_parte1_mes?: number; cert_parte2_mes?: number; cert_parte2_dia?: number   // fondos colectivos: tabla de certificados y reparto en 2 partes
  modo?: 'tramos' | 'pago_total' | 'certificado'; rubro_nombre?: string; escala?: Escala   // modo de pago: por tramos (firma/desembolso), al pago total o por certificado
  rubro: string; base_label: string
  pct_asesor: number; pct_supervisor: number; pct_jefe: number; pct_propia_jefatura: number // % sobre el precio de venta (minuta)
  pct_firma: number; pct_desembolso: number                                                  // reparto cuando la inicial está incompleta o en canal exclusivo
  multi_inicial_completa_pct_firma: number                                                    // multiproducto con inicial completa: % a la firma (100)
  exclusivo_sin_inicial_paga: boolean                                                         // false = no se paga nada hasta regularizar la inicial
  dias_desembolso_inmediato: number; bono_desembolso_inmediato: number; bono_feria: number
  corte_dia: number; pago_dia_siguiente: number
  catalogo_bonos?: ItemCatalogo[]   // bonos disponibles para marcar al registrar una venta
  igv_pct?: number                                                                            // las comisiones se calculan sobre el valor SIN IGV (por defecto 18 %)
}
export const ESQUEMA_INMOBILIARIA: Esquema = { rubro: 'inmobiliaria', base_label: 'Precio de venta (minuta)', pct_asesor: 0.4, pct_supervisor: 0.1, pct_jefe: 0, pct_propia_jefatura: 0.5, pct_firma: 70, pct_desembolso: 30, multi_inicial_completa_pct_firma: 100, exclusivo_sin_inicial_paga: false, dias_desembolso_inmediato: 30, bono_desembolso_inmediato: 0, bono_feria: 0, corte_dia: 15, pago_dia_siguiente: 15 }
export const RUBROS: Record<string, { nombre: string; esquema: Esquema }> = {
  inmobiliaria: { nombre: 'Inmobiliaria (venta de lotes / departamentos)', esquema: ESQUEMA_INMOBILIARIA },
  seguros: { nombre: 'Seguros', esquema: { ...ESQUEMA_INMOBILIARIA, rubro: 'seguros', base_label: 'Prima / monto de venta', pct_asesor: 0, pct_supervisor: 0, pct_propia_jefatura: 0 } },
  retail: { nombre: 'Retail / comercio', esquema: { ...ESQUEMA_INMOBILIARIA, rubro: 'retail', base_label: 'Monto de venta', pct_asesor: 0, pct_supervisor: 0, pct_propia_jefatura: 0 } },
  automotriz: { nombre: 'Automotriz', esquema: { ...ESQUEMA_INMOBILIARIA, modo: 'pago_total', rubro: 'automotriz', base_label: 'Precio de venta', pct_asesor: 0, pct_supervisor: 0, pct_propia_jefatura: 0 } },
  financiero: { nombre: 'Financiero / créditos', esquema: { ...ESQUEMA_INMOBILIARIA, rubro: 'financiero', base_label: 'Monto colocado', pct_asesor: 0, pct_supervisor: 0, pct_propia_jefatura: 0 } },
  telecom: { nombre: 'Telecomunicaciones', esquema: { ...ESQUEMA_INMOBILIARIA, rubro: 'telecom', base_label: 'Valor del contrato', pct_asesor: 0, pct_supervisor: 0, pct_propia_jefatura: 0 } },
  educacion: { nombre: 'Educación', esquema: { ...ESQUEMA_INMOBILIARIA, rubro: 'educacion', base_label: 'Valor de matrícula / programa', pct_asesor: 0, pct_supervisor: 0, pct_propia_jefatura: 0 } },
  fondos_colectivos: { nombre: 'Fondos colectivos', esquema: { ...ESQUEMA_INMOBILIARIA, modo: 'certificado', rubro: 'fondos_colectivos', igv_pct: 0, base_label: 'Valor del certificado', pct_asesor: 0, pct_supervisor: 0, pct_propia_jefatura: 0 } },
  tecnologia: { nombre: 'Tecnología / software', esquema: { ...ESQUEMA_INMOBILIARIA, rubro: 'tecnologia', base_label: 'Valor del contrato', pct_asesor: 0, pct_supervisor: 0, pct_propia_jefatura: 0 } },
  consumo_masivo: { nombre: 'Consumo masivo', esquema: { ...ESQUEMA_INMOBILIARIA, rubro: 'consumo_masivo', base_label: 'Monto de venta', pct_asesor: 0, pct_supervisor: 0, pct_propia_jefatura: 0 } },
  otro: { nombre: 'Otro (definir manualmente)', esquema: { ...ESQUEMA_INMOBILIARIA, rubro: 'otro', base_label: 'Monto de venta', pct_asesor: 0, pct_supervisor: 0, pct_propia_jefatura: 0 } },
}
// Nivel alcanzado en la escala para un valor acumulado (cantidad de ventas o monto): el último nivel cuyo «desde» se alcanzó
export function nivelEscala(esc: Escala | undefined, valor: number): { indice: number; nivel: NivelEscala } | null {
  if (!esc?.activa || !esc.niveles?.length) return null
  const ord = [...esc.niveles].sort((a, b) => a.desde - b.desde); let r: { indice: number; nivel: NivelEscala } | null = null
  ord.forEach((n, i) => { if (valor >= Number(n.desde)) r = { indice: i, nivel: n } })
  return r
}
// Tarifa de una venta según la escala. ventasPersona: ventas del mes de ESA persona (id, fecha, monto). extra: premios que suman al nivel (solo medida = monto).
export function tarifaEscala(esc: Escala | undefined, ventasPersona: { id: string; fecha: string; monto: number }[], ventaId: string, extra = 0): { indice: number; nivel: NivelEscala } | null {
  if (!esc?.activa) return null
  const v = [...ventasPersona].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id.localeCompare(b.id))
  const hasta = esc.aplicacion === 'marginal' ? v.slice(0, Math.max(1, v.findIndex(x => x.id === ventaId) + 1)) : v
  const valor = esc.medida === 'cantidad' ? hasta.length : hasta.reduce((s, x) => s + Number(x.monto || 0), 0) + (esc.medida === 'monto' ? extra : 0)
  return nivelEscala(esc, valor)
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
export const metaVenta = (v: any): { firmo_minuta?: boolean; comentarios?: string; inicial_exigida_pct?: number; comision_manual?: number; comision_sup_manual?: number; comision_jefe_manual?: number } => (Array.isArray(v?.bonos_extra) ? v.bonos_extra : []).find((x: any) => x && x._meta) || {}
export function normalizarVenta<T extends any>(v: T): T { const x: any = v; if (!x) return v; const m = metaVenta(x); return { ...x, firmo_minuta: m.firmo_minuta ?? x.firmo_minuta ?? true, comentarios: m.comentarios ?? x.comentarios ?? '', inicial_exigida_pct: m.inicial_exigida_pct ?? x.inicial_exigida_pct ?? 0, comision_manual: m.comision_manual ?? x.comision_manual, comision_sup_manual: m.comision_sup_manual ?? x.comision_sup_manual, comision_jefe_manual: m.comision_jefe_manual ?? x.comision_jefe_manual, ...(Array.isArray(x.bonos_extra) ? { bonos_extra: x.bonos_extra.filter((b: any) => !b?._meta) } : {}) } }
// Estado de la inicial frente a lo que EXIGE el banco (ese % lo decide el banco: 10 %, 20 % o más). Sin % exigido se usa el check manual «inicial completa».
// Ahorro Casa: la «primera estación» es pagar el 50 % de la inicial exigida (con eso se cobra el 70 %); el 30 % restante exige la inicial COMPLETA y el desembolso.
export function estadoInicial(v: any) {
  const exigPct = Number(v?.inicial_exigida_pct) || 0, exigido = exigPct > 0 ? r2(Number(v.precio_minuta || 0) * exigPct / 100) : 0, pagado = Number(v?.inicial_monto) || 0
  const completa = exigido > 0 ? pagado >= exigido - 0.005 : !!v?.inicial_completa, primera = exigido > 0 ? pagado >= exigido * 0.5 - 0.005 : !!v?.inicial_completa
  return { exigido, pagado, completa, primera, falta: Math.max(0, r2(exigido - pagado)), faltaPrimera: Math.max(0, r2(exigido * 0.5 - pagado)) }
}
export function calcularVenta(v: Venta, personas: Record<string, Persona>, e: Esquema, proyectos: Record<string, Proyecto> = {}, todas?: Venta[]): Tramo[] {
  if (v.anulada) return []
  v = normalizarVenta(v)
  if (e.modo === 'pago_total') return calcularPagoTotal(v, personas, e, proyectos, todas || [v])
  if (e.modo === 'certificado') return calcularPagoTotal(v, personas, e, proyectos, todas || [v], true)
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
  ;(Array.isArray(v.bonos_extra) ? v.bonos_extra : []).forEach((b, i) => { if (Number(b?.monto) > 0) out.push({ llave: `${v.id}|${v.vendedor_id}|bx${i}`, venta_id: v.id, beneficiario_id: v.vendedor_id, rol: puesto, concepto: ((b as any).tipo === 'premio' ? 'Premio: ' : 'Bono: ') + (b.concepto || 'personalizado'), monto: r2(Number(b.monto)), ...pagoBase }) })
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

// ---- Modo «al pago total» (automotriz y similares): una sola comisión por venta, cuando la venta está pagada al 100 % (fecha registrada en «fecha de desembolso» = fecha del pago total).
// Monto: el manual de la venta (administración) → si no, la escala por niveles del mes → si no, el % del esquema sobre el valor sin IGV. Igual para supervisor y jefe.
const valorEscala = (n: number, unidad: string, base: number) => r2(unidad === 'pct' ? base * n / 100 : n)
function calcularPagoTotal(v: Venta, personas: Record<string, Persona>, e: Esquema, proyectos: Record<string, Proyecto>, todas: Venta[], cert = false): Tramo[] {
  const out: Tramo[] = []; const vend = personas[v.vendedor_id]; if (!vend) return out
  const puesto = vend.puesto_comercial || 'asesor', x: any = v
  const base = r2(Number(v.precio_minuta) / (1 + (Number(e.igv_pct ?? 18) || 0) / 100)), mes = String(v.fecha_minuta).substring(0, 7)
  const fecha = v.fecha_desembolso ? fechaPago(v.fecha_desembolso, e) : null, pend = 'Pendiente: la venta aún no está pagada al 100 %'
  // ventas del mes de este vendedor (para el nivel de la escala) y premios que computan para subir de nivel
  const mias = todas.filter(t => !t.anulada && t.vendedor_id === v.vendedor_id && String(t.fecha_minuta).startsWith(mes))
  const cat = e.catalogo_bonos || []
  const extra = mias.reduce((s, t) => s + (Array.isArray(t.bonos_extra) ? t.bonos_extra : []).reduce((s2: number, b: any) => s2 + ((b?.bono_id && cat.find(k => k.id === b.bono_id)?.computa_nivel) ? Number(b.monto) || 0 : 0), 0), 0)
  const tar = tarifaEscala(e.escala, mias.map(t => ({ id: t.id, fecha: String(t.fecha_minuta), monto: Number(t.precio_minuta) })), v.id, extra)
  const cf = cert ? (e.certificados || []).find(c => String(c.plan).trim() === String(v.unidad || '').trim()) : undefined
  const pctAsesor = cf && Number(cf.comision_pct) > 0 ? Number(cf.comision_pct) : e.pct_asesor
  const un = e.escala?.unidad || 'monto', manual = (n: any) => (n === undefined || n === null || n === '' || !(Number(n) >= 0)) ? null : r2(Number(n))
  const pagos: [string, string, number | null, number][] = []   // beneficiario, rol, monto, %
  const propia = puesto !== 'asesor'
  pagos.push([v.vendedor_id, puesto === 'asesor' ? 'asesor' : puesto, manual(x.comision_manual) ?? (propia ? (e.pct_propia_jefatura ? r2(base * e.pct_propia_jefatura / 100) : tar ? valorEscala(tar.nivel.asesor, un, base) : 0) : tar ? valorEscala(tar.nivel.asesor, un, base) : r2(base * pctAsesor / 100)), 0])
  const rp = v.proyecto_id && proyectos[v.proyecto_id]?.responsable_id
  const respId = (vend.supervisor_id && personas[vend.supervisor_id]) ? vend.supervisor_id : ((rp && rp !== v.vendedor_id && personas[rp]) ? rp : undefined)
  const sup = respId && respId !== v.vendedor_id ? personas[respId] : undefined
  if (sup && !propia) {
    pagos.push([sup.id, (sup.puesto_comercial === 'gerente' ? 'gerente' : sup.puesto_comercial === 'jefe' ? 'jefe de ventas' : 'supervisor') + ' responsable (sobre ventas del asesor)', manual(x.comision_sup_manual) ?? (tar ? valorEscala(tar.nivel.supervisor, un, base) : r2(base * e.pct_supervisor / 100)), 0])
    const jefeId = sup.supervisor_id
    if (jefeId && personas[jefeId]) pagos.push([jefeId, 'jefe de ventas (sobre equipo)', manual(x.comision_jefe_manual) ?? (tar ? valorEscala(tar.nivel.jefe, un, base) : r2(base * e.pct_jefe / 100)), 0])
  }
  if (cert) {   // certificado: la comisión se paga en 2 partes (p. ej. el 15 y a fin de mes); el reparto y los días son configurables
    // La comisión nace cuando la cuota de inscripción está pagada al 100 % (fecha registrada en la venta). Las dos partes se pagan en los ciclos siguientes, configurables (mes y día de cada parte).
    const ref = v.fecha_desembolso ? String(v.fecha_desembolso).substring(0, 7) : null
    const dd = (off: number, dia: number) => { const [aa, mm] = ref!.split('-').map(Number); const t = new Date(aa, mm - 1 + off, 1); const fin = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate(); return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(!dia || dia >= fin ? fin : dia)}` }
    const p1 = Math.min(100, Math.max(0, Number(e.cert_parte1_pct ?? 50))), pendC = 'Pendiente: la inscripción aún no está pagada al 100 %'
    const f1 = ref ? dd(Number(e.cert_parte1_mes ?? 1), Number(e.cert_parte1_dia ?? 15)) : null, f2 = ref ? dd(Number(e.cert_parte2_mes ?? 2), Number(e.cert_parte2_dia ?? 0)) : null
    for (const [ben, rol, monto] of pagos) if (monto) { const m1 = r2(monto * p1 / 100), nom = `Comisión certificado${cf ? ' ' + cf.plan : ''}`
      if (m1 > 0) out.push({ llave: `${v.id}|${ben}|firma`, venta_id: v.id, beneficiario_id: ben, rol, concepto: `${nom} — ${p1 < 100 ? '1.ª parte (' + p1 + ' %)' : 'pago único'}`, monto: m1, fecha_pago: f1, pendiente: f1 ? undefined : pendC, tramo: 'firma', pct: p1 })
      if (r2(monto - m1) > 0) out.push({ llave: `${v.id}|${ben}|desembolso`, venta_id: v.id, beneficiario_id: ben, rol, concepto: `${nom} — ${p1 > 0 ? '2.ª parte (' + r2(100 - p1) + ' %)' : 'pago único'}`, monto: r2(monto - m1), fecha_pago: f2, pendiente: f2 ? undefined : pendC, tramo: 'desembolso', pct: r2(100 - p1) }) }
    const pb = { fecha_pago: f1 || f2, pendiente: f1 || f2 ? undefined : pendC }
    if (Number(v.bono_extra_monto) > 0) out.push({ llave: `${v.id}|${v.vendedor_id}|b_extra`, venta_id: v.id, beneficiario_id: v.vendedor_id, rol: puesto, concepto: 'Bono extraordinario' + (v.bono_extra_concepto ? ': ' + v.bono_extra_concepto : ''), monto: r2(Number(v.bono_extra_monto)), tramo: 'bono', ...pb })
    ;(Array.isArray(v.bonos_extra) ? v.bonos_extra : []).forEach((b: any, i: number) => { if (Number(b?.monto) > 0) out.push({ llave: `${v.id}|${v.vendedor_id}|bx${i}`, venta_id: v.id, beneficiario_id: v.vendedor_id, rol: puesto, concepto: (b.tipo === 'premio' ? 'Premio: ' : 'Bono: ') + (b.concepto || 'personalizado'), monto: r2(Number(b.monto)), tramo: 'bono', ...pb }) })
    return out
  }
  for (const [ben, rol, monto] of pagos) if (monto) out.push({ llave: `${v.id}|${ben}|firma`, venta_id: v.id, beneficiario_id: ben, rol, concepto: 'Comisión por venta (al pago total)' + (tar && manual(x.comision_manual) === null ? ` — nivel ${tar.indice + 1} de la escala` : ''), monto: monto as number, fecha_pago: fecha, pendiente: fecha ? undefined : pend, tramo: 'firma', pct: 100 })
  const pagoBase = { fecha_pago: fecha, pendiente: fecha ? undefined : pend }
  if (Number(v.bono_extra_monto) > 0) out.push({ llave: `${v.id}|${v.vendedor_id}|b_extra`, venta_id: v.id, beneficiario_id: v.vendedor_id, rol: puesto, concepto: 'Bono extraordinario' + (v.bono_extra_concepto ? ': ' + v.bono_extra_concepto : ''), monto: r2(Number(v.bono_extra_monto)), tramo: 'bono', ...pagoBase })
  ;(Array.isArray(v.bonos_extra) ? v.bonos_extra : []).forEach((b: any, i: number) => { if (Number(b?.monto) > 0) out.push({ llave: `${v.id}|${v.vendedor_id}|bx${i}`, venta_id: v.id, beneficiario_id: v.vendedor_id, rol: puesto, concepto: (b.tipo === 'premio' ? 'Premio: ' : 'Bono: ') + (b.concepto || 'personalizado'), monto: r2(Number(b.monto)), tramo: 'bono', ...pagoBase }) })
  return out
}
