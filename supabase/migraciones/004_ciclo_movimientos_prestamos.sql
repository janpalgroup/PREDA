-- v88: ingreso/salida (checklists), movimientos de personal y préstamos/adelantos (idempotente)
CREATE TABLE IF NOT EXISTS preda_tareas_ciclo (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY, empresa_id UUID NOT NULL, empleado_id UUID NOT NULL,
  tipo TEXT NOT NULL, titulo TEXT NOT NULL, responsable TEXT, vence DATE, hecha BOOLEAN DEFAULT FALSE, hecha_en TIMESTAMPTZ, notas TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW());
ALTER TABLE preda_tareas_ciclo DISABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_tareas_ciclo ON preda_tareas_ciclo (empresa_id, empleado_id);
CREATE TABLE IF NOT EXISTS preda_movimientos (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY, empresa_id UUID NOT NULL, empleado_id UUID NOT NULL,
  fecha DATE NOT NULL, tipo TEXT NOT NULL, anterior TEXT, nuevo TEXT, motivo TEXT, registrado_por TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW());
ALTER TABLE preda_movimientos DISABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_mov_emp ON preda_movimientos (empresa_id, empleado_id);
CREATE TABLE IF NOT EXISTS preda_prestamos (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY, empresa_id UUID NOT NULL, empleado_id UUID NOT NULL,
  tipo TEXT NOT NULL DEFAULT 'adelanto', concepto TEXT, monto NUMERIC(12,2) NOT NULL, cuotas INT NOT NULL DEFAULT 1,
  desde DATE NOT NULL, activo BOOLEAN DEFAULT TRUE, notas TEXT, created_at TIMESTAMPTZ DEFAULT NOW());
ALTER TABLE preda_prestamos DISABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_prest_emp ON preda_prestamos (empresa_id, empleado_id);
