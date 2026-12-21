#!/usr/bin/env bash
# Aplica en Supabase, en orden, solo las migraciones que aun no se ejecutaron.
# Cada archivo corre en UNA transaccion: si falla, no deja nada a medias y se detiene (el resto espera).
set -euo pipefail
: "${SUPABASE_DB_URL:?Falta el secreto SUPABASE_DB_URL en GitHub}"
P=(psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 -q -X)
"${P[@]}" -c "CREATE TABLE IF NOT EXISTS preda_migraciones (nombre TEXT PRIMARY KEY, aplicada_at TIMESTAMPTZ DEFAULT NOW());"
n=0
for f in $(ls supabase/migraciones/*.sql | sort); do
  nombre=$(basename "$f")
  ya=$("${P[@]}" -t -A -c "SELECT 1 FROM preda_migraciones WHERE nombre='$nombre'")
  if [ "$ya" = "1" ]; then echo "= $nombre (ya aplicada)"; continue; fi
  echo "> Aplicando $nombre ..."
  "${P[@]}" --single-transaction -f "$f"
  "${P[@]}" -c "INSERT INTO preda_migraciones (nombre) VALUES ('$nombre') ON CONFLICT DO NOTHING;"
  echo "OK $nombre"; n=$((n+1))
done
"${P[@]}" -c "NOTIFY pgrst, 'reload schema';"
echo "Listo: $n migracion(es) aplicada(s)."
