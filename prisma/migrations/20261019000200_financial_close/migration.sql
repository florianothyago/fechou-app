-- AlterTable
ALTER TABLE "ledger" ADD COLUMN     "estorno_de_id" TEXT;

-- CreateTable
CREATE TABLE "fechamentos_caixa" (
    "id" TEXT NOT NULL,
    "salon_id" TEXT NOT NULL,
    "data" DATE NOT NULL,
    "total_centavos" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fechamentos_caixa_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "fechamentos_caixa_salon_id_data_key" ON "fechamentos_caixa"("salon_id", "data");

-- CreateIndex
CREATE UNIQUE INDEX "ledger_estorno_de_id_key" ON "ledger"("estorno_de_id");

-- AddForeignKey
ALTER TABLE "ledger" ADD CONSTRAINT "ledger_estorno_de_id_fkey" FOREIGN KEY ("estorno_de_id") REFERENCES "ledger"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fechamentos_caixa" ADD CONSTRAINT "fechamentos_caixa_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

