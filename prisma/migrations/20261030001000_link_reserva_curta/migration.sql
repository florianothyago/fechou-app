CREATE TABLE "links_reserva_curta" (
  "id" TEXT NOT NULL,
  "salon_id" TEXT NOT NULL,
  "agendamento_id" TEXT NOT NULL,
  "actor_id" TEXT NOT NULL,
  "codigo_hash" TEXT NOT NULL,
  "expira_em" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "links_reserva_curta_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "links_reserva_curta_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "links_reserva_curta_agendamento_id_fkey" FOREIGN KEY ("agendamento_id") REFERENCES "agendamentos"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "links_reserva_curta_codigo_hash_key" ON "links_reserva_curta"("codigo_hash");
CREATE INDEX "links_reserva_curta_salon_id_agendamento_id_idx" ON "links_reserva_curta"("salon_id", "agendamento_id");
