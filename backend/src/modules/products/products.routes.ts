import { Router } from 'express';
import { Prisma } from '@prisma/client';

import { db } from '../../config/db.js';
import { requireAdmin, requireAuth } from '../../middlewares/auth.js';
import { serialize } from '../../utils/serialize.js';

export const productsRouter = Router();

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

productsRouter.get('/', async (req, res, next) => {
  try {
    const q = String(req.query.q ?? '').trim();
    const categoryQuery = String(req.query.category ?? '').trim();
    const categories = categoryQuery
      ? categoryQuery
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean)
      : [];
    const minPrice = Number(req.query.minPrice ?? 0);
    const maxPrice = Number(req.query.maxPrice ?? Number.MAX_SAFE_INTEGER);
    const sort = String(req.query.sort ?? 'popular');
    const page = Number(req.query.page ?? 1);
    const pageSize = Math.min(Number(req.query.pageSize ?? 12), 50);
    const skip = Math.max(page - 1, 0) * pageSize;

    const orderBy =
      sort === 'price-asc'
        ? { price: 'asc' as const }
        : sort === 'price-desc'
          ? { price: 'desc' as const }
          : { createdAt: 'desc' as const };

    const where = {
      isActive: true,
      ...(q
        ? {
            OR: [
              { name: { contains: q } },
              { description: { contains: q } },
            ],
          }
        : {}),
      ...(categories.length > 0
        ? {
            category: {
              in: categories,
            },
          }
        : {}),
      price: {
        gte: Number.isFinite(minPrice) ? minPrice : 0,
        lte: Number.isFinite(maxPrice) ? maxPrice : Number.MAX_SAFE_INTEGER,
      },
    };

    const [items, total] = await Promise.all([
      db.product.findMany({
        where,
        orderBy,
        skip,
        take: pageSize,
        include: {
          images: { orderBy: { sortOrder: 'asc' as const } },
          variants: true,
          ratings: { select: { id: true, rating: true } },
        },
      }),
      db.product.count({ where }),
    ]);

    await ensureRatingModerationTable();
    const allRatingIds = items.flatMap((item) => item.ratings.map((rating) => BigInt(rating.id.toString())));
    let approvedRatingIds = new Set<string>();

    if (allRatingIds.length > 0) {
      const moderationRows = await db.$queryRaw<RatingModerationRow[]>`
        SELECT
          rating_id AS ratingId,
          status AS status
        FROM rating_moderations
        WHERE rating_id IN (${Prisma.join(allRatingIds)})
      `;

      approvedRatingIds = new Set(
        moderationRows
          .filter((row) => row.status === 'approved')
          .map((row) => row.ratingId.toString()),
      );
    }

    const formattedItems = items.map((item) => {
      const approvedRatings = item.ratings.filter((rating) => approvedRatingIds.has(rating.id.toString()));
      const reviewsCount = approvedRatings.length;
      const averageRating =
        reviewsCount > 0
          ? approvedRatings.reduce((acc: number, r: any) => acc + Number(r.rating), 0) / reviewsCount
          : 0;

      return serialize({
        ...item,
        reviewsCount,
        averageRating,
      });
    });

    res.json(
      serialize({
        items: formattedItems,
        total,
        page,
        pageSize,
      }),
    );
  } catch (error) {
    next(error);
  }
});

productsRouter.get('/admin/all', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const q = String(req.query.q ?? '').trim();
    const numericQuery = /^\d+$/.test(q) ? BigInt(q) : null;
    const page = Math.max(1, Number(req.query.page ?? 1));
    const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize ?? 10)));
    const skip = (page - 1) * pageSize;

    const where = q
      ? {
          OR: [
            { name: { contains: q } },
            { slug: { contains: q } },
            { category: { contains: q } },
            ...(numericQuery !== null ? [{ id: numericQuery }] : []),
          ],
        }
      : undefined;

    const [items, total] = await Promise.all([
      db.product.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
      }),
      db.product.count({ where }),
    ]);

    res.json(serialize({ items, total, page, pageSize }));
  } catch (error) {
    next(error);
  }
});

productsRouter.get('/categories', async (_req, res, next) => {
  try {
    const [categoryRows, categoryCounts] = await Promise.all([
      db.category.findMany({
        where: { isActive: true },
        orderBy: { name: 'asc' },
      }),
      db.product.groupBy({
        by: ['category'],
        where: { isActive: true },
        _count: { category: true },
      }),
    ]);

    const countMap = new Map<string, number>();
    for (const row of categoryCounts) {
      countMap.set(row.category, row._count.category);
    }

    const categories = categoryRows.map((row) => ({
      name: row.name,
      slug: row.slug,
      count: countMap.get(row.name) ?? 0,
    }));

    res.json(serialize(categories));
  } catch (error) {
    next(error);
  }
});

