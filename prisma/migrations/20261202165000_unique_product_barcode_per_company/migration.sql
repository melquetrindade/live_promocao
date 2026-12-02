DROP INDEX "produto_codigo_barras_key";

CREATE UNIQUE INDEX "produto_codigo_barras_empresa_id_key"
ON "produto"("codigo_barras", "empresa_id");
