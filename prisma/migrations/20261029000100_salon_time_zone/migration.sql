-- Preserve unknown zones on existing salons; default only applies to new rows.
ALTER TABLE "Salon" ADD COLUMN "time_zone" TEXT;
ALTER TABLE "Salon" ALTER COLUMN "time_zone" SET DEFAULT 'America/Sao_Paulo';
