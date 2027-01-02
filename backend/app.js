import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";

import authRoutes from "./routes/authRoutes.js";
import dealRoutes from "./routes/dealRoutes.js";
import documentRoutes from "./routes/documentRoutes.js";
import portalRoutes from "./routes/portalRoutes.js";
import paymentRoutes from "./routes/paymentRoutes.js";
import cmsRoutes from "./routes/cmsRoutes.js";
import blockchainRoutes from "./routes/blockchainRoutes.js";
import {
  attachCorrelationId,
  notFoundHandler,
  errorHandler,
} from "./middleware/errorHandler.js";

export function normalizeOrigin(value) {
  if (!value || typeof value !== "string") return "";
  const cleaned = value
    .trim()
    .replace(/^['"]+|['"]+$/g, "")
    .replace(/\/+$/, "");
  if (!cleaned) return "";
  try {
    return new URL(cleaned).origin.toLowerCase();
  } catch {
    return cleaned.toLowerCase();
  }
}

export function getAllowedOrigins() {
  return (process.env.CLIENT_URL || "http://localhost:3000")
    .split(",")
    .map(normalizeOrigin)
    .filter(Boolean);
}

const app = express();

app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use(attachCorrelationId);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      const normalized = normalizeOrigin(origin);
      const allowedOrigins = getAllowedOrigins();
      if (allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      console.warn(
        JSON.stringify({
          level: "warn",
          code: "CORS_FORBIDDEN",
          origin: normalized,
          allowedOrigins,
        })
      );
      const corsError = new Error("Origin not allowed by CORS");
      corsError.statusCode = 403;
      corsError.code = "CORS_FORBIDDEN";
      return callback(corsError);
    },
    credentials: true,
    optionsSuccessStatus: 204,
  })
);

const standardJsonParser = express.json({
  limit: "100kb",
  verify: (req, _res, buf) => {
    if (req.originalUrl?.includes("/payments/razorpay/webhook")) {
      req.rawBody = buf;
    }
  },
});
app.use((req, res, next) => {
  if (req.method === "POST" && req.path === "/api/admin/cms/media/upload") {
    return next();
  }
  return standardJsonParser(req, res, next);
});

app.use(cookieParser());

// Basic security headers for API responses
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  next();
});

// Root welcome route
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Welcome to Accrelith API!",
  });
});

// Health check
app.get("/api/health", (req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  res.status(dbReady ? 200 : 503).json({
    success: dbReady,
    message: dbReady ? "Accrelith backend is running" : "Database unavailable",
    database: dbReady ? "connected" : "disconnected",
  });
});

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/deals", dealRoutes);
app.use("/api/documents", documentRoutes);
app.use("/api", portalRoutes);
app.use("/api", paymentRoutes);
app.use("/api", cmsRoutes);
app.use("/api", blockchainRoutes);

// 404 & central error handler
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
