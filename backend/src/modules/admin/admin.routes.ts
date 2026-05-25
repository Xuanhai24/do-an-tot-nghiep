import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';

import { db } from '../../config/db.js';
import { requireAdmin, requireAuth } from '../../middlewares/auth.js';
import { serialize } from '../../utils/serialize.js';
import { categoriesAdminRouter } from './categories.routes.js';
import {
  ensureSupportRequestsTable,
  type SupportRequestRow,
  type SupportRequestStatus,
  toTicketCode,
} from '../support/support.storage.js';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireAdmin);
adminRouter.use('/categories', categoriesAdminRouter);

type ShippingConfigRecord = {
  id: bigint | number;
  flatFee: number;
  freeShippingThreshold: number | null;
  codExtraFee: number;
  isActive: boolean | number;
  note: string | null;
  createdAt: Date;
  updatedAt: Date;
};

function getShippingConfigDelegate() {
  return (db as unknown as {
    shippingFeeConfig?: {
      findFirst: (args: unknown) => Promise<ShippingConfigRecord | null>;
      create: (args: unknown) => Promise<ShippingConfigRecord>;
      update: (args: unknown) => Promise<ShippingConfigRecord>;
    };
  }).shippingFeeConfig;
}

function normalizeShippingConfig(row: ShippingConfigRecord): ShippingConfigRecord {
  return {
    ...row,
    isActive: typeof row.isActive === 'number' ? row.isActive === 1 : row.isActive,
  };
}

