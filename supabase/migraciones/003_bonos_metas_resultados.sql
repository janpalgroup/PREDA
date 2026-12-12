-- v87: bonos condicionados a metas + resultados manuales por periodo (idempotente)
ALTER TABLE preda_bonos_programados ADD COLUMN IF NOT EXISTS meta_tipo TEXT DEFAULT 'ninguna';  -- ninguna | ventas_cant | ventas_monto | manual
ALTER TABLE preda_bonos_programados ADD COLUMN IF NOT EXISTS meta_valor NUMERIC(14,2);
ALTER TABLE preda_bonos_programados ADD COLUMN IF NOT EXISTS escalas JSONB;                      -- [{desde:100,pct:100},{desde:80,pct:50}]
CREATE TABLE IF NOT EXISTS preda_bonos_resultados (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  empresa_id UUID NOT NULL,
  bono_id UUID NOT NULL,
  periodo TEXT NOT NULL,            -- AAAA-MM en que se paga
  logro NUMERIC(7,2) NOT NULL,      -- % de cumplimiento de la meta
  notas TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE preda_bonos_resultados DISABLE ROW LEVEL SECURITY;
CREATE UNIQUE INDEX IF NOT EXISTS uq_bonos_res ON preda_bonos_resultados (bono_id, periodo);
