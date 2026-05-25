import { Router } from 'express';
import { z } from 'zod';

import { db } from '../../config/db.js';
import { env } from '../../config/env.js';
import { requireAdmin, requireAuth } from '../../middlewares/auth.js';
import { serialize } from '../../utils/serialize.js';
import { buildVnpayUrl } from '../../utils/vnpay.js';

export const ordersRouter = Router();

type OrderStatus = 'pending' | 'paid' | 'shipping' | 'completed' | 'cancelled';
type ProductPriceValue = { toString(): string } | number;
type ProductSnapshot = {
  id: bigint;
  stock: number;
  price: ProductPriceValue;
};

type ShippingConfigRecord = {
  id: bigint | number;
  flatFee: number;
  freeShippingThreshold: number | null;
  codExtraFee: number;
  isActive: boolean | number;
};

type ShippingFeeBreakdown = {
  shippingFee: number;
  codExtraFee: number;
  totalFee: number;
  isFreeShipping: boolean;
};

const allowedStatusTransitions: Record<OrderStatus, OrderStatus[]> = {
  pending: ['paid', 'shipping', 'cancelled'],
  paid: ['shipping', 'cancelled'],
  shipping: ['completed'],
  completed: ['pending', 'paid', 'shipping', 'cancelled'],
  cancelled: [],
};

function toNumberPrice(value: ProductPriceValue): number {
  return typeof value === 'number' ? value : Number(value.toString());
}

function normalizeShippingConfig(record: ShippingConfigRecord) {
  return {
    flatFee: Number(record.flatFee ?? 0),
    freeShippingThreshold:
      record.freeShippingThreshold === null ? null : Number(record.freeShippingThreshold),
    codExtraFee: Number(record.codExtraFee ?? 0),
    isActive: typeof record.isActive === 'number' ? record.isActive === 1 : Boolean(record.isActive),
  };
}

async function getShippingConfig() {
  const rows = await db.$queryRaw<ShippingConfigRecord[]>`
    SELECT
      id,
      flat_fee AS flatFee,
      free_shipping_threshold AS freeShippingThreshold,
      cod_extra_fee AS codExtraFee,
      is_active AS isActive
    FROM shipping_fee_configs
    ORDER BY id ASC
    LIMIT 1
  `;

  if (rows.length === 0) {
    return {
      flatFee: 0,
      freeShippingThreshold: null,
      codExtraFee: 0,
      isActive: false,
    };
  }

  return normalizeShippingConfig(rows[0]);
}

function calculateShippingFee(
  subtotal: number,
  paymentMethod: 'cod' | 'vnpay',
  config: { flatFee: number; freeShippingThreshold: number | null; codExtraFee: number; isActive: boolean },
): ShippingFeeBreakdown {
  if (!config.isActive) {
    return {
      shippingFee: 0,
      codExtraFee: 0,
      totalFee: 0,
      isFreeShipping: true,
    };
  }

  const threshold = config.freeShippingThreshold;
  const qualifiesFreeShipping = threshold !== null && subtotal >= threshold;
  const shippingFee = qualifiesFreeShipping ? 0 : config.flatFee;
  const codExtraFee = paymentMethod === 'cod' ? config.codExtraFee : 0;

  return {
    shippingFee,
    codExtraFee,
    totalFee: shippingFee + codExtraFee,
    isFreeShipping: qualifiesFreeShipping,
  };
}

const createOrderSchema = z.object({
  shippingAddress: z.string().trim().min(8).max(2000),
  paymentMethod: z.enum(['cod', 'vnpay']),
  items: z
    .array(
      z.object({
        productId: z.string().regex(/^\d+$/),
        variantId: z.string().regex(/^\d+$/).optional(),
        quantity: z.number().int().min(1).max(100),
      }),
    )
    .min(1)
    .max(200),
});

const updateOrderStatusSchema = z.object({
  status: z.enum(['pending', 'paid', 'shipping', 'completed', 'cancelled']),
});

