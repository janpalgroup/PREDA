// Ingreso/salida del empleado, movimientos de personal y préstamos con descuento en planilla.
export const TAREAS_INGRESO = ['Recibir documentos de ingreso (DNI, CV, antecedentes)', 'Firmar contrato de trabajo', 'Registrar en T-Registro / PLAME', 'Afiliar a EsSalud y elegir sistema de pensiones', 'Entregar reglamento interno y política de seguridad', 'Inducción general y presentación al equipo', 'Entregar equipos y herramientas', 'Crear accesos (correo, sistemas)', 'Examen médico ocupacional', 'Definir objetivos del periodo de prueba']
export const TAREAS_SALIDA = ['Carta de renuncia o de cese firmada', 'Entregar equipos, llaves y credenciales', 'Revocar accesos a sistemas y correo', 'Traspaso de funciones y pendientes', 'Calcular y pagar liquidación de beneficios sociales', 'Entregar certificado de trabajo', 'Baja en T-Registro / PLAME', 'Entrevista de salida', 'Examen médico de retiro']
export const TIPOS_MOV: Record<string, string> = { sueldo: 'Cambio de sueldo', cargo: 'Cambio de cargo', area: 'Cambio de área', sede: 'Cambio de sede', jefe: 'Cambio de jefe inmediato' }
export const CAMPO_MOV: Record<string, string> = { sueldo: 'sueldo_basico', cargo: 'cargo', area: 'area', sede: 'sede', jefe: 'jefe_inmediato' }
const idx = (ym: string) => { const [a, m] = ym.split('-').map(Number); return a * 12 + (m - 1) }
// Cuota del préstamo que toca descontar en el periodo (AAAA-MM); la última cuota ajusta los centavos.
export function cuotaDelPeriodo(pr: any, periodo: string): number {
  if (!pr || pr.activo === false) return 0; const d = String(pr.desde || '').substring(0, 7); if (!/^\d{4}-\d{2}$/.test(d) || !/^\d{4}-\d{2}$/.test(periodo)) return 0
  const n = Math.max(1, Math.floor(Number(pr.cuotas) || 1)), k = idx(periodo) - idx(d); if (k < 0 || k >= n) return 0
  const monto = Number(pr.monto) || 0, base = Math.floor(monto / n * 100) / 100
  return Math.round((k === n - 1 ? monto - base * (n - 1) : base) * 100) / 100
}
export function descuentosPrestamos(prs: any[], empId: string, periodo: string, existentes: any[]): any[] {
  const ya = new Set((existentes || []).map((x: any) => x.prestamo_id).filter(Boolean)); const out: any[] = []
  for (const pr of prs || []) { if (pr.empleado_id !== empId || ya.has(pr.id)) continue; const m = cuotaDelPeriodo(pr, periodo); if (m > 0) out.push({ concepto: `${pr.tipo === 'prestamo' ? 'Cuota de préstamo' : 'Descuento de adelanto'}${pr.concepto ? ' – ' + pr.concepto : ''} (${idx(periodo) - idx(String(pr.desde).substring(0, 7)) + 1}/${pr.cuotas})`, monto: m, tipo: 'descuento', afecto: false, prestamo_id: pr.id, origen: 'prestamo' }) }
  return out
}
