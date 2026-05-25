import cors from "cors";
import express from "express";
import helmet from "helmet";
import path from "node:path";
import https from "node:https";

// Allow self-signed certificates for development (disable certificate verification for HTTPS calls)
if (process.env.NODE_ENV === "development") {
  https.globalAgent.options.rejectUnauthorized = false;
}

import { env } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middlewares/errorHandler.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { productsRouter } from "./modules/products/products.routes.js";
import { ordersRouter } from "./modules/orders/orders.routes.js";
import { cartRouter } from "./modules/cart/cart.routes.js";
import { chatbotRouter } from "./modules/chatbot/chatbot.routes.js";
import { paymentsRouter } from "./modules/payments/payments.routes.js";
import { adminRouter } from "./modules/admin/admin.routes.js";
import { ratingsRouter } from "./modules/ratings/ratings.routes.js";
import { supportRouter } from "./modules/support/support.routes.js";
import { wishlistRouter } from "./modules/wishlist/wishlist.routes.js";
import { upload, uploadsDir } from "./middlewares/upload.js";

export const app = express();

app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(cors({ origin: env.CORS_ORIGIN }));
app.use(express.json());

// Serve uploaded files as static
app.use("/uploads", express.static(uploadsDir));

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "crazybone-backend" });
});

app.use("/api/v1/auth", authRouter);
app.use("/api/v1/products", productsRouter);
app.use("/api/v1/orders", ordersRouter);
app.use("/api/v1/cart", cartRouter);
app.use("/api/v1/chatbot", chatbotRouter);
app.use("/api/v1/payments", paymentsRouter);
app.use("/api/v1/admin", adminRouter);
app.use("/api/v1/ratings", ratingsRouter);
app.use("/api/v1/support-center", supportRouter);
app.use("/api/v1/wishlist", wishlistRouter);

// Generic file upload endpoint
app.post("/api/v1/upload", upload.array("files", 5), (req, res) => {
  const files = req.files as Express.Multer.File[];
  if (!files || files.length === 0) {
    res.status(400).json({ message: "No files uploaded" });
    return;
  }

  const urls = files.map((f) => `/uploads/${f.filename}`);
  res.json({ urls });
});

app.use(notFoundHandler);
app.use(errorHandler);
