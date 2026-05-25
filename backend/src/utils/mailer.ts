import nodemailer from "nodemailer";
import { env } from "../config/env.js";

let transporter: nodemailer.Transporter | null = null;

if (env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS) {
  transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT || 587,
    secure: env.SMTP_PORT === 465, // true for 465, false for other ports
    auth: {
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
    },
    tls: {
      rejectUnauthorized: false, // Allow self-signed certificates in development
    },
  });
}

export async function sendOtpEmail(
  to: string,
  otp: string,
  type: "register" | "forgot_password",
) {
  const isRegister = type === "register";
  const subject = isRegister
    ? "Mã xác thực đăng ký tài khoản - Crazybone"
    : "Mã xác thực khôi phục mật khẩu - Crazybone";
  const html = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
      <h2 style="color: #ea580c;">Crazybone Fashion</h2>
      <p>Chào bạn,</p>
      <p>Bạn đã yêu cầu ${isRegister ? "đăng ký tài khoản" : "khôi phục mật khẩu"} tại Crazybone.</p>
      <p>Đây là mã xác thực OTP (có hiệu lực trong 5 phút):</p>
      <h1 style="background: #fdf4ff; padding: 10px 20px; border-radius: 8px; display: inline-block; letter-spacing: 5px;">${otp}</h1>
      <p>Vui lòng không chia sẻ mã này cho bất kỳ ai.</p>
      <p>Cảm ơn bạn,</p>
      <p>Đội ngũ Crazybone</p>
    </div>
  `;

  if (transporter) {
    await transporter.sendMail({
      from: env.SMTP_FROM || `"Crazybone Support" <${env.SMTP_USER}>`,
      to,
      subject,
      html,
    });
    console.log(`[MAILER] Sent OTP email to ${to} via SMTP`);
  } else {
    // Development mockup logging
    console.log(`================= MOCK EMAIL =================`);
    console.log(`TO: ${to}`);
    console.log(`SUBJECT: ${subject}`);
    console.log(`OTP: ${otp}`);
    console.log(`==============================================`);
  }
}
