import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';

import { db } from '../../config/db.js';
import { requireAuth } from '../../middlewares/auth.js';
import { signAccessToken } from '../../utils/jwt.js';
import { serialize } from '../../utils/serialize.js';

const genderValues = ['male', 'female', 'other', 'undisclosed'] as const;

const registerSchema = z.object({
  fullName: z.string().min(2).max(120),
  email: z.email(),
  phone: z.string().min(8, 'Số điện thoại không hợp lệ').max(25),
  password: z.string().min(6).max(72),
  avatar: z.string().url().optional(),
  address: z.string().min(5, 'Địa chỉ quá ngắn').max(1000),
  gender: z.enum(genderValues).optional(),
  bio: z.string().max(1000).optional(),
  birthDate: z.iso.date().optional(),
});

const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(6).max(72),
});

const updateProfileSchema = z.object({
  fullName: z.string().min(2).max(120).optional(),
  phone: z.string().min(8).max(25).optional(),
  avatar: z.string().url().nullable().optional(),
  address: z.string().min(5).max(1000).optional(),
  gender: z.enum(genderValues).optional(),
  bio: z.string().max(1000).nullable().optional(),
  birthDate: z.iso.date().nullable().optional(),
});

const forgotPasswordSchema = z.object({
  email: z.email(),
});

const resetPasswordSchema = z.object({
  token: z.string().trim().min(16).max(256),
  newPassword: z.string().min(6).max(72),
});

import { sendOtpEmail } from '../../utils/mailer.js';

function generateOTP(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

export const authRouter = Router();

authRouter.post('/send-otp', async (req, res, next) => {
  try {
    const { email, type } = z.object({
      email: z.email(),
      type: z.enum(['register', 'forgot_password'])
    }).parse(req.body);

    const existing = await db.user.findUnique({ where: { email } });

    if (type === 'register' && existing) {
      res.status(409).json({ message: 'Email đã được đăng ký' });
      return;
    }

    if (type === 'forgot_password' && !existing) {
      res.status(404).json({ message: 'Email không tồn tại trong hệ thống' });
      return;
    }

    const otp = generateOTP();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

    // Delete any existing OTPs for this email and type
    // @ts-ignore
    await db.otpCode.deleteMany({
      where: { email, type }
    });

    // @ts-ignore
    await db.otpCode.create({
      data: { email, type, code: otp, expiresAt }
    });

    await sendOtpEmail(email, otp, type);
    res.json({ message: 'Mã OTP đã được gửi' });
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ message: 'Lỗi dữ liệu đầu vào', issues: error.issues });
      return;
    }
    next(error);
  }
});

authRouter.post('/register', async (req, res, next) => {
  try {
    const payload = registerSchema.extend({
      otp: z.string().length(6)
    }).parse(req.body);

    const existing = await db.user.findUnique({
      where: { email: payload.email },
    });

    if (existing) {
      res.status(409).json({ message: 'Email đã được sử dụng' });
      return;
    }

    // Verify OTP
    // @ts-ignore
    const otpRecord = await db.otpCode.findFirst({
      where: { email: payload.email, type: 'register', code: payload.otp },
      orderBy: { createdAt: 'desc' }
    });

    if (!otpRecord) {
      res.status(400).json({ message: 'Mã OTP không hợp lệ' });
      return;
    }

    if (new Date() > otpRecord.expiresAt) {
      res.status(400).json({ message: 'Mã OTP đã hết hạn' });
      return;
    }

    const passwordHash = await bcrypt.hash(payload.password, 12);

    const user = await db.user.create({
      data: {
        fullName: payload.fullName,
        email: payload.email,
        phone: payload.phone,
        passwordHash,
        role: 'customer',
        avatar: payload.avatar,
        address: payload.address,
        gender: payload.gender ?? 'undisclosed',
        bio: payload.bio,
        birthDate: payload.birthDate ? new Date(payload.birthDate) : undefined,
      },
    });

    // Clean up OTPs
    // @ts-ignore
    await db.otpCode.deleteMany({ where: { email: payload.email, type: 'register' } });

    const token = signAccessToken({
      sub: user.id.toString(),
      role: user.role,
      email: user.email,
    });

    res.status(201).json(
      serialize({
        token,
        user: {
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          phone: user.phone,
          role: user.role,
          avatar: user.avatar,
          emailVerified: user.emailVerified,
          address: user.address,
          gender: user.gender,
          bio: user.bio,
          birthDate: user.birthDate,
        },
      }),
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
       res.status(400).json({ message: 'Dữ liệu không hợp lệ', issues: error.issues });
       return;
    }
    next(error);
  }
});

