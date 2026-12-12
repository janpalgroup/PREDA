-- v89: objetivos por periodo, capacitaciones y presupuesto de planilla (idempotente)
CREATE TABLE IF NOT EXISTS preda_objetivos (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY, empresa_id UUID NOT NULL, empleado_id UUID NOT NULL,
  periodo TEXT NOT NULL, titulo TEXT NOT NULL, meta NUMERIC(14,2) NOT NULL DEFAULT 100, logro NUMERIC(14,2) NOT NULL DEFAULT 0,
  unidad TEXT, peso NUMERIC(6,2) NOT NULL DEFAULT 1, notas TEXT, created_at TIMESTAMPTZ DEFAULT NOW());
ALTER TABLE preda_objetivos DISABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_obj_emp ON preda_objetivos (empresa_id, empleado_id, periodo);
CREATE TABLE IF NOT EXISTS preda_capacitaciones (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY, empresa_id UUID NOT NULL, empleado_id UUID NOT NULL,
  titulo TEXT NOT NULL, fecha DATE NOT NULL, horas NUMERIC(6,1) DEFAULT 0, proveedor TEXT, costo NUMERIC(12,2) DEFAULT 0,
  asistio BOOLEAN DEFAULT TRUE, nota NUMERIC(5,2), certificado BOOLEAN DEFAULT FALSE, notas TEXT, created_at TIMESTAMPTZ DEFAULT NOW());
ALTER TABLE preda_capacitaciones DISABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_cap_emp ON preda_capacitaciones (empresa_id, empleado_id);
CREATE TABLE IF NOT EXISTS preda_presupuesto (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY, empresa_id UUID NOT NULL, periodo TEXT NOT NULL, monto NUMERIC(14,2) NOT NULL DEFAULT 0, created_at TIMESTAMPTZ DEFAULT NOW());
ALTER TABLE preda_presupuesto DISABLE ROW LEVEL SECURITY;
CREATE UNIQUE INDEX IF NOT EXISTS uq_presup ON preda_presupuesto (empresa_id, periodo);
