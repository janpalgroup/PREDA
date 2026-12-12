-- v95: guarda el CV mejorado (Harvard/ATS) en el expediente para que la búsqueda de ofertas lo use (idempotente)
ALTER TABLE IF EXISTS preda_expedientes ADD COLUMN IF NOT EXISTS cv_mejorado TEXT;
