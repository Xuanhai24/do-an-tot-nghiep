import { GoogleGenerativeAI } from '@google/generative-ai';
import { Router } from 'express';
import { z } from 'zod';

import { db } from '../../config/db.js';
import { env } from '../../config/env.js';
import { requireAdmin, requireAuth } from '../../middlewares/auth.js';
import { serialize } from '../../utils/serialize.js';

const genAI = env.GEMINI_API_KEY ? new GoogleGenerativeAI(env.GEMINI_API_KEY) : null;

export const chatbotRouter = Router();

const supportAttachmentSchema = z.object({
  type: z.enum(['image', 'video']),
  name: z.string().trim().max(255).optional(),
  url: z.string().trim().min(1).max(255),
});

const supportMessageSchema = z.object({
  sessionId: z.string().trim().min(8).max(120),
  message: z.string().trim().max(4000).optional().default(''),
  attachments: z.array(supportAttachmentSchema).max(4).optional().default([]),
  userId: z.string().regex(/^\d+$/).optional(),
});

const supportConversationQuerySchema = z.object({
  q: z.string().trim().max(120).optional().default(''),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

const adminReplySchema = z.object({
  message: z.string().trim().max(4000).optional().default(''),
  attachments: z.array(supportAttachmentSchema).max(4).optional().default([]),
});

type SupportAttachment = {
  type: 'image' | 'video';
  name?: string;
  url: string;
};

type SupportMessagePayload = {
  text: string;
  attachments: SupportAttachment[];
};

function buildSupportMessagePayload(text: string, attachments: SupportAttachment[]): string {
  return JSON.stringify({ text, attachments });
}

function parseSupportMessagePayload(rawMessage: string): SupportMessagePayload {
  try {
    const parsed = JSON.parse(rawMessage) as Partial<SupportMessagePayload>;
    const text = typeof parsed.text === 'string' ? parsed.text : '';
    const attachments = Array.isArray(parsed.attachments)
      ? parsed.attachments.filter(
          (item): item is SupportAttachment =>
            typeof item === 'object' &&
            item !== null &&
            (item.type === 'image' || item.type === 'video') &&
            typeof item.url === 'string' &&
            item.url.length > 0,
        )
      : [];

    return { text, attachments };
  } catch {
    return { text: rawMessage, attachments: [] };
  }
}

function mapSupportMessageOutput(message: {
  id: bigint;
  conversationId: bigint;
  sender: 'user' | 'assistant';
  message: string;
  createdAt: Date;
}) {
  const payload = parseSupportMessagePayload(message.message);

  return {
    id: message.id,
    conversationId: message.conversationId,
    sender: message.sender,
    message: payload.text,
    attachments: payload.attachments,
    createdAt: message.createdAt,
  };
}

type CatalogProduct = {
  name: string;
  category: string;
  gender: string;
  description: string | null;
  stock: number;
  price: { toString(): string } | number;
  variants: Array<{
    sku: string | null;
    attributes: unknown;
    stock: number;
    price: { toString(): string } | number | null;
    comparePrice: { toString(): string } | number | null;
    isDefault: boolean;
  }>;
};

function formatVariantAttributes(input: unknown): string {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return 'Khong ro thuoc tinh';
  }

  const rows = Object.entries(input as Record<string, unknown>)
    .map(([key, value]) => `${key}: ${String(value)}`)
    .join(', ');

  return rows || 'Khong ro thuoc tinh';
}

function formatPrice(input: { toString(): string } | number | null): string {
  if (input === null) return 'Khong co gia rieng';
  return `${input.toString()} VND`;
}

function extractPromptField(message: string, label: string): string {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`^-\\s*${escaped}:\\s*(.+)$`, 'im');
  const matched = message.match(regex);
  return matched?.[1]?.trim() ?? '';
}

function isComparisonIntent(message: string): boolean {
  const normalized = message.toLowerCase();
  return /(so\s*sanh|đối\s*chiếu|doi\s*chieu|khac\s*gi|nên\s*chon|nen\s*chon)/i.test(normalized);
}

