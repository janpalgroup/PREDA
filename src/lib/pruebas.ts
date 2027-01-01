import { camposDe, FICHAS } from './fichas'
// Catalogo de formularios y pruebas. Reactivos escritos para PREDA (no copiados de pruebas comerciales).
// Las claves de respuesta viven solo en el servidor: al candidato se le envia la version "publica" (sin claves).
export type Item = { q: string; o?: string[]; correcta?: number; dim?: string; inv?: boolean; desir?: boolean; exp?: string }
export type Prueba = { id: string; titulo: string; tipo: 'likert' | 'mcq' | 'abierta' | 'ficha'; tiempo: number; instr: string; items: Item[]; ia?: boolean }
export type CatItem = { id: string; titulo: string; desc: string; tiempo: number; ia: boolean; grupo: string }

export const CATALOGO: CatItem[] = [
  { id: 'ficha', titulo: 'Ficha de datos personales', desc: 'Datos personales, contacto, estudios, experiencia, referencias, expectativas y declaración jurada.', tiempo: 10, ia: false, grupo: 'Formulario' },
  { id: 'ficha_ingreso', titulo: 'Ficha de ingreso: datos personales y familiares', desc: 'Para el candidato elegido: datos para T-Registro/PLAME, EsSalud (derechohabientes), asignación familiar, sistema pensionario y cuenta de pago.', tiempo: 15, ia: false, grupo: 'Formulario' },
  { id: 'personalidad', titulo: 'Personalidad laboral (Big Five)', desc: '50 afirmaciones: responsabilidad, apertura, extraversión, amabilidad y estabilidad emocional, con indicadores de validez e interpretación.', tiempo: 12, ia: false, grupo: 'Psicotécnico' },
  { id: 'competencias', titulo: 'Competencias laborales', desc: '24 afirmaciones: orientación al logro, trabajo en equipo, servicio al cliente, comunicación, planificación y resolución de problemas.', tiempo: 8, ia: false, grupo: 'Psicotécnico' },
  { id: 'integridad', titulo: 'Integridad y ética laboral', desc: '15 afirmaciones sobre honestidad, normas y confidencialidad (incluye control de deseabilidad social).', tiempo: 6, ia: false, grupo: 'Psicotécnico' },
  { id: 'num', titulo: 'Razonamiento numérico', desc: '12 problemas (porcentajes, regla de tres, series, promedios). Generados con respuesta calculada.', tiempo: 15, ia: false, grupo: 'Psicotécnico' },
  { id: 'logico', titulo: 'Razonamiento lógico', desc: '10 reactivos: series numéricas y de letras, orden y deducción.', tiempo: 12, ia: false, grupo: 'Psicotécnico' },
  { id: 'verbal', titulo: 'Razonamiento verbal', desc: '10 reactivos: sinónimos, antónimos, analogías y comprensión de términos.', tiempo: 8, ia: false, grupo: 'Psicotécnico' },
  { id: 'atencion', titulo: 'Atención al detalle y precisión', desc: '20 comparaciones de códigos, cifras y nombres: iguales o diferentes. Mide exactitud y concentración.', tiempo: 5, ia: false, grupo: 'Psicotécnico' },
  { id: 'lectura', titulo: 'Comprensión lectora', desc: '2 lecturas breves con 3 preguntas cada una (idea principal, inferencia y detalle).', tiempo: 10, ia: false, grupo: 'Psicotécnico' },
  { id: 'sst', titulo: 'Seguridad y salud en el trabajo (Ley 29783)', desc: '10 preguntas de conocimientos básicos: peligros, IPERC, jerarquía de controles, EPP, comités y emergencias.', tiempo: 8, ia: false, grupo: 'Conocimientos' },
  { id: 'ofimatica', titulo: 'Ofimática (Excel y Word)', desc: '10 preguntas prácticas: fórmulas, funciones, tablas dinámicas, combinar correspondencia y estilos.', tiempo: 10, ia: false, grupo: 'Conocimientos' },
  { id: 'situacional', titulo: 'Juicio situacional del cargo (IA)', desc: 'Casos de trabajo reales del cargo con 4 opciones; la IA los redacta según las responsabilidades.', tiempo: 15, ia: true, grupo: 'Específica del cargo' },
  { id: 'tecnica', titulo: 'Conocimientos técnicos del cargo (IA)', desc: 'Preguntas de alternativa múltiple sobre las funciones del puesto, redactadas por la IA.', tiempo: 20, ia: true, grupo: 'Específica del cargo' },
  { id: 'caso', titulo: 'Caso práctico abierto (IA)', desc: 'Dos casos de respuesta escrita; la IA ayuda a evaluarlos con criterios del cargo.', tiempo: 25, ia: true, grupo: 'Específica del cargo' },
]

// ---------- Fichas (ver lib/fichas.ts) ----------
export type { Campo } from './fichas'
export const FICHA = FICHAS.ficha
export const FICHA_CAMPOS = camposDe('ficha')

// ---------- Utilidades ----------
function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
function ri(r: () => number, a: number, b: number) { return a + Math.floor(r() * (b - a + 1)) }
function pick<T>(r: () => number, arr: T[]): T { return arr[Math.floor(r() * arr.length)] }
function shuffle<T>(r: () => number, arr: T[]): T[] { const x = arr.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = x[i]; x[i] = x[j]; x[j] = t } return x }
// Arma un reactivo con la respuesta correcta + distractores distintos, y baraja las opciones.
function mcq(r: () => number, q: string, correcta: string, distract: string[], exp?: string): Item {
  const uniq: string[] = []
  for (const d of distract) if (d !== correcta && uniq.indexOf(d) < 0) uniq.push(d)
  const op = shuffle(r, [correcta].concat(uniq.slice(0, 3)))
  return { q, o: op, correcta: op.indexOf(correcta), exp }
}
const n2 = (x: number) => String(Math.round(x * 100) / 100)
function numDistract(r: () => number, ans: number, fmt: (x: number) => string = n2): string[] {
  const set: number[] = []
  const cand = [ans + 1, ans - 1, ans + 2, ans - 2, ans * 2, Math.round(ans / 2), ans + 10, ans - 10, ans + 5, ans - 5, Math.round(ans * 1.1), Math.round(ans * 0.9)]
  for (const c of shuffle(r, cand)) { if (c !== ans && c > 0 && set.indexOf(c) < 0) set.push(c); if (set.length >= 5) break }
  return set.map(fmt)
}