authRouter.post('/login', async (req, res, next) => {
  try {
    const payload = loginSchema.parse(req.body);

    const user = await db.user.findUnique({
      where: { email: payload.email },
    });

    if (!user) {
      res.status(401).json({ message: 'Invalid email or password' });
      return;
    }

    const isPasswordValid = await bcrypt.compare(payload.password, user.passwordHash);
    if (!isPasswordValid) {
      res.status(401).json({ message: 'Invalid email or password' });
      return;
    }

    const token = signAccessToken({
      sub: user.id.toString(),
      role: user.role,
      email: user.email,
    });

    res.json(
      serialize({
        token,
        user: {
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          phone: user.phone,
          role: user.role,
          avatar: user.avatar,
          emailVerified: user.emailVerified,
          address: user.address,
          gender: user.gender,
          bio: user.bio,
          birthDate: user.birthDate,
        },
      }),
    );
  } catch (error) {
    next(error);
  }
});

authRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const id = BigInt(req.user!.sub);
    const user = await db.user.findUnique({
      where: { id },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        role: true,
        avatar: true,
        emailVerified: true,
        address: true,
        gender: true,
        bio: true,
        birthDate: true,
        createdAt: true,
      },
    });

    if (!user) {
      res.status(404).json({ message: 'User not found' });
      return;
    }

    res.json(serialize(user));
  } catch (error) {
    next(error);
  }
});

authRouter.patch('/me', requireAuth, async (req, res, next) => {
  try {
    const id = BigInt(req.user!.sub);
    const payload = updateProfileSchema.parse(req.body);

    const user = await db.user.update({
      where: { id },
      data: {
        fullName: payload.fullName,
        phone: payload.phone ?? undefined,
        avatar: payload.avatar ?? undefined,
        address: payload.address ?? undefined,
        gender: payload.gender,
        bio: payload.bio ?? undefined,
        birthDate:
          payload.birthDate === null
            ? null
            : payload.birthDate
              ? new Date(payload.birthDate)
              : undefined,
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        role: true,
        avatar: true,
        emailVerified: true,
        address: true,
        gender: true,
        bio: true,
        birthDate: true,
        updatedAt: true,
      },
    });

    res.json(serialize(user));
  } catch (error) {
    next(error);
  }
});

authRouter.post('/reset-password', async (req, res, next) => {
  try {
    const { email, otp, newPassword } = z.object({
      email: z.email(),
      otp: z.string().length(6),
      newPassword: z.string().min(6).max(72)
    }).parse(req.body);

    const user = await db.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (!user) {
      res.status(404).json({ message: 'Người dùng không tồn tại' });
      return;
    }

    // Verify OTP
    // @ts-ignore
    const otpRecord = await db.otpCode.findFirst({
      where: { email, type: 'forgot_password', code: otp },
      orderBy: { createdAt: 'desc' }
    });

    if (!otpRecord) {
      res.status(400).json({ message: 'Mã OTP không hợp lệ' });
      return;
    }

    if (new Date() > otpRecord.expiresAt) {
      res.status(400).json({ message: 'Mã OTP đã hết hạn' });
      return;
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    
    await db.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });

    // @ts-ignore
    await db.otpCode.deleteMany({ where: { email, type: 'forgot_password' } });

    res.json({ message: 'Đặt lại mật khẩu thành công. Bạn có thể đăng nhập lại.' });
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        message: 'Dữ liệu không hợp lệ',
        issues: error.issues,
      });
      return;
    }
    next(error);
  }
});