function buildCatalogComparisonBlock(rows: CatalogProduct[]): string {
  if (rows.length === 0) {
    return 'Khong tim thay san pham tuong tu trong catalog de so sanh ngay luc nay.';
  }

  const lines = rows.map((item, index) => {
    const price = `${item.price.toString()} VND`;
    const shortDesc = item.description ? item.description.slice(0, 80) : 'Chua co mo ta chi tiet';
    return `${index + 1}. ${item.name}\n   - Danh muc: ${item.category}\n   - Gia: ${price}\n   - Ton kho: ${item.stock}\n   - Mo ta nhanh: ${shortDesc}`;
  });

  return lines.join('\n');
}

chatbotRouter.post('/message', async (req, res, next) => {
  try {
    const payload = req.body as {
      sessionId: string;
      message: string;
      userId?: string;
    };

    const conversation = await db.chatbotConversation.upsert({
      where: { sessionId: payload.sessionId },
      update: {
        userId: payload.userId ? BigInt(payload.userId) : undefined,
      },
      create: {
        sessionId: payload.sessionId,
        userId: payload.userId ? BigInt(payload.userId) : undefined,
      },
    });

    await db.chatbotMessage.create({
      data: {
        conversationId: conversation.id,
        sender: 'user',
        message: payload.message,
      },
    });

    const products = (await db.product.findMany({
      where: { isActive: true },
      take: 6,
      orderBy: { createdAt: 'desc' },
      select: {
        name: true,
        category: true,
        gender: true,
        description: true,
        stock: true,
        price: true,
        variants: {
          select: {
            sku: true,
            attributes: true,
            stock: true,
            price: true,
            comparePrice: true,
            isDefault: true,
          },
          orderBy: [{ isDefault: 'desc' }, { stock: 'desc' }],
          take: 12,
        },
      },
    })) as CatalogProduct[];

    const catalogContext = products
      .map((p) => {
        const variantContext =
          p.variants.length > 0
            ? p.variants
                .map((variant, index) => {
                  const defaultTag = variant.isDefault ? ' (Mac dinh)' : '';
                  const skuText = variant.sku ? ` | SKU: ${variant.sku}` : '';

                  return [
                    `  ${index + 1}. ${formatVariantAttributes(variant.attributes)}${defaultTag}`,
                    `     - Gia: ${formatPrice(variant.price)}`,
                    `     - Gia goc: ${formatPrice(variant.comparePrice)}`,
                    `     - Ton kho: ${variant.stock}${skuText}`,
                  ].join('\n');
                })
                .join('\n')
            : '  - Khong co bien the cu the';

        return [
          `- ${p.name} | ${p.category} | ${p.gender}`,
          `  Gia co ban: ${p.price.toString()} VND | Tong ton kho: ${p.stock}`,
          '  Bien the:',
          variantContext,
        ].join('\n');
      })
      .join('\n');

    let reply = 'Xin lỗi, hệ thống chatbot tạm thời chưa cấu hình GEMINI_API_KEY.';

    if (genAI) {
      const model = genAI.getGenerativeModel({ model: env.GEMINI_MODEL });
      const currentProductName = extractPromptField(payload.message, 'Tên');
      const currentCategory = extractPromptField(payload.message, 'Danh mục');
      const comparisonIntent = isComparisonIntent(payload.message);

      const comparisonCandidates = comparisonIntent
        ? ((await db.product.findMany({
            where: {
              isActive: true,
              ...(currentCategory ? { category: currentCategory } : {}),
              ...(currentProductName ? { name: { not: currentProductName } } : {}),
            },
            take: 4,
            orderBy: [{ createdAt: 'desc' }],
            select: {
              name: true,
              category: true,
              gender: true,
              description: true,
              stock: true,
              price: true,
              variants: {
                select: {
                  sku: true,
                  attributes: true,
                  stock: true,
                  price: true,
                  comparePrice: true,
                  isDefault: true,
                },
                take: 0,
              },
            },
          })) as CatalogProduct[])
        : [];

      const comparisonContext = comparisonIntent
        ? buildCatalogComparisonBlock(comparisonCandidates)
        : '';

      const prompt = [
        'Bạn là trợ lý bán hàng thời trang Crazybone, trả lời bằng tiếng Việt ngắn gọn, thân thiện.',
        'Cần ưu tiên gợi ý sản phẩm dựa trên catalog sau:',
        catalogContext || '- Chưa có sản phẩm nào',
        comparisonIntent
          ? [
              'Khi khách yêu cầu so sánh, bat buoc dua tren danh sach doi chieu noi bo sau (khong noi chung chung):',
              comparisonContext,
            ].join('\n')
          : '',
        `Câu hỏi khách hàng: ${payload.message}`,
      ].join('\n\n');

      try {
        const result = await model.generateContent(prompt);
        reply = result.response.text() || reply;

        if (comparisonIntent && comparisonContext) {
          reply = [
            reply,
            '',
            'So sanh nhanh theo catalog Crazybone:',
            comparisonContext,
          ].join('\n');
        }
      } catch (geminiError) {
        const status =
          typeof geminiError === 'object' && geminiError !== null && 'status' in geminiError
            ? Number((geminiError as { status?: unknown }).status)
            : null;

        // Gracefully degrade when Gemini is overloaded instead of failing the entire request.
        if (status === 429 || status === 503) {
          reply =
            'AI đang quá tải tạm thời. Bạn vui lòng thử lại sau ít phút hoặc nhắn cụ thể mẫu/size để shop hỗ trợ nhanh hơn nhé.';
        } else {
          throw geminiError;
        }
      }
    }

    const assistantMessage = await db.chatbotMessage.create({
      data: {
        conversationId: conversation.id,
        sender: 'assistant',
        message: reply,
      },
    });

    res.json(
      serialize({
        conversationId: conversation.id,
        reply: assistantMessage.message,
        createdAt: assistantMessage.createdAt,
      }),
    );
  } catch (error) {
    next(error);
  }
});

