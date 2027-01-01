ALTER TABLE preda_alertas_empleo ADD COLUMN IF NOT EXISTS modalidades JSONB DEFAULT '[]'::jsonb;
NOTIFY pgrst, 'reload schema';