productsRouter.get('/:id', async (req, res, next) => {
  try {
    const id = BigInt(req.params.id);
    const product = await db.product.findUnique({
      where: { id },
      include: {
        images: { orderBy: { sortOrder: 'asc' as const } },
        variants: true,
        ratings: {
          include: {
            user: { select: { fullName: true, avatar: true } },
            images: true,
          },
          orderBy: { createdAt: 'desc' as const },
        },
      },
    });

    if (!product) {
      res.status(404).json({ message: 'Product not found' });
      return;
    }

    await ensureRatingModerationTable();
    const allRatingIds = product.ratings.map((rating) => BigInt(rating.id.toString()));
    let approvedRatingIds = new Set<string>();

    if (allRatingIds.length > 0) {
      const moderationRows = await db.$queryRaw<RatingModerationRow[]>`
        SELECT
          rating_id AS ratingId,
          status AS status
        FROM rating_moderations
        WHERE rating_id IN (${Prisma.join(allRatingIds)})
      `;

      approvedRatingIds = new Set(
        moderationRows
          .filter((row) => row.status === 'approved')
          .map((row) => row.ratingId.toString()),
      );
    }

    const approvedRatings = product.ratings.filter((rating) => approvedRatingIds.has(rating.id.toString()));
    const totalReviews = approvedRatings.length;
    const averageRating =
      totalReviews > 0
        ? approvedRatings.reduce((acc: number, r: any) => acc + Number(r.rating), 0) / totalReviews
        : 0;

    await ensureRatingAdminRepliesTable();
    let repliesByRatingId = new Map<string, RatingAdminReplyRow>();
    if (approvedRatings.length > 0) {
      const ratingIds = approvedRatings.map((rating) => BigInt(rating.id.toString()));
      const replyRows = await db.$queryRaw<RatingAdminReplyRow[]>`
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
      `;

      repliesByRatingId = new Map(
        replyRows.map((row) => [row.ratingId.toString(), row]),
      );
    }

    const ratingsWithReplies = approvedRatings.map((rating) => {
      const reply = repliesByRatingId.get(rating.id.toString());
      return {
        ...rating,
        adminReply: reply?.reply ?? null,
        adminRepliedAt: reply?.repliedAt ?? null,
        adminResponder: reply?.adminName ?? null,
      };
    });

    res.json(serialize({ ...product, ratings: ratingsWithReplies, totalReviews, averageRating }));
  } catch (error) {
    next(error);
  }
});

productsRouter.post('/', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const payload = req.body as {
      name: string;
      slug: string;
      description?: string;
      category: string;
      gender?: string;
      price: number;
      comparePrice?: number;
      stock?: number;
      imageUrl?: string;
      images?: { url: string; isDefault?: boolean; sortOrder?: number }[];
      variants?: { sku?: string; attributes: any; price?: number; comparePrice?: number; stock: number; isDefault?: boolean }[];
    };

    const product = await db.product.create({
      data: {
        name: payload.name,
        slug: payload.slug,
        description: payload.description,
        category: payload.category,
        gender: payload.gender ?? 'unisex',
        price: payload.price,
        comparePrice: payload.comparePrice,
        stock: payload.stock ?? 0,
        imageUrl: payload.imageUrl,
        images: payload.images && payload.images.length > 0 ? { create: payload.images } : undefined,
        variants: payload.variants && payload.variants.length > 0 ? { create: payload.variants } : undefined,
      },
    });

    res.status(201).json(serialize(product));
  } catch (error) {
    next(error);
  }
});

productsRouter.patch('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const id = BigInt(String(req.params.id));
    const payload = req.body as {
      name?: string;
      slug?: string;
      description?: string | null;
      category?: string;
      gender?: string;
      price?: number;
      comparePrice?: number | null;
      stock?: number;
      imageUrl?: string | null;
      isActive?: boolean;
      images?: { url: string; isDefault?: boolean; sortOrder?: number }[];
      variants?: { sku?: string; attributes: any; price?: number; comparePrice?: number; stock: number; isDefault?: boolean }[];
    };

    const product = await db.product.update({
      where: { id },
      data: {
        name: payload.name,
        slug: payload.slug,
        description: payload.description,
        category: payload.category,
        gender: payload.gender,
        price: payload.price,
        comparePrice: payload.comparePrice,
        stock: payload.stock,
        imageUrl: payload.imageUrl,
        isActive: payload.isActive,
        images: payload.images ? { deleteMany: {}, create: payload.images } : undefined,
        variants: payload.variants ? { deleteMany: {}, create: payload.variants } : undefined,
      },
    });

    res.json(serialize(product));
  } catch (error) {
    next(error);
  }
});

productsRouter.delete('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const id = BigInt(String(req.params.id));
    const product = await db.product.findUnique({
      where: { id },
      select: { id: true, isActive: true },
    });

    if (!product) {
      res.status(404).json({ message: 'Product not found' });
      return;
    }

    const orderItemsCount = await db.orderItem.count({ where: { productId: id } });
    if (orderItemsCount > 0) {
      if (product.isActive) {
        await db.product.update({
          where: { id },
          data: { isActive: false },
        });
      }

      res.json({
        mode: 'archived',
        message: 'Sản phẩm đã phát sinh dữ liệu đơn hàng, hệ thống chuyển sang ẩn thay vì xóa cứng.',
      });
      return;
    }

    await db.$transaction(async (tx) => {
      const ratings = await tx.productRating.findMany({
        where: { productId: id },
        select: { id: true },
      });

      if (ratings.length > 0) {
        await tx.ratingImage.deleteMany({
          where: {
            ratingId: {
              in: ratings.map((rating) => rating.id),
            },
          },
        });
      }

      await tx.productRating.deleteMany({ where: { productId: id } });
      await tx.cartItem.deleteMany({ where: { productId: id } });
      await tx.orderItem.deleteMany({ where: { productId: id } });
      await tx.productVariant.deleteMany({ where: { productId: id } });
      await tx.productImage.deleteMany({ where: { productId: id } });
      await tx.product.delete({ where: { id } });
    });

    res.json({ mode: 'deleted', message: 'Đã xóa sản phẩm thành công.' });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
      try {
        const id = BigInt(String(req.params.id));
        await db.product.update({
          where: { id },
          data: { isActive: false },
        });

        res.json({
          mode: 'archived',
          message: 'Sản phẩm liên kết dữ liệu khác nên đã chuyển sang ẩn.',
        });
        return;
      } catch {
        // Fall through to generic error handler below.
      }
    }
    next(error);
  }
});
