import { Router } from 'express';

import { db } from '../../config/db.js';
import { env } from '../../config/env.js';
import { serialize } from '../../utils/serialize.js';
import { verifyVnpaySignature } from '../../utils/vnpay.js';

export const paymentsRouter = Router();

function parseOrderIdFromTxnRef(txnRef: string): bigint | null {
  const [orderIdPart] = txnRef.split('-');
  if (!orderIdPart) {
    return null;
  }

  try {
    return BigInt(orderIdPart);
  } catch {
    return null;
  }
}

paymentsRouter.get('/vnpay-return', async (req, res, next) => {
  try {
    if (!env.VNPAY_HASH_SECRET) {
      res.status(500).json({ message: 'VNPay is not configured' });
      return;
    }

    const isValid = verifyVnpaySignature({
      query: req.query,
      hashSecret: env.VNPAY_HASH_SECRET,
    });

    if (!isValid) {
      res.redirect(`${env.CORS_ORIGIN}/orders?payment=invalid-signature`);
      return;
    }

    const responseCode = String(req.query.vnp_ResponseCode ?? '');
    const txnRef = String(req.query.vnp_TxnRef ?? '');
    const orderId = parseOrderIdFromTxnRef(txnRef);

    if (!orderId) {
      res.redirect(`${env.CORS_ORIGIN}/orders?payment=invalid-order`);
      return;
    }

    if (responseCode === '00') {
      await db.order.updateMany({
        where: {
          id: orderId,
          status: { in: ['pending', 'paid'] },
        },
        data: {
          paymentStatus: 'paid',
          status: 'paid',
        },
      });
      res.redirect(`${env.CORS_ORIGIN}/orders?payment=success&orderId=${orderId.toString()}`);
      return;
    }

    const orderToCancel = await db.order.findUnique({
      where: { id: orderId },
      include: { items: true }
    });

    if (orderToCancel && orderToCancel.status === 'pending') {
      await db.$transaction(async (tx) => {
        const updateResult = await tx.order.updateMany({
          where: { id: orderId, status: 'pending' },
          data: { status: 'cancelled', paymentStatus: 'failed' }
        });

        if (updateResult.count > 0) {
          for (const item of orderToCancel.items) {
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
      });
    } else if (orderToCancel && orderToCancel.paymentStatus !== 'paid') {
      await db.order.updateMany({
        where: { id: orderId },
        data: { paymentStatus: 'failed' },
      });
    }

    res.redirect(`${env.CORS_ORIGIN}/orders?payment=failed&orderId=${orderId.toString()}`);
  } catch (error) {
    next(error);
  }
});

paymentsRouter.get('/vnpay-ipn', async (req, res, next) => {
  try {
    if (!env.VNPAY_HASH_SECRET) {
      res.status(200).json({ RspCode: '97', Message: 'Checksum Failed' });
      return;
    }

    const isValid = verifyVnpaySignature({
      query: req.query,
      hashSecret: env.VNPAY_HASH_SECRET,
    });

    if (!isValid) {
      res.status(200).json({ RspCode: '97', Message: 'Checksum Failed' });
      return;
    }

    const txnRef = String(req.query.vnp_TxnRef ?? '');
    const responseCode = String(req.query.vnp_ResponseCode ?? '');
    const orderId = parseOrderIdFromTxnRef(txnRef);

    if (!orderId) {
      res.status(200).json({ RspCode: '01', Message: 'Order not found' });
      return;
    }

    const order = await db.order.findUnique({ 
      where: { id: orderId },
      include: { items: true }
    });
    
    if (!order) {
      res.status(200).json({ RspCode: '01', Message: 'Order not found' });
      return;
    }

    if (responseCode === '00') {
      if (order.paymentStatus !== 'paid') {
        await db.order.update({
          where: { id: orderId },
          data: {
            paymentStatus: 'paid',
            status: 'paid',
          },
        });
      }

      res.status(200).json({ RspCode: '00', Message: 'Confirm Success' });
      return;
    }

    if (order.status === 'pending') {
      await db.$transaction(async (tx) => {
        const updateResult = await tx.order.updateMany({
          where: { id: orderId, status: 'pending' },
          data: { status: 'cancelled', paymentStatus: 'failed' }
        });

        if (updateResult.count > 0) {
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
      });
    } else if (order.paymentStatus !== 'paid') {
      await db.order.update({
        where: { id: orderId },
        data: {
          paymentStatus: 'failed',
        },
      });
    }

    res.status(200).json(serialize({ RspCode: '00', Message: 'Confirm Success' }));
  } catch (error) {
    next(error);
  }
});
