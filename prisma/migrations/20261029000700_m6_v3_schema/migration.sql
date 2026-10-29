-- AlterTable
ALTER TABLE "mensagens_disparo" ADD COLUMN     "categoria_meta" TEXT,
ADD COLUMN     "email_destino" TEXT,
ADD COLUMN     "modelo" TEXT,
ADD COLUMN     "provedor_mensagem_id" TEXT,
ADD COLUMN     "variaveis" JSONB;

-- CreateTable
CREATE TABLE "modelos_mensagem" (
    "id" TEXT NOT NULL,
    "salon_id" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "texto" TEXT NOT NULL,
    "variaveis_permitidas" JSONB NOT NULL,

    CONSTRAINT "modelos_mensagem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "modelos_mensagem_salon_id_idx" ON "modelos_mensagem"("salon_id");

-- CreateIndex
CREATE UNIQUE INDEX "modelos_mensagem_salon_id_tipo_key" ON "modelos_mensagem"("salon_id", "tipo");

-- AddForeignKey
ALTER TABLE "modelos_mensagem" ADD CONSTRAINT "modelos_mensagem_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

