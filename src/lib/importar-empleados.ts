// Carga masiva de empleados desde hoja de cálculo: catálogo de campos, detección de columnas (heurística; la IA la refuerza) y normalización.
export type CampoDef = { k: string; l: string; sin: string[] }
export const CAMPOS: CampoDef[] = [
  { k: 'dni', l: 'DNI', sin: ['dni', 'documento', 'doc identidad', 'documento de identidad', 'nro documento', 'n documento', 'numero documento', 'ce', 'carnet extranjeria'] },
  { k: 'nombre_completo', l: 'Apellidos y nombres (una sola columna)', sin: ['apellidos y nombres', 'apellidos nombres', 'nombres y apellidos', 'nombre completo', 'trabajador', 'colaborador', 'empleado', 'personal', 'nombre'] },
  { k: 'nombres', l: 'Nombres', sin: ['nombres', 'nombre(s)', 'primer nombre', 'names'] },
  { k: 'apellidos', l: 'Apellidos', sin: ['apellidos', 'apellido'] },
  { k: 'apellido_paterno', l: 'Apellido paterno', sin: ['apellido paterno', 'ap paterno', 'a paterno', 'paterno'] },
  { k: 'apellido_materno', l: 'Apellido materno', sin: ['apellido materno', 'ap materno', 'a materno', 'materno'] },
  { k: 'fecha_nacimiento', l: 'Fecha de nacimiento', sin: ['fecha nacimiento', 'f nacimiento', 'nacimiento', 'fec nac', 'fecha nac', 'cumpleanos', 'birth'] },
  { k: 'sexo', l: 'Sexo', sin: ['sexo', 'genero'] },
  { k: 'estado_civil', l: 'Estado civil', sin: ['estado civil', 'ecivil'] },
  { k: 'email', l: 'Correo', sin: ['correo', 'email', 'e-mail', 'mail', 'correo electronico'] },
  { k: 'telefono', l: 'Teléfono / celular', sin: ['telefono', 'celular', 'movil', 'cel', 'fono', 'whatsapp'] },
  { k: 'direccion', l: 'Dirección', sin: ['direccion', 'domicilio', 'residencia'] },
  { k: 'distrito', l: 'Distrito', sin: ['distrito'] },
  { k: 'ciudad', l: 'Ciudad / provincia', sin: ['ciudad', 'provincia', 'departamento'] },
  { k: 'cargo', l: 'Cargo', sin: ['cargo', 'puesto', 'posicion', 'ocupacion', 'funcion'] },
  { k: 'area', l: 'Área', sin: ['area', 'departamento area', 'gerencia', 'unidad', 'centro de costo', 'proyecto'] },
  { k: 'sede', l: 'Sede', sin: ['sede', 'local', 'sucursal', 'oficina'] },
  { k: 'fecha_ingreso', l: 'Fecha de ingreso', sin: ['fecha ingreso', 'f ingreso', 'ingreso', 'fecha de ingreso', 'fec ing', 'inicio', 'fecha inicio', 'alta', 'fecha contratacion'] },
  { k: 'movilidad_monto', l: 'Movilidad mensual (S/)', sin: ['movilidad', 'movilidad mensual', 'monto movilidad', 'condiciones de trabajo', 'condicion de trabajo'] },
  { k: 'horario_ingreso', l: 'Hora de ingreso (HH:MM)', sin: ['hora de ingreso', 'hora ingreso', 'horario ingreso', 'ingreso horario', 'entrada'] },
  { k: 'horario_salida', l: 'Hora de salida (HH:MM)', sin: ['hora de salida', 'hora salida', 'horario salida', 'salida horario'] },
  { k: 'tolerancia_min', l: 'Tolerancia (min)', sin: ['tolerancia', 'tolerancia min'] },
  { k: 'refrigerio_min', l: 'Refrigerio (min)', sin: ['refrigerio', 'refrigerio min', 'almuerzo', 'break'] },
  { k: 'fecha_fin_contrato', l: 'Fin de contrato', sin: ['fin de contrato', 'fecha fin', 'vencimiento', 'vence', 'termino de contrato', 'fecha termino'] },
  { k: 'tipo_contrato', l: 'Tipo de contrato', sin: ['tipo contrato', 'contrato', 'modalidad', 'tipo de contrato'] },
  { k: 'regimen', l: 'Régimen laboral', sin: ['regimen', 'regimen laboral'] },
  { k: 'sueldo_basico', l: 'Sueldo básico', sin: ['sueldo', 'sueldo basico', 'remuneracion', 'remuneracion basica', 'basico', 'haber', 'salario', 'sueldo mensual', 'rmv'] },
  { k: 'asignacion_familiar', l: 'Asignación familiar', sin: ['asignacion familiar', 'asig familiar', 'asig fam'] },
  { k: 'num_hijos', l: 'N.º de hijos', sin: ['hijos', 'numero de hijos', 'nro hijos', 'n hijos', 'cargas familiares'] },
  { k: 'pension', l: 'Sistema de pensiones (AFP/ONP)', sin: ['pension', 'sistema de pensiones', 'sistema pension', 'sistema previsional', 'afp onp', 'regimen pensionario', 'sp'] },
  { k: 'afp', l: 'AFP (nombre)', sin: ['afp', 'nombre afp', 'administradora'] },
  { k: 'afp_comision', l: 'Tipo de comisión AFP', sin: ['comision afp', 'tipo comision', 'comision'] },
  { k: 'cuspp', l: 'CUSPP', sin: ['cuspp', 'codigo afp', 'cod afp', 'codigo unico spp'] },
  { k: 'eps', l: 'EPS', sin: ['eps', 'seguro eps', 'essalud eps'] },
  { k: 'banco', l: 'Banco (sueldo)', sin: ['banco', 'entidad financiera'] },
  { k: 'cuenta', l: 'N.º de cuenta', sin: ['cuenta', 'nro cuenta', 'numero de cuenta', 'n cuenta', 'cuenta bancaria', 'cuenta sueldo', 'cta'] },
  { k: 'cci', l: 'CCI', sin: ['cci', 'cuenta interbancaria', 'cuenta cci'] },
  { k: 'banco_cts', l: 'Banco CTS', sin: ['banco cts'] },
  { k: 'cuenta_cts', l: 'Cuenta CTS', sin: ['cuenta cts', 'nro cuenta cts'] },
  { k: 'contacto_emergencia', l: 'Contacto de emergencia', sin: ['contacto de emergencia', 'contacto emergencia', 'emergencia'] },
  { k: 'telefono_emergencia', l: 'Teléfono de emergencia', sin: ['telefono emergencia', 'telefono de emergencia', 'cel emergencia'] },
  { k: 'puesto_comercial', l: 'Puesto comercial (asesor/supervisor/jefe)', sin: ['puesto comercial', 'nivel comercial', 'rol comercial', 'categoria comercial'] },
]
export const CLAVES = CAMPOS.map(c => c.k)
const sinTilde = (s: any) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9()\- ]+/g, ' ').replace(/\s+/g, ' ').trim()

