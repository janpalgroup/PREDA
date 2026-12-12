// Moneda de la empresa (se elige en Administración → Configuración → Empresas). Por defecto soles.
export const MONEDAS: Record<string, { s: string; n: string }> = { PEN: { s: 'S/', n: 'Soles (S/)' }, USD: { s: 'US$', n: 'Dólares (US$)' }, EUR: { s: '€', n: 'Euros (€)' }, CLP: { s: 'CLP$', n: 'Peso chileno (CLP$)' }, COP: { s: 'COP$', n: 'Peso colombiano (COP$)' }, MXN: { s: 'MX$', n: 'Peso mexicano (MX$)' }, BOB: { s: 'Bs', n: 'Boliviano (Bs)' }, ARS: { s: 'AR$', n: 'Peso argentino (AR$)' } }
let cod = 'PEN'
export const setMoneda = (c: string) => { cod = MONEDAS[c] ? c : 'PEN' }
export const simbolo = () => MONEDAS[cod].s
export const dinero = (n: any) => simbolo() + ' ' + Number(n || 0).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
import { textoConFechas } from '@/lib/fecha'
export const M = (t: string) => textoConFechas(t.replace(/S\//g, simbolo()))   // reemplaza "S/" en etiquetas
