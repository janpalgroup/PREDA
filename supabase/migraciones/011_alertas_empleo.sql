-- Alertas por correo de ofertas de empleo que calzan con el CV mejorado (módulo Empleabilidad).
CREATE TABLE IF NOT EXISTS preda_alertas_empleo (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  empresa_id UUID NOT NULL,
  expediente_id UUID REFERENCES preda_expedientes(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  cargos JSONB DEFAULT '[]'::jsonb,
  departamento TEXT, provincia TEXT, distritos JSONB DEFAULT '[]'::jsonb,
  sector TEXT DEFAULT 'privado',
  dias INTEGER DEFAULT 7,
  min_compat INTEGER DEFAULT 70,
  frecuencia TEXT DEFAULT 'diaria',
  activa BOOLEAN DEFAULT true,
  token TEXT DEFAULT replace(gen_random_uuid()::text, '-', ''),
  ultima_envio TIMESTAMPTZ,
  enviados JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_alertas_empleo_empresa ON preda_alertas_empleo (empresa_id, activa);
ALTER TABLE preda_alertas_empleo DISABLE ROW LEVEL SECURITY;
NOTIFY pgrst, 'reload schema';