// ── valores ──
export function aFecha(v: any): string | null {
  if (v === null || v === undefined || v === '') return null
  if (v instanceof Date && !isNaN(v.getTime())) return v.getFullYear() + '-' + String(v.getMonth() + 1).padStart(2, '0') + '-' + String(v.getDate()).padStart(2, '0')
  if (typeof v === 'number' && v > 20000 && v < 80000) { const d = new Date(Math.round((v - 25569) * 86400000)); return d.toISOString().substring(0, 10) } // serie de Excel
  const s = String(v).trim(); if (!s) return null
  let m = s.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/); if (m) return ok(+m[1], +m[2], +m[3])
  m = s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})/); if (m) { let y = +m[3]; if (y < 100) y += y > 40 ? 1900 : 2000; return +m[1] > 12 ? ok(y, +m[2], +m[1]) : +m[2] > 12 ? ok(y, +m[1], +m[2]) : ok(y, +m[2], +m[1]) } // dd/mm/aaaa (Perú)
  const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'set', 'oct', 'nov', 'dic']
  m = sinTilde(s).replace(/[-\/.]/g, ' ').match(/^(\d{1,2}) (?:de )?([a-z]{3})[a-z]* (?:de |del )?(\d{2,4})$/); if (m) { const mm = m[2] === 'set' ? 9 : meses.indexOf(m[2]) + 1; if (mm > 0) { let y = +m[3]; if (y < 100) y += 2000; return ok(y, mm, +m[1]) } }
  return null
}
const ok = (y: number, mo: number, d: number) => (mo >= 1 && mo <= 12 && d >= 1 && d <= 31 && y > 1900 && y < 2100) ? y + '-' + String(mo).padStart(2, '0') + '-' + String(d).padStart(2, '0') : null
export function aNumero(v: any): number | null {
  if (typeof v === 'number') return isFinite(v) ? v : null
  let s = String(v ?? '').replace(/[sS]\/\.?|\$|usd|pen|soles/gi, '').replace(/\s/g, ''); if (!s) return null
  if (/,\d{1,2}$/.test(s) && /\./.test(s)) s = s.replace(/\./g, '').replace(',', '.')   // 1.500,50
  else if (/^\d+,\d{1,2}$/.test(s)) s = s.replace(',', '.')                           // 1500,50
  else s = s.replace(/,/g, '')                                                          // 1,500.50
  const n = Number(s); return isFinite(n) ? n : null
}
const aBool = (v: any) => /^(si|sí|s|x|1|true|verdadero|yes|y|tiene)$/i.test(String(v ?? '').trim())
const dniLimpio = (v: any) => String(v ?? '').replace(/\D/g, '')

