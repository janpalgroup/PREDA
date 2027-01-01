-- v41: bonos programados del personal, tipo de remuneración y catálogo de productos/proyectos (idempotente, no borra nada)
CREATE TABLE IF NOT EXISTS preda_bonos_programados (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  empresa_id UUID NOT NULL,
  empleado_id UUID NOT NULL,
  concepto TEXT NOT NULL,
  monto NUMERIC(12,2) NOT NULL DEFAULT 0,
  periodicidad TEXT NOT NULL DEFAULT 'anual',   -- mensual | trimestral | semestral | anual | unico
  desde DATE NOT NULL,                          -- mes del primer pago (se usa año-mes)
  hasta DATE,                                   -- opcional: último mes en que se paga
  afecto BOOLEAN DEFAULT TRUE,                  -- afecto a descuentos de ley (como remuneración)
  activo BOOLEAN DEFAULT TRUE,
  notas TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE preda_bonos_programados DISABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_bonos_prog_emp ON preda_bonos_programados (empresa_id, empleado_id);
ALTER TABLE preda_empleados ADD COLUMN IF NOT EXISTS tipo_remuneracion TEXT;          -- 'fijo' (sueldo fijo + bonos) | 'comercial' (sueldo variable + comisiones)
ALTER TABLE preda_com_proyectos ADD COLUMN IF NOT EXISTS tipo TEXT DEFAULT 'proyecto';  -- 'proyecto' | 'producto' | 'servicio'
ALTER TABLE preda_com_proyectos ADD COLUMN IF NOT EXISTS categoria TEXT;
ALTER TABLE preda_com_proyectos ADD COLUMN IF NOT EXISTS precio_lista NUMERIC(14,2);
ALTER TABLE preda_com_proyectos ADD COLUMN IF NOT EXISTS activo BOOLEAN DEFAULT TRUE;