const supportCenterQuerySchema = z.object({
  q: z.string().trim().max(120).optional().default(''),
  status: z.enum(['open', 'in_progress', 'resolved', 'closed']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

const supportCenterUpdateSchema = z.object({
  status: z.enum(['open', 'in_progress', 'resolved', 'closed']).optional(),
  adminNote: z.string().trim().max(4000).optional(),
});

const adminRatingsQuerySchema = z.object({
  q: z.string().trim().max(120).optional().default(''),
  rating: z.coerce.number().int().min(1).max(5).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

const adminRatingModerationSchema = z.object({
  status: z.enum(['pending', 'approved', 'rejected']),
  note: z.string().trim().max(1000).optional(),
});

const adminRatingReplySchema = z.object({
  reply: z.string().trim().max(2000),
});

type RatingAdminReplyRow = {
  ratingId: bigint | number;
  reply: string;
  repliedAt: Date;
  updatedAt: Date;
  adminId: bigint | number | null;
  adminName: string | null;
};

type RatingModerationRow = {
  ratingId: bigint | number;
  status: 'pending' | 'approved' | 'rejected';
  note: string | null;
  moderatedAt: Date;
  adminId: bigint | number | null;
  adminName: string | null;
};

async function ensureRatingAdminRepliesTable() {
  await db.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS rating_admin_replies (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      rating_id BIGINT UNSIGNED NOT NULL,
      admin_id BIGINT UNSIGNED NULL,
      reply TEXT NOT NULL,
      replied_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      PRIMARY KEY (id),
      UNIQUE KEY uq_rating_admin_replies_rating_id (rating_id),
      CONSTRAINT fk_rating_admin_replies_rating_id FOREIGN KEY (rating_id) REFERENCES product_ratings(id) ON DELETE CASCADE,
      CONSTRAINT fk_rating_admin_replies_admin_id FOREIGN KEY (admin_id) REFERENCES users(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
}

async function ensureRatingModerationTable() {
  await db.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS rating_moderations (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      rating_id BIGINT UNSIGNED NOT NULL,
      admin_id BIGINT UNSIGNED NULL,
      status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
      note VARCHAR(1000) NULL,
      moderated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      PRIMARY KEY (id),
      UNIQUE KEY uq_rating_moderations_rating_id (rating_id),
      CONSTRAINT fk_rating_moderations_rating_id FOREIGN KEY (rating_id) REFERENCES product_ratings(id) ON DELETE CASCADE,
      CONSTRAINT fk_rating_moderations_admin_id FOREIGN KEY (admin_id) REFERENCES users(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
}

async function getOrCreateShippingConfig() {
  const delegate = getShippingConfigDelegate();

  if (delegate) {
    const existing = await delegate.findFirst({ orderBy: { id: 'asc' } });
    if (existing) return normalizeShippingConfig(existing);

    const created = await delegate.create({
      data: {
        flatFee: 30000,
        freeShippingThreshold: 500000,
        codExtraFee: 0,
        isActive: true,
        note: 'Cau hinh phi van chuyen mac dinh',
      },
    });
    return normalizeShippingConfig(created);
  }

  const existingRows = await db.$queryRaw<ShippingConfigRecord[]>`
    SELECT
      id,
      flat_fee AS flatFee,
      free_shipping_threshold AS freeShippingThreshold,
      cod_extra_fee AS codExtraFee,
      is_active AS isActive,
      note,
      created_at AS createdAt,
      updated_at AS updatedAt
    FROM shipping_fee_configs
    ORDER BY id ASC
    LIMIT 1
  `;

  if (existingRows.length > 0) {
    return normalizeShippingConfig(existingRows[0]);
  }

  await db.$executeRaw`
    INSERT INTO shipping_fee_configs
      (flat_fee, free_shipping_threshold, cod_extra_fee, is_active, note, created_at, updated_at)
    VALUES
      (30000, 500000, 0, true, 'Cau hinh phi van chuyen mac dinh', NOW(3), NOW(3))
  `;

  const createdRows = await db.$queryRaw<ShippingConfigRecord[]>`
    SELECT
      id,
      flat_fee AS flatFee,
      free_shipping_threshold AS freeShippingThreshold,
      cod_extra_fee AS codExtraFee,
      is_active AS isActive,
      note,
      created_at AS createdAt,
      updated_at AS updatedAt
    FROM shipping_fee_configs
    ORDER BY id ASC
    LIMIT 1
  `;

  if (createdRows.length === 0) {
    throw new Error('Khong the tao cau hinh phi van chuyen mac dinh.');
  }

  return normalizeShippingConfig(createdRows[0]);
}

adminRouter.get('/shipping-config', async (_req, res, next) => {
  try {
    const config = await getOrCreateShippingConfig();
    res.json(serialize(config));
  } catch (error) {
    next(error);
  }
});

adminRouter.patch('/shipping-config', async (req, res, next) => {
  try {
    const currentConfig = await getOrCreateShippingConfig();
    const payload = req.body as {
      flatFee?: unknown;
      freeShippingThreshold?: unknown | null;
      codExtraFee?: unknown;
      isActive?: unknown;
      note?: unknown;
    };

    const updateData: Record<string, unknown> = {};

    if (payload.flatFee !== undefined) {
      const value = Number(payload.flatFee);
      if (!Number.isFinite(value) || value < 0) {
        res.status(400).json({ message: 'Phi giao hang co gia tri khong hop le.' });
        return;
      }
      updateData.flatFee = value;
    }

    if (payload.codExtraFee !== undefined) {
      const value = Number(payload.codExtraFee);
      if (!Number.isFinite(value) || value < 0) {
        res.status(400).json({ message: 'Phi COD co gia tri khong hop le.' });
        return;
      }
      updateData.codExtraFee = value;
    }

    if (payload.freeShippingThreshold !== undefined) {
      if (payload.freeShippingThreshold === null || payload.freeShippingThreshold === '') {
        updateData.freeShippingThreshold = null;
      } else {
        const value = Number(payload.freeShippingThreshold);
        if (!Number.isFinite(value) || value < 0) {
          res.status(400).json({ message: 'Nguong mien phi ship khong hop le.' });
          return;
        }
        updateData.freeShippingThreshold = value;
      }
    }

    if (payload.isActive !== undefined) {
      if (typeof payload.isActive !== 'boolean') {
        res.status(400).json({ message: 'Trang thai kich hoat khong hop le.' });
        return;
      }
      updateData.isActive = payload.isActive;
    }

    if (payload.note !== undefined) {
      const noteValue = String(payload.note ?? '').trim();
      updateData.note = noteValue.length > 0 ? noteValue : null;
    }

    if (Object.keys(updateData).length === 0) {
      res.status(400).json({ message: 'Khong co truong nao de cap nhat.' });
      return;
    }

    const delegate = getShippingConfigDelegate();
    let updated: ShippingConfigRecord;

    if (delegate) {
      updated = normalizeShippingConfig(
        await delegate.update({
          where: { id: currentConfig.id },
          data: updateData,
        }),
      );
    } else {
      const nextFlatFee =
        updateData.flatFee !== undefined ? Number(updateData.flatFee) : Number(currentConfig.flatFee);
      const nextFreeShippingThreshold =
        updateData.freeShippingThreshold !== undefined
          ? (updateData.freeShippingThreshold as number | null)
          : currentConfig.freeShippingThreshold;
      const nextCodExtraFee =
        updateData.codExtraFee !== undefined
          ? Number(updateData.codExtraFee)
          : Number(currentConfig.codExtraFee);
      const nextIsActive =
        updateData.isActive !== undefined ? Boolean(updateData.isActive) : Boolean(currentConfig.isActive);
      const nextNote =
        updateData.note !== undefined ? (updateData.note as string | null) : currentConfig.note;
      const configId =
        typeof currentConfig.id === 'bigint' ? currentConfig.id : BigInt(currentConfig.id);

      await db.$executeRaw`
        UPDATE shipping_fee_configs
        SET
          flat_fee = ${nextFlatFee},
          free_shipping_threshold = ${nextFreeShippingThreshold},
          cod_extra_fee = ${nextCodExtraFee},
          is_active = ${nextIsActive},
          note = ${nextNote},
          updated_at = NOW(3)
        WHERE id = ${configId}
      `;

      updated = await getOrCreateShippingConfig();
    }

    res.json(serialize(updated));
  } catch (error) {
    next(error);
  }
});

adminRouter.get('/support-center/requests', async (req, res, next) => {
  try {
    const { q, status, page, pageSize } = supportCenterQuerySchema.parse(req.query);
    const skip = (page - 1) * pageSize;
    await ensureSupportRequestsTable();

    const likeQuery = q ? `%${q}%` : null;
    const statusFilter = status ?? null;

    const rows = await db.$queryRaw<SupportRequestRow[]>`
      SELECT
        id,
        full_name AS fullName,
        email,
        phone,
        topic,
        order_code AS orderCode,
        message,
        status,
        admin_note AS adminNote,
        created_at AS createdAt,
        updated_at AS updatedAt
      FROM support_requests
      WHERE
        (${statusFilter} IS NULL OR status = ${statusFilter})
        AND (
          ${likeQuery} IS NULL
          OR full_name LIKE ${likeQuery}
          OR email LIKE ${likeQuery}
          OR phone LIKE ${likeQuery}
          OR topic LIKE ${likeQuery}
          OR order_code LIKE ${likeQuery}
          OR message LIKE ${likeQuery}
        )
      ORDER BY created_at DESC
      LIMIT ${pageSize}
      OFFSET ${skip}
    `;

    const totalRows = await db.$queryRaw<Array<{ total: bigint | number }>>`
      SELECT COUNT(*) AS total
      FROM support_requests
      WHERE
        (${statusFilter} IS NULL OR status = ${statusFilter})
        AND (
          ${likeQuery} IS NULL
          OR full_name LIKE ${likeQuery}
          OR email LIKE ${likeQuery}
          OR phone LIKE ${likeQuery}
          OR topic LIKE ${likeQuery}
          OR order_code LIKE ${likeQuery}
          OR message LIKE ${likeQuery}
        )
    `;

    const total = Number(totalRows[0]?.total ?? 0);

    res.json(
      serialize({
        items: rows.map((item) => ({
          ...item,
          ticketCode: toTicketCode(item.id),
        })),
        total,
        page,
        pageSize,
      }),
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        message: 'Invalid support-center query',
        issues: error.issues,
      });
      return;
    }
    next(error);
  }
});

adminRouter.get('/support-center/requests/:id', async (req, res, next) => {
  try {
    const id = BigInt(String(req.params.id));
    await ensureSupportRequestsTable();

    const rows = await db.$queryRaw<SupportRequestRow[]>`
      SELECT
        id,
        full_name AS fullName,
        email,
        phone,
        topic,
        order_code AS orderCode,
        message,
        status,
        admin_note AS adminNote,
        created_at AS createdAt,
        updated_at AS updatedAt
      FROM support_requests
      WHERE id = ${id}
      LIMIT 1
    `;

    if (rows.length === 0) {
      res.status(404).json({ message: 'Support request not found' });
      return;
    }

    res.json(
      serialize({
        ...rows[0],
        ticketCode: toTicketCode(rows[0].id),
      }),
    );
  } catch (error) {
    next(error);
  }
});

adminRouter.patch('/support-center/requests/:id', async (req, res, next) => {
  try {
    const id = BigInt(String(req.params.id));
    const payload = supportCenterUpdateSchema.parse(req.body);
    await ensureSupportRequestsTable();

    if (payload.status === undefined && payload.adminNote === undefined) {
      res.status(400).json({ message: 'No field to update' });
      return;
    }

    const nextStatus: SupportRequestStatus | null = payload.status ?? null;
    const nextAdminNote = payload.adminNote !== undefined ? payload.adminNote || null : null;
    const hasAdminNoteUpdate = payload.adminNote !== undefined;

    await db.$executeRaw`
      UPDATE support_requests
      SET
        status = COALESCE(${nextStatus}, status),
        admin_note = CASE
          WHEN ${hasAdminNoteUpdate} = true THEN ${nextAdminNote}
          ELSE admin_note
        END,
        updated_at = NOW(3)
      WHERE id = ${id}
    `;

    const rows = await db.$queryRaw<SupportRequestRow[]>`
      SELECT
        id,
        full_name AS fullName,
        email,
        phone,
        topic,
        order_code AS orderCode,
        message,
        status,
        admin_note AS adminNote,
        created_at AS createdAt,
        updated_at AS updatedAt
      FROM support_requests
      WHERE id = ${id}
      LIMIT 1
    `;

    if (rows.length === 0) {
      res.status(404).json({ message: 'Support request not found' });
      return;
    }

    res.json(
      serialize({
        ...rows[0],
        ticketCode: toTicketCode(rows[0].id),
      }),
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        message: 'Invalid support-center update payload',
        issues: error.issues,
      });
      return;
    }
    next(error);
  }
});

adminRouter.get('/ratings', async (req, res, next) => {
  try {
    const { q, rating, page, pageSize } = adminRatingsQuerySchema.parse(req.query);
    const skip = (page - 1) * pageSize;
    await ensureRatingAdminRepliesTable();
    await ensureRatingModerationTable();

    const where: Record<string, unknown> = {
      ...(rating ? { rating } : {}),
    };

    if (q) {
      const numericRatingId = /^\d+$/.test(q) ? BigInt(q) : null;
      where.OR = [
        { comment: { contains: q } },
        { user: { is: { fullName: { contains: q } } } },
        { user: { is: { email: { contains: q } } } },
        { product: { is: { name: { contains: q } } } },
        ...(numericRatingId !== null ? [{ id: numericRatingId }] : []),
      ];
    }

    const [items, total] = await Promise.all([
      db.productRating.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              email: true,
            },
          },
          product: {
            select: {
              id: true,
              name: true,
              slug: true,
              imageUrl: true,
            },
          },
          images: true,
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
      }),
      db.productRating.count({ where }),
    ]);

    let repliesByRatingId = new Map<string, RatingAdminReplyRow>();
    let moderationByRatingId = new Map<string, RatingModerationRow>();
    if (items.length > 0) {
      const ratingIds = items.map((item) => BigInt(item.id.toString()));
      const [replyRows, moderationRows] = await Promise.all([
        db.$queryRaw<RatingAdminReplyRow[]>`
          SELECT
            rar.rating_id AS ratingId,
            rar.reply AS reply,
            rar.replied_at AS repliedAt,
            rar.updated_at AS updatedAt,
            rar.admin_id AS adminId,
            u.full_name AS adminName
          FROM rating_admin_replies rar
          LEFT JOIN users u ON u.id = rar.admin_id
          WHERE rar.rating_id IN (${Prisma.join(ratingIds)})
        `,
        db.$queryRaw<RatingModerationRow[]>`
          SELECT
            rm.rating_id AS ratingId,
            rm.status AS status,
            rm.note AS note,
            rm.moderated_at AS moderatedAt,
            rm.admin_id AS adminId,
            u.full_name AS adminName
          FROM rating_moderations rm
          LEFT JOIN users u ON u.id = rm.admin_id
          WHERE rm.rating_id IN (${Prisma.join(ratingIds)})
        `,
      ]);

      repliesByRatingId = new Map(
        replyRows.map((row) => [row.ratingId.toString(), row]),
      );

      moderationByRatingId = new Map(
        moderationRows.map((row) => [row.ratingId.toString(), row]),
      );
    }

    const itemsWithReplies = items.map((item) => {
      const reply = repliesByRatingId.get(item.id.toString());
      const moderation = moderationByRatingId.get(item.id.toString());
      return {
        ...item,
        adminReply: reply?.reply ?? null,
        adminRepliedAt: reply?.repliedAt ?? null,
        adminResponder: reply?.adminName ?? null,
        moderationStatus: moderation?.status ?? 'pending',
        moderationNote: moderation?.note ?? null,
        moderatedAt: moderation?.moderatedAt ?? null,
        moderatorName: moderation?.adminName ?? null,
      };
    });

    res.json(
      serialize({
        items: itemsWithReplies,
        total,
        page,
        pageSize,
      }),
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        message: 'Invalid ratings query',
        issues: error.issues,
      });
      return;
    }
    next(error);
  }
});

