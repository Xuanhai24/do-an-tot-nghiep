import { Router } from 'express';
import { z } from 'zod';

import { db } from '../../config/db.js';
import { serialize } from '../../utils/serialize.js';
import { ensureSupportRequestsTable, toTicketCode } from './support.storage.js';

export const supportRouter = Router();

const createSupportRequestSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(190),
  phone: z.string().trim().min(8).max(25),
  topic: z.string().trim().min(2).max(80),
  orderCode: z.string().trim().max(64).optional().default(''),
  message: z.string().trim().min(5).max(4000),
});

supportRouter.post('/requests', async (req, res, next) => {
  try {
    const payload = createSupportRequestSchema.parse(req.body);
    await ensureSupportRequestsTable();

    const created = await db.$transaction(async (tx) => {
      await tx.$executeRaw`
        INSERT INTO support_requests
          (full_name, email, phone, topic, order_code, message, status)
        VALUES
          (
            ${payload.fullName},
            ${payload.email},
            ${payload.phone},
            ${payload.topic},
            ${payload.orderCode || null},
            ${payload.message},
            ${'open'}
          )
      `;

      const idRow = await tx.$queryRaw<Array<{ id: bigint | number }>>`
        SELECT LAST_INSERT_ID() AS id
      `;

      const createdId = idRow[0]?.id;
      if (createdId === undefined || createdId === null) {
        throw new Error('Cannot create support request');
      }

      const rows = await tx.$queryRaw<
        Array<{
          id: bigint | number;
          status: string;
          createdAt: Date;
        }>
      >`
        SELECT
          id,
          status,
          created_at AS createdAt
        FROM support_requests
        WHERE id = ${createdId}
        LIMIT 1
      `;

      if (rows.length === 0) {
        throw new Error('Cannot load created support request');
      }

      return rows[0];
    });

    res.status(201).json(
      serialize({
        id: created.id,
        ticketCode: toTicketCode(created.id),
        status: created.status,
        createdAt: created.createdAt,
      }),
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        message: 'Invalid support request payload',
        issues: error.issues,
      });
      return;
    }
    next(error);
  }
});
