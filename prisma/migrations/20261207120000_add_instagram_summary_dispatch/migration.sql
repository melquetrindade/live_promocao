-- CreateEnum
CREATE TYPE "StatusDisparoResumo" AS ENUM ('NA_FILA', 'EM_ANDAMENTO', 'CONCLUIDO', 'INTERROMPIDO', 'SESSAO_EXPIRADA');

-- CreateEnum
CREATE TYPE "StatusEnvioResumo" AS ENUM ('PENDENTE', 'ENVIADO', 'FALHOU', 'NAO_ENVIADO');

-- AlterTable
ALTER TABLE "cliente" ADD COLUMN "ig_user_id" TEXT;

-- CreateTable
CREATE TABLE "disparo_resumo" (
    "id" SERIAL NOT NULL,
    "live_id" INTEGER NOT NULL,
    "funcionario_id" INTEGER NOT NULL,
    "status" "StatusDisparoResumo" NOT NULL DEFAULT 'NA_FILA',
    "erro" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "iniciado_em" TIMESTAMP(3),
    "finalizado_em" TIMESTAMP(3),

    CONSTRAINT "disparo_resumo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "envio_resumo" (
    "id" SERIAL NOT NULL,
    "disparo_id" INTEGER NOT NULL,
    "pedido_id" INTEGER NOT NULL,
    "status" "StatusEnvioResumo" NOT NULL DEFAULT 'PENDENTE',
    "erro" TEXT,
    "enviado_em" TIMESTAMP(3),

    CONSTRAINT "envio_resumo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "disparo_resumo_live_id_criado_em_idx" ON "disparo_resumo"("live_id", "criado_em");

-- CreateIndex
CREATE INDEX "disparo_resumo_status_criado_em_idx" ON "disparo_resumo"("status", "criado_em");

-- At most one queued/running dispatch per live, so a summary is never sent twice concurrently.
CREATE UNIQUE INDEX "disparo_resumo_one_active_per_live"
ON "disparo_resumo" ("live_id")
WHERE "status" IN ('NA_FILA', 'EM_ANDAMENTO');

-- CreateIndex
CREATE UNIQUE INDEX "envio_resumo_disparo_id_pedido_id_key" ON "envio_resumo"("disparo_id", "pedido_id");

-- CreateIndex
CREATE INDEX "envio_resumo_pedido_id_status_idx" ON "envio_resumo"("pedido_id", "status");

-- AddForeignKey
ALTER TABLE "disparo_resumo" ADD CONSTRAINT "disparo_resumo_live_id_fkey" FOREIGN KEY ("live_id") REFERENCES "live"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "disparo_resumo" ADD CONSTRAINT "disparo_resumo_funcionario_id_fkey" FOREIGN KEY ("funcionario_id") REFERENCES "funcionario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "envio_resumo" ADD CONSTRAINT "envio_resumo_disparo_id_fkey" FOREIGN KEY ("disparo_id") REFERENCES "disparo_resumo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "envio_resumo" ADD CONSTRAINT "envio_resumo_pedido_id_fkey" FOREIGN KEY ("pedido_id") REFERENCES "pedido"("id") ON DELETE CASCADE ON UPDATE CASCADE;