adminRouter.patch('/ratings/:id/moderation', async (req, res, next) => {
  try {
    const id = BigInt(String(req.params.id));
    const { status, note } = adminRatingModerationSchema.parse(req.body);
    await ensureRatingModerationTable();

    const rating = await db.productRating.findUnique({ where: { id } });
    if (!rating) {
      res.status(404).json({ message: 'Rating not found' });
      return;
    }

    const adminId = BigInt(req.user!.sub);
    const noteValue = (note ?? '').trim();
    const normalizedNote = noteValue.length > 0 ? noteValue : null;

    await db.$executeRaw`
      INSERT INTO rating_moderations (rating_id, admin_id, status, note, moderated_at, updated_at)
      VALUES (${id}, ${adminId}, ${status}, ${normalizedNote}, NOW(3), NOW(3))
      ON DUPLICATE KEY UPDATE
        admin_id = VALUES(admin_id),
        status = VALUES(status),
        note = VALUES(note),
        moderated_at = NOW(3),
        updated_at = NOW(3)
    `;

    const rows = await db.$queryRaw<RatingModerationRow[]>`
      SELECT
        rm.rating_id AS ratingId,
        rm.status AS status,
        rm.note AS note,
        rm.moderated_at AS moderatedAt,
        rm.admin_id AS adminId,
        u.full_name AS adminName
      FROM rating_moderations rm
      LEFT JOIN users u ON u.id = rm.admin_id
      WHERE rm.rating_id = ${id}
      LIMIT 1
    `;

    const moderation = rows[0];
    res.json(
      serialize({
        ratingId: id,
        moderationStatus: moderation?.status ?? 'pending',
        moderationNote: moderation?.note ?? null,
        moderatedAt: moderation?.moderatedAt ?? null,
        moderatorName: moderation?.adminName ?? null,
      }),
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        message: 'Invalid rating moderation payload',
        issues: error.issues,
      });
      return;
    }
    next(error);
  }
});