// ---------- Banco: personalidad ----------
const P: [string, string, boolean][] = [
  ['resp', 'Cumplo mis plazos aun cuando nadie me supervisa.', false], ['resp', 'Antes de empezar una tarea reviso que tengo todo lo necesario.', false], ['resp', 'Suelo dejar tareas a medias.', true], ['resp', 'Mantengo mi espacio de trabajo ordenado.', false], ['resp', 'A veces llego tarde a mis compromisos.', true],
  ['aper', 'Disfruto aprender cosas nuevas aunque no las necesite.', false], ['aper', 'Me gusta probar formas distintas de hacer mi trabajo.', false], ['aper', 'Prefiero rutinas que no cambien nunca.', true], ['aper', 'Me interesan temas ajenos a mi área.', false], ['aper', 'Me incomodan las ideas poco convencionales.', true],
  ['extr', 'Me resulta fácil iniciar conversaciones con desconocidos.', false], ['extr', 'Me siento cómodo hablando frente a un grupo.', false], ['extr', 'Prefiero trabajar solo la mayor parte del tiempo.', true], ['extr', 'Tomo la iniciativa en las reuniones.', false], ['extr', 'En eventos sociales suelo quedarme en silencio.', true],
  ['amab', 'Me intereso por cómo se sienten mis compañeros.', false], ['amab', 'Estoy dispuesto a ceder para llegar a un acuerdo.', false], ['amab', 'Cuando alguien se equivoca me cuesta disimular mi molestia.', true], ['amab', 'Ayudo a otros aunque no me lo pidan.', false], ['amab', 'Desconfío de las intenciones de la gente.', true],
  ['esta', 'Mantengo la calma bajo presión.', false], ['esta', 'Me recupero rápido de un contratiempo.', false], ['esta', 'Me preocupo en exceso por cosas pequeñas.', true], ['esta', 'Las críticas me afectan durante varios días.', true], ['esta', 'Rara vez me siento abrumado por mi carga de trabajo.', false],
]
export const DIM_NOMBRES: Record<string, string> = { resp: 'Responsabilidad', aper: 'Apertura al cambio', extr: 'Extraversión', amab: 'Amabilidad', esta: 'Estabilidad emocional', int: 'Integridad' }
const INTEG: [string, boolean, boolean][] = [
  ['Está bien llevarse útiles de la oficina si son de poco valor.', true, false], ['Informaría a mi jefe si descubro un error mío que nadie notó.', false, false],
  ['Si un compañero incumple las normas de seguridad, se lo haría saber.', false, false], ['A veces es aceptable exagerar las horas trabajadas en un reporte.', true, false],
  ['Cumplo las reglas aunque considere que no tienen sentido.', false, false], ['Si me dieran un vuelto de más por error, lo devolvería.', false, false],
  ['Faltar al trabajo con una excusa falsa es algo común y no es grave.', true, false], ['Guardo reserva de la información confidencial de mi empleador.', false, false],
  ['Aceptaría un regalo de un proveedor a cambio de una preferencia.', true, false], ['Asumo la responsabilidad cuando algo sale mal en mi área.', false, false],
  ['Nunca he dicho una mentira, ni siquiera pequeña.', false, true], ['Jamás he sentido molestia hacia un compañero de trabajo.', false, true], ['Siempre hago lo correcto, sin excepción.', false, true],
  ['Copiar la idea de un colega sin mencionarlo es válido si nadie lo nota.', true, false], ['Prefiero perder una venta antes que engañar a un cliente.', false, false],
]

