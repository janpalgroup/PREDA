-- PREDA: todas las migraciones 002-010 juntas. Pegar en Supabase > SQL Editor > Run. Es seguro repetirlo.
-- ===== 002_bonos_remuneracion_catalogo.sql =====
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

-- ===== 003_bonos_metas_resultados.sql =====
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

-- ===== 004_ciclo_movimientos_prestamos.sql =====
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

-- ===== 005_objetivos_capacitaciones_presupuesto.sql =====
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

-- ===== 006_encuestas.sql =====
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

-- ===== 007_talento_9box.sql =====
-- v91: evaluación de talento (matriz 9-box) y plan de sucesión (idempotente)
CREATE TABLE IF NOT EXISTS preda_talento (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY, empresa_id UUID NOT NULL, empleado_id UUID NOT NULL,
  periodo TEXT NOT NULL,                 -- p. ej. 2026-S2 o 2026
  desempeno INT NOT NULL, potencial INT NOT NULL,   -- 1 (bajo) a 3 (alto)
  puesto_sucesion TEXT, preparacion TEXT,           -- preparacion: listo | 1-2 | 3+
  comentario TEXT, evaluador TEXT, created_at TIMESTAMPTZ DEFAULT NOW());
ALTER TABLE preda_talento DISABLE ROW LEVEL SECURITY;
CREATE UNIQUE INDEX IF NOT EXISTS uq_talento ON preda_talento (empresa_id, empleado_id, periodo);

-- ===== 008_cv_mejorado_expediente.sql =====
-- v95: guarda el CV mejorado (Harvard/ATS) en el expediente para que la búsqueda de ofertas lo use (idempotente)
ALTER TABLE IF EXISTS preda_expedientes ADD COLUMN IF NOT EXISTS cv_mejorado TEXT;

-- ===== 009_comisiones_detalle.sql =====
-- v98: detalle de comisión por venta (firma de minuta, comentarios) y departamento del proyecto (idempotente)
ALTER TABLE IF EXISTS preda_com_ventas ADD COLUMN IF NOT EXISTS firmo_minuta BOOLEAN DEFAULT TRUE;
ALTER TABLE IF EXISTS preda_com_ventas ADD COLUMN IF NOT EXISTS comentarios TEXT;
ALTER TABLE IF EXISTS preda_com_proyectos ADD COLUMN IF NOT EXISTS departamento TEXT;
NOTIFY pgrst, 'reload schema';   -- que la API vea las columnas nuevas sin esperar

-- ===== 010_inicial_exigida.sql =====
-- % de inicial que exige el banco en cada venta (10 %, 20 % o más). Idempotente: solo agrega, no borra ni modifica datos.
ALTER TABLE IF EXISTS preda_com_ventas ADD COLUMN IF NOT EXISTS inicial_exigida_pct NUMERIC DEFAULT 0;

-- ===== 011_alertas_empleo.sql =====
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

-- ===== 012_alertas_modalidad.sql =====
ALTER TABLE preda_alertas_empleo ADD COLUMN IF NOT EXISTS modalidades JSONB DEFAULT '[]'::jsonb;

-- ===== 013_alertas_empresas.sql =====
ALTER TABLE preda_alertas_empleo ADD COLUMN IF NOT EXISTS empresas JSONB DEFAULT '[]'::jsonb;
NOTIFY pgrst, 'reload schema';