// ── heurística de columnas ──
export function mapaHeuristico(headers: string[], filas: any[][]): Record<string, string | null> {
  const usado = new Set<string>(); const out: Record<string, string | null> = {}
  const cand = headers.map((h, i) => ({ h, i, n: sinTilde(h) }))
  const colVals = (i: number) => filas.slice(0, 30).map(f => f[i]).filter(v => v !== null && v !== undefined && String(v).trim() !== '')
  // 1) por nombre de columna
  for (const c of cand) {
    let best: string | null = null, bestLen = 0
    for (const f of CAMPOS) for (const s of [sinTilde(f.l), ...f.sin]) { const ss = sinTilde(s); if (c.n === ss && 100 + ss.length > bestLen) { best = f.k; bestLen = 100 + ss.length } else if (ss.length >= 4 && c.n.includes(ss) && ss.length > bestLen) { best = f.k; bestLen = ss.length } }
    if (best && !usado.has(best)) { out[c.h + '#' + c.i] = best; usado.add(best) } else out[c.h + '#' + c.i] = null
  }
  // 2) por el contenido (columnas sin nombre claro)
  for (const c of cand) {
    const key = c.h + '#' + c.i; if (out[key]) continue
    const v = colVals(c.i); if (v.length < 2) continue
    const frac = (fn: (x: any) => boolean) => v.filter(fn).length / v.length
    const prueba: [string, () => boolean][] = [
      ['dni', () => frac(x => /^\d{8}$/.test(dniLimpio(x))) > 0.8],
      ['email', () => frac(x => /^\S+@\S+\.\S+$/.test(String(x))) > 0.8],
      ['telefono', () => frac(x => /^9\d{8}$/.test(dniLimpio(x))) > 0.8],
      ['cci', () => frac(x => /^\d{20}$/.test(dniLimpio(x))) > 0.8],
      ['cuspp', () => frac(x => /^\d{6}[A-Z]{5}\d$|^\d{5,7}[A-Za-z]{4,6}\d?$/.test(String(x).replace(/\s/g, ''))) > 0.8],
      ['sexo', () => frac(x => /^(m|f|masculino|femenino|hombre|mujer)$/i.test(String(x).trim())) > 0.8],
      ['fecha_ingreso', () => frac(x => aFecha(x) !== null) > 0.8],
    ]
    for (const [k, t] of prueba) if (!usado.has(k) && t()) { out[key] = k; usado.add(k); break }
  }
  return out
}