adminRouter.patch('/ratings/:id/reply', async (req, res, next) => {
  try {
    const id = BigInt(String(req.params.id));
    const { reply } = adminRatingReplySchema.parse(req.body);
    await ensureRatingAdminRepliesTable();

    const rating = await db.productRating.findUnique({ where: { id } });
    if (!rating) {
      res.status(404).json({ message: 'Rating not found' });
      return;
    }

    const replyText = reply.trim();
    if (!replyText) {
      await db.$executeRaw`
        DELETE FROM rating_admin_replies
        WHERE rating_id = ${id}
      `;

      res.json(
        serialize({
          ratingId: id,
          adminReply: null,
          adminRepliedAt: null,
          adminResponder: null,
        }),
      );
      return;
    }

    const adminId = BigInt(req.user!.sub);

    await db.$executeRaw`
      INSERT INTO rating_admin_replies (rating_id, admin_id, reply, replied_at, updated_at)
      VALUES (${id}, ${adminId}, ${replyText}, NOW(3), NOW(3))
      ON DUPLICATE KEY UPDATE
        admin_id = VALUES(admin_id),
        reply = VALUES(reply),
        updated_at = NOW(3),
        replied_at = COALESCE(replied_at, VALUES(replied_at))
    `;

    const rows = await db.$queryRaw<RatingAdminReplyRow[]>`
      SELECT
        rar.rating_id AS ratingId,
        rar.reply AS reply,
        rar.replied_at AS repliedAt,
        rar.updated_at AS updatedAt,
        rar.admin_id AS adminId,
        u.full_name AS adminName
      FROM rating_admin_replies rar
      LEFT JOIN users u ON u.id = rar.admin_id
      WHERE rar.rating_id = ${id}
      LIMIT 1
    `;

    const currentReply = rows[0];
    res.json(
      serialize({
        ratingId: id,
        adminReply: currentReply?.reply ?? null,
        adminRepliedAt: currentReply?.repliedAt ?? null,
        adminResponder: currentReply?.adminName ?? null,
      }),
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        message: 'Invalid rating reply payload',
        issues: error.issues,
      });
      return;
    }
    next(error);
  }
});

