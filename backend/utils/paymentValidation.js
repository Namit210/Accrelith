import mongoose from "mongoose";
import { z } from "zod";
import { PAYMENT_STATUSES, PAYMENT_TYPES } from "../models/PaymentTransaction.js";

const objectIdString = z
  .string({ error: "Valid identifier is required" })
  .refine((val) => mongoose.isValidObjectId(val), "Invalid identifier format");

export const createPaymentOrderSchema = z
  .object({
    type: z.enum(["investment", "repayment"], {
      error: "Payment type must be investment or repayment",
    }),
    dealId: objectIdString,
    amount: z.coerce
      .number({ error: "Amount must be a valid number" })
      .finite("Amount must be finite")
      .min(1, "Amount must be at least $1")
      .max(100000000, "Amount exceeds prototype limit")
      .optional(),
    repaymentItemId: objectIdString.optional(),
    currency: z.enum(["INR", "USD"]).optional(),
    note: z.string().trim().max(240).optional().default(""),
  })
  .superRefine((data, ctx) => {
    if (data.type === "investment" && (data.amount === undefined || data.amount < 1)) {
      ctx.addIssue({
        code: "custom",
        path: ["amount"],
        message: "Investment amount is required",
      });
    }
    if (data.type === "repayment" && !data.repaymentItemId) {
      ctx.addIssue({
        code: "custom",
        path: ["repaymentItemId"],
        message: "Repayment installment ID is required",
      });
    }
  });

export const verifyPaymentSchema = z.object({
  transactionId: objectIdString.optional(),
  razorpay_order_id: z.string().trim().min(4, "Order ID is required").max(100),
  razorpay_payment_id: z.string().trim().min(4, "Payment ID is required").max(100).optional(),
  razorpay_signature: z.string().trim().min(8, "Payment signature is required").max(256).optional(),
  method: z.string().trim().max(40).optional().default(""),
  sandboxConfirm: z.boolean().optional().default(false),
});

export const failPaymentSchema = z.object({
  razorpay_order_id: z.string().trim().min(4, "Order ID is required").max(100),
  reason: z.string().trim().max(300).optional().default("Checkout cancelled or payment failed"),
});

export const adminTransactionsQuerySchema = z.object({
  type: z.enum(["all", ...PAYMENT_TYPES]).optional().default("all"),
  status: z.enum(["all", ...PAYMENT_STATUSES]).optional().default("all"),
  q: z.string().trim().max(100).optional().default(""),
  page: z.preprocess(
    (v) => (v === undefined || v === "" ? 1 : Number(v)),
    z.number().int().min(1).max(1000).default(1)
  ),
  limit: z.preprocess(
    (v) => (v === undefined || v === "" ? 25 : Number(v)),
    z.number().int().min(1).max(100).default(25)
  ),
});

export const adminRefundSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, "Please provide a brief refund reason")
    .max(300),
});

export const adminPayoutSchema = z.object({
  investorId: objectIdString,
  dealId: objectIdString,
  amount: z.coerce
    .number({ error: "Payout amount must be a valid number" })
    .finite()
    .min(1, "Payout amount must be at least $1")
    .max(100000000),
  currency: z.enum(["INR", "USD"]).optional().default("INR"),
  method: z.string().trim().max(40).optional().default("razorpayx_bank_transfer"),
  note: z.string().trim().max(240).optional().default(""),
});
