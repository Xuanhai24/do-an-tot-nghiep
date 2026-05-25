import { Router } from 'express';
import { db } from '../../config/db.js';
import { requireAdmin, requireAuth } from '../../middlewares/auth.js';
import { serialize } from '../../utils/serialize.js';

export const categoriesAdminRouter = Router();

categoriesAdminRouter.use(requireAuth, requireAdmin);

categoriesAdminRouter.get('/', async (req, res, next) => {
  try {
    const q = String(req.query.q ?? '').trim();
    const numericQuery = /^\d+$/.test(q) ? BigInt(q) : null;

    const where = q
      ? {
          OR: [
            { name: { contains: q } },
            { slug: { contains: q } },
            ...(numericQuery !== null ? [{ id: numericQuery }] : []),
          ],
        }
      : undefined;

    const categories = await db.category.findMany({
      where,
      orderBy: { createdAt: 'desc' }
    });
    res.json(serialize(categories));
  } catch (error) {
    next(error);
  }
});

categoriesAdminRouter.post('/', async (req, res, next) => {
  try {
    const { name, slug } = req.body;
    if (!name || !slug) {
      res.status(400).json({ message: 'Tên danh mục và slug là bắt buộc' });
      return;
    }

    const category = await db.category.create({
      data: { name, slug, isActive: true },
    });
    
    res.json(serialize(category));
  } catch (error: any) {
    if (error.code === 'P2002') {
      res.status(400).json({ message: 'Slug danh mục đã tồn tại' });
      return;
    }
    next(error);
  }
});

categoriesAdminRouter.patch('/:id', async (req, res, next) => {
  try {
    const id = BigInt(req.params.id);
    const { name, slug, isActive } = req.body;

    const category = await db.category.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(slug !== undefined && { slug }),
        ...(isActive !== undefined && { isActive }),
      },
    });

    res.json(serialize(category));
  } catch (error: any) {
    if (error.code === 'P2025') {
      res.status(404).json({ message: 'Không tìm thấy danh mục' });
      return;
    }
    if (error.code === 'P2002') {
      res.status(400).json({ message: 'Slug danh mục đã tồn tại' });
      return;
    }
    next(error);
  }
});

categoriesAdminRouter.delete('/:id', async (req, res, next) => {
  try {
    const id = BigInt(req.params.id);
    await db.category.delete({ where: { id } });
    res.json({ message: 'Xóa danh mục thành công' });
  } catch (error: any) {
    if (error.code === 'P2025') {
      res.status(404).json({ message: 'Không tìm thấy danh mục' });
      return;
    }
    next(error);
  }
});
