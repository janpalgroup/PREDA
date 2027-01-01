ALTER TABLE preda_alertas_empleo ADD COLUMN IF NOT EXISTS empresas JSONB DEFAULT '[]'::jsonb;
NOTIFY pgrst, 'reload schema';
