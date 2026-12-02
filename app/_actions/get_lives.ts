"use server";

import { getAuthenticatedAdmin } from "../_lib/auth";
import { db } from "../_lib/prisma";
import { syncLiveStatuses } from "../_lib/sync-live-statuses";
import { Prisma } from "../generated/prisma/client";

type LiveFilters = {
  empresaId?: number;
  dataInicio?: string;
  dataFim?: string;
};

function parseDateOnly(value?: string): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }

  const [year, month, day] = value.split("-").map(Number);
  const normalizedDate = new Date(0);
  normalizedDate.setUTCFullYear(year, month - 1, day);
  normalizedDate.setUTCHours(0, 0, 0, 0);

  if (
    normalizedDate.getUTCFullYear() !== year ||
    normalizedDate.getUTCMonth() !== month - 1 ||
    normalizedDate.getUTCDate() !== day
  ) {
    return null;
  }

  return new Date(`${value}T00:00:00.000-03:00`);
}

export async function getLives(filters: LiveFilters = {}) {
  const authenticatedAdmin = await getAuthenticatedAdmin();

  if (!authenticatedAdmin) {
    return null;
  }

  await syncLiveStatuses();

  const where: Prisma.LiveWhereInput = {};

  const empresaId = filters.empresaId;
  if (
    typeof empresaId === "number" &&
    Number.isSafeInteger(empresaId) &&
    empresaId > 0
  ) {
    where.empresaId = empresaId;
  }

  const dataInicio = parseDateOnly(filters.dataInicio);
  const dataFim = parseDateOnly(filters.dataFim);

  if (dataInicio || dataFim) {
    const dataAbertura: Prisma.DateTimeFilter<"Live"> = {};

    if (dataInicio) {
      dataAbertura.gte = dataInicio;
    }

    if (dataFim) {
      const dataFimExclusiva = new Date(dataFim);
      dataFimExclusiva.setUTCDate(dataFimExclusiva.getUTCDate() + 1);
      dataAbertura.lt = dataFimExclusiva;
    }

    where.dataAbertura = dataAbertura;
  }

  const lives = await db.live.findMany({
    where,
    select: {
      id: true,
      nome: true,
      status: true,
      dataAbertura: true,
      dataFechamento: true,
      empresa: {
        select: {
          nome: true,
        },
      },
    },
    orderBy: {
      dataAbertura: "desc",
    },
  });

  return lives;
}