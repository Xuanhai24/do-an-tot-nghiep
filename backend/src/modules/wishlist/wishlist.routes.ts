import { Router } from 'express';
import { z } from 'zod';

import { db } from '../../config/db.js';
import { requireAuth } from '../../middlewares/auth.js';
import { serialize } from '../../utils/serialize.js';

export const wishlistRouter = Router();

const upsertWishlistItemSchema = z.object({
  productId: z.string().regex(/^\d+$/),
});

type WishlistRow = {
  productId: bigint | number;
  name: string;
  slug: string;
  category: string;
  price: number;
  comparePrice: number | null;
  imageUrl: string | null;
  stock: number;
  addedAt: Date;
};

async function ensureWishlistItemsTable() {
  await db.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS wishlist_items (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      user_id BIGINT UNSIGNED NOT NULL,
      product_id BIGINT UNSIGNED NOT NULL,
      created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      PRIMARY KEY (id),
      UNIQUE KEY uq_wishlist_user_product (user_id, product_id),
      KEY idx_wishlist_user_created (user_id, created_at),
      CONSTRAINT fk_wishlist_items_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      CONSTRAINT fk_wishlist_items_product_id FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
}

wishlistRouter.use(requireAuth);

wishlistRouter.get('/', async (req, res, next) => {
  try {
    const userId = BigInt(req.user!.sub);
    await ensureWishlistItemsTable();

    const rows = await db.$queryRaw<WishlistRow[]>`
      SELECT
        wi.product_id AS productId,
        p.name AS name,
        p.slug AS slug,
        p.category AS category,
        p.price AS price,
        p.compare_price AS comparePrice,
        COALESCE(
          (
            SELECT pi.url
            FROM product_images pi
            WHERE pi.product_id = p.id
            ORDER BY pi.is_default DESC, pi.sort_order ASC, pi.id ASC
            LIMIT 1
          ),
          p.image_url
        ) AS imageUrl,
        p.stock AS stock,
        wi.created_at AS addedAt
      FROM wishlist_items wi
      INNER JOIN products p ON p.id = wi.product_id
      WHERE wi.user_id = ${userId}
        AND p.is_active = 1
      ORDER BY wi.created_at DESC
    `;

    res.json(
      serialize({
        items: rows,
        total: rows.length,
      }),
    );
  } catch (error) {
    next(error);
  }
});

wishlistRouter.get('/items/:productId/status', async (req, res, next) => {
  try {
    const userId = BigInt(req.user!.sub);
    const productId = BigInt(String(req.params.productId));
    await ensureWishlistItemsTable();

    const rows = await db.$queryRaw<Array<{ isMatched: number }>>`
      SELECT 1 AS isMatched
      FROM wishlist_items
      WHERE user_id = ${userId}
        AND product_id = ${productId}
      LIMIT 1
    `;

    res.json({ isInWishlist: rows.length > 0 });
  } catch (error) {
    next(error);
  }
});

wishlistRouter.post('/items', async (req, res, next) => {
  try {
    const userId = BigInt(req.user!.sub);
    const { productId } = upsertWishlistItemSchema.parse(req.body);
    const pid = BigInt(productId);

    await ensureWishlistItemsTable();

    const product = await db.product.findUnique({
      where: { id: pid },
      select: { id: true, isActive: true },
    });

    if (!product || !product.isActive) {
      res.status(404).json({ message: 'Product not found or unavailable' });
      return;
    }

    await db.$executeRaw`
      INSERT INTO wishlist_items (user_id, product_id, created_at)
      VALUES (${userId}, ${pid}, NOW(3))
      ON DUPLICATE KEY UPDATE created_at = created_at
    `;

    res.status(201).json({ message: 'Added to wishlist' });
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        message: 'Invalid wishlist payload',
        issues: error.issues,
      });
      return;
    }
    next(error);
  }
});

wishlistRouter.delete('/items/:productId', async (req, res, next) => {
  try {
    const userId = BigInt(req.user!.sub);
    const productId = BigInt(String(req.params.productId));
    await ensureWishlistItemsTable();

    await db.$executeRaw`
      DELETE FROM wishlist_items
      WHERE user_id = ${userId}
        AND product_id = ${productId}
    `;

    res.status(204).send();
  } catch (error) {
    next(error);
  }
});
