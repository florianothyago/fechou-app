ALTER TABLE "agendamentos"
  ADD COLUMN "chegada_em" TIMESTAMP(3),
  ADD COLUMN "iniciado_em" TIMESTAMP(3),
  ADD COLUMN "origem" TEXT,
  ADD COLUMN "criado_por_usuario_id" TEXT,
  ADD COLUMN "no_show_marcado_por" TEXT,
  ADD COLUMN "no_show_desfeito_em" TIMESTAMP(3),
  ADD COLUMN "motivo_cancelamento" TEXT;
