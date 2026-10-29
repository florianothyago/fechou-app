-- CreateTable
CREATE TABLE "cliente_anotacoes_tecnicas" (
    "id" TEXT NOT NULL,
    "salon_id" TEXT NOT NULL,
    "cliente_id" TEXT NOT NULL,
    "agendamento_id" TEXT NOT NULL,
    "autor_profissional_id" TEXT NOT NULL,
    "texto" TEXT NOT NULL,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cliente_anotacoes_tecnicas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notificacoes_equipe" (
    "id" TEXT NOT NULL,
    "salon_id" TEXT NOT NULL,
    "destinatario_usuario_id" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "recurso_id" TEXT NOT NULL,
    "lida_em" TIMESTAMP(3),
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notificacoes_equipe_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "cliente_anotacoes_tecnicas_salon_id_idx" ON "cliente_anotacoes_tecnicas"("salon_id");

-- CreateIndex
CREATE INDEX "notificacoes_equipe_salon_id_idx" ON "notificacoes_equipe"("salon_id");

-- AddForeignKey
ALTER TABLE "cliente_anotacoes_tecnicas" ADD CONSTRAINT "cliente_anotacoes_tecnicas_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cliente_anotacoes_tecnicas" ADD CONSTRAINT "cliente_anotacoes_tecnicas_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "clientes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cliente_anotacoes_tecnicas" ADD CONSTRAINT "cliente_anotacoes_tecnicas_agendamento_id_fkey" FOREIGN KEY ("agendamento_id") REFERENCES "agendamentos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cliente_anotacoes_tecnicas" ADD CONSTRAINT "cliente_anotacoes_tecnicas_autor_profissional_id_fkey" FOREIGN KEY ("autor_profissional_id") REFERENCES "profissionais"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notificacoes_equipe" ADD CONSTRAINT "notificacoes_equipe_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notificacoes_equipe" ADD CONSTRAINT "notificacoes_equipe_destinatario_usuario_id_fkey" FOREIGN KEY ("destinatario_usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