adminRouter.get('/overview', async (_req, res, next) => {
  try {
    const [usersCount, productsCount, activeProductsCount, ordersCount, paidOrdersCount, revenueAgg, latestOrders] =
      await Promise.all([
        db.user.count(),
        db.product.count(),
        db.product.count({ where: { isActive: true } }),
        db.order.count(),
        db.order.count({ where: { paymentStatus: 'paid' } }),
        db.order.aggregate({
          where: { paymentStatus: 'paid' },
          _sum: { totalAmount: true },
        }),
        db.order.findMany({
          orderBy: { createdAt: 'desc' },
          take: 8,
          include: {
            user: {
              select: {
                id: true,
                fullName: true,
                email: true,
              },
            },
          },
        }),
      ]);

    // Compute chartData for the last 7 days (including today)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const recentPaidOrders = await db.order.findMany({
      where: {
        paymentStatus: 'paid',
        createdAt: { gte: sevenDaysAgo }
      },
      select: { createdAt: true, totalAmount: true }
    });

    const revenueMap = new Map<string, { label: string, revenue: number, orders: number }>();
    for (let i = 0; i < 7; i++) {
       const d = new Date(sevenDaysAgo);
       d.setDate(d.getDate() + i);
       // e.g. T2, T3...
       const dayStr = "T" + (d.getDay() === 0 ? "CN" : d.getDay() + 1).toString().replace('TCN', 'CN');
       revenueMap.set(d.toISOString().slice(0, 10), { label: dayStr, revenue: 0, orders: 0 });
    }

    recentPaidOrders.forEach(o => {
       const dateKey = o.createdAt.toISOString().slice(0, 10);
       if (revenueMap.has(dateKey)) {
         const entry = revenueMap.get(dateKey)!;
         entry.revenue += Number(o.totalAmount);
         entry.orders += 1;
       }
    });
    
    const chartRevenue = Array.from(revenueMap.values()).map(v => ({ day: v.label, revenue: v.revenue, orders: v.orders }));

    // Status Aggr
    const allStatuses = await db.order.groupBy({
       by: ['status'],
       _count: true
    });
    const mappedStatuses = allStatuses.map(s => ({
       name: s.status === 'pending' ? 'Chờ duyệt' : 
             s.status === 'shipping' ? 'Đang giao' : 
             s.status === 'completed' ? 'Hoàn thành' : 
             s.status === 'cancelled' ? 'Đã huỷ' : 'Đã thanh toán',
       value: s._count
    }));

    res.json(
      serialize({
        metrics: {
          usersCount,
          productsCount,
          activeProductsCount,
          ordersCount,
          paidOrdersCount,
          revenuePaid: revenueAgg._sum.totalAmount ?? 0,
        },
        chartData: {
          revenue: chartRevenue,
          status: mappedStatuses
        },
        latestOrders,
      }),
    );
  } catch (error) {
    next(error);
  }
});