const adminOrdersQuerySchema = z.object({
  q: z.string().trim().max(120).optional().default(''),
  status: z.enum(['pending', 'paid', 'shipping', 'completed', 'cancelled']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(8),
});

const shippingPreviewQuerySchema = z.object({
  subtotal: z.coerce.number().min(0),
  paymentMethod: z.enum(['cod', 'vnpay']).default('cod'),
});

ordersRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const userId = BigInt(req.user!.sub);
    const orders = await db.order.findMany({
      where: { userId },
      include: { items: { include: { product: true, variant: true } } },
      orderBy: { createdAt: 'desc' },
    });

    res.json(serialize(orders));
  } catch (error) {
    next(error);
  }
});

ordersRouter.get('/all', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { q, status, page, pageSize } = adminOrdersQuerySchema.parse(req.query);
    const skip = (page - 1) * pageSize;
    const numericOrderId = /^\d+$/.test(q) ? BigInt(q) : null;

    const where: Record<string, unknown> = {
      ...(status ? { status } : {}),
    };

    if (q) {
      const orConditions: Record<string, unknown>[] = [
        {
          user: {
            is: {
              OR: [
                { fullName: { contains: q } },
                { email: { contains: q } },
              ],
            },
          },
        },
      ];

      if (numericOrderId !== null) {
        orConditions.push({ id: numericOrderId });
      }

      where.OR = orConditions;
    }

    const [orders, total] = await Promise.all([
      db.order.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              email: true,
            },
          },
          items: {
            include: {
              product: true,
              variant: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
      }),
      db.order.count({ where }),
    ]);

    res.json(
      serialize({
        items: orders,
        total,
        page,
        pageSize,
      }),
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        message: 'Invalid admin orders query',
        issues: error.issues,
      });
      return;
    }
    next(error);
  }
});

ordersRouter.get('/shipping-fee-preview', async (req, res, next) => {
  try {
    const { subtotal, paymentMethod } = shippingPreviewQuerySchema.parse(req.query);
    const config = await getShippingConfig();
    const fees = calculateShippingFee(subtotal, paymentMethod, config);

    res.json(
      serialize({
        subtotal,
        paymentMethod,
        ...fees,
        totalAmount: subtotal + fees.totalFee,
        config,
      }),
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        message: 'Invalid shipping preview query',
        issues: error.issues,
      });
      return;
    }
    next(error);
  }
});

ordersRouter.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const userId = BigInt(req.user!.sub);
    const id = BigInt(String(req.params.id));

    const order = await db.order.findFirst({
      where: { id, userId },
      include: {
        items: {
          include: {
            product: true,
            variant: true,
          },
        },
      },
    });

    if (!order) {
      res.status(404).json({ message: 'Order not found' });
      return;
    }

    res.json(serialize(order));
  } catch (error) {
    next(error);
  }
});