chatbotRouter.get('/history/:sessionId', requireAuth, async (req, res, next) => {
  try {
    const sessionId = String(req.params.sessionId);
    const conversation = await db.chatbotConversation.findUnique({
      where: { sessionId },
      include: {
        messages: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!conversation) {
      res.json({ items: [] });
      return;
    }

    res.json(serialize({ items: conversation.messages }));
  } catch (error) {
    next(error);
  }
});

chatbotRouter.post('/support/message', async (req, res, next) => {
  try {
    const payload = supportMessageSchema.parse(req.body);
    const normalizedText = payload.message.trim();
    if (!normalizedText && payload.attachments.length === 0) {
      res.status(400).json({ message: 'Message or attachments are required' });
      return;
    }

    const normalizedSessionId = payload.sessionId.startsWith('support-')
      ? payload.sessionId
      : `support-${payload.sessionId}`;

    const conversation = await db.chatbotConversation.upsert({
      where: { sessionId: normalizedSessionId },
      update: {
        userId: payload.userId ? BigInt(payload.userId) : undefined,
      },
      create: {
        sessionId: normalizedSessionId,
        userId: payload.userId ? BigInt(payload.userId) : undefined,
      },
    });

    const created = await db.chatbotMessage.create({
      data: {
        conversationId: conversation.id,
        sender: 'user',
        message: buildSupportMessagePayload(normalizedText, payload.attachments),
      },
    });

    const normalizedMessage = mapSupportMessageOutput(created);

    res.status(201).json(
      serialize({
        id: normalizedMessage.id,
        conversationId: conversation.id,
        sessionId: normalizedSessionId,
        sender: normalizedMessage.sender,
        message: normalizedMessage.message,
        attachments: normalizedMessage.attachments,
        createdAt: normalizedMessage.createdAt,
      }),
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        message: 'Invalid support message payload',
        issues: error.issues,
      });
      return;
    }
    next(error);
  }
});