adminRouter.get('/users', async (req, res, next) => {
  try {
    const q = String(req.query.q ?? '').trim();
    const numericQuery = /^\d+$/.test(q) ? BigInt(q) : null;

    const where = q
      ? {
          OR: [
            { fullName: { contains: q } },
            { email: { contains: q } },
            ...(numericQuery !== null ? [{ id: numericQuery }] : []),
          ],
        }
      : undefined;

    const users = await db.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        createdAt: true
      }
    });
    res.json(serialize(users));
  } catch (error) {
    next(error);
  }
});

adminRouter.patch('/users/:id', async (req, res, next) => {
  try {
    const id = BigInt(req.params.id);
    const payload = req.body as {
      fullName?: string;
      email?: string;
      role?: 'admin' | 'customer';
    };

    const fullName = payload.fullName?.trim();
    const email = payload.email?.trim().toLowerCase();
    const role = payload.role;
    
    if (req.user?.sub === String(id) && role === 'customer') {
      res.status(400).json({ message: 'Không thể tự hạ quyền tài khoản admin đang đăng nhập.' });
      return;
    }

    const updateData: Record<string, unknown> = {};
    if (fullName) updateData.fullName = fullName;
    if (email) updateData.email = email;
    if (role) updateData.role = role;

    const user = await db.user.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        createdAt: true
      }
    });
    
    res.json(serialize(user));
  } catch (error: any) {
    if (error.code === 'P2025') {
      res.status(404).json({ message: 'Không tìm thấy người dùng' });
      return;
    }
    if (error.code === 'P2002') {
      res.status(409).json({ message: 'Email đã tồn tại trong hệ thống' });
      return;
    }
    next(error);
  }
});

