-- v91: evaluación de talento (matriz 9-box) y plan de sucesión (idempotente)
CREATE TABLE IF NOT EXISTS preda_talento (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY, empresa_id UUID NOT NULL, empleado_id UUID NOT NULL,
  periodo TEXT NOT NULL,                 -- p. ej. 2026-S2 o 2026
  desempeno INT NOT NULL, potencial INT NOT NULL,   -- 1 (bajo) a 3 (alto)
  puesto_sucesion TEXT, preparacion TEXT,           -- preparacion: listo | 1-2 | 3+
  comentario TEXT, evaluador TEXT, created_at TIMESTAMPTZ DEFAULT NOW());
ALTER TABLE preda_talento DISABLE ROW LEVEL SECURITY;
CREATE UNIQUE INDEX IF NOT EXISTS uq_talento ON preda_talento (empresa_id, empleado_id, periodo);
