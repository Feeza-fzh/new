/**
 * Single shared Prisma client instance for the web server.
 *
 * Rules:
 * - A-05: Only apps/web/src/server touches Prisma.
 * - A-09: One Prisma client module. Never instantiate PrismaClient anywhere else.
 * - R12: Reuse one instance across Next.js hot reloads in development so local
 *   PostgreSQL connections are not exhausted.
 */
import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

export const db: PrismaClient =
  globalForPrisma.prisma ??
  new PrismaClient({
    // Log errors only — never log queries, which can carry decision text or tokens (N-12).
    log: ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = db;
}