// ── normalización de una fila ──
const PENS = (s: string) => { const t = sinTilde(s); if (!t || /^(no aplica|ninguno|n a|-)$/.test(t)) return null; if (/onp|snp|nacional/.test(t)) return { pension: 'ONP' as const }; const afps: [RegExp, string][] = [[/integra/, 'AFP Integra'], [/prima/, 'Prima AFP'], [/profuturo/, 'Profuturo AFP'], [/habitat/, 'AFP Habitat']]; for (const [r, n] of afps) if (r.test(t)) return { pension: 'AFP' as const, afp: n }; if (/afp/.test(t)) return { pension: 'AFP' as const }; return null }
export function normalizarFila(raw: Record<string, any>): { fila: any; errores: string[]; avisos: string[] } {
  const e: string[] = [], av: string[] = []; const f: any = {}
  const t = (k: string) => { const v = raw[k]; return v === null || v === undefined ? '' : String(v).trim() }
  // nombre
  let nombres = t('nombres'), apellidos = t('apellidos')
  const ap = [t('apellido_paterno'), t('apellido_materno')].filter(Boolean).join(' '); if (ap && !apellidos) apellidos = ap
  const nc = t('nombre_completo')
  if (nc && (!nombres || !apellidos)) {
    if (nc.includes(',')) { const [a, n] = nc.split(','); apellidos = apellidos || a.trim(); nombres = nombres || (n || '').trim() }
    else { const p = nc.split(/\s+/); if (p.length >= 3) { apellidos = apellidos || p.slice(0, 2).join(' '); nombres = nombres || p.slice(2).join(' '); av.push('Nombre en una sola columna: se asumió "Apellido paterno, materno, nombres"') } else if (p.length === 2) { apellidos = apellidos || p[0]; nombres = nombres || p[1]; av.push('Nombre en una sola columna: se asumió "Apellido Nombre"') } else nombres = nombres || nc }
  }
  f.nombres = nombres; f.apellidos = apellidos || '-'
  if (!nombres) e.push('Falta el nombre')
  // DNI
  const dni = dniLimpio(raw.dni); if (dni) { f.dni = dni.length === 7 ? dni.padStart(8, '0') : dni; if (dni.length === 7) av.push('DNI de 7 dígitos: se completó con un 0'); else if (dni.length !== 8 && dni.length !== 9 && dni.length !== 12) e.push('DNI inválido (' + dni + ')') } else e.push('Falta el DNI')
  // fechas
  const fi = aFecha(raw.fecha_ingreso); if (fi) f.fecha_ingreso = fi; else { f.fecha_ingreso = new Date().toISOString().substring(0, 10); av.push(raw.fecha_ingreso ? 'Fecha de ingreso ilegible: se usó hoy' : 'Sin fecha de ingreso: se usó hoy') }
  for (const k of ['fecha_nacimiento', 'fecha_fin_contrato']) { if (raw[k] !== undefined && String(raw[k]).trim() !== '') { const d = aFecha(raw[k]); if (d) f[k] = d; else av.push('Fecha ilegible en ' + k) } }
  // texto simple
  for (const k of ['email', 'telefono', 'direccion', 'distrito', 'ciudad', 'cargo', 'area', 'sede', 'banco', 'cuenta', 'cci', 'banco_cts', 'cuenta_cts', 'contacto_emergencia', 'telefono_emergencia']) { const v = t(k); if (v) f[k] = k === 'cuenta' || k === 'cci' || k === 'cuenta_cts' || k === 'telefono' || k === 'telefono_emergencia' ? v.replace(/\s|-/g, '') : v }
  if (f.email && !/^\S+@\S+\.\S+$/.test(f.email)) { av.push('Correo inválido: se omitió'); delete f.email }
  const sx = sinTilde(t('sexo')); if (sx) f.sexo = /^(m|masculino|hombre|varon)$/.test(sx) ? 'Masculino' : /^(f|femenino|mujer)$/.test(sx) ? 'Femenino' : undefined
  const ec = sinTilde(t('estado_civil')); if (ec) f.estado_civil = /solter/.test(ec) ? 'Soltero(a)' : /casad/.test(ec) ? 'Casado(a)' : /convivi/.test(ec) ? 'Conviviente' : /divorc/.test(ec) ? 'Divorciado(a)' : /viud/.test(ec) ? 'Viudo(a)' : undefined
  // contrato / régimen
  const tc = sinTilde(t('tipo_contrato')); f.tipo_contrato = /indetermin|estable|planilla|permanente/.test(tc) ? 'indeterminado' : /parcial|part/.test(tc) ? 'tiempo_parcial' : /practic|pre ?prof|convenio/.test(tc) ? 'practicas' : tc ? 'plazo_fijo' : (f.fecha_fin_contrato ? 'plazo_fijo' : 'indeterminado')
  const rg = sinTilde(t('regimen')); f.regimen = /micro/.test(rg) ? 'micro' : /peque/.test(rg) ? 'pequena' : 'general'
  // dinero y números
  const sb = aNumero(raw.sueldo_basico); if (sb === null || sb <= 0) av.push('Sin sueldo básico (quedó en 0: complételo antes de generar planilla)'); f.sueldo_basico = sb && sb > 0 ? sb : 0
  const nh = aNumero(raw.num_hijos); f.num_hijos = nh && nh > 0 ? Math.round(nh) : 0
  f.asignacion_familiar = raw.asignacion_familiar !== undefined && String(raw.asignacion_familiar).trim() !== '' ? aBool(raw.asignacion_familiar) || (aNumero(raw.asignacion_familiar) || 0) > 0 : f.num_hijos > 0
  f.eps = aBool(raw.eps)
  // pensión
  const p1 = PENS(t('pension')) || PENS(t('afp'))
  if (p1) { f.pension = p1.pension; if ((p1 as any).afp) f.afp = (p1 as any).afp } else { f.pension = t('pension') || t('afp') ? 'ONP' : 'ONP'; if (!t('pension') && !t('afp')) av.push('Sin sistema de pensiones: se asumió ONP') }
  if (f.pension === 'AFP' && !f.afp) av.push('AFP sin nombre reconocible: elíjala en la ficha')
  const ac = sinTilde(t('afp_comision')); f.afp_comision = /mixt/.test(ac) ? 'mixta' : 'flujo'
  const cu = t('cuspp').replace(/\s/g, '').toUpperCase(); if (cu) f.cuspp = cu
  // puesto comercial
  for (const k of ['horario_ingreso', 'horario_salida']) { const v = String(raw[k] ?? '').trim(); if (v) { const m = /^(\d{1,2})[:.h](\d{2})/.exec(v) || (/^0?\.\d+$/.test(v) ? null : null); let hh = -1, mm = 0; if (m) { hh = +m[1]; mm = +m[2] } else if (!isNaN(Number(v)) && Number(v) >= 0 && Number(v) < 1) { const tm = Math.round(Number(v) * 1440); hh = Math.floor(tm / 60); mm = tm % 60 } if (hh >= 0 && hh < 24 && mm < 60) f[k] = String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0'); else av.push('Hora ilegible en ' + k) } }
  { const mv = String(raw.movilidad_monto ?? '').trim(); if (mv) { const n = Number(mv.replace(/[^0-9.,-]/g, '').replace(',', '.')); if (isFinite(n) && n > 0) { f.movilidad_aplica = true; f.movilidad_monto = Math.round(n * 100) / 100 } else if (/^(no|0|-|n\/a)$/i.test(mv)) f.movilidad_aplica = false; else av.push('Movilidad ilegible') } }
  for (const k of ['tolerancia_min', 'refrigerio_min']) { const v = String(raw[k] ?? '').trim(); if (v) { const n = Math.round(Number(v)); if (isFinite(n) && n >= 0 && n <= 240) f[k] = n; else av.push('Valor inválido en ' + k) } }
  const pc = sinTilde(t('puesto_comercial') || ''); if (pc) f.puesto_comercial = /gerente/.test(pc) ? 'gerente' : /jefe/.test(pc) ? 'jefe' : /supervis/.test(pc) ? 'supervisor' : /asesor|vendedor|ejecutiv|comercial/.test(pc) ? 'asesor' : undefined
  else { const cg = sinTilde(f.cargo || ''); if (/gerente (comercial|de ventas)/.test(cg)) f.puesto_comercial = 'gerente'; else if (/jefe de ventas/.test(cg)) f.puesto_comercial = 'jefe'; else if (/supervisor de ventas|supervisor comercial/.test(cg)) f.puesto_comercial = 'supervisor'; else if (/asesor (comercial|de ventas|inmobiliario)|vendedor/.test(cg)) f.puesto_comercial = 'asesor' }
  Object.keys(f).forEach(k => f[k] === undefined && delete f[k])
  return { fila: f, errores: e, avisos: av }
}