ordersRouter.post('/', requireAuth, async (req, res, next) => {
  try {
    const userId = BigInt(req.user!.sub);
    const payload = createOrderSchema.parse(req.body);

    const quantityByKey = new Map<string, number>();
    for (const item of payload.items) {
      const key = `${item.productId}:${item.variantId ?? ''}`;
      const currentQty = quantityByKey.get(key) ?? 0;
      quantityByKey.set(key, currentQty + item.quantity);
    }

    const uniqueProductIds = Array.from(new Set(payload.items.map((i) => BigInt(i.productId))));
    const uniqueVariantIds = Array.from(new Set(payload.items.filter((i) => i.variantId).map((i) => BigInt(i.variantId!))));

    const order = await db.$transaction(async (tx) => {
      const products = await tx.product.findMany({
        where: { id: { in: uniqueProductIds }, isActive: true },
        select: {
          id: true,
          stock: true,
          price: true,
        },
      });
      const productMap = new Map(products.map((p) => [p.id.toString(), p]));

      const variants = await tx.productVariant.findMany({
        where: { id: { in: uniqueVariantIds } },
        select: { id: true, productId: true, stock: true, price: true },
      });
      const variantMap = new Map(variants.map((v) => [v.id.toString(), v]));

      let subtotal = 0;
      const orderItemsToCreate = [];

      for (const [key, quantity] of quantityByKey) {
        const [productId, variantId] = key.split(':');
        const product = productMap.get(productId);
        if (!product) {
          throw new Error(`NOT_FOUND:${productId}`);
        }

        let unitPrice = toNumberPrice(product.price);
        let stockLimit = product.stock;

        if (variantId) {
          const variant = variantMap.get(variantId);
          if (!variant || variant.productId.toString() !== productId) {
             throw new Error(`NOT_FOUND:${productId}`);
          }
          stockLimit = variant.stock;
          if (variant.price !== null) {
            unitPrice = toNumberPrice(variant.price);
          }
        }

        if (stockLimit < quantity) {
          throw new Error(`OUT_OF_STOCK:${productId}`);
        }

        subtotal += unitPrice * quantity;
        orderItemsToCreate.push({
          productId: BigInt(productId),
          variantId: variantId ? BigInt(variantId) : null,
          quantity,
          unitPrice,
        });
      }

      const shippingConfig = await getShippingConfig();
      const feeBreakdown = calculateShippingFee(subtotal, payload.paymentMethod, shippingConfig);
      const total = subtotal + feeBreakdown.totalFee;

      const createdOrder = await tx.order.create({
        data: {
          userId,
          shippingAddress: payload.shippingAddress,
          paymentMethod: payload.paymentMethod,
          totalAmount: total,
          items: {
            create: orderItemsToCreate,
          },
        },
        include: { items: true },
      });

      for (const [key, quantity] of quantityByKey) {
        const [productId, variantId] = key.split(':');
        if (variantId) {
          const result = await tx.productVariant.updateMany({
            where: { id: BigInt(variantId), stock: { gte: quantity } },
            data: { stock: { decrement: quantity } },
          });
          if (result.count === 0) throw new Error(`OUT_OF_STOCK:${productId}`);
        } else {
          const result = await tx.product.updateMany({
            where: { id: BigInt(productId), stock: { gte: quantity } },
            data: { stock: { decrement: quantity } },
          });
          if (result.count === 0) throw new Error(`OUT_OF_STOCK:${productId}`);
        }
      }

      return createdOrder;
    });

    res.status(201).json(serialize(order));
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        message: 'Invalid order payload',
        issues: error.issues,
      });
      return;
    }
    if (error instanceof Error && error.message.startsWith('NOT_FOUND:')) {
      const [, productId] = error.message.split(':');
      res.status(400).json({ message: `Product ${productId} not found or unavailable` });
      return;
    }
    if (error instanceof Error && error.message.startsWith('OUT_OF_STOCK:')) {
      const [, productId] = error.message.split(':');
      res.status(409).json({ message: `Product ${productId} is out of stock` });
      return;
    }
    next(error);
  }
});

ordersRouter.patch('/:id/status', requireAuth, async (req, res, next) => {
  try {
    const currentUser = req.user!;
    const id = BigInt(String(req.params.id));
    const { status } = updateOrderStatusSchema.parse(req.body);

    const order = await db.order.findUnique({
      where: { id },
      include: {
        items: {
          select: {
            productId: true,
            variantId: true,
            quantity: true,
          },
        },
      },
    });

    if (!order) {
      res.status(404).json({ message: 'Order not found' });
      return;
    }

    const isAdmin = currentUser.role === 'admin';
    const isOwner = order.userId.toString() === currentUser.sub;
    if (!isAdmin && !isOwner) {
      res.status(403).json({ message: 'Forbidden' });
      return;
    }

    const currentStatus = order.status as OrderStatus;
    if (status === currentStatus) {
      res.json(serialize(order));
      return;
    }

    if (isOwner && !isAdmin) {
      if (status !== 'cancelled' || currentStatus !== 'pending') {
        res.status(403).json({ message: 'You can only cancel pending orders' });
        return;
      }
    } else {
      const allowed = allowedStatusTransitions[currentStatus];
      if (!allowed.includes(status)) {
        res.status(409).json({
          message: `Invalid status transition from ${currentStatus} to ${status}`,
        });
        return;
      }
    }

    const updatedOrder = await db.$transaction(async (tx) => {
      if (status === 'cancelled') {
        for (const item of order.items) {
          if (item.variantId) {
            await tx.productVariant.update({
              where: { id: item.variantId },
              data: { stock: { increment: item.quantity } },
            });
          } else {
            await tx.product.update({
              where: { id: item.productId },
              data: { stock: { increment: item.quantity } },
            });
          }
        }
      }

      return tx.order.update({
        where: { id },
        data: {
          status,
          ...(status === 'completed' ? { paymentStatus: 'paid' } : {}),
        },
      });
    });

    res.json(serialize(updatedOrder));
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        message: 'Invalid order status payload',
        issues: error.issues,
      });
      return;
    }
    next(error);
  }
});