chatbotRouter.get('/support/history/:sessionId', async (req, res, next) => {
  try {
    const rawSessionId = String(req.params.sessionId);
    const normalizedSessionId = rawSessionId.startsWith('support-')
      ? rawSessionId
      : `support-${rawSessionId}`;

    const conversation = await db.chatbotConversation.findUnique({
      where: { sessionId: normalizedSessionId },
      include: {
        messages: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!conversation) {
      res.json({ items: [] });
      return;
    }

    res.json(
      serialize({
        conversationId: conversation.id,
        sessionId: normalizedSessionId,
        items: conversation.messages.map((item) => mapSupportMessageOutput(item)),
      }),
    );
  } catch (error) {
    next(error);
  }
});

chatbotRouter.get('/support/conversations', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { q, page, pageSize } = supportConversationQuerySchema.parse(req.query);
    const skip = (page - 1) * pageSize;

    const where: Record<string, unknown> = {
      sessionId: { startsWith: 'support-' },
    };

    if (q) {
      where.OR = [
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
        { sessionId: { contains: q } },
      ];
    }

    const [items, total] = await Promise.all([
      db.chatbotConversation.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        skip,
        take: pageSize,
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              email: true,
            },
          },
          messages: {
            orderBy: { createdAt: 'desc' },
            take: 1,
          },
          _count: {
            select: {
              messages: true,
            },
          },
        },
      }),
      db.chatbotConversation.count({ where }),
    ]);

    res.json(
      serialize({
        items: items.map((conversation) => ({
          id: conversation.id,
          sessionId: conversation.sessionId,
          customer: conversation.user,
          updatedAt: conversation.updatedAt,
          createdAt: conversation.createdAt,
          messagesCount: conversation._count.messages,
          latestMessage: conversation.messages[0]
            ? mapSupportMessageOutput(conversation.messages[0])
            : null,
          pendingReply: conversation.messages[0]?.sender === 'user',
        })),
        total,
        page,
        pageSize,
      }),
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        message: 'Invalid support conversation query',
        issues: error.issues,
      });
      return;
    }
    next(error);
  }
});

chatbotRouter.get('/support/conversations/:id/messages', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const conversationId = BigInt(String(req.params.id));
    const conversation = await db.chatbotConversation.findUnique({
      where: { id: conversationId },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
        messages: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!conversation || !conversation.sessionId.startsWith('support-')) {
      res.status(404).json({ message: 'Support conversation not found' });
      return;
    }

    res.json(
      serialize({
        id: conversation.id,
        sessionId: conversation.sessionId,
        customer: conversation.user,
        updatedAt: conversation.updatedAt,
        createdAt: conversation.createdAt,
        items: conversation.messages.map((item) => mapSupportMessageOutput(item)),
      }),
    );
  } catch (error) {
    next(error);
  }
});

chatbotRouter.post('/support/conversations/:id/messages', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const conversationId = BigInt(String(req.params.id));
    const payload = adminReplySchema.parse(req.body);
    const normalizedText = payload.message.trim();
    if (!normalizedText && payload.attachments.length === 0) {
      res.status(400).json({ message: 'Message or attachments are required' });
      return;
    }

    const conversation = await db.chatbotConversation.findUnique({
      where: { id: conversationId },
      select: { id: true, sessionId: true },
    });

    if (!conversation || !conversation.sessionId.startsWith('support-')) {
      res.status(404).json({ message: 'Support conversation not found' });
      return;
    }

    const created = await db.chatbotMessage.create({
      data: {
        conversationId,
        sender: 'assistant',
        message: buildSupportMessagePayload(normalizedText, payload.attachments),
      },
    });

    res.status(201).json(serialize(mapSupportMessageOutput(created)));
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        message: 'Invalid admin support reply payload',
        issues: error.issues,
      });
      return;
    }
    next(error);
  }
});
