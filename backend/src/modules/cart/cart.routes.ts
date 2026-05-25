import { Router } from 'express';
import { z } from 'zod';

import { db } from '../../config/db.js';
import { requireAuth } from '../../middlewares/auth.js';
import { serialize } from '../../utils/serialize.js';

export const cartRouter = Router();

const addItemSchema = z.object({
  productId: z.string().regex(/^\d+$/),
  variantId: z.string().regex(/^\d+$/).optional(),
  quantity: z.number().int().min(1).max(100).optional(),
});

const updateItemSchema = z.object({
  quantity: z.number().int().min(1).max(100),
});

cartRouter.use(requireAuth);

async function getOrCreateCart(userId: bigint) {
  return db.cart.upsert({
    where: { userId },
    update: {},
    create: { userId },
  });
}

cartRouter.get('/', async (req, res, next) => {
  try {
    const userId = BigInt(req.user!.sub);
    const cart = await getOrCreateCart(userId);

    const fullCart = await db.cart.findUnique({
      where: { id: cart.id },
      include: {
        items: {
          include: { product: true, variant: true },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    res.json(serialize(fullCart));
  } catch (error) {
    next(error);
  }
});

cartRouter.post('/items', async (req, res, next) => {
  try {
    const userId = BigInt(req.user!.sub);
    const { productId, variantId, quantity } = addItemSchema.parse(req.body);

    const qty = Math.max(1, Number(quantity ?? 1));
    const pid = BigInt(productId);
    const vid = variantId ? BigInt(variantId) : null;

    const product = await db.product.findUnique({ where: { id: pid } });
    if (!product || !product.isActive) {
      res.status(404).json({ message: 'Product not found' });
      return;
    }

    let stockLimit = product.stock;
    if (vid) {
      const variant = await db.productVariant.findUnique({ where: { id: vid } });
      if (!variant || variant.productId !== pid) {
        res.status(404).json({ message: 'Variant not found' });
        return;
      }
      stockLimit = variant.stock;
    }

    const cart = await getOrCreateCart(userId);

    const existing = await db.cartItem.findFirst({
      where: {
        cartId: cart.id,
        productId: pid,
        variantId: vid,
      },
    });

    const nextQty = (existing?.quantity ?? 0) + qty;
    if (nextQty > stockLimit) {
      res.status(409).json({
        message: `Only ${stockLimit} item(s) available in stock`,
      });
      return;
    }

    const item = existing
      ? await db.cartItem.update({
          where: { id: existing.id },
          data: { quantity: nextQty },
          include: { product: true, variant: true },
        })
      : await db.cartItem.create({
          data: {
            cartId: cart.id,
            productId: pid,
            variantId: vid,
            quantity: qty,
          },
          include: { product: true, variant: true },
        });

    res.status(201).json(serialize(item));
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        message: 'Invalid cart item payload',
        issues: error.issues,
      });
      return;
    }
    next(error);
  }
});

cartRouter.patch('/items/:itemId', async (req, res, next) => {
  try {
    const userId = BigInt(req.user!.sub);
    const itemId = BigInt(String(req.params.itemId));
    const { quantity } = updateItemSchema.parse(req.body);

    const cart = await getOrCreateCart(userId);
    const qty = Math.max(1, Number(quantity));

    const existing = await db.cartItem.findFirst({
      where: {
        id: itemId,
        cartId: cart.id,
      },
    });

    if (!existing) {
      res.status(404).json({ message: 'Cart item not found' });
      return;
    }

    let stockLimit = 0;
    if (existing.variantId) {
      const variant = await db.productVariant.findUnique({ where: { id: existing.variantId } });
      stockLimit = variant?.stock ?? 0;
    } else {
      const product = await db.product.findUnique({ where: { id: existing.productId } });
      if (!product || !product.isActive) {
        res.status(404).json({ message: 'Product not found' });
        return;
      }
      stockLimit = product.stock;
    }

    if (qty > stockLimit) {
      res.status(409).json({
        message: `Only ${stockLimit} item(s) available in stock`,
      });
      return;
    }

    const item = await db.cartItem.update({
      where: { id: itemId },
      data: { quantity: qty },
      include: { product: true, variant: true },
    });

    res.json(serialize(item));
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        message: 'Invalid cart update payload',
        issues: error.issues,
      });
      return;
    }
    next(error);
  }
});

cartRouter.delete('/items/:itemId', async (req, res, next) => {
  try {
    const userId = BigInt(req.user!.sub);
    const itemId = BigInt(String(req.params.itemId));

    const cart = await getOrCreateCart(userId);

    const existing = await db.cartItem.findFirst({
      where: {
        id: itemId,
        cartId: cart.id,
      },
    });

    if (!existing) {
      res.status(404).json({ message: 'Cart item not found' });
      return;
    }

    await db.cartItem.delete({ where: { id: itemId } });
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

cartRouter.delete('/clear', async (req, res, next) => {
  try {
    const userId = BigInt(req.user!.sub);
    const cart = await getOrCreateCart(userId);

    await db.cartItem.deleteMany({ where: { cartId: cart.id } });
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});
