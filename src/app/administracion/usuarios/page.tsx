import { redirect } from 'next/navigation'
// Los usuarios ahora se administran junto a las empresas en Configuración → Empresas y usuarios
export default function P() { redirect('/administracion/config') }