// Ampliación Big Five (5 afirmaciones más por dimensión)
P.push(
  ['resp', 'Planifico mi semana antes de comenzarla.', false], ['resp', 'Reviso dos veces mi trabajo antes de entregarlo.', false], ['resp', 'Se me olvidan con frecuencia los compromisos que asumo.', true], ['resp', 'Cuando prometo algo, hago lo posible por cumplirlo.', false], ['resp', 'Dejo para el último momento las tareas importantes.', true],
  ['aper', 'Me adapto con facilidad cuando cambian las prioridades.', false], ['aper', 'Me entusiasma proponer ideas nuevas en mi equipo.', false], ['aper', 'Desconfío de los métodos que no he usado antes.', true], ['aper', 'Me gusta aprender de personas con puntos de vista distintos al mío.', false], ['aper', 'Me incomoda que cambien mis funciones de un momento a otro.', true],
  ['extr', 'Me energiza trabajar en equipo con mucha gente.', false], ['extr', 'Me cuesta expresar mis ideas cuando hay desconocidos.', true], ['extr', 'Me resulta fácil hacer nuevos contactos en eventos.', false], ['extr', 'Prefiero que otros hablen por mí en las reuniones.', true], ['extr', 'Disfruto persuadir a otros para que acepten una propuesta.', false],
  ['amab', 'Escucho con atención aunque no esté de acuerdo.', false], ['amab', 'Prefiero ganar una discusión antes que mantener la buena relación.', true], ['amab', 'Reconozco el mérito de otros en público.', false], ['amab', 'Desconfío de las intenciones de mis compañeros.', true], ['amab', 'Trato de entender el punto de vista de quien me contradice.', false],
  ['esta', 'Duermo tranquilo aun cuando tengo pendientes importantes.', false], ['esta', 'Me altero con facilidad ante imprevistos.', true], ['esta', 'Mantengo el control cuando un cliente me reclama con enojo.', false], ['esta', 'Me cuesta dejar de pensar en los errores que cometí.', true], ['esta', 'Enfrento los problemas sin sentirme abrumado.', false],
)
Object.assign(DIM_NOMBRES, { logro: 'Orientación al logro', equipo: 'Trabajo en equipo', cliente: 'Servicio al cliente', comun: 'Comunicación', plan: 'Planificación y organización', solu: 'Resolución de problemas' })
const COMP: [string, string, boolean][] = [
  ['logro', 'Me fijo metas más altas que las que me piden.', false], ['logro', 'Si no alcanzo un objetivo, busco otra forma hasta lograrlo.', false], ['logro', 'Me conformo con cumplir lo mínimo exigido.', true], ['logro', 'Reviso mis resultados para ver cómo mejorar.', false],
  ['equipo', 'Comparto información con mis compañeros aunque no me la pidan.', false], ['equipo', 'Prefiero que cada quien resuelva lo suyo sin ayudarnos.', true], ['equipo', 'Pongo el resultado del equipo por encima de mi lucimiento personal.', false], ['equipo', 'Ayudo a un compañero nuevo aunque tenga mucha carga.', false],
  ['cliente', 'Me anticipo a lo que el cliente podría necesitar.', false], ['cliente', 'Si un cliente se queja, lo escucho completo antes de responder.', false], ['cliente', 'Los reclamos de clientes son una pérdida de tiempo.', true], ['cliente', 'Hago seguimiento para confirmar que el cliente quedó satisfecho.', false],
  ['comun', 'Explico las cosas de forma que otros las entiendan a la primera.', false], ['comun', 'Confirmo que me entendieron cuando doy una instrucción.', false], ['comun', 'Evito decir lo que pienso para no tener problemas.', true], ['comun', 'Redacto mis correos de forma clara y breve.', false],
  ['plan', 'Priorizo mis tareas según urgencia e importancia.', false], ['plan', 'Trabajo mejor sin una agenda definida.', true], ['plan', 'Calculo cuánto tiempo necesito antes de comprometer una fecha.', false], ['plan', 'Llevo un registro de mis pendientes.', false],
  ['solu', 'Cuando surge un problema busco la causa, no solo el síntoma.', false], ['solu', 'Evalúo varias alternativas antes de decidir.', false], ['solu', 'Prefiero que otro resuelva los problemas difíciles.', true], ['solu', 'Aprendo de los errores para que no se repitan.', false],
]
const LIK = ['Totalmente en desacuerdo', 'En desacuerdo', 'Neutral', 'De acuerdo', 'Totalmente de acuerdo']

