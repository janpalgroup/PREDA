// Fichas de datos según normativa peruana.
// 1) FICHA DE POSTULACIÓN (etapa de selección): solo datos pertinentes al puesto. No pide estado civil, hijos, edad, religión,
//    origen étnico, salud ni embarazo (Ley 26772 y D.S. 002-98-TR; Guía de buenas prácticas RM 159-2013-TR; Ley 30709).
// 2) FICHA DE INGRESO (solo para el candidato elegido, previa a la contratación): datos personales y FAMILIARES necesarios para
//    T-Registro/PLAME (SUNAT), EsSalud (derechohabientes), asignación familiar (Ley 25129) y sistema pensionario.
// Ambas con autorización expresa de tratamiento de datos (Ley 29733 y su Reglamento D.S. 016-2024-JUS).
export type Campo = { k: string; l: string; t: 'text' | 'date' | 'number' | 'select' | 'textarea' | 'check'; req?: boolean; op?: string[]; ayuda?: string }
export type SecFicha = { sec: string; nota?: string; campos: Campo[] }
const SI_NO = ['Sí', 'No']
const NIVEL_IDIOMA = ['Ninguno', 'Básico', 'Intermedio', 'Avanzado', 'Nativo']
import { UBIGEO } from './ubigeo-data'
const DEPARTAMENTOS = UBIGEO.map(x => x[0])
const exp = (n: number): Campo[] => [
  { k: `exp${n}_empresa`, l: `Experiencia ${n} · Empresa`, t: 'text' }, { k: `exp${n}_cargo`, l: 'Cargo', t: 'text' },
  { k: `exp${n}_inicio`, l: 'Fecha de inicio', t: 'date' }, { k: `exp${n}_fin`, l: 'Fecha de fin (vacío si continúa)', t: 'date' },
  { k: `exp${n}_funciones`, l: 'Principales funciones y logros', t: 'textarea' }, { k: `exp${n}_motivo`, l: 'Motivo de salida', t: 'text' },
]
export const FICHA_POSTULACION: SecFicha[] = [
  { sec: 'Identificación', campos: [
    { k: 'nombres', l: 'Nombres', t: 'text', req: true }, { k: 'apellidos', l: 'Apellidos', t: 'text', req: true },
    { k: 'tipo_doc', l: 'Tipo de documento', t: 'select', req: true, op: ['DNI', 'Carné de extranjería', 'Pasaporte', 'PTP / Permiso temporal de permanencia'] },
    { k: 'dni', l: 'Número de documento', t: 'text', req: true }, { k: 'nacionalidad', l: 'Nacionalidad', t: 'text', req: true },
    { k: 'permiso_trabajo', l: 'Si es extranjero: ¿cuenta con autorización para trabajar en el Perú?', t: 'select', op: ['No aplica', 'Sí', 'En trámite', 'No'] } ] },
  { sec: 'Contacto y residencia', campos: [
    { k: 'telefono', l: 'Celular (WhatsApp)', t: 'text', req: true }, { k: 'email', l: 'Correo electrónico', t: 'text', req: true },
    { k: 'departamento', l: 'Departamento de residencia', t: 'select', req: true, op: DEPARTAMENTOS }, { k: 'provincia', l: 'Provincia', t: 'text', req: true },
    { k: 'distrito', l: 'Distrito', t: 'text', req: true }, { k: 'direccion', l: 'Dirección (opcional en esta etapa)', t: 'text' },
    { k: 'reubicar', l: '¿Podría cambiar de residencia si el puesto lo requiere?', t: 'select', op: ['Sí', 'No', 'Depende'] } ] },
  { sec: 'Formación académica', campos: [
    { k: 'nivel_educ', l: 'Máximo nivel alcanzado', t: 'select', req: true, op: ['Secundaria completa', 'Técnico (en curso)', 'Técnico (egresado)', 'Técnico (titulado)', 'Universitario (en curso)', 'Universitario (egresado)', 'Bachiller', 'Titulado', 'Maestría (en curso)', 'Maestría (grado)', 'Doctorado'] },
    { k: 'carrera', l: 'Carrera / especialidad', t: 'text', req: true }, { k: 'institucion', l: 'Institución', t: 'text', req: true }, { k: 'anio_egreso', l: 'Año de egreso u obtención', t: 'text' },
    { k: 'colegiatura', l: 'Colegiatura profesional (N.º y colegio), si aplica al cargo', t: 'text' },
    { k: 'colegiado_habil', l: '¿Colegiatura habilitada?', t: 'select', op: ['No aplica', 'Sí', 'No'] },
    { k: 'cursos', l: 'Cursos, diplomados y certificaciones relevantes (con año)', t: 'textarea' } ] },
  { sec: 'Idiomas y herramientas', campos: [
    { k: 'ingles', l: 'Inglés', t: 'select', op: NIVEL_IDIOMA }, { k: 'otro_idioma', l: 'Otro idioma y nivel (quechua, portugués, etc.)', t: 'text' },
    { k: 'ofimatica', l: 'Herramientas / software que domina', t: 'text' },
    { k: 'licencia', l: 'Licencia de conducir', t: 'select', op: ['No tengo', 'A-I', 'A-IIa', 'A-IIb', 'A-IIIa', 'A-IIIb', 'A-IIIc', 'B-I', 'B-IIa', 'B-IIb', 'B-IIc'] } ] },
  { sec: 'Experiencia laboral', nota: 'Registre hasta 3 experiencias, de la más reciente a la más antigua.', campos: [
    { k: 'anios_exp', l: 'Años de experiencia total', t: 'select', req: true, op: ['Sin experiencia', 'Menos de 1 año', '1 a 2 años', '3 a 5 años', '6 a 10 años', 'Más de 10 años'] },
    { k: 'anios_exp_cargo', l: 'Años de experiencia en funciones similares al cargo', t: 'select', op: ['Ninguna', 'Menos de 1 año', '1 a 2 años', '3 a 5 años', 'Más de 5 años'] },
    ...exp(1), ...exp(2), ...exp(3) ] },
  { sec: 'Referencias laborales', nota: 'Personas que puedan dar fe de su desempeño. Solo se contactarán con su autorización.', campos: [
    { k: 'ref1_nombre', l: 'Referencia 1 · Nombre', t: 'text' }, { k: 'ref1_cargo', l: 'Cargo y empresa', t: 'text' }, { k: 'ref1_tel', l: 'Teléfono', t: 'text' },
    { k: 'ref2_nombre', l: 'Referencia 2 · Nombre', t: 'text' }, { k: 'ref2_cargo', l: 'Cargo y empresa', t: 'text' }, { k: 'ref2_tel', l: 'Teléfono', t: 'text' } ] },
  { sec: 'Expectativas y disponibilidad', campos: [
    { k: 'pretension', l: 'Pretensión salarial (S/ mensual, bruta)', t: 'text', req: true },
    { k: 'disponibilidad', l: 'Disponibilidad para incorporarse', t: 'select', req: true, op: ['Inmediata', 'En 15 días', 'En 30 días', 'Más de 30 días'] },
    { k: 'turnos', l: '¿Disponible para turnos rotativos o fines de semana?', t: 'select', op: ['Sí', 'No', 'Depende'] },
    { k: 'viajar', l: '¿Disponible para viajar por trabajo?', t: 'select', op: ['Sí', 'No', 'Ocasionalmente'] },
    { k: 'trabajo_previo', l: '¿Ha trabajado antes en esta empresa?', t: 'select', op: SI_NO },
    { k: 'parentesco_empresa', l: '¿Tiene familiares (hasta 4.º grado) que trabajen en la empresa? Indique quién; se pregunta solo para evitar conflictos de interés', t: 'text' },
    { k: 'como_se_entero', l: '¿Cómo se enteró de la vacante?', t: 'text' } ] },
  { sec: 'Inclusión (opcional y voluntario)', nota: 'Esta información NO influye en la evaluación. Se solicita solo para brindar ajustes razonables en las pruebas y entrevistas y para cumplir la cuota de empleo de personas con discapacidad (Ley 29973). Puede dejarla en blanco.', campos: [
    { k: 'discapacidad', l: '¿Cuenta con certificado de discapacidad (CONADIS)?', t: 'select', op: ['Prefiero no indicarlo', 'No', 'Sí'] },
    { k: 'ajustes', l: 'Si requiere algún ajuste razonable para participar en el proceso, indíquelo', t: 'textarea' },
    { k: 'acepta_dato_sensible', l: 'Autorizo expresamente el tratamiento de la información de esta sección (dato sensible) únicamente para los fines indicados.', t: 'check' } ] },
  { sec: 'Declaraciones y autorizaciones', campos: [
    { k: 'acepta_veracidad', l: 'Declaro bajo juramento que la información proporcionada es veraz y autorizo a la empresa a verificarla (estudios, experiencia y referencias).', t: 'check', req: true },
    { k: 'declara_antecedentes', l: 'Declaro no tener impedimento legal para ejercer el cargo (inhabilitación, sentencia por delitos dolosos relacionados con el puesto, ni inscripción en el REDAM).', t: 'check', req: true },
    { k: 'acepta_datos', l: 'Autorizo el tratamiento de mis datos personales para este proceso de selección y su conservación por hasta 2 años para futuras convocatorias, conforme a la Ley N.º 29733 y su Reglamento (D.S. 016-2024-JUS). Sé que puedo ejercer mis derechos de acceso, rectificación, cancelación y oposición escribiendo a la empresa.', t: 'check', req: true } ] },
]
const hijo = (n: number): Campo[] => [
  { k: `hijo${n}_nombre`, l: `Hijo(a) ${n} · Nombres y apellidos`, t: 'text' }, { k: `hijo${n}_doc`, l: 'DNI / documento', t: 'text' },
  { k: `hijo${n}_nac`, l: 'Fecha de nacimiento', t: 'date' }, { k: `hijo${n}_estudia`, l: '¿Cursa estudios superiores?', t: 'select', op: ['No', 'Sí'] },
  { k: `hijo${n}_discap`, l: '¿Tiene incapacidad declarada por EsSalud? (si es mayor de edad)', t: 'select', op: ['No', 'Sí'] },
]
export const FICHA_INGRESO: SecFicha[] = [
  { sec: 'Datos personales', campos: [
    { k: 'nombres', l: 'Nombres', t: 'text', req: true }, { k: 'ap_paterno', l: 'Apellido paterno', t: 'text', req: true }, { k: 'ap_materno', l: 'Apellido materno', t: 'text', req: true },
    { k: 'tipo_doc', l: 'Tipo de documento', t: 'select', req: true, op: ['DNI', 'Carné de extranjería', 'Pasaporte', 'PTP / Permiso temporal de permanencia'] },
    { k: 'dni', l: 'Número de documento', t: 'text', req: true }, { k: 'fecha_nac', l: 'Fecha de nacimiento', t: 'date', req: true },
    { k: 'sexo', l: 'Sexo (requerido para el T-Registro)', t: 'select', req: true, op: ['Femenino', 'Masculino'] },
    { k: 'estado_civil', l: 'Estado civil', t: 'select', req: true, op: ['Soltero(a)', 'Casado(a)', 'Conviviente', 'Divorciado(a)', 'Viudo(a)'] },
    { k: 'nacionalidad', l: 'Nacionalidad', t: 'text', req: true }, { k: 'lugar_nac', l: 'Lugar de nacimiento (departamento / provincia / distrito)', t: 'text' },
    { k: 'ruc', l: 'RUC (si tiene)', t: 'text' } ] },
  { sec: 'Domicilio y contacto', campos: [
    { k: 'direccion', l: 'Dirección (vía, número, interior)', t: 'text', req: true }, { k: 'referencia_dom', l: 'Referencia del domicilio', t: 'text' },
    { k: 'departamento', l: 'Departamento', t: 'select', req: true, op: DEPARTAMENTOS }, { k: 'provincia', l: 'Provincia', t: 'text', req: true }, { k: 'distrito', l: 'Distrito', t: 'text', req: true },
    { k: 'telefono', l: 'Celular', t: 'text', req: true }, { k: 'email', l: 'Correo electrónico personal', t: 'text', req: true } ] },
  { sec: 'Contacto de emergencia', campos: [
    { k: 'emerg_nombre', l: 'Nombre completo', t: 'text', req: true }, { k: 'emerg_parentesco', l: 'Parentesco', t: 'text', req: true }, { k: 'emerg_tel', l: 'Teléfono', t: 'text', req: true } ] },
  { sec: 'Formación', campos: [
    { k: 'nivel_educ', l: 'Nivel educativo alcanzado', t: 'select', req: true, op: ['Secundaria completa', 'Técnico', 'Universitario (egresado)', 'Bachiller', 'Titulado', 'Maestría', 'Doctorado'] },
    { k: 'carrera', l: 'Carrera / especialidad', t: 'text' }, { k: 'institucion', l: 'Institución', t: 'text' } ] },
  { sec: 'Sistema pensionario y datos de pago', campos: [
    { k: 'pension', l: 'Sistema pensionario', t: 'select', req: true, op: ['ONP (SNP)', 'AFP', 'Aún no estoy afiliado(a)'] },
    { k: 'afp', l: 'Si es AFP: nombre de la AFP', t: 'select', op: ['No aplica', 'AFP Integra', 'Prima AFP', 'Profuturo AFP', 'AFP Habitat'] },
    { k: 'afp_tipo', l: 'Si es AFP: tipo de comisión', t: 'select', op: ['No aplica', 'Comisión sobre flujo', 'Comisión mixta'] },
    { k: 'cuspp', l: 'CUSPP (si es AFP)', t: 'text' },
    { k: 'banco', l: 'Banco para el depósito de su remuneración', t: 'text' }, { k: 'cuenta', l: 'N.º de cuenta de ahorros o CCI (20 dígitos)', t: 'text' },
    { k: 'essalud_previo', l: '¿Tiene otro empleador actual o seguro EPS vigente?', t: 'select', op: ['No', 'Sí, otro empleador', 'Sí, EPS'] } ] },
  { sec: 'Cónyuge o conviviente (derechohabiente)', nota: 'Solo si desea inscribirlo(a) como derechohabiente de EsSalud. Conviviente: requiere escritura pública o resolución judicial que reconozca la unión de hecho (Ley 29560).', campos: [
    { k: 'conyuge_nombre', l: 'Nombres y apellidos', t: 'text' }, { k: 'conyuge_doc', l: 'DNI / documento', t: 'text' }, { k: 'conyuge_nac', l: 'Fecha de nacimiento', t: 'date' },
    { k: 'conyuge_vinculo', l: 'Vínculo', t: 'select', op: ['No aplica', 'Cónyuge (matrimonio civil)', 'Conviviente (unión de hecho reconocida)'] },
    { k: 'conyuge_essalud', l: '¿Desea inscribirlo(a) como derechohabiente?', t: 'select', op: ['No', 'Sí'] } ] },
  { sec: 'Hijos', nota: 'Registre hasta 4 hijos. Sirve para la inscripción como derechohabientes y la asignación familiar (Ley 25129: hijos menores de edad o que cursan estudios superiores). Los datos de menores los declara usted, como padre/madre o tutor.', campos: [
    { k: 'num_hijos', l: 'N.º de hijos', t: 'number' }, ...hijo(1), ...hijo(2), ...hijo(3), ...hijo(4),
    { k: 'pide_asig_fam', l: '¿Solicita la asignación familiar?', t: 'select', op: ['No', 'Sí'] } ] },
  { sec: 'Salud ocupacional (opcional)', nota: 'Dato sensible, voluntario. Se usa solo para el seguro, las medidas de seguridad y salud en el trabajo y el cumplimiento de la Ley 29973.', campos: [
    { k: 'discapacidad', l: '¿Cuenta con certificado de discapacidad (CONADIS)?', t: 'select', op: ['Prefiero no indicarlo', 'No', 'Sí'] },
    { k: 'condicion_relevante', l: 'Condición de salud que debamos conocer para su seguridad en el puesto (opcional)', t: 'textarea' },
    { k: 'acepta_dato_sensible', l: 'Autorizo expresamente el tratamiento de la información de esta sección (dato sensible) únicamente para los fines indicados.', t: 'check' } ] },
  { sec: 'Declaraciones y autorizaciones', campos: [
    { k: 'acepta_veracidad', l: 'Declaro bajo juramento que los datos personales y familiares consignados son veraces y me comprometo a presentar los documentos que los sustenten (DNI, actas, resoluciones) y a comunicar cualquier cambio.', t: 'check', req: true },
    { k: 'acepta_datos', l: 'Autorizo el tratamiento de mis datos personales y los de mis derechohabientes para la contratación, el registro en el T-Registro/PLAME, EsSalud y la administración de planillas, conforme a la Ley N.º 29733 y su Reglamento (D.S. 016-2024-JUS). Conozco mis derechos de acceso, rectificación, cancelación y oposición.', t: 'check', req: true } ] },
]
export const FICHAS: Record<string, SecFicha[]> = { ficha: FICHA_POSTULACION, ficha_ingreso: FICHA_INGRESO }
export const camposDe = (id: string): Campo[] => (FICHAS[id] || FICHA_POSTULACION).flatMap(s => s.campos)
