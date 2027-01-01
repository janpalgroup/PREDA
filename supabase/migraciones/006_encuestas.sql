-- v90: encuestas de clima y de salida con enlace público anónimo (idempotente)
CREATE TABLE IF NOT EXISTS preda_encuestas (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY, empresa_id UUID NOT NULL, tipo TEXT NOT NULL DEFAULT 'clima',
  titulo TEXT NOT NULL, token TEXT NOT NULL, preguntas JSONB NOT NULL, empleado_id UUID, max_respuestas INT,
  activa BOOLEAN DEFAULT TRUE, expira TIMESTAMPTZ, created_at TIMESTAMPTZ DEFAULT NOW());
ALTER TABLE preda_encuestas DISABLE ROW LEVEL SECURITY;
CREATE UNIQUE INDEX IF NOT EXISTS uq_encuesta_token ON preda_encuestas (token);
CREATE TABLE IF NOT EXISTS preda_encuesta_resp (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY, empresa_id UUID NOT NULL, encuesta_id UUID NOT NULL,
  respuestas JSONB NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW());
ALTER TABLE preda_encuesta_resp DISABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_enc_resp ON preda_encuesta_resp (encuesta_id);
