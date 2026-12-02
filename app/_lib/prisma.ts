import { PrismaClient } from "../generated/prisma/client"
import { PrismaPg } from "@prisma/adapter-pg"

// Este código garante que a conecção com o
// Banco de dados só seja feita uma uníca vez

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required to initialize PrismaClient")
}

const connectionUrl = new URL(process.env.DATABASE_URL)
const sslMode = connectionUrl.searchParams.get("sslmode")?.toLowerCase()
const useLibpqCompatibility =
  connectionUrl.searchParams.get("uselibpqcompat")?.toLowerCase() === "true"

if (
  !useLibpqCompatibility &&
  (sslMode === "prefer" || sslMode === "require" || sslMode === "verify-ca")
) {
  connectionUrl.searchParams.set("sslmode", "verify-full")
}

const adapter = new PrismaPg({
  connectionString: connectionUrl.toString(),
})

declare global {
  // eslint-disable-next-line no-var
  var cachedPrisma: PrismaClient | undefined
}

let prisma: PrismaClient
if (process.env.NODE_ENV === "production") {
  prisma = new PrismaClient({ adapter })
} else {
  if (!global.cachedPrisma) {
    global.cachedPrisma = new PrismaClient({ adapter })
  }
  prisma = global.cachedPrisma
}

export const db = prisma