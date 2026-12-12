-- ══════════════════════════════════════════════════════════════
-- PREDA SUITE v18 — SEGURO: NO BORRA DATOS. Se puede ejecutar varias veces.
-- Supabase → SQL Editor → New query → pegar todo → Run
-- ══════════════════════════════════════════════════════════════
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS preda_usuarios (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  nombre TEXT NOT NULL, email TEXT NOT NULL UNIQUE, password TEXT NOT NULL,
  rol TEXT NOT NULL DEFAULT 'analista' CHECK (rol IN ('admin','admin_empresa','supervisor','gerencia','analista','planillero','colaborador')),
  activo BOOLEAN DEFAULT true, created_at TIMESTAMPTZ DEFAULT NOW(), updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS preda_config (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  clave TEXT NOT NULL UNIQUE, valor TEXT, updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS preda_empresas (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  nombre TEXT NOT NULL, ruc TEXT, sector TEXT, contacto TEXT, email TEXT, telefono TEXT,
  ciudad TEXT DEFAULT 'Lima', notas TEXT, usuario_id UUID REFERENCES preda_usuarios(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS preda_procesos (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  nombre TEXT NOT NULL, empresa TEXT, empresa_id UUID REFERENCES preda_empresas(id) ON DELETE SET NULL,
  cargo TEXT, deadline TEXT, estado TEXT DEFAULT 'activo' CHECK (estado IN ('activo','cerrado','pausado')),
  modalidad TEXT DEFAULT 'Presencial', ciudad TEXT DEFAULT 'Lima', descripcion TEXT, requisitos TEXT,
  usuario_id UUID REFERENCES preda_usuarios(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(), updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS preda_candidatos (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  proceso_id UUID REFERENCES preda_procesos(id) ON DELETE SET NULL,
  nombre TEXT NOT NULL, email TEXT, telefono TEXT, dni TEXT, cargo TEXT,
  score INTEGER, ats_score INTEGER,
  etapa TEXT DEFAULT 'cv' CHECK (etapa IN ('cv','entrevista','shortlist','oferta','contratado','descartado')),
  cv_text TEXT, resultado TEXT, cv_mejorado TEXT, datos_dni JSONB, aprobado BOOLEAN DEFAULT false,
  fecha TEXT, ultima_interaccion TIMESTAMPTZ DEFAULT NOW(),
  usuario_id UUID REFERENCES preda_usuarios(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(), updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS preda_expedientes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  dni TEXT, nombre TEXT, email TEXT, telefono TEXT, linkedin TEXT,
  ciudad TEXT DEFAULT 'Lima', pais TEXT DEFAULT 'Peru',
  cargo_objetivo TEXT, rubro TEXT, resumen TEXT, disponibilidad TEXT, pretension_salarial TEXT,
  cv_texto TEXT, datos_dni JSONB,
  usuario_id UUID REFERENCES preda_usuarios(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(), updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS preda_postulaciones (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  expediente_id UUID REFERENCES preda_expedientes(id) ON DELETE SET NULL,
  plataforma TEXT DEFAULT 'LinkedIn', empresa TEXT, cargo TEXT, link TEXT, fecha_postulacion TEXT,
  estado TEXT DEFAULT 'postulado' CHECK (estado IN ('postulado','visto','entrevista','oferta','rechazado','aceptado')),
  compatibilidad INTEGER, salario_ofrecido TEXT, notas TEXT, checklist BOOLEAN DEFAULT false,
  usuario_id UUID REFERENCES preda_usuarios(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(), updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS preda_seguimiento (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  postulacion_id UUID REFERENCES preda_postulaciones(id) ON DELETE CASCADE,
  tipo TEXT DEFAULT 'email' CHECK (tipo IN ('llamada','email','entrevista','feedback','oferta','otro')),
  fecha TEXT, descripcion TEXT, resultado TEXT, proximo_paso TEXT,
  usuario_id UUID REFERENCES preda_usuarios(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE preda_usuarios      DISABLE ROW LEVEL SECURITY;
ALTER TABLE preda_config        DISABLE ROW LEVEL SECURITY;
ALTER TABLE preda_empresas      DISABLE ROW LEVEL SECURITY;
ALTER TABLE preda_procesos      DISABLE ROW LEVEL SECURITY;
ALTER TABLE preda_candidatos    DISABLE ROW LEVEL SECURITY;
ALTER TABLE preda_expedientes   DISABLE ROW LEVEL SECURITY;
ALTER TABLE preda_postulaciones DISABLE ROW LEVEL SECURITY;
ALTER TABLE preda_seguimiento   DISABLE ROW LEVEL SECURITY;

INSERT INTO preda_usuarios (nombre, email, password, rol, activo)
VALUES ('Administrador','admin@preda.com','$2a$10$Ks5q0.V8MDSqkpaDHjGkIezIYeJWZ54GroB5FafXixHZ3gaZDdbse','admin',true)
ON CONFLICT (email) DO NOTHING;



-- ══ v17: roles, evaluación por dimensiones, entrevistas, informes, audio ══
ALTER TABLE preda_usuarios DROP CONSTRAINT IF EXISTS preda_usuarios_rol_check;
ALTER TABLE preda_usuarios ADD CONSTRAINT preda_usuarios_rol_check CHECK (rol IN ('admin','admin_empresa','supervisor','gerencia','analista','planillero','colaborador'));

ALTER TABLE preda_candidatos ADD COLUMN IF NOT EXISTS dimensiones JSONB;
ALTER TABLE preda_candidatos ADD COLUMN IF NOT EXISTS resumen TEXT;
ALTER TABLE preda_candidatos ADD COLUMN IF NOT EXISTS archivo_cv TEXT;

CREATE TABLE IF NOT EXISTS preda_entrevistas (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  proceso_id UUID REFERENCES preda_procesos(id) ON DELETE SET NULL,
  candidato_id UUID REFERENCES preda_candidatos(id) ON DELETE SET NULL,
  candidato_nombre TEXT, cargo TEXT, tipo TEXT,
  preguntas JSONB DEFAULT '[]'::jsonb,
  informe TEXT, perfil JSONB, puntaje INTEGER,
  usuario_id UUID REFERENCES preda_usuarios(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(), updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS preda_informes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  tipo TEXT NOT NULL,
  proceso_id UUID REFERENCES preda_procesos(id) ON DELETE SET NULL,
  candidato_id UUID REFERENCES preda_candidatos(id) ON DELETE SET NULL,
  titulo TEXT, contenido TEXT, datos JSONB,
  usuario_id UUID REFERENCES preda_usuarios(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_informes_proceso ON preda_informes(proceso_id, tipo);
CREATE INDEX IF NOT EXISTS idx_entrevistas_cand ON preda_entrevistas(candidato_id);
ALTER TABLE preda_entrevistas DISABLE ROW LEVEL SECURITY;
ALTER TABLE preda_informes    DISABLE ROW LEVEL SECURITY;

INSERT INTO storage.buckets (id, name, public) VALUES ('preda-audio','preda-audio',false) ON CONFLICT (id) DO NOTHING;

-- ══ v18: Empleabilidad (expediente ampliado, analisis de perfil, ofertas, practica de entrevista) ══
ALTER TABLE preda_expedientes ADD COLUMN IF NOT EXISTS facebook TEXT;
ALTER TABLE preda_expedientes ADD COLUMN IF NOT EXISTS instagram TEXT;
ALTER TABLE preda_expedientes ADD COLUMN IF NOT EXISTS tiktok TEXT;
ALTER TABLE preda_expedientes ADD COLUMN IF NOT EXISTS portafolio TEXT;
ALTER TABLE preda_expedientes ADD COLUMN IF NOT EXISTS cargos_objetivo JSONB DEFAULT '[]'::jsonb;
ALTER TABLE preda_expedientes ADD COLUMN IF NOT EXISTS rubros JSONB DEFAULT '[]'::jsonb;
ALTER TABLE preda_expedientes ADD COLUMN IF NOT EXISTS modalidad TEXT;
ALTER TABLE preda_expedientes ADD COLUMN IF NOT EXISTS distrito TEXT;
ALTER TABLE preda_expedientes ADD COLUMN IF NOT EXISTS cv_archivo TEXT;
ALTER TABLE preda_expedientes ADD COLUMN IF NOT EXISTS cv_actualizado TIMESTAMPTZ;
ALTER TABLE preda_expedientes ADD COLUMN IF NOT EXISTS analisis_perfil JSONB;
ALTER TABLE preda_expedientes ADD COLUMN IF NOT EXISTS score_empleabilidad INTEGER;
CREATE INDEX IF NOT EXISTS idx_expedientes_dni ON preda_expedientes(dni);

ALTER TABLE preda_entrevistas ADD COLUMN IF NOT EXISTS expediente_id UUID REFERENCES preda_expedientes(id) ON DELETE SET NULL;
ALTER TABLE preda_entrevistas ADD COLUMN IF NOT EXISTS modo TEXT DEFAULT 'seleccion';
ALTER TABLE preda_entrevistas ADD COLUMN IF NOT EXISTS plaza JSONB;
ALTER TABLE preda_informes    ADD COLUMN IF NOT EXISTS expediente_id UUID REFERENCES preda_expedientes(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_entrevistas_exp ON preda_entrevistas(expediente_id);
CREATE INDEX IF NOT EXISTS idx_informes_exp ON preda_informes(expediente_id, tipo);

SELECT table_name FROM information_schema.tables
WHERE table_schema='public' AND table_name LIKE 'preda_%' ORDER BY table_name;


-- ══ v19: accesos por usuario + formularios y pruebas ══
ALTER TABLE preda_usuarios ADD COLUMN IF NOT EXISTS permisos JSONB;  -- NULL = accesos por defecto del rol

CREATE TABLE IF NOT EXISTS preda_evaluaciones (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  token TEXT UNIQUE NOT NULL,
  candidato_id UUID REFERENCES preda_candidatos(id) ON DELETE SET NULL,
  proceso_id UUID REFERENCES preda_procesos(id) ON DELETE SET NULL,
  titulo TEXT,
  pruebas JSONB NOT NULL DEFAULT '[]'::jsonb,
  estado TEXT DEFAULT 'pendiente',
  respuestas JSONB DEFAULT '{}'::jsonb,
  resultados JSONB DEFAULT '{}'::jsonb,
  ficha JSONB,
  analisis_ia TEXT,
  expira TIMESTAMPTZ,
  created_by UUID,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  completado_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_eval_proceso ON preda_evaluaciones(proceso_id);
CREATE INDEX IF NOT EXISTS idx_eval_candidato ON preda_evaluaciones(candidato_id);
ALTER TABLE preda_evaluaciones DISABLE ROW LEVEL SECURITY;


-- ══ v20: multiempresa + perfil del proceso + recomendación de CVs ══
ALTER TABLE preda_empresas ADD COLUMN IF NOT EXISTS activa BOOLEAN DEFAULT true;
ALTER TABLE preda_usuarios ADD COLUMN IF NOT EXISTS empresas JSONB;   -- ids de empresas a las que puede ingresar (admin: todas)

-- Empresa por defecto para los datos que ya existían
INSERT INTO preda_empresas (nombre)
SELECT 'PREDA CONSULTORES' WHERE NOT EXISTS (SELECT 1 FROM preda_empresas);

ALTER TABLE preda_procesos     ADD COLUMN IF NOT EXISTS perfil JSONB;
ALTER TABLE preda_procesos     ADD COLUMN IF NOT EXISTS empresa_id UUID;
ALTER TABLE preda_candidatos   ADD COLUMN IF NOT EXISTS empresa_id UUID;
ALTER TABLE preda_candidatos   ADD COLUMN IF NOT EXISTS origen_candidato_id UUID;
ALTER TABLE preda_informes     ADD COLUMN IF NOT EXISTS empresa_id UUID;
ALTER TABLE preda_entrevistas  ADD COLUMN IF NOT EXISTS empresa_id UUID;
ALTER TABLE preda_evaluaciones ADD COLUMN IF NOT EXISTS empresa_id UUID;
ALTER TABLE preda_expedientes  ADD COLUMN IF NOT EXISTS empresa_id UUID;
ALTER TABLE preda_postulaciones ADD COLUMN IF NOT EXISTS empresa_id UUID;
ALTER TABLE preda_seguimiento  ADD COLUMN IF NOT EXISTS empresa_id UUID;

-- Los datos existentes pasan a la empresa por defecto (la más antigua)
DO $$
DECLARE d UUID;
BEGIN
  SELECT id INTO d FROM preda_empresas ORDER BY created_at ASC LIMIT 1;
  UPDATE preda_procesos      SET empresa_id = d WHERE empresa_id IS NULL;
  UPDATE preda_candidatos    SET empresa_id = d WHERE empresa_id IS NULL;
  UPDATE preda_informes      SET empresa_id = d WHERE empresa_id IS NULL;
  UPDATE preda_entrevistas   SET empresa_id = d WHERE empresa_id IS NULL;
  UPDATE preda_evaluaciones  SET empresa_id = d WHERE empresa_id IS NULL;
  UPDATE preda_expedientes   SET empresa_id = d WHERE empresa_id IS NULL;
  UPDATE preda_postulaciones SET empresa_id = d WHERE empresa_id IS NULL;
  UPDATE preda_seguimiento   SET empresa_id = d WHERE empresa_id IS NULL;
  UPDATE preda_usuarios SET empresas = to_jsonb(ARRAY[d::text]) WHERE empresas IS NULL AND rol <> 'admin';
END $$;

CREATE INDEX IF NOT EXISTS idx_proc_emp  ON preda_procesos(empresa_id);
CREATE INDEX IF NOT EXISTS idx_cand_emp  ON preda_candidatos(empresa_id);
CREATE INDEX IF NOT EXISTS idx_cand_proc ON preda_candidatos(proceso_id);


-- ══ Permisos de la clave service_role sobre todas las tablas (corrige "permission denied for table ...") ══
GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL ON ALL TABLES    IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT ALL ON ALL FUNCTIONS IN SCHEMA public TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES    TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;


-- ══════════════ v21: PLANES DE COBRO (manuales), CONSENTIMIENTO Y SEGURIDAD ══════════════
-- Catálogo de planes (editable desde Configuración). Un límite vacío (NULL) significa ilimitado.
CREATE TABLE IF NOT EXISTS preda_planes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre TEXT NOT NULL,
  descripcion TEXT DEFAULT '',
  precio_mensual NUMERIC DEFAULT 0,
  moneda TEXT DEFAULT 'PEN',
  max_usuarios INT,
  max_procesos INT,
  max_candidatos INT,
  activo BOOLEAN DEFAULT TRUE,
  orden INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
-- Plan, estado y pago de cada empresa (todo se registra a mano)
ALTER TABLE preda_empresas ADD COLUMN IF NOT EXISTS plan_id UUID;
ALTER TABLE preda_empresas ADD COLUMN IF NOT EXISTS plan_estado TEXT DEFAULT 'gratis';
ALTER TABLE preda_empresas ADD COLUMN IF NOT EXISTS plan_vence DATE;
ALTER TABLE preda_empresas ADD COLUMN IF NOT EXISTS plan_ultimo_pago DATE;
ALTER TABLE preda_empresas ADD COLUMN IF NOT EXISTS plan_monto NUMERIC;
ALTER TABLE preda_empresas ADD COLUMN IF NOT EXISTS plan_nota TEXT DEFAULT '';
-- Planes iniciales (solo si la tabla está vacía; precios y límites son ejemplos editables)
INSERT INTO preda_planes (nombre, descripcion, precio_mensual, max_usuarios, max_procesos, max_candidatos, orden)
SELECT * FROM (VALUES
  ('Gratuito',    'Sin costo, sin límites (periodo actual)', 0::numeric,   NULL::int, NULL::int, NULL::int, 0),
  ('Básico',      'Equipos pequeños',                       99::numeric,   3,         10,        300,       1),
  ('Profesional', 'Áreas de RR.HH. en crecimiento',         249::numeric,  10,        50,        2000,      2),
  ('Empresarial', 'Sin límites + soporte',                  599::numeric,  NULL,      NULL,      NULL,      3)
) AS v(nombre, descripcion, precio_mensual, max_usuarios, max_procesos, max_candidatos, orden)
WHERE NOT EXISTS (SELECT 1 FROM preda_planes);
-- Toda empresa sin plan queda en el plan Gratuito
UPDATE preda_empresas SET plan_id = (SELECT id FROM preda_planes WHERE nombre = 'Gratuito' ORDER BY created_at LIMIT 1), plan_estado = 'gratis'
WHERE plan_id IS NULL;

-- Consentimiento (Ley N.º 29733): se guarda cuándo aceptó el candidato
ALTER TABLE preda_evaluaciones ADD COLUMN IF NOT EXISTS consentimiento_at TIMESTAMPTZ;

-- Seguridad: activa RLS en todas las tablas de PREDA. La app usa la clave service_role (que ignora RLS);
-- cualquier acceso directo con la clave pública (anon) queda bloqueado.
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename LIKE 'preda\_%' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', r.tablename);
  END LOOP;
END $$;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;

-- ══════════════ v22: AUDITORÍA ══════════════
CREATE TABLE IF NOT EXISTS preda_auditoria (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID,
  usuario_id UUID,
  usuario_nombre TEXT,
  accion TEXT NOT NULL,
  entidad TEXT NOT NULL,
  entidad_id TEXT,
  detalle JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_auditoria_empresa ON preda_auditoria (empresa_id, created_at DESC);
ALTER TABLE preda_auditoria ENABLE ROW LEVEL SECURITY;
GRANT ALL ON preda_auditoria TO service_role;

-- ===================== v23: PERSONAL ACTIVO / RR.HH. (no destructivo, idempotente) =====================
CREATE TABLE IF NOT EXISTS preda_rrhh_config (
  empresa_id UUID PRIMARY KEY,
  parametros JSONB DEFAULT '{}'::jsonb,
  datos_empresa JSONB DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS preda_empleados (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID NOT NULL,
  candidato_id UUID,
  dni TEXT, nombres TEXT NOT NULL, apellidos TEXT NOT NULL,
  fecha_nacimiento DATE, sexo TEXT, estado_civil TEXT, nacionalidad TEXT DEFAULT 'Peruana',
  email TEXT, telefono TEXT, direccion TEXT, distrito TEXT, ciudad TEXT,
  cargo TEXT, area TEXT, sede TEXT, jefe_inmediato TEXT,
  fecha_ingreso DATE NOT NULL, fecha_cese DATE, motivo_cese TEXT,
  estado TEXT DEFAULT 'activo',
  tipo_contrato TEXT DEFAULT 'plazo_fijo', fecha_fin_contrato DATE,
  regimen TEXT DEFAULT 'general', jornada_horas NUMERIC DEFAULT 8,
  sueldo_basico NUMERIC DEFAULT 0, asignacion_familiar BOOLEAN DEFAULT false, num_hijos INT DEFAULT 0,
  pension TEXT DEFAULT 'ONP', afp TEXT, afp_comision TEXT DEFAULT 'flujo', cuspp TEXT,
  eps BOOLEAN DEFAULT false, banco TEXT, cuenta TEXT, cci TEXT, banco_cts TEXT, cuenta_cts TEXT,
  quinta_otros_ingresos NUMERIC DEFAULT 0, quinta_otros_retenido NUMERIC DEFAULT 0, exonerado_5ta BOOLEAN DEFAULT false,
  contacto_emergencia TEXT, telefono_emergencia TEXT, datos_extra JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_empleados_empresa ON preda_empleados (empresa_id, estado);
CREATE TABLE IF NOT EXISTS preda_asistencia (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID NOT NULL, empleado_id UUID NOT NULL,
  fecha DATE NOT NULL, tipo TEXT DEFAULT 'asistio',
  hora_ingreso TEXT, hora_salida TEXT, minutos_tarde NUMERIC DEFAULT 0, horas_extra NUMERIC DEFAULT 0,
  justificado BOOLEAN DEFAULT false, observacion TEXT,
  UNIQUE (empleado_id, fecha)
);
CREATE INDEX IF NOT EXISTS idx_asistencia_emp ON preda_asistencia (empresa_id, fecha);
CREATE TABLE IF NOT EXISTS preda_planillas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID NOT NULL, periodo TEXT NOT NULL, tipo TEXT DEFAULT 'mensual',
  estado TEXT DEFAULT 'borrador', totales JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (empresa_id, periodo, tipo)
);
CREATE TABLE IF NOT EXISTS preda_planilla_lineas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID NOT NULL, planilla_id UUID NOT NULL, empleado_id UUID NOT NULL,
  ajustes JSONB DEFAULT '[]'::jsonb, detalle JSONB DEFAULT '{}'::jsonb,
  neto NUMERIC DEFAULT 0, UNIQUE (planilla_id, empleado_id)
);
CREATE TABLE IF NOT EXISTS preda_plantillas_doc (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID NOT NULL, categoria TEXT NOT NULL, clave TEXT NOT NULL, nombre TEXT NOT NULL,
  contenido TEXT NOT NULL, activo BOOLEAN DEFAULT true, updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (empresa_id, clave)
);
CREATE TABLE IF NOT EXISTS preda_documentos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID NOT NULL, empleado_id UUID, categoria TEXT, clave TEXT, titulo TEXT,
  contenido TEXT, estado TEXT DEFAULT 'emitido', fecha DATE DEFAULT CURRENT_DATE,
  created_by TEXT, created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_documentos_emp ON preda_documentos (empresa_id, empleado_id);
CREATE TABLE IF NOT EXISTS preda_vacaciones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID NOT NULL, empleado_id UUID NOT NULL, desde DATE NOT NULL, hasta DATE NOT NULL,
  dias INT DEFAULT 0, estado TEXT DEFAULT 'programada', observacion TEXT, created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS preda_eval360 (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID NOT NULL, empleado_id UUID NOT NULL, periodo TEXT, evaluador TEXT,
  relacion TEXT, puntajes JSONB DEFAULT '{}'::jsonb, comentario TEXT, created_at TIMESTAMPTZ DEFAULT NOW()
);
DO $$ DECLARE t TEXT; BEGIN
  FOREACH t IN ARRAY ARRAY['preda_rrhh_config','preda_empleados','preda_asistencia','preda_planillas','preda_planilla_lineas','preda_plantillas_doc','preda_documentos','preda_vacaciones','preda_eval360'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('GRANT ALL ON %I TO service_role', t);
  END LOOP; END $$;

-- ===================== v23 (parte 2): descansos por supervisor y COMISIONES (no destructivo) =====================
ALTER TABLE preda_empleados ADD COLUMN IF NOT EXISTS puesto_comercial TEXT;
ALTER TABLE preda_empleados ADD COLUMN IF NOT EXISTS supervisor_id UUID;
ALTER TABLE preda_empleados ADD COLUMN IF NOT EXISTS usuario_id UUID;
CREATE TABLE IF NOT EXISTS preda_com_config (
  empresa_id UUID PRIMARY KEY, rubro TEXT DEFAULT 'inmobiliaria', esquema JSONB DEFAULT '{}'::jsonb, updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS preda_com_proyectos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), empresa_id UUID NOT NULL, nombre TEXT NOT NULL,
  canal TEXT DEFAULT 'exclusivo', cuota_ventas NUMERIC DEFAULT 0, cuota_monto NUMERIC DEFAULT 0, bono_cuota NUMERIC DEFAULT 0,
  activo BOOLEAN DEFAULT true, created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS preda_com_ventas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), empresa_id UUID NOT NULL, proyecto_id UUID,
  fecha_minuta DATE NOT NULL, canal TEXT DEFAULT 'exclusivo', cliente TEXT, unidad TEXT,
  precio_minuta NUMERIC DEFAULT 0, vendedor_id UUID NOT NULL, inicial_completa BOOLEAN DEFAULT false,
  fecha_regularizacion_inicial DATE, fecha_desembolso DATE, feria BOOLEAN DEFAULT false,
  bono_extra_monto NUMERIC DEFAULT 0, bono_extra_concepto TEXT, anulada BOOLEAN DEFAULT false, created_by TEXT, created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_com_ventas ON preda_com_ventas (empresa_id, fecha_minuta);
CREATE TABLE IF NOT EXISTS preda_com_pagos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), empresa_id UUID NOT NULL, llave TEXT NOT NULL,
  beneficiario_id UUID, monto NUMERIC, fecha_pago DATE, periodo_planilla TEXT, created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (empresa_id, llave)
);
DO $$ DECLARE t TEXT; BEGIN
  FOREACH t IN ARRAY ARRAY['preda_com_config','preda_com_proyectos','preda_com_ventas','preda_com_pagos'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('GRANT ALL ON %I TO service_role', t);
  END LOOP; END $$;

-- v23 (parte 3): responsable por proyecto
ALTER TABLE preda_com_proyectos ADD COLUMN IF NOT EXISTS responsable_id UUID;

-- ══ v24: rol planillero, procesos privados con colaboradores, moneda por empresa, movilidad y bonos en comisiones ══
ALTER TABLE preda_usuarios DROP CONSTRAINT IF EXISTS preda_usuarios_rol_check;
ALTER TABLE preda_usuarios ADD CONSTRAINT preda_usuarios_rol_check CHECK (rol IN ('admin','admin_empresa','supervisor','gerencia','analista','planillero','colaborador'));
ALTER TABLE preda_procesos ADD COLUMN IF NOT EXISTS colaboradores JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE preda_empresas ADD COLUMN IF NOT EXISTS moneda TEXT NOT NULL DEFAULT 'PEN';
ALTER TABLE preda_com_ventas ADD COLUMN IF NOT EXISTS movilidad NUMERIC NOT NULL DEFAULT 0;
ALTER TABLE preda_com_ventas ADD COLUMN IF NOT EXISTS bonos_extra JSONB NOT NULL DEFAULT '[]'::jsonb;

-- ══ v25: provincia en expedientes (ubicación completa) ══
ALTER TABLE preda_expedientes ADD COLUMN IF NOT EXISTS provincia TEXT;

-- ══ v26: seguridad — bloqueo de intentos de login ══
CREATE TABLE IF NOT EXISTS preda_login_intentos (id BIGSERIAL PRIMARY KEY, clave TEXT NOT NULL, creado TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS idx_login_intentos ON preda_login_intentos (clave, creado);
ALTER TABLE preda_login_intentos ENABLE ROW LEVEL SECURITY;
GRANT ALL ON preda_login_intentos TO service_role;
GRANT USAGE, SELECT ON SEQUENCE preda_login_intentos_id_seq TO service_role;

-- ══ v27: portal del colaborador, solicitudes y aprobaciones, 2FA, cierre de comisiones ══
ALTER TABLE preda_usuarios DROP CONSTRAINT IF EXISTS preda_usuarios_rol_check;
ALTER TABLE preda_usuarios ADD CONSTRAINT preda_usuarios_rol_check CHECK (rol IN ('admin','admin_empresa','supervisor','gerencia','analista','planillero','colaborador'));
CREATE TABLE IF NOT EXISTS preda_solicitudes (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), empresa_id UUID NOT NULL, empleado_id UUID NOT NULL, tipo TEXT NOT NULL, desde DATE, hasta DATE, dias INT DEFAULT 0, motivo TEXT, estado TEXT NOT NULL DEFAULT 'pendiente', respuesta TEXT, aprobador TEXT, resuelto_at TIMESTAMPTZ, created_at TIMESTAMPTZ DEFAULT now());
CREATE INDEX IF NOT EXISTS idx_solicitudes ON preda_solicitudes (empresa_id, empleado_id, estado);
ALTER TABLE preda_solicitudes ENABLE ROW LEVEL SECURITY;
GRANT ALL ON preda_solicitudes TO service_role;
ALTER TABLE preda_usuarios ADD COLUMN IF NOT EXISTS totp_secret TEXT;
ALTER TABLE preda_usuarios ADD COLUMN IF NOT EXISTS totp_activo BOOLEAN NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS preda_com_cierres (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), empresa_id UUID NOT NULL, periodo TEXT NOT NULL, cerrado_por TEXT, created_at TIMESTAMPTZ DEFAULT now(), UNIQUE (empresa_id, periodo));
ALTER TABLE preda_com_cierres ENABLE ROW LEVEL SECURITY;
GRANT ALL ON preda_com_cierres TO service_role;

-- ══ v28: agenda de entrevistas ══
CREATE TABLE IF NOT EXISTS preda_agenda (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), empresa_id UUID NOT NULL, proceso_id UUID, candidato_id UUID, candidato_nombre TEXT, candidato_email TEXT, fecha DATE NOT NULL, hora TEXT NOT NULL, duracion_min INT DEFAULT 45, modalidad TEXT DEFAULT 'virtual', enlace TEXT, notas TEXT, estado TEXT NOT NULL DEFAULT 'programada', usuario_id UUID, created_at TIMESTAMPTZ DEFAULT now());
CREATE INDEX IF NOT EXISTS idx_agenda ON preda_agenda (empresa_id, fecha);
ALTER TABLE preda_agenda ENABLE ROW LEVEL SECURITY;
GRANT ALL ON preda_agenda TO service_role;

-- ══ v29: ENDURECIMIENTO DE SEGURIDAD ══
-- 1) RLS activo en TODAS las tablas de PREDA (algunas versiones antiguas lo dejaron desactivado)
DO $$ DECLARE r RECORD; BEGIN
  FOR r IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename LIKE 'preda\_%' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', r.tablename);
  END LOOP;
END $$;
-- 2) La clave pública (anon) y los usuarios de Supabase Auth NO tienen ningún permiso sobre los datos: solo el servidor de PREDA (service_role)
REVOKE ALL ON ALL TABLES    IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES    FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon, authenticated;
-- Verificación (debe devolver 0 filas): tablas SIN RLS
-- SELECT tablename FROM pg_tables WHERE schemaname='public' AND rowsecurity = false;

-- ══ v30: rol "Administrador de empresa" y solicitudes de restablecer contraseña (con aprobación) ══
ALTER TABLE preda_usuarios DROP CONSTRAINT IF EXISTS preda_usuarios_rol_check;
ALTER TABLE preda_usuarios ADD CONSTRAINT preda_usuarios_rol_check CHECK (rol IN ('admin','admin_empresa','supervisor','gerencia','analista','planillero','colaborador'));
CREATE TABLE IF NOT EXISTS preda_reset_solicitudes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id UUID NOT NULL,
  empresa_id UUID,
  estado TEXT NOT NULL DEFAULT 'pendiente',   -- pendiente | aprobada | rechazada | usada | expirada
  token_hash TEXT,
  expira TIMESTAMPTZ,
  ip TEXT,
  aprobado_por UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  resuelto_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_reset_usuario ON preda_reset_solicitudes(usuario_id, estado);
CREATE INDEX IF NOT EXISTS idx_reset_token ON preda_reset_solicitudes(token_hash);
ALTER TABLE preda_reset_solicitudes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON preda_reset_solicitudes FROM anon, authenticated;

-- ══ v31: marcación de asistencia con selfie y geolocalización (geocerca por sede) ══
CREATE TABLE IF NOT EXISTS preda_sedes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID NOT NULL,
  nombre TEXT NOT NULL, direccion TEXT,
  lat DOUBLE PRECISION NOT NULL, lng DOUBLE PRECISION NOT NULL,
  radio_m INT NOT NULL DEFAULT 150,
  hora_ingreso TEXT NOT NULL DEFAULT '09:00', tolerancia_min INT NOT NULL DEFAULT 5,
  bloquear_fuera BOOLEAN NOT NULL DEFAULT false,
  activa BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_sedes_empresa ON preda_sedes(empresa_id, activa);
CREATE TABLE IF NOT EXISTS preda_marcaciones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID NOT NULL, empleado_id UUID NOT NULL,
  fecha DATE NOT NULL, hora TEXT NOT NULL,
  tipo TEXT NOT NULL,                       -- entrada | salida | refrigerio_inicio | refrigerio_fin
  lat DOUBLE PRECISION, lng DOUBLE PRECISION, precision_m NUMERIC,
  sede_id UUID, distancia_m NUMERIC, dentro BOOLEAN,
  foto_path TEXT, motivo_fuera TEXT, ip TEXT, dispositivo TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_marc_emp ON preda_marcaciones(empresa_id, fecha);
CREATE INDEX IF NOT EXISTS idx_marc_empleado ON preda_marcaciones(empleado_id, fecha);
ALTER TABLE preda_sedes ENABLE ROW LEVEL SECURITY;
ALTER TABLE preda_marcaciones ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON preda_sedes FROM anon, authenticated;
REVOKE ALL ON preda_marcaciones FROM anon, authenticated;
INSERT INTO storage.buckets (id, name, public) VALUES ('preda-marcaciones','preda-marcaciones',false) ON CONFLICT (id) DO NOTHING;
-- PREDA v32: horario por empleado, aprobaciones (salida anticipada / horas extra), cierre automático. Idempotente y no destructivo.
ALTER TABLE preda_empleados ADD COLUMN IF NOT EXISTS horario_ingreso TEXT;
ALTER TABLE preda_empleados ADD COLUMN IF NOT EXISTS horario_salida TEXT;
ALTER TABLE preda_empleados ADD COLUMN IF NOT EXISTS tolerancia_min INT;
ALTER TABLE preda_empleados ADD COLUMN IF NOT EXISTS refrigerio_min INT;
ALTER TABLE preda_asistencia ADD COLUMN IF NOT EXISTS min_salida_anticipada INT DEFAULT 0;
ALTER TABLE preda_asistencia ADD COLUMN IF NOT EXISTS salida_anticipada_estado TEXT;
ALTER TABLE preda_asistencia ADD COLUMN IF NOT EXISTS horas_trabajadas NUMERIC;
ALTER TABLE preda_asistencia ADD COLUMN IF NOT EXISTS salida_auto BOOLEAN DEFAULT false;
ALTER TABLE preda_marcaciones ADD COLUMN IF NOT EXISTS origen TEXT DEFAULT 'app';
ALTER TABLE preda_marcaciones ADD COLUMN IF NOT EXISTS observacion TEXT;
CREATE TABLE IF NOT EXISTS preda_aprobaciones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID NOT NULL,
  empleado_id UUID NOT NULL,
  fecha DATE NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('salida_anticipada','horas_extra')),
  minutos INT NOT NULL DEFAULT 0,
  motivo TEXT,
  estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente','aprobada','rechazada')),
  solicitado_por UUID,
  resuelto_por UUID,
  resuelto_at TIMESTAMPTZ,
  comentario TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (empleado_id, fecha, tipo)
);
CREATE INDEX IF NOT EXISTS preda_aprob_emp_idx ON preda_aprobaciones (empresa_id, estado, fecha);
ALTER TABLE preda_aprobaciones ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON preda_aprobaciones FROM anon, authenticated;
-- PREDA v33: tipo de crédito, plazo e inicial pagada en ventas (comisiones). Idempotente y no destructivo.
ALTER TABLE preda_com_ventas ADD COLUMN IF NOT EXISTS tipo_credito TEXT NOT NULL DEFAULT 'tradicional';
ALTER TABLE preda_com_ventas ADD COLUMN IF NOT EXISTS plazo_meses INT NOT NULL DEFAULT 0;
ALTER TABLE preda_com_ventas ADD COLUMN IF NOT EXISTS inicial_monto NUMERIC NOT NULL DEFAULT 0;
-- PREDA v34: movilidad como condición de trabajo del empleado (no es bono). Idempotente y no destructivo.
ALTER TABLE preda_empleados ADD COLUMN IF NOT EXISTS movilidad_aplica BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE preda_empleados ADD COLUMN IF NOT EXISTS movilidad_monto NUMERIC NOT NULL DEFAULT 0;
-- PREDA v35: alcance de visión por persona en Comisiones / Descansos (propio | equipo | todos). Idempotente y no destructivo.
ALTER TABLE preda_empleados ADD COLUMN IF NOT EXISTS alcance_comisiones TEXT;
-- PREDA v36: Muro de comunicaciones del portal (avisos, fotos, videos por enlace, encuestas, reacciones, comentarios, confirmación de lectura).
-- Idempotente y no destructivo.
CREATE TABLE IF NOT EXISTS preda_muro_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID NOT NULL,
  autor_id UUID, autor_nombre TEXT,
  tipo TEXT NOT NULL DEFAULT 'comunicado',
  titulo TEXT, texto TEXT,
  importante BOOLEAN NOT NULL DEFAULT false,
  fijado BOOLEAN NOT NULL DEFAULT false,
  imagenes JSONB NOT NULL DEFAULT '[]'::jsonb,
  video_url TEXT,
  encuesta JSONB,
  areas JSONB,
  pedir_lectura BOOLEAN NOT NULL DEFAULT false,
  comentarios_activos BOOLEAN NOT NULL DEFAULT true,
  publicar_desde TIMESTAMPTZ NOT NULL DEFAULT now(),
  archivado BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now(), updated_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS preda_muro_posts_idx ON preda_muro_posts (empresa_id, archivado, fijado DESC, publicar_desde DESC);
CREATE TABLE IF NOT EXISTS preda_muro_reacciones (
  post_id UUID NOT NULL, empresa_id UUID NOT NULL, usuario_id UUID NOT NULL, tipo TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(), PRIMARY KEY (post_id, usuario_id)
);
CREATE TABLE IF NOT EXISTS preda_muro_comentarios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL, empresa_id UUID NOT NULL, usuario_id UUID NOT NULL, autor_nombre TEXT, texto TEXT NOT NULL,
  oculto BOOLEAN NOT NULL DEFAULT false, created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS preda_muro_com_idx ON preda_muro_comentarios (post_id, created_at);
CREATE TABLE IF NOT EXISTS preda_muro_votos (
  post_id UUID NOT NULL, empresa_id UUID NOT NULL, usuario_id UUID NOT NULL, opcion INT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(), PRIMARY KEY (post_id, usuario_id, opcion)
);
CREATE TABLE IF NOT EXISTS preda_muro_lecturas (
  post_id UUID NOT NULL, empresa_id UUID NOT NULL, usuario_id UUID NOT NULL, created_at TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (post_id, usuario_id)
);
ALTER TABLE preda_muro_posts ENABLE ROW LEVEL SECURITY;      REVOKE ALL ON preda_muro_posts FROM anon, authenticated;
ALTER TABLE preda_muro_reacciones ENABLE ROW LEVEL SECURITY; REVOKE ALL ON preda_muro_reacciones FROM anon, authenticated;
ALTER TABLE preda_muro_comentarios ENABLE ROW LEVEL SECURITY; REVOKE ALL ON preda_muro_comentarios FROM anon, authenticated;
ALTER TABLE preda_muro_votos ENABLE ROW LEVEL SECURITY;      REVOKE ALL ON preda_muro_votos FROM anon, authenticated;
ALTER TABLE preda_muro_lecturas ENABLE ROW LEVEL SECURITY;   REVOKE ALL ON preda_muro_lecturas FROM anon, authenticated;
-- PREDA v37: Muro con enlaces de Facebook / Instagram / TikTok (nivel 1) y conexión automática de cuentas (nivel 2). Idempotente y no destructivo.
ALTER TABLE preda_muro_posts ADD COLUMN IF NOT EXISTS enlace_social TEXT;
ALTER TABLE preda_muro_posts ADD COLUMN IF NOT EXISTS red TEXT;
ALTER TABLE preda_muro_posts ADD COLUMN IF NOT EXISTS origen TEXT NOT NULL DEFAULT 'manual';
ALTER TABLE preda_muro_posts ADD COLUMN IF NOT EXISTS externo_id TEXT;
ALTER TABLE preda_muro_posts ADD COLUMN IF NOT EXISTS revision TEXT NOT NULL DEFAULT 'publicado';   -- publicado | pendiente (importadas esperan aprobación de Marketing)
CREATE UNIQUE INDEX IF NOT EXISTS preda_muro_ext_uq ON preda_muro_posts (empresa_id, origen, externo_id);
CREATE TABLE IF NOT EXISTS preda_muro_conexiones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID NOT NULL,
  red TEXT NOT NULL CHECK (red IN ('facebook','instagram','tiktok')),
  cuenta TEXT,                       -- id de página / cuenta (no es secreto)
  secretos TEXT,                     -- JSON cifrado (AES-256-GCM): tokens y claves. Nunca se devuelve a la pantalla
  activo BOOLEAN NOT NULL DEFAULT true,
  auto_publicar BOOLEAN NOT NULL DEFAULT false,   -- false = las publicaciones importadas llegan como borrador para aprobar
  ultimo_sync TIMESTAMPTZ, ultimo_error TEXT, ultimo_total INT,
  created_at TIMESTAMPTZ DEFAULT now(), updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (empresa_id, red)
);
ALTER TABLE preda_muro_conexiones ENABLE ROW LEVEL SECURITY; REVOKE ALL ON preda_muro_conexiones FROM anon, authenticated;
-- PREDA v38: video cargado directamente en las publicaciones del muro. Idempotente y no destructivo.
ALTER TABLE preda_muro_posts ADD COLUMN IF NOT EXISTS video_archivo TEXT;
-- PREDA v39: muro con contenido automático (cumpleaños, aniversarios, bienvenidas, frase del día, noticias por RSS, páginas de Facebook).
-- Idempotente y no destructivo.
ALTER TABLE preda_muro_posts ADD COLUMN IF NOT EXISTS tarjeta JSONB;
ALTER TABLE preda_empleados ADD COLUMN IF NOT EXISTS foto_perfil TEXT;             -- opcional, la sube el propio colaborador
ALTER TABLE preda_empleados ADD COLUMN IF NOT EXISTS sin_felicitaciones BOOLEAN NOT NULL DEFAULT false;   -- true = no aparecer en cumpleaños/aniversarios
CREATE TABLE IF NOT EXISTS preda_muro_fuentes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('rss','fb_pagina')),
  nombre TEXT NOT NULL,
  url TEXT NOT NULL,
  activo BOOLEAN NOT NULL DEFAULT true,
  auto_publicar BOOLEAN NOT NULL DEFAULT false,     -- false = las noticias importadas esperan aprobación de Marketing
  ultimo_sync TIMESTAMPTZ, ultimo_error TEXT, ultimo_total INT,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (empresa_id, tipo, url)
);
ALTER TABLE preda_muro_fuentes ENABLE ROW LEVEL SECURITY; REVOKE ALL ON preda_muro_fuentes FROM anon, authenticated;
-- v40: Pre-entrevista remota por enlace (idempotente, no borra nada)
CREATE TABLE IF NOT EXISTS preda_entrev_remotas (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  token TEXT UNIQUE NOT NULL,
  empresa_id UUID,
  expediente_id UUID,
  usuario_id UUID,
  candidato_nombre TEXT,
  cargo TEXT,
  empresa_plaza TEXT,
  requisitos TEXT,
  tipo TEXT,
  preguntas JSONB NOT NULL DEFAULT '[]'::jsonb,
  respuestas JSONB NOT NULL DEFAULT '[]'::jsonb,
  estado TEXT NOT NULL DEFAULT 'pendiente',
  expira TIMESTAMPTZ,
  consentimiento_at TIMESTAMPTZ,
  completado_at TIMESTAMPTZ,
  entrevista_id UUID,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE preda_entrev_remotas DISABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_entrev_rem_exp ON preda_entrev_remotas (expediente_id);
