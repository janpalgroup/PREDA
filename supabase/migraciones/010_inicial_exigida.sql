-- % de inicial que exige el banco en cada venta (10 %, 20 % o más). Idempotente: solo agrega, no borra ni modifica datos.
ALTER TABLE IF EXISTS preda_com_ventas ADD COLUMN IF NOT EXISTS inicial_exigida_pct NUMERIC DEFAULT 0;
NOTIFY pgrst, 'reload schema';