// ---------- Generadores ----------
function genNum(seed: number): Item[] {
  const r = rng(seed); const out: Item[] = []
  { const p = pick(r, [10, 15, 20, 25, 30, 40, 60]); const N = 20 * ri(r, 5, 40); const a = p * N / 100; out.push(mcq(r, '¿Cuánto es el ' + p + '% de ' + N + '?', String(a), numDistract(r, a), p + '% de ' + N + ' = ' + a)) }
  { const u = ri(r, 3, 12); const a = ri(r, 3, 9); const b = a + ri(r, 2, 8); out.push(mcq(r, a + ' cuadernos cuestan S/ ' + (a * u) + '. ¿Cuánto cuestan ' + b + ' cuadernos iguales?', 'S/ ' + (b * u), numDistract(r, b * u).map(x => 'S/ ' + x), 'Precio unitario S/ ' + u)) }
  { const s = ri(r, 2, 9); const a0 = ri(r, 1, 20); const ans = a0 + 5 * s; out.push(mcq(r, 'Complete la serie: ' + [0, 1, 2, 3, 4].map(i => a0 + i * s).join(', ') + ', ...', String(ans), numDistract(r, ans), 'Aumenta de ' + s + ' en ' + s)) }
  { const f = pick(r, [2, 3]); const a0 = ri(r, 1, 4); const sq = [0, 1, 2, 3, 4].map(i => a0 * Math.pow(f, i)); const ans = a0 * Math.pow(f, 5); out.push(mcq(r, 'Complete la serie: ' + sq.join(', ') + ', ...', String(ans), numDistract(r, ans), 'Cada término se multiplica por ' + f)) }
  { const m = ri(r, 10, 40); const d1 = ri(r, 2, 9); const d2 = ri(r, 1, 9); const arr = [m - d1, m + d1, m - d2, m + d2]; out.push(mcq(r, 'Cuatro ventas diarias fueron ' + shuffle(r, arr).join(', ') + '. ¿Cuál es el promedio?', String(m), numDistract(r, m), 'La suma es ' + 4 * m)) }
  { const P0 = 20 * ri(r, 5, 25); const d = pick(r, [10, 20, 25, 30, 40]); const ans = P0 * (100 - d) / 100; out.push(mcq(r, 'Un artículo cuesta S/ ' + P0 + ' y tiene ' + d + '% de descuento. ¿Cuál es el precio final?', 'S/ ' + n2(ans), numDistract(r, ans).map(x => 'S/ ' + x), 'Precio final = ' + P0 + ' × ' + (100 - d) + '%')) }
  { const v = pick(r, [40, 50, 60, 80]); const t = ri(r, 2, 6); out.push(mcq(r, 'Un vehículo viaja a ' + v + ' km/h durante ' + t + ' horas. ¿Qué distancia recorre?', v * t + ' km', numDistract(r, v * t).map(x => x + ' km'), 'Distancia = velocidad × tiempo')) }
  { const S = 100 * ri(r, 12, 40); const p = pick(r, [5, 10, 15, 20, 25]); const ans = S * (100 + p) / 100; out.push(mcq(r, 'Un sueldo de S/ ' + S + ' aumenta ' + p + '%. ¿Cuál es el nuevo sueldo?', 'S/ ' + n2(ans), numDistract(r, ans).map(x => 'S/ ' + x), S + ' × ' + (100 + p) + '%')) }
  { const den = pick(r, [3, 4, 5, 6, 8]); const num = ri(r, 1, den - 1); const N = den * ri(r, 4, 15); const ans = N / den * num; out.push(mcq(r, '¿Cuánto es ' + num + '/' + den + ' de ' + N + '?', String(ans), numDistract(r, ans), N + ' ÷ ' + den + ' × ' + num)) }
  { const x = ri(r, 1, 4), y = ri(r, 2, 6); const k = ri(r, 3, 9); const S = (x + y) * k * 10; const ans = Math.max(x, y) * k * 10; out.push(mcq(r, 'Se reparten S/ ' + S + ' en la razón ' + x + ' : ' + y + '. ¿Cuánto recibe la parte mayor?', 'S/ ' + ans, numDistract(r, ans).map(v => 'S/ ' + v), 'Cada parte vale S/ ' + k * 10)) }
  { const a0 = ri(r, 2, 9); const st = ri(r, 2, 5); const arr: number[] = []; let u = a0, w = 50; for (let i = 0; i < 3; i++) { arr.push(u); arr.push(w); u += st; w -= st } const ans = u; out.push(mcq(r, 'Complete la serie alternada: ' + arr.join(', ') + ', ...', String(ans), numDistract(r, ans), 'Hay dos series intercaladas; la que sube de ' + st + ' en ' + st + ' continúa con ' + ans)) }
  { const x = ri(r, 3, 15), a = ri(r, 2, 6), b = ri(r, 1, 20); out.push(mcq(r, 'Si ' + a + 'x + ' + b + ' = ' + (a * x + b) + ', ¿cuánto vale x?', String(x), numDistract(r, x), 'x = (' + (a * x + b) + ' − ' + b + ') ÷ ' + a)) }
  return out
}
function genLogico(seed: number): Item[] {
  const r = rng(seed + 7); const out: Item[] = []
  { const a0 = ri(r, 2, 5); const arr = [0, 1, 2, 3, 4].map(i => (a0 + i) * (a0 + i)); const ans = (a0 + 5) * (a0 + 5); out.push(mcq(r, 'Complete la serie: ' + arr.join(', ') + ', ...', String(ans), numDistract(r, ans), 'Son cuadrados consecutivos')) }
  { const d0 = ri(r, 1, 3); const a0 = ri(r, 1, 6); const arr = [a0]; let d = d0; for (let i = 0; i < 4; i++) { arr.push(arr[arr.length - 1] + d); d++ } const ans = arr[arr.length - 1] + d; out.push(mcq(r, 'Complete la serie: ' + arr.join(', ') + ', ...', String(ans), numDistract(r, ans), 'La diferencia aumenta de 1 en 1')) }
  { const x = ri(r, 1, 6), y = ri(r, 1, 6); const arr = [x, y]; for (let i = 0; i < 4; i++) arr.push(arr[arr.length - 1] + arr[arr.length - 2]); const ans = arr[arr.length - 1] + arr[arr.length - 2]; out.push(mcq(r, 'Complete la serie: ' + arr.join(', ') + ', ...', String(ans), numDistract(r, ans), 'Cada término es la suma de los dos anteriores')) }
  const AB = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
  for (let k = 0; k < 2; k++) { const st = ri(r, 2, 3); const s0 = ri(r, 0, 6); const arr = [0, 1, 2, 3, 4].map(i => AB[s0 + i * st]); const ans = AB[s0 + 5 * st]; const ds = [AB[s0 + 5 * st + 1], AB[s0 + 5 * st - 1], AB[s0 + 4 * st + 1], AB[s0 + 6 * st]]; out.push(mcq(r, 'Complete la serie de letras: ' + arr.join(', ') + ', ...', ans, ds.filter(Boolean), 'Se avanza ' + st + ' letras cada vez')) }
  { const a0 = ri(r, 3, 8); const arr = [a0, a0 * 2, a0 * 2 + 3, (a0 * 2 + 3) * 2, (a0 * 2 + 3) * 2 + 3]; const ans = arr[4] * 2; out.push(mcq(r, 'Complete la serie: ' + arr.join(', ') + ', ...', String(ans), numDistract(r, ans), 'Se alterna × 2 y + 3')) }
  out.push(mcq(r, 'Si todos los A son B y todos los B son C, entonces:', 'Todos los A son C', ['Todos los C son A', 'Ningún A es C', 'Algunos C no son B'], 'Transitividad'))
  out.push(mcq(r, 'Ana es mayor que Beto y Beto es mayor que Carla. ¿Quién es el menor de los tres?', 'Carla', ['Ana', 'Beto', 'No se puede saber'], 'Ana > Beto > Carla'))
  out.push(mcq(r, 'María tiene el doble de la edad de Luis. Si Luis tiene 12 años, ¿cuál es la suma de sus edades?', '36', ['24', '30', '48'], '12 + 24'))
  out.push(mcq(r, 'Hoy es martes. ¿Qué día de la semana será dentro de 10 días?', 'Viernes', ['Jueves', 'Sábado', 'Miércoles'], '10 = 7 + 3; martes + 3 = viernes'))
  return out.slice(0, 10)
}
function genVerbal(seed: number): Item[] {
  const r = rng(seed + 13)
  const B: [string, string, string[]][] = [
    ['Sinónimo de DILIGENTE:', 'Aplicado', ['Perezoso', 'Distraído', 'Tímido']], ['Antónimo de ESCASO:', 'Abundante', ['Raro', 'Pequeño', 'Limitado']],
    ['Sinónimo de MITIGAR:', 'Atenuar', ['Agravar', 'Ocultar', 'Postergar']], ['Antónimo de TRANSPARENTE:', 'Opaco', ['Claro', 'Limpio', 'Frágil']],
    ['MÉDICO es a HOSPITAL como PROFESOR es a:', 'Colegio', ['Libro', 'Alumno', 'Pizarra']], ['OJO es a VER como OÍDO es a:', 'Oír', ['Sonido', 'Hablar', 'Música']],
    ['La gerente ___ la reunión porque faltaba quórum.', 'suspendió', ['suspendieron', 'suspender', 'suspendiendo']], ['¿Qué palabra NO pertenece al grupo? Rojo, Azul, Verde, Mesa', 'Mesa', ['Rojo', 'Azul', 'Verde']],
    ['Sinónimo de RATIFICAR:', 'Confirmar', ['Negar', 'Modificar', 'Olvidar']], ['PRESCINDIR significa:', 'Dejar de contar con algo o alguien', ['Exigir algo con urgencia', 'Elegir entre varias opciones', 'Repetir una tarea']],
  ]
  return B.map(b => mcq(r, b[0], b[1], b[2]))
}


