CREATE TABLE "anotacao_pedido" (
    "id" SERIAL NOT NULL,
    "anotacao" TEXT NOT NULL,
    "pedido_id" INTEGER NOT NULL,
    "funcionario_id" INTEGER NOT NULL,
    "data_criacao" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "anotacao_pedido_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "anotacao_pedido_pedido_id_data_criacao_idx"
ON "anotacao_pedido"("pedido_id", "data_criacao");

CREATE INDEX "anotacao_pedido_funcionario_id_idx"
ON "anotacao_pedido"("funcionario_id");

ALTER TABLE "anotacao_pedido"
ADD CONSTRAINT "anotacao_pedido_pedido_id_fkey"
FOREIGN KEY ("pedido_id") REFERENCES "pedido"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "anotacao_pedido"
ADD CONSTRAINT "anotacao_pedido_funcionario_id_fkey"
FOREIGN KEY ("funcionario_id") REFERENCES "funcionario"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;
