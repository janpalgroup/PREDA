'use client'
import { FechaInput, MonedaInput } from '@/components/Campos'
import { unicos, clave } from '@/lib/catalogo-texto'
import { FotoEmpleadoAdmin } from '@/components/PortalExtras'
import { useEffect, useState } from 'react'
import { api, Pagina, Tabla, Campo, S, hoy, nom, Aviso } from '@/components/RrhhUi'
import Ubigeo from '@/components/Ubigeo'
import CargaMasivaEmpleados from '@/components/CargaMasivaEmpleados'
import ResultadoAccesos from '@/components/ResultadoAccesos'
import { PARAM_DEF } from '@/lib/rrhh-parametros'
const VACIO: any = { nombres: '', apellidos: '', dni: '', fecha_nacimiento: '', sexo: '', estado_civil: '', email: '', telefono: '', direccion: '', distrito: '', ciudad: 'Lima', puesto_comercial: '', supervisor_id: '', usuario_id: '', cargo: '', area: '', sede: '', jefe_inmediato: '', fecha_ingreso: hoy(), tipo_contrato: 'plazo_fijo', fecha_fin_contrato: '', regimen: 'general', jornada_horas: 8, movilidad_aplica: false, movilidad_monto: 0, sueldo_basico: 0, asignacion_familiar: false, num_hijos: 0, pension: 'ONP', afp: '', afp_comision: 'flujo', cuspp: '', eps: false, banco: '', cuenta: '', cci: '', banco_cts: '', cuenta_cts: '', quinta_otros_ingresos: 0, quinta_otros_retenido: 0, exonerado_5ta: false, contacto_emergencia: '', telefono_emergencia: '' }
const BANCOS = ['BCP', 'BBVA', 'Interbank', 'Scotiabank', 'Banco de la Nación', 'Banco Pichincha', 'BanBif', 'Mibanco', 'Caja Arequipa', 'Caja Huancayo', 'Caja Piura', 'Caja Cusco', 'Caja Trujillo', 'Banco GNB', 'Banco Falabella', 'Banco Ripley', 'Compartamos']
const TXT: [string, string, string?][] = [['nombres', 'Nombres'], ['apellidos', 'Apellidos'], ['dni', 'DNI'], ['fecha_nacimiento', 'Fecha de nacimiento', 'date'], ['email', 'Correo'], ['telefono', 'Teléfono'], ['direccion', 'Dirección'], ['cargo', 'Cargo'], ['area', 'Área'], ['sede', 'Sede'], ['jefe_inmediato', 'Jefe inmediato'], ['fecha_ingreso', 'Fecha de ingreso', 'date'], ['fecha_fin_contrato', 'Fin de contrato', 'date'], ['sueldo_basico', 'Sueldo básico (S/)', 'number'], ['jornada_horas', 'Horas por día', 'number'], ['num_hijos', 'N.º de hijos', 'number'], ['cuspp', 'CUSPP'], ['banco', 'Banco (sueldo)'], ['cuenta', 'N.º de cuenta'], ['cci', 'CCI'], ['banco_cts', 'Banco CTS'], ['cuenta_cts', 'Cuenta CTS'], ['quinta_otros_ingresos', 'Rentas 5.ª de otros empleadores (año)', 'number'], ['quinta_otros_retenido', 'Retenido por otros empleadores', 'number'], ['contacto_emergencia', 'Contacto de emergencia'], ['telefono_emergencia', 'Tel. emergencia']]
// Fuera del componente: si se declara dentro, cada tecla lo recrea y el cursor se sale del cuadro de texto
function Sec({ t, n, children }: any) { return <div style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 14, marginBottom: 12 }}><div style={{ fontSize: 12, fontWeight: 800, letterSpacing: .5, textTransform: 'uppercase', color: 'var(--accent2)', marginBottom: n ? 2 : 10 }}>{t}</div>{n && <div style={{ fontSize: 11, color: 'var(--text-3)', marginBottom: 10 }}>{n}</div>}{children}</div> }
export default function Empleados() {
  const [lista, setLista] = useState<any[]>([]); const [f, setF] = useState<any>(null); const [filtro, setFiltro] = useState('activo'); const [q, setQ] = useState(''); const [area, setArea] = useState('')
  const [usuarios, setUsuarios] = useState<any[]>([]); const [msg, setMsg] = useState(''); const [det, setDet] = useState<any>(null); const [cand, setCand] = useState<any[]>([]); const [cese, setCese] = useState<any>(null)
  const cargar = () => api('empleados', 'GET', null, filtro === 'todos' ? '' : '?estado=' + filtro).then(setLista).catch(e => setMsg(e.message))
  useEffect(() => { cargar() }, [filtro])
  useEffect(() => { fetch('/api/rrhh/accesos').then(r => r.json()).then(d => setUsuarios(d.usuarios || [])).catch(() => {}) }, [])
  const guardar = async () => { try { const b = { ...f }; ['fecha_nacimiento', 'fecha_fin_contrato', 'supervisor_id', 'usuario_id', 'horario_ingreso', 'horario_salida'].forEach(k => { if (!b[k]) b[k] = null }); ['tolerancia_min', 'refrigerio_min'].forEach(k => { b[k] = b[k] === '' || b[k] === undefined || b[k] === null ? null : Number(b[k]) }); const nuevo = !b.id; const g: any = b.id ? await api('empleados', 'PUT', b) : await api('empleados', 'POST', b); setF(null); cargar(); setMsg('Guardado')
      if (nuevo && g?.id && !b.usuario_id && b.email) { try { const r = await api('accesos', 'POST', { ids: [g.id], crear: crearAcc }); setAccRes(r); recargarUsuarios(); cargar() } catch {} } } catch (e: any) { setMsg(e.message) } }
  const abrir360 = async (e: any) => { const [doc, asi, vac, ev] = await Promise.all([api('documentos', 'GET', null, '?empleado_id=' + e.id), api('asistencia', 'GET', null, '?empleado_id=' + e.id), api('vacaciones', 'GET', null, '?empleado_id=' + e.id), api('eval360', 'GET', null, '?empleado_id=' + e.id)]); setDet({ e, doc, asi, vac, ev }) }
  const areas = unicos(lista.map(e => e.area))
  const norm = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const filas = lista.filter(e => (!area || clave(e.area) === clave(area)) && (!q || norm(nom(e) + ' ' + (e.dni || '') + ' ' + (e.cargo || '') + ' ' + (e.area || '')).includes(norm(q))))
  const [imp, setImp] = useState<any>(null)
  const importar = async () => { try { setCand(await api('aptos')); if (!cand.length) setMsg('') } catch (e: any) { setMsg(e.message) } setVerCand(true) }
  const [verCand, setVerCand] = useState(false); const [masiva, setMasiva] = useState(false); const [accRes, setAccRes] = useState<any>(null); const [crearAcc, setCrearAcc] = useState(true); const [vinculando, setVinculando] = useState(false)
  const recargarUsuarios = () => fetch('/api/rrhh/accesos').then(r => r.json()).then(d => setUsuarios(d.usuarios || [])).catch(() => {})
  const vincularTodos = async () => { if (!confirm('Se vinculará a cada empleado activo sin usuario con su usuario del sistema (por correo) y se CREARÁ el usuario del portal de quienes no lo tengan. ¿Continuar?')) return; setVinculando(true); try { setAccRes(await api('accesos', 'POST', { crear: true })); cargar(); recargarUsuarios() } catch (e: any) { setMsg(e.message) } setVinculando(false) }
  if (det) { const e = det.e; const faltas = det.asi.filter((a: any) => a.tipo === 'falta').length, tard = det.asi.filter((a: any) => a.tipo === 'tardanza').length
    const promedio = det.ev.length ? (det.ev.reduce((s: number, x: any) => s + Object.values<number>(x.puntajes || {}).reduce((a, b) => a + Number(b), 0) / Math.max(1, Object.keys(x.puntajes || {}).length), 0) / det.ev.length).toFixed(1) : '—'
    return <Pagina titulo={'Empleado 360° — ' + nom(e)} sub={`${e.cargo || ''} · ${e.area || ''} · ${e.estado}`} acciones={<button className="btn btn-sec" onClick={() => setDet(null)}>← Volver</button>}>
      <div className="g2" style={{ gap: 14 }}>
        <div className="card"><div className="card-title">Ficha</div><Tabla cols={['Dato', 'Valor']} filas={[['DNI', e.dni], ['Ingreso', e.fecha_ingreso], ['Cese', e.fecha_cese || '—'], ['Contrato', e.tipo_contrato + (e.fecha_fin_contrato ? ' hasta ' + e.fecha_fin_contrato : '')], ['Régimen', e.regimen], ['Sueldo', S(e.sueldo_basico)], ['Pensión', e.pension + (e.afp ? ' · ' + e.afp : '')], ['Contacto', (e.email || '') + ' ' + (e.telefono || '')]]} /></div>
        <div className="card"><div className="card-title">Indicadores</div><Tabla cols={['Indicador', 'Valor']} filas={[['Faltas registradas', faltas], ['Tardanzas', tard], ['Memos / disciplina', det.doc.filter((x: any) => x.categoria === 'memo').length], ['Vacaciones registradas', det.vac.length], ['Evaluaciones 360°', det.ev.length], ['Promedio 360° (1-5)', promedio]]} /></div>
      </div>
      <div className="card" style={{ marginTop: 14 }}><div className="card-title">Documentos y memos</div><Tabla cols={['Fecha', 'Categoría', 'Título']} filas={det.doc.map((x: any) => [x.fecha, x.categoria, x.titulo])} /></div>
      <Eval360 emp={e} lista={det.ev} recargar={() => abrir360(e)} />
    </Pagina> }
  return <Pagina titulo="Empleados" sub="Personal activo y de baja de la empresa seleccionada" acciones={<><button className="btn btn-primary" onClick={() => setF({ ...VACIO })}>+ Nuevo empleado</button><button className="btn btn-sec" onClick={importar}>⬇ Importar contratado</button><button className="btn btn-sec" onClick={() => setMasiva(true)}>📥 Carga masiva (Excel/CSV)</button><button className="btn btn-sec" disabled={vinculando} onClick={vincularTodos} title="Crea y vincula el usuario del portal de todos los empleados que aún no lo tienen">{vinculando ? 'Vinculando…' : '🔗 Crear/vincular accesos'}</button></>}>
    {masiva && <CargaMasivaEmpleados onClose={() => setMasiva(false)} onListo={() => cargar()} />}
    <Aviso />
    {accRes && <ResultadoAccesos r={accRes} onClose={() => setAccRes(null)} />}
    {msg && <div className="info-box" style={{ marginBottom: 10 }} onClick={() => setMsg('')}>{msg}</div>}
    {verCand && <div className="card" style={{ marginBottom: 12, border: '1px solid var(--accent)' }}><div style={{ display: 'flex', justifyContent: 'space-between' }}><div className="card-title">Candidatos de Selección listos para incorporar</div><button className="btn btn-sec" onClick={() => setVerCand(false)}>Cerrar</button></div>
      <div style={{ fontSize: 11, color: 'var(--text-3)', marginBottom: 8 }}>Solo se muestran candidatos de esta empresa en etapa Oferta o Contratado. Se considera apto quien completó la entrevista y la verificación de antecedentes. Se precargan sus datos de la ficha de ingreso.</div>
      {!cand.length ? <div className="empty">No hay candidatos pendientes de incorporar</div> : <Tabla cols={['Candidato', 'Proceso / cargo', 'Etapa', 'Entrevista', 'Verificación', 'Ficha de ingreso', '']} filas={cand.map(c => [c.nombre, (c.proceso || '') + ' · ' + (c.cargo || ''), c.etapa, c.entrevista ? '✅' : '—', c.verificacion ? '✅' : '—', c.ficha ? '✅' : '—', <button className={c.apto ? 'btn btn-ok' : 'btn btn-sec'} onClick={() => setImp({ c, cargo: c.cargo || '', area: '', fecha_ingreso: hoy(), tipo_contrato: 'plazo_fijo', fecha_fin_contrato: '', regimen: 'general', sueldo: 0 })}>{c.apto ? 'Incorporar' : 'Incorporar (fases incompletas)'}</button>])} />}</div>}
    {imp && <div className="modal-fondo no-print"><div className="card" style={{ width: 520, maxWidth: '95vw', padding: 20 }}><div className="card-title">Incorporar a {imp.c.nombre}</div>
      {!imp.c.apto && <div className="info-box" style={{ marginBottom: 8, color: 'var(--warn)' }}>⚠ Faltan fases: {[!imp.c.entrevista && 'entrevista', !imp.c.verificacion && 'verificación'].filter(Boolean).join(' y ')}. Puede incorporarlo igualmente si ya lo decidió.</div>}
      <div className="g2" style={{ gap: 10 }}>
        <Campo l="Cargo"><input value={imp.cargo} onChange={e => setImp({ ...imp, cargo: e.target.value })} /></Campo><Campo l="Área"><input value={imp.area} onChange={e => setImp({ ...imp, area: e.target.value })} /></Campo>
        <Campo l="Fecha de ingreso"><FechaInput value={imp.fecha_ingreso} onChange={e => setImp({ ...imp, fecha_ingreso: e.target.value })} /></Campo><Campo l="Sueldo básico (S/)"><MonedaInput value={imp.sueldo} onChange={e => setImp({ ...imp, sueldo: Number(e.target.value) })} /></Campo>
        <Campo l="Tipo de contrato"><select value={imp.tipo_contrato} onChange={e => setImp({ ...imp, tipo_contrato: e.target.value })}><option value="indeterminado">Plazo indeterminado</option><option value="plazo_fijo">Plazo fijo / modalidad</option><option value="tiempo_parcial">Tiempo parcial</option><option value="practicas">Prácticas</option></select></Campo>
        <Campo l="Fin de contrato"><FechaInput value={imp.fecha_fin_contrato} onChange={e => setImp({ ...imp, fecha_fin_contrato: e.target.value })} /></Campo></div>
      <div className="btn-row"><button className="btn btn-primary" onClick={async () => { try { const r = await api('importar-candidato', 'POST', { candidato_id: imp.c.id, cargo: imp.cargo, area: imp.area, fecha_ingreso: imp.fecha_ingreso, sueldo: imp.sueldo, tipo_contrato: imp.tipo_contrato, fecha_fin_contrato: imp.fecha_fin_contrato || null }); setImp(null); setCand(cand.filter(x => x.id !== imp.c.id)); await cargar(); setMsg(r.con_ficha ? '✅ Empleado creado con los datos de su ficha de ingreso. Revise y complete su ficha.' : '✅ Empleado creado. El candidato no había llenado la ficha de ingreso: complete sus datos.'); setF({ ...VACIO, ...r }) } catch (e: any) { setMsg(e.message); setImp(null) } }}>Crear empleado</button><button className="btn btn-sec" onClick={() => setImp(null)}>Cancelar</button></div></div></div>}
    {cese && <div className="modal-fondo no-print"><div className="card" style={{ width: 380, padding: 20 }}><div className="card-title">Registrar cese — {nom(cese)}</div>
      <Campo l="Fecha de cese"><FechaInput value={cese.fc || hoy()} onChange={e => setCese({ ...cese, fc: e.target.value })} /></Campo>
      <Campo l="Motivo"><select value={cese.m || 'Renuncia'} onChange={e => setCese({ ...cese, m: e.target.value })}>{['Renuncia', 'Vencimiento de contrato', 'Mutuo disenso', 'Despido por falta grave', 'Despido arbitrario', 'Término de periodo de prueba', 'Fallecimiento', 'Jubilación'].map(x => <option key={x}>{x}</option>)}</select></Campo>
      <div className="btn-row"><button className="btn btn-danger" onClick={async () => { await api('cesar', 'POST', { id: cese.id, fecha_cese: cese.fc || hoy(), motivo_cese: cese.m || 'Renuncia' }); setCese(null); cargar() }}>Confirmar cese</button><button className="btn btn-sec" onClick={() => setCese(null)}>Cancelar</button></div></div></div>}
    {f ? <div className="card"><div className="card-title">{f.id ? 'Editar' : 'Nuevo'} empleado</div>
      {(() => {
        const MONEY = /^(sueldo_basico|movilidad_monto|quinta_otros_ingresos|quinta_otros_retenido)$/
        const LISTAS: any = { cargo: unicos(lista.map(x => x.cargo)), area: unicos(lista.map(x => x.area)), sede: unicos(lista.map(x => x.sede)), jefe_inmediato: lista.filter(x => x.estado !== 'baja').map(x => x.apellidos + ', ' + x.nombres), banco: BANCOS, banco_cts: BANCOS }
        const I = (k: string, l: string, t = 'text', ph?: string) => <Campo key={k} l={l}>{t === 'date' ? <FechaInput value={f[k] ?? ''} onChange={e => setF({ ...f, [k]: e.target.value })} /> : MONEY.test(k) ? <MonedaInput value={f[k] ?? ''} onChange={e => setF({ ...f, [k]: e.target.value === '' ? 0 : Number(e.target.value) })} /> : <input type={t} list={LISTAS[k] ? 'dl-' + k : undefined} autoComplete={LISTAS[k] ? 'off' : undefined} placeholder={LISTAS[k] ? (ph || 'Elija de la lista o escriba') : ph} value={f[k] ?? ''} onChange={e => setF({ ...f, [k]: t === 'number' ? (e.target.value === '' && /^(tolerancia|refrigerio)_min$/.test(k) ? '' : Number(e.target.value)) : e.target.value })} />}</Campo>
        const hijos: any[] = Array.isArray(f.datos_extra?.hijos) ? f.datos_extra.hijos : []
        const setHijos = (h: any[]) => setF({ ...f, num_hijos: h.length, asignacion_familiar: h.length > 0 ? true : f.asignacion_familiar, datos_extra: { ...(f.datos_extra || {}), hijos: h } })
        const edad = (d: string) => { if (!d) return ''; const a = Math.floor((Date.now() - new Date(d).getTime()) / 31557600000); return a >= 0 ? a + ' años' : '' }
        const hh = (i: number, k: string, v: any) => setHijos(hijos.map((x, j) => j === i ? { ...x, [k]: v } : x))
        const sel = (k: string, l: string, ops: [string, string][], ph = '—') => <Campo l={l}><select value={f[k] ?? ''} onChange={e => setF({ ...f, [k]: e.target.value })}><option value="">{ph}</option>{ops.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Campo>
        return <>
          <Sec t="1. Datos personales">
            {f.id && <FotoEmpleadoAdmin empleadoId={f.id} />}
            <div className="g3" style={{ gap: 10 }}>{I('nombres', 'Nombres')}{I('apellidos', 'Apellidos')}{I('dni', 'DNI')}{I('fecha_nacimiento', 'Fecha de nacimiento', 'date')}
              {sel('sexo', 'Sexo', [['Masculino', 'Masculino'], ['Femenino', 'Femenino']])}{sel('estado_civil', 'Estado civil', ['Soltero(a)', 'Casado(a)', 'Conviviente', 'Divorciado(a)', 'Viudo(a)'].map(x => [x, x] as [string, string]))}{I('email', 'Correo electrónico', 'email')}{I('telefono', 'Celular / teléfono')}</div>
          </Sec>
          <Sec t="2. Domicilio">
            <div className="g3" style={{ gap: 10 }}><Ubigeo req v={{ departamento: f.datos_extra?.departamento, provincia: f.datos_extra?.provincia || f.ciudad, distrito: f.distrito }} onChange={u => setF({ ...f, ciudad: u.provincia, distrito: u.distrito, datos_extra: { ...(f.datos_extra || {}), departamento: u.departamento, provincia: u.provincia } })} />{I('direccion', 'Dirección (calle, número, referencia)')}</div>
          </Sec>
          <Sec t="3. Datos laborales">
            <div className="g3" style={{ gap: 10 }}>{Object.keys(LISTAS).map(k => <datalist key={k} id={'dl-' + k}>{LISTAS[k].map((x: string) => <option key={x} value={x} />)}</datalist>)}{I('cargo', 'Cargo')}{I('area', 'Área')}{I('sede', 'Sede')}{I('jefe_inmediato', 'Jefe inmediato')}
              <Campo l="Supervisor directo (comisiones/descansos)"><select value={f.supervisor_id || ''} onChange={e => setF({ ...f, supervisor_id: e.target.value })}><option value="">—</option>{lista.filter(x => x.id !== f.id && x.estado === 'activo').map(x => <option key={x.id} value={x.id}>{nom(x)}</option>)}</select></Campo>
              {sel('puesto_comercial', 'Puesto comercial', [['asesor', 'Asesor de ventas'], ['supervisor', 'Supervisor de ventas'], ['jefe', 'Jefe de ventas'], ['gerente', 'Gerente (comercial / de ventas)']], 'No comercial')}
              {I('fecha_ingreso', 'Fecha de ingreso', 'date')}{sel('tipo_contrato', 'Tipo de contrato', [['indeterminado', 'Plazo indeterminado'], ['plazo_fijo', 'Plazo fijo / modalidad'], ['tiempo_parcial', 'Tiempo parcial'], ['practicas', 'Prácticas']], 'Seleccione')}{I('fecha_fin_contrato', 'Fin de contrato', 'date')}
              {sel('regimen', 'Régimen laboral', [['general', 'General'], ['pequena', 'Pequeña empresa'], ['micro', 'Microempresa']], 'Seleccione')}{I('jornada_horas', 'Horas por día', 'number')}
              <Campo l="Usuario del sistema vinculado (portal y marcación)"><select value={f.usuario_id || ''} onChange={e => setF({ ...f, usuario_id: e.target.value })}><option value="">— ninguno —</option>{usuarios.map(u => <option key={u.id} value={u.id}>{u.nombre} ({u.rol})</option>)}</select></Campo></div>
          </Sec>
          <Sec t="3b. Horario de trabajo" n="Cada colaborador tiene su propio horario. Con él se calculan tardanzas, salida anticipada (requiere aprobación), horas extra (requieren aprobación) y el cierre automático si olvida marcar la salida. Vacío = horario de la sede (09:00–18:00).">
            <div className="g3" style={{ gap: 10 }}>
              {I('horario_ingreso', 'Hora de ingreso', 'time')}{I('horario_salida', 'Hora de salida', 'time')}{I('tolerancia_min', 'Tolerancia (min)', 'number', '5')}{I('refrigerio_min', 'Refrigerio (min)', 'number', '60')}
            </div>
          </Sec>
          <Sec t="4. Remuneración y pensiones">
            <div className="g3" style={{ gap: 10 }}>{I('sueldo_basico', 'Sueldo básico (S/)', 'number')}
              <Campo l="Movilidad (condición de trabajo)"><select value={f.movilidad_aplica ? 'si' : 'no'} onChange={e => setF({ ...f, movilidad_aplica: e.target.value === 'si', movilidad_monto: e.target.value === 'si' ? (f.movilidad_monto || 0) : 0 })}><option value="no">No corresponde</option><option value="si">Sí corresponde</option></select></Campo>
              {f.movilidad_aplica && I('movilidad_monto', 'Monto mensual de movilidad (S/)', 'number')}{sel('pension', 'Sistema de pensiones', [['ONP', 'ONP'], ['AFP', 'AFP'], ['NINGUNO', 'Ninguno']], 'Seleccione')}
              {f.pension === 'AFP' && <><Campo l="AFP"><select value={f.afp || ''} onChange={e => setF({ ...f, afp: e.target.value })}><option value="">—</option>{Object.keys(PARAM_DEF.afp).map(x => <option key={x}>{x}</option>)}</select></Campo>{sel('afp_comision', 'Comisión AFP', [['flujo', 'Sobre flujo'], ['mixta', 'Mixta']], 'Seleccione')}{I('cuspp', 'CUSPP')}</>}</div>
            {f.pension === 'AFP' && <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', fontSize: 11, color: 'var(--text-3)', margin: '4px 0 8px' }}><button type="button" className="btn btn-sec" disabled={!f.dni} onClick={() => { try { navigator.clipboard?.writeText(String(f.dni)) } catch {} window.open('https://www.gob.pe/597', '_blank') }}>🔎 Consultar CUSPP / AFP con el DNI</button><span>Copia el DNI y abre el servicio oficial de constancia de afiliación; copie el CUSPP en el campo de arriba.</span></div>}
            <div className="g3" style={{ gap: 10, marginTop: 6 }}>{I('quinta_otros_ingresos', 'Rentas 5.ª de otros empleadores (año)', 'number')}{I('quinta_otros_retenido', 'Retenido por otros empleadores', 'number')}</div>
            <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', marginTop: 6 }}><label className="chk"><input type="checkbox" checked={!!f.eps} onChange={e => setF({ ...f, eps: e.target.checked })} /> Tiene EPS</label><label className="chk"><input type="checkbox" checked={!!f.exonerado_5ta} onChange={e => setF({ ...f, exonerado_5ta: e.target.checked })} /> Exonerado de 5.ª categoría</label></div>
          </Sec>
          <Sec t="5. Cargas familiares" n="Un registro por cada hijo. Sirve para la asignación familiar (hijos menores de 18 años, o hasta 24 si cursan estudios superiores) y la inscripción como derechohabientes en EsSalud.">
            <label className="chk" style={{ marginBottom: 8 }}><input type="checkbox" checked={!!f.asignacion_familiar} onChange={e => setF({ ...f, asignacion_familiar: e.target.checked })} /> Percibe asignación familiar</label>
            {hijos.map((h, i) => <div key={i} style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 8, padding: 10, marginBottom: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}><b style={{ fontSize: 12 }}>Hijo(a) {i + 1}{h.fecha_nacimiento ? ' · ' + edad(h.fecha_nacimiento) : ''}</b><button type="button" className="btn btn-danger" style={{ fontSize: 11, padding: '3px 10px' }} onClick={() => { if (confirm('¿Quitar al hijo(a) ' + (i + 1) + ' de la ficha?')) setHijos(hijos.filter((_, j) => j !== i)) }}>Quitar</button></div>
              <div className="g3" style={{ gap: 10 }}>
                <Campo l="Nombres y apellidos"><input value={h.nombre || ''} onChange={e => hh(i, 'nombre', e.target.value)} /></Campo>
                <Campo l="DNI"><input value={h.dni || ''} maxLength={8} inputMode="numeric" onChange={e => hh(i, 'dni', e.target.value.replace(/\D/g, ''))} /></Campo>
                <Campo l="Fecha de nacimiento"><FechaInput value={h.fecha_nacimiento || ''} onChange={e => hh(i, 'fecha_nacimiento', e.target.value)} /></Campo>
                <Campo l="Sexo"><select value={h.sexo || ''} onChange={e => hh(i, 'sexo', e.target.value)}><option value="">—</option><option>Masculino</option><option>Femenino</option></select></Campo>
                <label className="chk" style={{ alignSelf: 'end' }}><input type="checkbox" checked={!!h.estudia} onChange={e => hh(i, 'estudia', e.target.checked)} /> Cursa estudios superiores</label></div></div>)}
            <button type="button" className="btn btn-sec" onClick={() => setHijos([...hijos, { nombre: '', dni: '', fecha_nacimiento: '', sexo: '', estudia: false }])}>+ Agregar hijo(a)</button>
            <span style={{ fontSize: 11, color: 'var(--text-3)', marginLeft: 10 }}>{hijos.length ? hijos.length + ' hijo(s) registrado(s)' : 'Sin hijos registrados'}</span>
          </Sec>
          <Sec t="6. Cuentas bancarias">
            <div className="g3" style={{ gap: 10 }}>{I('banco', 'Banco (pago de sueldo)')}{I('cuenta', 'N.º de cuenta')}{I('cci', 'CCI (20 dígitos)')}{I('banco_cts', 'Banco CTS')}{I('cuenta_cts', 'Cuenta CTS')}</div>
          </Sec>
          <Sec t="7. Contacto de emergencia">
            <div className="g3" style={{ gap: 10 }}>{I('contacto_emergencia', 'Nombre completo')}<Campo l="Parentesco"><input value={f.datos_extra?.parentesco_emergencia || ''} onChange={e => setF({ ...f, datos_extra: { ...(f.datos_extra || {}), parentesco_emergencia: e.target.value } })} /></Campo>{I('telefono_emergencia', 'Teléfono')}</div>
          </Sec>
        </>
      })()}
      {!f.id && <label className="chk" style={{ marginTop: 4 }}><input type="checkbox" checked={crearAcc} onChange={e => setCrearAcc(e.target.checked)} /> Crear su acceso al portal y a la marcación de asistencia (se le envía un enlace al correo para crear su contraseña)</label>}
      <div className="btn-row" style={{ marginTop: 12 }}><button className="btn btn-primary" onClick={guardar} disabled={!f.nombres || !f.apellidos || !f.fecha_ingreso}>Guardar</button><button className="btn btn-sec" onClick={() => setF(null)}>Cancelar</button></div></div>
    : <div className="card">
      <div style={{ display: 'flex', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
        <input placeholder="Buscar nombre, DNI, cargo o área…" value={q} onChange={e => setQ(e.target.value)} style={{ flex: 1, minWidth: 200 }} />
        <select value={area} onChange={e => setArea(e.target.value)} style={{ minWidth: 160 }}><option value="">Todas las áreas</option>{areas.map(a => <option key={a} value={a}>{a}</option>)}</select>
        <select value={filtro} onChange={e => setFiltro(e.target.value)}><option value="activo">Activos</option><option value="baja">De baja</option><option value="todos">Todos</option></select></div>
      <Tabla cols={['Empleado', 'DNI', 'Cargo / Área', 'Ingreso', 'Sueldo', 'Estado', 'Portal', '']} filas={filas.map(e => [nom(e), e.dni, (e.cargo || '') + (e.area ? ' · ' + e.area : ''), e.fecha_ingreso, S(e.sueldo_basico), e.estado === 'activo' ? '🟢 activo' : '🔴 baja ' + (e.fecha_cese || ''), e.usuario_id ? '✔ vinculado' : <span style={{ color: 'var(--warn)' }}>sin usuario</span>,
        <div style={{ display: 'flex', gap: 4 }}><button className="btn btn-sec" onClick={() => abrir360(e)}>360°</button><button className="btn btn-sec" onClick={() => setF({ ...VACIO, ...e })}>Editar</button>{e.estado === 'activo' && <button className="btn btn-danger" onClick={() => setCese(e)}>Cese</button>}</div>])} /></div>}
  </Pagina>
}
const COMP = ['Resultados', 'Trabajo en equipo', 'Comunicación', 'Liderazgo', 'Compromiso', 'Orientación al cliente']
function Eval360({ emp, lista, recargar }: any) {
  const [p, setP] = useState<any>({}); const [rel, setRel] = useState('jefe'); const [ev, setEv] = useState(''); const [c, setC] = useState('')
  const guardar = async () => { await api('eval360', 'POST', { empleado_id: emp.id, periodo: hoy().substring(0, 4), evaluador: ev, relacion: rel, puntajes: p, comentario: c }); setP({}); setEv(''); setC(''); recargar() }
  return <div className="card" style={{ marginTop: 14 }}><div className="card-title">Evaluación 360° (jefe, pares, subordinados, autoevaluación)</div>
    <div className="g3" style={{ gap: 10 }}><Campo l="Evaluador"><input value={ev} onChange={e => setEv(e.target.value)} /></Campo><Campo l="Relación"><select value={rel} onChange={e => setRel(e.target.value)}>{['jefe', 'par', 'subordinado', 'autoevaluación', 'cliente interno'].map(x => <option key={x}>{x}</option>)}</select></Campo>
      {COMP.map(k => <Campo key={k} l={k + ' (1-5)'}><input type="number" min={1} max={5} value={p[k] || ''} onChange={e => setP({ ...p, [k]: Number(e.target.value) })} /></Campo>)}</div>
    <Campo l="Comentario"><textarea value={c} onChange={e => setC(e.target.value)} rows={2} /></Campo>
    <button className="btn btn-primary" onClick={guardar} disabled={!ev || !Object.keys(p).length}>Registrar evaluación</button>
    <div style={{ marginTop: 10 }}><Tabla cols={['Evaluador', 'Relación', 'Promedio', 'Comentario']} filas={lista.map((x: any) => { const v = Object.values<number>(x.puntajes || {}); return [x.evaluador, x.relacion, (v.reduce((a, b) => a + Number(b), 0) / Math.max(1, v.length)).toFixed(1), x.comentario] })} /></div></div>
}