function genAtencion(seed: number): Item[] {
  const r = rng(seed + 31); const out: Item[] = []
  const L = 'ABCDEFGHJKLMNPRSTUVXYZ'
  const cod = () => pick(r, L.split('')) + pick(r, L.split('')) + '-' + ri(r, 1000, 9999) + '-' + pick(r, L.split(''))
  const nombres = ['Ramírez Quispe, José Luis', 'Huamán Torres, María Elena', 'Salazar Mendoza, Carlos Andrés', 'Vargas Condori, Rosa Isabel', 'Flores Paredes, Jorge Alberto', 'Chávez Rojas, Ana Lucía']
  for (let i = 0; i < 20; i++) {
    const igual = r() < 0.5
    let a: string, b: string
    if (i % 3 === 0) { a = cod(); b = a; if (!igual) { const arr = b.split(''); const k = pick(r, [3, 4, 5, 6]); const d = String((Number(arr[k]) + ri(r, 1, 8)) % 10); arr[k] = d; b = arr.join('') } }
    else if (i % 3 === 1) { a = pick(r, nombres); b = a; if (!igual) b = a.replace(/[aeiou]/, (m) => m === 'a' ? 'e' : 'a') }
    else { const x = ri(r, 100000, 999999); a = 'S/ ' + x.toLocaleString('en-US') + '.' + String(ri(r, 10, 99)); b = a; if (!igual) { const arr = b.split(''); const idx = pick(r, [3, 4, 5]); const rep = String((Number(arr[idx]) || 0) + ri(r, 1, 8)).slice(-1); if (/\d/.test(arr[idx])) arr[idx] = rep; else arr[arr.length - 1] = rep; b = arr.join('') } }
    const same = a === b
    out.push({ q: 'Compare:\n  A) ' + a + '\n  B) ' + b, o: ['Iguales', 'Diferentes'], correcta: same ? 0 : 1 })
  }
  return out
}
function genLectura(): Item[] {
  const t1 = 'Lectura 1. «Una empresa de transporte revisó por seis meses las causas de sus retrasos. Descubrió que el 70 % no se debía al tráfico, como se creía, sino a la demora en la carga de mercadería en el almacén, donde las órdenes llegaban incompletas. Al estandarizar el formato de las órdenes y capacitar al personal, los retrasos bajaron a la mitad en el trimestre siguiente, sin comprar más vehículos.»'
  const t2 = 'Lectura 2. «El teletrabajo permite ahorrar tiempo de traslado y suele aumentar la concentración en tareas individuales. Sin embargo, quienes lo practican todos los días reportan menos oportunidades de aprender de sus colegas y mayor dificultad para separar la vida laboral de la personal. Por ello, varias organizaciones adoptan esquemas mixtos: días fijos presenciales para coordinar y días remotos para el trabajo que requiere silencio.»'
  const m = (q: string, c: string, d: string[]): Item => { const op = [c].concat(d); return { q, o: op, correcta: 0 } }
  const raw: Item[] = [
    m(t1 + '\n\n¿Cuál era la principal causa de los retrasos?', 'La demora en la carga por órdenes incompletas', ['El tráfico en la ciudad', 'La falta de vehículos', 'El mal estado de las carreteras']),
    m(t1 + '\n\nPor lo que dice el texto, ¿qué se puede concluir?', 'Corregir el proceso interno resolvió más que ampliar la flota', ['Comprar más vehículos habría sido lo más eficaz', 'El tráfico no afecta a las empresas de transporte', 'Los retrasos desaparecieron por completo']),
    m(t1 + '\n\n¿Qué mejora se logró en el trimestre siguiente?', 'Los retrasos se redujeron a la mitad', ['Los retrasos se eliminaron', 'Se duplicó la flota', 'Aumentó el personal del almacén']),
    m(t2 + '\n\n¿Cuál es la idea principal del texto?', 'El teletrabajo tiene ventajas y limitaciones, por lo que conviene combinarlo con presencialidad', ['El teletrabajo es mejor que el trabajo presencial', 'El trabajo presencial debe volver a ser obligatorio', 'Las organizaciones deben eliminar las oficinas']),
    m(t2 + '\n\nSegún el texto, ¿qué ventaja tiene el teletrabajo?', 'Ahorra tiempo de traslado y favorece la concentración', ['Mejora el aprendizaje entre colegas', 'Facilita separar la vida laboral de la personal', 'Reduce la necesidad de coordinar']),
    m(t2 + '\n\n¿Para qué se destinan los días presenciales en los esquemas mixtos?', 'Para coordinar con el equipo', ['Para trabajar en silencio', 'Para evitar el traslado', 'Para capacitar a los jefes']),
  ]
  return raw
}
function genSST(): Item[] {
  const m = (q: string, c: string, d: string[], exp?: string): Item => ({ q, o: [c].concat(d), correcta: 0, exp })
  return [
    m('¿Qué norma regula la seguridad y salud en el trabajo en el Perú?', 'Ley 29783, Ley de Seguridad y Salud en el Trabajo', ['Ley 27444, Ley del Procedimiento Administrativo General', 'Ley 28044, Ley General de Educación', 'Ley 26887, Ley General de Sociedades']),
    m('IPERC significa:', 'Identificación de peligros, evaluación de riesgos y medidas de control', ['Inspección periódica de equipos y riesgos comunes', 'Informe de prevención y registro de contingencias', 'Identificación de personal en riesgo crítico']),
    m('En la jerarquía de controles, la medida más efectiva es:', 'Eliminar el peligro', ['Entregar equipos de protección personal', 'Capacitar al trabajador', 'Colocar señales de advertencia']),
    m('Un peligro es:', 'Una fuente o situación con potencial de causar daño', ['La probabilidad de que ocurra un accidente', 'Un accidente con lesiones graves', 'Un equipo de protección defectuoso']),
    m('Si usted detecta una condición insegura en su área, lo correcto es:', 'Informar de inmediato a su jefe o supervisor y no operar hasta que se corrija', ['Continuar trabajando y avisar al terminar el turno', 'Corregirla por su cuenta sin avisar', 'Esperar a que otro compañero la reporte']),
    m('Respecto a los equipos de protección personal (EPP) necesarios para el puesto, el empleador debe:', 'Proporcionarlos sin costo para el trabajador', ['Exigir que cada trabajador los compre', 'Descontarlos del sueldo en cuotas', 'Entregarlos solo a quienes lo soliciten']),
    m('En una empresa con 20 o más trabajadores, la ley exige constituir:', 'Un Comité de Seguridad y Salud en el Trabajo', ['Solo un reglamento de oficina', 'Un sindicato', 'Una brigada deportiva']),
    m('Una señal circular de fondo azul indica:', 'Una obligación (por ejemplo, uso obligatorio de un EPP)', ['Una prohibición', 'Una advertencia de peligro', 'Una salida de emergencia']),
    m('Ante un sismo dentro de la oficina, lo más adecuado es:', 'Mantener la calma, alejarse de ventanas y protegerse; evacuar por rutas señalizadas al terminar el movimiento', ['Correr hacia las escaleras de inmediato', 'Usar el ascensor para salir más rápido', 'Salir a la calle durante el movimiento']),
    m('Un accidente de trabajo mortal debe notificarse al Ministerio de Trabajo:', 'Dentro de las 24 horas de ocurrido', ['Dentro de los 30 días', 'Solo si la familia lo pide', 'Al finalizar el año']),
  ]
}
function genOfimatica(): Item[] {
  const m = (q: string, c: string, d: string[], exp?: string): Item => ({ q, o: [c].concat(d), correcta: 0, exp })
  return [
    m('En Excel, ¿qué función suma solo los valores que cumplen una condición?', 'SUMAR.SI', ['SUMA', 'CONTAR', 'BUSCARV']),
    m('¿Qué función busca un valor en la primera columna de una tabla y devuelve otro dato de la misma fila?', 'BUSCARV', ['SUMAR.SI', 'PROMEDIO', 'CONCATENAR']),
    m('¿Cómo se fija una celda para que no cambie al copiar la fórmula?', 'Con referencia absoluta, por ejemplo $A$1', ['Escribiendo A1 entre comillas', 'Con una referencia relativa, A1', 'Combinando celdas']),
    m('Si A1:A5 contiene 10, 20, 30, 40 y 50, ¿qué resultado da =PROMEDIO(A1:A5)?', '30', ['150', '10', '50']),
    m('Si A1 vale 14, ¿qué devuelve =SI(A1>=11;"Aprobado";"Desaprobado")?', 'Aprobado', ['Desaprobado', 'FALSO', '14']),
    m('¿Para qué sirve una tabla dinámica?', 'Para resumir y analizar grandes volúmenes de datos', ['Para dar formato de color a las celdas', 'Para imprimir en varias hojas', 'Para proteger el libro con contraseña']),
    m('¿Qué función cuenta cuántas celdas cumplen un criterio?', 'CONTAR.SI', ['SUMA', 'MAX', 'SI.ERROR']),
    m('En Excel, para eliminar filas repetidas se usa:', 'Datos > Quitar duplicados', ['Insertar > Tabla', 'Revisar > Ortografía', 'Vista > Inmovilizar paneles']),
    m('En Word, «Combinar correspondencia» sirve para:', 'Generar cartas o documentos personalizados a partir de una lista de datos', ['Traducir un documento', 'Comparar dos versiones', 'Convertir el archivo a PDF']),
    m('En Word, aplicar estilos de título (Título 1, Título 2) permite:', 'Generar automáticamente una tabla de contenido', ['Cambiar el idioma del documento', 'Bloquear la edición', 'Insertar imágenes en línea']),
  ]
}

