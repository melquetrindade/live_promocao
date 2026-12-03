CREATE UNIQUE INDEX "live_one_open_per_empresa"
ON "live" ("empresa_id")
WHERE "status" = 'ABERTA';
