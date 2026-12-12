-- v98: detalle de comisión por venta (firma de minuta, comentarios) y departamento del proyecto (idempotente)
ALTER TABLE IF EXISTS preda_com_ventas ADD COLUMN IF NOT EXISTS firmo_minuta BOOLEAN DEFAULT TRUE;
ALTER TABLE IF EXISTS preda_com_ventas ADD COLUMN IF NOT EXISTS comentarios TEXT;
ALTER TABLE IF EXISTS preda_com_proyectos ADD COLUMN IF NOT EXISTS departamento TEXT;
NOTIFY pgrst, 'reload schema';   -- que la API vea las columnas nuevas sin esperar