// ---------- Construccion ----------
export function construir(ids: string[], ia: Record<string, any>, seed: number): Prueba[] {
  const out: Prueba[] = []
  for (const id of ids) {
    const cat = CATALOGO.find(c => c.id === id); if (!cat) continue
    const base = { id, titulo: cat.titulo, tiempo: cat.tiempo }
    if (id === 'ficha' || id === 'ficha_ingreso') out.push({ ...base, tipo: 'ficha', instr: id === 'ficha' ? 'Complete sus datos. Los campos con * son obligatorios. No se le pedirá información no relacionada con el puesto.' : 'Complete sus datos personales y familiares para su contratación. Los campos con * son obligatorios y deberá respaldar con documentos al ingresar.', items: [] })
    else if (id === 'competencias') out.push({ ...base, tipo: 'likert', instr: 'Indique qué tan de acuerdo está con cada afirmación sobre su forma de trabajar.', items: COMP.map(p => ({ q: p[1], dim: p[0], inv: p[2], o: LIK })) })
    else if (id === 'atencion') out.push({ ...base, tipo: 'mcq', instr: 'Compare cada par y marque si son IGUALES o DIFERENTES. Trabaje con rapidez, pero sin errores.', items: genAtencion(seed) })
    else if (id === 'lectura') out.push({ ...base, tipo: 'mcq', instr: 'Lea cada texto y elija la alternativa correcta.', items: genLectura().map(it => { const c = it.o![0]; const op = shuffle(rng(seed + it.q.length), it.o!); return { ...it, o: op, correcta: op.indexOf(c) } }) })
    else if (id === 'sst') out.push({ ...base, tipo: 'mcq', instr: 'Elija la alternativa correcta.', items: genSST().map(it => { const c = it.o![0]; const op = shuffle(rng(seed + it.q.length * 3), it.o!); return { ...it, o: op, correcta: op.indexOf(c) } }) })
    else if (id === 'ofimatica') out.push({ ...base, tipo: 'mcq', instr: 'Elija la alternativa correcta.', items: genOfimatica().map(it => { const c = it.o![0]; const op = shuffle(rng(seed + it.q.length * 5), it.o!); return { ...it, o: op, correcta: op.indexOf(c) } }) })
    else if (id === 'personalidad') out.push({ ...base, tipo: 'likert', instr: 'Indique qué tan de acuerdo está con cada afirmación. No hay respuestas buenas ni malas: responda con sinceridad.', items: P.map(p => ({ q: p[1], dim: p[0], inv: p[2], o: LIK })) })
    else if (id === 'integridad') out.push({ ...base, tipo: 'likert', instr: 'Indique qué tan de acuerdo está con cada afirmación. Responda con sinceridad.', items: INTEG.map(p => ({ q: p[0], dim: 'int', inv: p[1], desir: p[2], o: LIK })) })
    else if (id === 'num') out.push({ ...base, tipo: 'mcq', instr: 'Elija la alternativa correcta. Puede usar lápiz y papel; no use calculadora.', items: genNum(seed) })
    else if (id === 'logico') out.push({ ...base, tipo: 'mcq', instr: 'Elija la alternativa correcta.', items: genLogico(seed) })
    else if (id === 'verbal') out.push({ ...base, tipo: 'mcq', instr: 'Elija la alternativa correcta.', items: genVerbal(seed) })
    else if (id === 'situacional' || id === 'tecnica') {
      const items = normalizarMcq(ia[id]); if (items.length) out.push({ ...base, tipo: 'mcq', ia: true, instr: id === 'situacional' ? 'Lea cada situación y elija la acción que usted considera más adecuada.' : 'Elija la alternativa correcta.', items })
    } else if (id === 'caso') {
      const items = normalizarAbiertas(ia[id]); if (items.length) out.push({ ...base, tipo: 'abierta', ia: true, instr: 'Responda con sus propias palabras, de forma clara y concreta.', items })
    }
  }
  return out
}

