import type { Metadata, Viewport } from 'next'
import './globals.css'
export const metadata: Metadata = { title: 'PREDA Suite v2', description: 'Suite Integral de Gestión del Talento', manifest: '/manifest.json', icons: { icon: '/icon-192.png', apple: '/icon-192.png' } }
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#060b18' }
// Aplica el tema guardado antes de pintar (evita parpadeo)
const TEMA = "try{var t=localStorage.getItem('preda_tema');if(t==='light'||t==='dark')document.documentElement.setAttribute('data-theme',t)}catch(e){}"
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="es" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: TEMA }} /><script dangerouslySetInnerHTML={{ __html: "if('serviceWorker' in navigator){window.addEventListener('load',function(){navigator.serviceWorker.register('/sw.js').catch(function(){})})}" }} /></head><body>{children}</body></html>
}
