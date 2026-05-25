import { PrismaClient } from '@prisma/client';

export const db = new PrismaClient();

export async function pingDb(): Promise<void> {
  await db.$queryRaw`SELECT 1`;
}