// Limpia/valida lo que devuelva la IA: nunca se confia en su formato.
export function normalizarMcq(raw: any): Item[] {
  const arr = Array.isArray(raw) ? raw : []
  const out: Item[] = []
  for (const x of arr) {
    const q = String(x?.q || x?.pregunta || '').replace(/\*\*/g, '').trim()
    let o: string[] = Array.isArray(x?.o || x?.opciones) ? (x.o || x.opciones).map((s: any) => String(s).replace(/\*\*/g, '').replace(/^[A-Da-d][\)\.\:]\s*/, '').trim()).filter(Boolean) : []
    let c = Number(x?.correcta ?? x?.respuesta)
    if (!q || o.length < 3) continue
    o = o.slice(0, 4)
    if (!(c >= 0 && c < o.length)) continue
    out.push({ q, o, correcta: Math.floor(c), exp: x?.exp || x?.explicacion ? String(x.exp || x.explicacion).replace(/\*\*/g, '').trim() : undefined })
  }
  return out
}
export function normalizarAbiertas(raw: any): Item[] {
  const arr = Array.isArray(raw) ? raw : []
  return arr.map((x: any) => ({ q: String(typeof x === 'string' ? x : (x?.q || x?.caso || '')).replace(/\*\*/g, '').trim(), exp: x?.criterios ? String(Array.isArray(x.criterios) ? x.criterios.join('; ') : x.criterios) : undefined })).filter((i: Item) => i.q)
}
// Extrae el primer JSON (objeto o arreglo) de una respuesta de IA
export function extraerJson(txt: string): any {
  const t = String(txt || '').replace(/```json|```/gi, '')
  const a = t.search(/[\[{]/); if (a < 0) return null
  const open = t[a], close = open === '[' ? ']' : '}'
  const b = t.lastIndexOf(close); if (b <= a) return null
  try { return JSON.parse(t.slice(a, b + 1)) } catch { return null }
}

// ---------- Version publica (sin claves) ----------
export function publica(p: Prueba): any {
  return { id: p.id, titulo: p.titulo, tipo: p.tipo, tiempo: p.tiempo, instr: p.instr, items: p.items.map(i => ({ q: i.q, o: i.o })) }
}

// ---------- Puntaje (solo servidor) ----------
export function puntuar(p: Prueba, resp: any): any {
  if (p.tipo === 'ficha') {
    const r = resp || {}; const faltan = camposDe(p.id).filter(c => c.req && (c.t === 'check' ? r[c.k] !== true : !String(r[c.k] ?? '').trim())).map(c => c.l)
    return { completa: faltan.length === 0, faltan }
  }
  const arr: any[] = Array.isArray(resp) ? resp : []
  if (p.tipo === 'mcq') {
    let ok = 0; const det: number[] = []
    p.items.forEach((it, i) => { const v = Number(arr[i]); const acierto = Number.isInteger(v) && v === it.correcta; if (acierto) ok++; det.push(acierto ? 1 : 0) })
    const pct = Math.round(ok / p.items.length * 100)
    return { correctas: ok, total: p.items.length, porcentaje: pct, nivel: nivel(pct), detalle: det, sin_responder: p.items.filter((_, i) => !(Number(arr[i]) >= 0)).length }
  }
  if (p.tipo === 'likert') {
    const sum: Record<string, number> = {}, cnt: Record<string, number> = {}; let dS = 0, dN = 0
    p.items.forEach((it, i) => {
      let v = Number(arr[i]); if (!(v >= 1 && v <= 5)) return
      if (it.desir) { dS += v; dN++; return }
      if (it.inv) v = 6 - v
      const d = it.dim || 'x'; sum[d] = (sum[d] || 0) + v; cnt[d] = (cnt[d] || 0) + 1
    })
    const dims: Record<string, number> = {}
    Object.keys(sum).forEach(d => { dims[d] = Math.round(((sum[d] / cnt[d]) - 1) / 4 * 100) })
    const res: any = { dimensiones: dims, nombres: DIM_NOMBRES }
    if (dN) { const m = dS / dN; res.deseabilidad = Math.round((m - 1) / 4 * 100); res.alerta_deseabilidad = m >= 4.5 }
    // Indicadores de validez: respuestas uniformes e inconsistencia dentro de una misma dimensión
    const vals = arr.map(Number).filter(v => v >= 1 && v <= 5)
    const uniforme = vals.length >= 15 && new Set(vals).size <= 2
    const porDim: Record<string, number[]> = {}
    p.items.forEach((it, i) => { let v = Number(arr[i]); if (!(v >= 1 && v <= 5) || it.desir) return; if (it.inv) v = 6 - v; (porDim[it.dim || 'x'] = porDim[it.dim || 'x'] || []).push(v) })
    let incons = 0; Object.keys(porDim).forEach(d => { const a = porDim[d]; if (a.length >= 4) { const m = a.reduce((x, y) => x + y, 0) / a.length; const sd = Math.sqrt(a.reduce((x, y) => x + (y - m) * (y - m), 0) / a.length); if (sd >= 1.7) incons++ } })
    res.validez = { uniforme, inconsistente: incons >= 2, nota: uniforme ? 'Patrón de respuestas casi uniforme: interpretar con cautela.' : incons >= 2 ? 'Respuestas poco consistentes entre afirmaciones equivalentes: validar en entrevista.' : 'Sin señales de invalidez.' }
    res.interpretacion = Object.keys(dims).map(d => ({ dim: d, nombre: DIM_NOMBRES[d] || d, pct: dims[d], nivel: nivel(dims[d]), texto: interpretar(d, dims[d]) }))
    return res
  }
  return { respondidas: arr.filter(x => String(x || '').trim().length > 0).length, total: p.items.length }
}
export function nivel(pct: number): string { return pct >= 75 ? 'Alto' : pct >= 50 ? 'Medio' : pct >= 30 ? 'Medio-bajo' : 'Bajo' }

const TXT: Record<string, [string, string, string]> = {
  resp: ['Tiende a la flexibilidad y la improvisación; puede requerir seguimiento de plazos y orden.', 'Cumple de forma razonable con plazos y normas; con cierta necesidad de planificación.', 'Muy organizado, confiable y orientado al cumplimiento de plazos y estándares.'],
  aper: ['Prefiere la rutina y lo conocido; puede costarle adaptarse a cambios frecuentes.', 'Acepta cambios de manera moderada y aprende cuando se le requiere.', 'Curioso, innovador y receptivo a nuevas formas de trabajo.'],
  extr: ['Reservado y reflexivo; rinde mejor en tareas individuales o de bajo contacto.', 'Equilibra la interacción social y el trabajo individual.', 'Sociable, comunicativo y con iniciativa en el trato con otros.'],
  amab: ['Directo y competitivo; puede priorizar su postura sobre la armonía del equipo.', 'Coopera con normalidad y mantiene un trato correcto.', 'Colaborador, empático y orientado a mantener buenas relaciones de trabajo.'],
  esta: ['Sensible a la presión; puede requerir apoyo en situaciones de alta exigencia.', 'Maneja la presión de forma aceptable, con altibajos en momentos críticos.', 'Estable y sereno bajo presión; se recupera pronto de los contratiempos.'],
  int: ['Posibles actitudes permisivas frente a las normas; validar con referencias y entrevista.', 'Actitud adecuada frente a las normas, con algunos puntos a confirmar.', 'Alto compromiso con la honestidad, las normas y la confidencialidad.'],
  logro: ['Se conforma con lo exigido; requiere metas claras y seguimiento.', 'Cumple objetivos y a veces se plantea retos adicionales.', 'Muy orientado a metas; busca superar los resultados esperados.'],
  equipo: ['Trabaja de forma más individual; puede necesitar impulso para colaborar.', 'Colabora cuando se requiere.', 'Colaborador natural; comparte información y apoya al equipo.'],
  cliente: ['Poca orientación al servicio; conviene reforzar la atención al cliente.', 'Atiende bien en general; puede mejorar en anticipación y seguimiento.', 'Muy orientado al cliente; anticipa necesidades y hace seguimiento.'],
  comun: ['Puede tener dificultad para expresar ideas con claridad o asertividad.', 'Se comunica de forma adecuada en situaciones habituales.', 'Se comunica con claridad y verifica que el mensaje sea entendido.'],
  plan: ['Trabaja de forma reactiva; requiere apoyo para priorizar y organizarse.', 'Se organiza de manera aceptable con ayudas básicas.', 'Planifica y prioriza con eficacia; maneja bien su tiempo.'],
  solu: ['Tiende a derivar los problemas; conviene guiarlo en el análisis.', 'Resuelve problemas habituales con criterio.', 'Analiza causas, evalúa alternativas y aprende de los errores.'],
}
export function interpretar(dim: string, pct: number): string { const t = TXT[dim]; if (!t) return ''; return pct >= 65 ? t[2] : pct >= 40 ? t[1] : t[0] }
