'use client'
import { csv as exportarExcel } from '@/components/RrhhUi'
// Resultado de vincular/crear accesos al portal: cuántos, cuáles se omitieron y los enlaces de activación (se muestran una sola vez)
export default function ResultadoAccesos({ r, onClose }: { r: any; onClose?: () => void }) {
  if (!r) return null
  if (r.error) return <div className="info-box" style={{ color: 'var(--err)' }}>No se pudieron vincular los accesos: {r.error}</div>
  const csv = () => exportarExcel('enlaces_activacion.xlsx', [['Empleado', 'Correo', 'Enlace de activación (72 h, un solo uso)', 'Correo enviado'], ...r.enlaces.map((x: any) => [x.empleado, x.email, x.link, x.correo ? 'Sí' : 'No'])])
  const sinCorreo = (r.enlaces || []).filter((x: any) => !x.correo).length
  return <div className="info-box" style={{ marginTop: 10 }}>
    <b>Accesos al portal:</b> {r.vinculados} vinculados a un usuario existente · {r.creados} usuarios nuevos creados · {r.omitidos.length} sin vincular (de {r.revisados} empleados sin acceso).
    {r.enlaces.length > 0 && <div style={{ marginTop: 6, fontSize: 12 }}>A cada usuario nuevo se le generó un enlace para crear su contraseña. {sinCorreo ? <b style={{ color: 'var(--warn)' }}>{sinCorreo} no se enviaron por correo (el envío de correos no está configurado o falló): descargue la lista y entregue cada enlace.</b> : 'Todos se enviaron por correo.'} <button className="btn btn-sec" style={{ fontSize: 11, marginLeft: 6 }} onClick={csv}>⬇ Descargar enlaces (CSV)</button><div style={{ color: 'var(--text-3)' }}>Por seguridad esta lista no se vuelve a mostrar; los enlaces vencen en 72 horas.</div></div>}
    {r.omitidos.length > 0 && <details style={{ marginTop: 6, fontSize: 12 }}><summary style={{ cursor: 'pointer' }}>Ver los {r.omitidos.length} sin vincular y el motivo</summary>{r.omitidos.slice(0, 200).map((x: any, i: number) => <div key={i} style={{ color: 'var(--text-3)' }}>{x.empleado}: {x.motivo}</div>)}</details>}
    {onClose && <button className="btn btn-sec" style={{ fontSize: 11, marginTop: 8 }} onClick={onClose}>Cerrar</button>}
  </div>
}