ordersRouter.post('/:id/cancel', requireAuth, async (req, res, next) => {
  try {
    const currentUser = req.user!;
    const id = BigInt(String(req.params.id));

    const order = await db.order.findUnique({
      where: { id },
      include: {
        items: {
          select: {
            productId: true,
            variantId: true,
            quantity: true,
          },
        },
      },
    });

    if (!order) {
      res.status(404).json({ message: 'Order not found' });
      return;
    }

    if (order.userId.toString() !== currentUser.sub) {
      res.status(403).json({ message: 'Forbidden' });
      return;
    }

    if (order.status !== 'pending') {
      res.status(409).json({ message: 'Only pending orders can be cancelled' });
      return;
    }

    const cancelledOrder = await db.$transaction(async (tx) => {
      const updateResult = await tx.order.updateMany({
        where: {
          id,
          userId: BigInt(currentUser.sub),
          status: 'pending',
        },
        data: {
          status: 'cancelled',
        },
      });

      if (updateResult.count === 0) {
        throw new Error('ORDER_NOT_PENDING');
      }

      for (const item of order.items) {
        if (item.variantId) {
          await tx.productVariant.update({
            where: { id: item.variantId },
            data: { stock: { increment: item.quantity } },
          });
        } else {
          await tx.product.update({
            where: { id: item.productId },
            data: { stock: { increment: item.quantity } },
          });
        }
      }

      return tx.order.findUnique({
        where: { id },
        include: { items: { include: { product: true } } },
      });
    });

    if (!cancelledOrder) {
      res.status(404).json({ message: 'Order not found' });
      return;
    }

    res.json(serialize(cancelledOrder));
  } catch (error) {
    if (error instanceof Error && error.message === 'ORDER_NOT_PENDING') {
      res.status(409).json({ message: 'Only pending orders can be cancelled' });
      return;
    }
    next(error);
  }
});

ordersRouter.post('/:id/vnpay-url', requireAuth, async (req, res, next) => {
  try {
    if (!env.VNPAY_TMN_CODE || !env.VNPAY_HASH_SECRET) {
      res.status(500).json({ message: 'VNPay is not configured' });
      return;
    }

    const userId = BigInt(req.user!.sub);
    const id = BigInt(String(req.params.id));

    const order = await db.order.findFirst({
      where: {
        id,
        userId,
      },
    });

    if (!order) {
      res.status(404).json({ message: 'Order not found' });
      return;
    }

    if (order.paymentMethod !== 'vnpay') {
      res.status(400).json({ message: 'Order payment method is not VNPay' });
      return;
    }

    const ipHeader = req.headers['x-forwarded-for'];
    const ip = typeof ipHeader === 'string' ? ipHeader.split(',')[0] : req.socket.remoteAddress;

    const paymentUrl = buildVnpayUrl({
      baseUrl: env.VNPAY_BASE_URL,
      tmnCode: env.VNPAY_TMN_CODE,
      hashSecret: env.VNPAY_HASH_SECRET,
      returnUrl: env.VNPAY_RETURN_URL,
      txnRef: `${order.id.toString()}-${Date.now()}`,
      amountVnd: Number(order.totalAmount),
      orderInfo: `Thanh toan don hang ${order.id.toString()}`,
      ipAddr: ip?.replace('::ffff:', '') || '127.0.0.1',
    });

    res.json({ paymentUrl });
  } catch (error) {
    next(error);
  }
});