adminRouter.delete('/users/:id', async (req, res, next) => {
  try {
    const id = BigInt(req.params.id);

    if (req.user?.sub === String(id)) {
      res.status(400).json({ message: 'Không thể xóa tài khoản đang đăng nhập.' });
      return;
    }

    const user = await db.user.findUnique({
      where: { id },
      select: { id: true, role: true, email: true },
    });

    if (!user) {
      res.status(404).json({ message: 'Không tìm thấy người dùng' });
      return;
    }

    if (user.role === 'admin') {
      const adminCount = await db.user.count({ where: { role: 'admin' } });
      if (adminCount <= 1) {
        res.status(400).json({ message: 'Không thể xóa admin cuối cùng của hệ thống.' });
        return;
      }
    }

    const ordersCount = await db.order.count({ where: { userId: id } });
    if (ordersCount > 0) {
      res.status(400).json({ message: 'Không thể xóa người dùng đã có đơn hàng.' });
      return;
    }

    await db.$transaction(async (tx) => {
      const ratings = await tx.productRating.findMany({
        where: { userId: id },
        select: { id: true },
      });

      const ratingIds = ratings.map((item) => item.id);
      if (ratingIds.length > 0) {
        await tx.ratingImage.deleteMany({ where: { ratingId: { in: ratingIds } } });
        await tx.productRating.deleteMany({ where: { userId: id } });
      }

      await tx.chatbotConversation.updateMany({
        where: { userId: id },
        data: { userId: null },
      });

      const cart = await tx.cart.findUnique({ where: { userId: id }, select: { id: true } });
      if (cart) {
        await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
        await tx.cart.delete({ where: { id: cart.id } });
      }

      await tx.otpCode.deleteMany({ where: { email: user.email } });
      await tx.user.delete({ where: { id } });
    });

    res.status(204).send();
  } catch (error: any) {
    if (error.code === 'P2025') {
      res.status(404).json({ message: 'Không tìm thấy người dùng' });
      return;
    }
    next(error);
  }
});
