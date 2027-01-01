import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import bcrypt from 'bcryptjs'
export async function GET(req: NextRequest) {
  const secret = req.nextUrl.searchParams.get('secret')
  const pass   = req.nextUrl.searchParams.get('pass') || ''
  // Ruta de emergencia: solo existe si defines RESET_SECRET (12+ caracteres) en Vercel. Sin esa variable está apagada.
  const esperado = process.env.RESET_SECRET || ''
  if (esperado.length < 12) return NextResponse.json({error:'No disponible'},{status:404})
  if (secret !== esperado) return NextResponse.json({error:'No autorizado'},{status:403})
  if (pass.length < 10) return NextResponse.json({error:'Indica pass con 10 o más caracteres'},{status:400})
  const hash = await bcrypt.hash(pass,10)
  const {data,error} = await supabaseAdmin().from('preda_usuarios').upsert({nombre:'Administrador',email:'admin@preda.com',password:hash,rol:'admin',activo:true},{onConflict:'email'}).select().single()
  if (error) return NextResponse.json({error:error.message},{status:500})
  return NextResponse.json({ok:true,email:data.email})
}
