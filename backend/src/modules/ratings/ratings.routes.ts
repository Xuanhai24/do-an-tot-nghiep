import { Router } from 'express';
import { z } from 'zod';

import { db } from '../../config/db.js';
import { requireAuth } from '../../middlewares/auth.js';
import { serialize } from '../../utils/serialize.js';

export const ratingsRouter = Router();

const createRatingSchema = z.object({
  productId: z.string().regex(/^\d+$/),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).optional(),
  images: z.array(z.string().min(1)).max(5).optional(),
});

ratingsRouter.post('/', requireAuth, async (req, res, next) => {
  try {
    const userId = BigInt(req.user!.sub);
    const { productId, rating, comment, images } = createRatingSchema.parse(req.body);
    const pid = BigInt(productId);

    const product = await db.product.findUnique({ where: { id: pid } });
    if (!product) {
      res.status(404).json({ message: 'Product not found' });
      return;
    }

    // Verify the user bought the product and order is completed
    const hasBought = await db.orderItem.findFirst({
      where: {
        productId: pid,
        order: {
          userId,
          status: 'completed',
        },
      },
    });

    if (!hasBought) {
      res.status(403).json({ message: 'You can only rate products you have purchased and received.' });
      return;
    }

    // Check if already rated
    const existingRating = await db.productRating.findFirst({
      where: {
        productId: pid,
        userId,
      },
    });

    if (existingRating) {
      res.status(409).json({ message: 'You have already rated this product.' });
      return;
    }

    const createdRating = await db.productRating.create({
      data: {
        productId: pid,
        userId,
        rating,
        comment,
        images: images && images.length > 0 ? {
          create: images.map((url) => ({ url })),
        } : undefined,
      },
      include: {
        images: true,
        user: { select: { fullName: true, avatar: true } },
      },
    });

    res.status(201).json(serialize(createdRating));
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        message: 'Invalid rating payload',
        issues: error.issues,
      });
      return;
    }
    next(error);
  }
});

ratingsRouter.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const userId = BigInt(req.user!.sub);
    const id = BigInt(String(req.params.id));

    const existingRating = await db.productRating.findUnique({ where: { id } });
    if (!existingRating) {
      res.status(404).json({ message: 'Rating not found' });
      return;
    }

    const isAdmin = req.user!.role === 'admin';
    if (!isAdmin && existingRating.userId !== userId) {
      res.status(403).json({ message: 'Forbidden' });
      return;
    }

    // Delete associated images first to maintain referential integrity if not cascaded
    await db.ratingImage.deleteMany({ where: { ratingId: id } });
    await db.productRating.delete({ where: { id } });

    res.status(204).send();
  } catch (error) {
    next(error);
  }
});
