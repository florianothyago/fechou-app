-- D-03: a gestora redefine a senha da equipe; sessões anteriores à troca deixam de valer.
ALTER TABLE "usuarios" ADD COLUMN "sessoes_validas_desde" TIMESTAMP(3);
