import test, { after, before, describe } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import http from "node:http";
import dotenv from "dotenv";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

import app from "../app.js";
import AuditEvent from "../models/AuditEvent.js";
import Deal from "../models/Deal.js";
import Investment from "../models/Investment.js";
import LoanServicing from "../models/LoanServicing.js";
import PaymentTransaction from "../models/PaymentTransaction.js";
import TokenSeries from "../models/TokenSeries.js";
import User from "../models/User.js";
import { resetAllRateLimiters } from "../middleware/rateLimit.js";
import { computeOrderSignature } from "../services/razorpayService.js";
import { generateRepaymentSchedule } from "../utils/servicingValidation.js";

dotenv.config();

let server;
let baseUrl;
let investorUser;
let borrowerUser;
let otherBorrowerUser;
let adminUser;
let investorCookie;
let borrowerCookie;
let otherBorrowerCookie;
let adminCookie;
let openDeal;
let fundedDeal;
let servicingProfile;
let testWebhookSecret = "test_rzp_webhook_secret_12345";

async function request(path, { method = "GET", body, cookie, headers = {} } = {}) {
  const reqHeaders = { "Content-Type": "application/json", ...headers };
  if (cookie) reqHeaders.Cookie = cookie;

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: reqHeaders,
    body: body ? JSON.stringify(body) : undefined,
  });

  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }

  return { status: response.status, body: json, headers: response.headers };
}

async function login(email, password = "TestPassword123!") {
  const res = await request("/api/auth/login", {
    method: "POST",
    body: { email, password },
  });
  assert.equal(res.status, 200, `Login failed for ${email}`);
  return res.headers.get("set-cookie").split(";")[0];
}

before(async () => {
  process.env.RAZORPAY_KEY_ID = "";
  process.env.RAZORPAY_KEY_SECRET = "";
  process.env.RAZORPAY_WEBHOOK_SECRET = testWebhookSecret;
  process.env.ALLOW_PAYMENT_SANDBOX = "true";

  await mongoose.connect(process.env.MONGODB_URI, {
    dbName: "CrediFi_test",
  });

  await PaymentTransaction.syncIndexes();
  await Promise.all([
    PaymentTransaction.deleteMany({}),
    Investment.deleteMany({}),
    LoanServicing.deleteMany({}),
    TokenSeries.deleteMany({}),
    AuditEvent.deleteMany({}),
    Deal.deleteMany({}),
    User.deleteMany({}),
  ]);
  resetAllRateLimiters();

  const passwordHash = await bcrypt.hash("TestPassword123!", 10);
  [investorUser, borrowerUser, otherBorrowerUser, adminUser] = await User.create([
    { name: "Test Investor", email: "inv.pay@test.local", password: passwordHash, role: "investor" },
    { name: "Test Borrower", email: "bor.pay@test.local", password: passwordHash, role: "borrower" },
    { name: "Other Borrower", email: "other.pay@test.local", password: passwordHash, role: "borrower" },
    { name: "Test Admin", email: "adm.pay@test.local", password: passwordHash, role: "admin" },
  ]);

  openDeal = await Deal.create({
    dealCode: "PAY-001",
    title: "Mumbai Grade-A Office Credit",
    borrowerName: "Test Borrower Corp",
    assetType: "commercial",
    location: "Mumbai, India",
    targetAPY: 12,
    durationMonths: 12,
    minimumInvestment: 500,
    targetAmount: 10000,
    fundedAmount: 1000,
    LTV: 55,
    status: "open",
    verificationStatus: "approved",
    borrowerUser: borrowerUser._id,
  });

  await TokenSeries.create({
    deal: openDeal._id,
    dealCode: openDeal.dealCode,
    dealVersion: 1,
    seriesCode: "PAY-001-S1",
    seriesName: "Mumbai Office Series A",
    symbol: "MB-OFF1",
    totalIllustrativePrincipal: 10000,
    unitCount: 100,
    unitDenomination: 100,
    status: "active",
    createdBy: adminUser._id,
    confirmedBy: adminUser._id,
    confirmedAt: new Date(),
  });

  fundedDeal = await Deal.create({
    dealCode: "PAY-002",
    title: "Bengaluru Tech Park Loan",
    borrowerName: "Test Borrower Corp",
    assetType: "commercial",
    location: "Bengaluru, India",
    targetAPY: 12,
    durationMonths: 6,
    minimumInvestment: 500,
    targetAmount: 20000,
    fundedAmount: 20000,
    LTV: 50,
    status: "funded",
    verificationStatus: "approved",
    borrowerUser: borrowerUser._id,
  });

  const schedule = generateRepaymentSchedule({
    principalAmount: 20000,
    interestRate: 12,
    durationMonths: 6,
    startDate: new Date("2026-10-01T00:00:00Z"),
    repaymentStructure: "interest_only_bullet",
  });

  servicingProfile = await LoanServicing.create({
    loanId: "ACC-PAY-002",
    deal: fundedDeal._id,
    borrowerName: fundedDeal.borrowerName,
    dealName: fundedDeal.title,
    principalAmount: 20000,
    outstandingAmount: 20000,
    interestRate: 12,
    durationMonths: 6,
    startDate: new Date("2026-10-01T00:00:00Z"),
    maturityDate: new Date("2027-04-01T00:00:00Z"),
    nextPaymentDate: schedule[0].dueDate,
    loanStatus: "active",
    repaymentSchedule: schedule,
  });

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  investorCookie = await login("inv.pay@test.local");
  borrowerCookie = await login("bor.pay@test.local");
  otherBorrowerCookie = await login("other.pay@test.local");
  adminCookie = await login("adm.pay@test.local");
});

after(async () => {
  await PaymentTransaction.syncIndexes();
  await Promise.all([
    PaymentTransaction.deleteMany({}),
    Investment.deleteMany({}),
    LoanServicing.deleteMany({}),
    TokenSeries.deleteMany({}),
    AuditEvent.deleteMany({}),
    Deal.deleteMany({}),
    User.deleteMany({}),
  ]);
  await mongoose.disconnect();
  if (server) await new Promise((resolve) => server.close(resolve));
});

describe("Razorpay Payment Integration", () => {
  let capturedInvestorTxId;

  test("GET /api/payments/config returns sandbox mode safely", async () => {
    const res = await request("/api/payments/config");
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.provider, "razorpay_sandbox");
    assert.equal(res.body.isSandbox, true);
    assert.equal(res.body.keyId, null);
    assert.equal(res.body.webhookConfigured, true);
  });

  test("POST /api/payments/razorpay/order enforces roles, min amount, and capacity", async () => {
    const unauth = await request("/api/payments/razorpay/order", {
      method: "POST",
      body: { type: "investment", dealId: String(openDeal._id), amount: 1000 },
    });
    assert.equal(unauth.status, 401);

    const borrowerAttempt = await request("/api/payments/razorpay/order", {
      method: "POST",
      cookie: borrowerCookie,
      body: { type: "investment", dealId: String(openDeal._id), amount: 1000 },
    });
    assert.equal(borrowerAttempt.status, 403);

    const belowMin = await request("/api/payments/razorpay/order", {
      method: "POST",
      cookie: investorCookie,
      body: { type: "investment", dealId: String(openDeal._id), amount: 100 },
    });
    assert.equal(belowMin.status, 400);
    assert.equal(belowMin.body.code, "BELOW_MINIMUM");

    const exceeds = await request("/api/payments/razorpay/order", {
      method: "POST",
      cookie: investorCookie,
      body: { type: "investment", dealId: String(openDeal._id), amount: 50000 },
    });
    assert.equal(exceeds.status, 400);
    assert.equal(exceeds.body.code, "EXCEEDS_TARGET");
  });

  test("Investor creates order, rejects tampered signature, verifies valid payment idempotently", async () => {
    const createRes = await request("/api/payments/razorpay/order", {
      method: "POST",
      cookie: investorCookie,
      body: {
        type: "investment",
        dealId: String(openDeal._id),
        amount: 2000,
        currency: "INR",
        note: "Test Razorpay investment",
      },
    });
    assert.equal(createRes.status, 201);
    assert.equal(createRes.body.order.provider, "razorpay_sandbox");
    assert.equal(createRes.body.order.dealAmount, 2000);
    assert.ok(createRes.body.order.orderId.startsWith("order_sbx_"));
    capturedInvestorTxId = createRes.body.order.transactionId;

    const orderId = createRes.body.order.orderId;

    // Tampered signature must fail
    const badVerify = await request("/api/payments/razorpay/verify", {
      method: "POST",
      cookie: investorCookie,
      body: {
        razorpay_order_id: orderId,
        razorpay_payment_id: "pay_sbx_fake123",
        razorpay_signature: "0".repeat(64),
      },
    });
    assert.equal(badVerify.status, 400);
    assert.equal(badVerify.body.code, "INVALID_SIGNATURE");

    // Valid server-verified sandbox confirmation succeeds
    const goodVerify = await request("/api/payments/razorpay/verify", {
      method: "POST",
      cookie: investorCookie,
      body: {
        razorpay_order_id: orderId,
        sandboxConfirm: true,
        method: "upi",
      },
    });
    assert.equal(goodVerify.status, 200);
    assert.equal(goodVerify.body.deal.fundedAmount, 3000);
    assert.equal(goodVerify.body.investment.status, "confirmed");
    assert.equal(goodVerify.body.simulatedUnits, 20);

    // Repeating verify is idempotent and must NOT double-credit Deal.fundedAmount
    const repeatVerify = await request("/api/payments/razorpay/verify", {
      method: "POST",
      cookie: investorCookie,
      body: {
        razorpay_order_id: orderId,
        sandboxConfirm: true,
      },
    });
    assert.equal(repeatVerify.status, 200);
    assert.equal(repeatVerify.body.alreadyVerified, true);

    const refreshedDeal = await Deal.findById(openDeal._id).lean();
    assert.equal(refreshedDeal.fundedAmount, 3000);
  });

  test("Investor can record a failed/cancelled checkout", async () => {
    const createRes = await request("/api/payments/razorpay/order", {
      method: "POST",
      cookie: investorCookie,
      body: { type: "investment", dealId: String(openDeal._id), amount: 500 },
    });
    const orderId = createRes.body.order.orderId;

    const failRes = await request("/api/payments/razorpay/failure", {
      method: "POST",
      cookie: investorCookie,
      body: { razorpay_order_id: orderId, reason: "User closed checkout modal" },
    });
    assert.equal(failRes.status, 200);
    assert.equal(failRes.body.transaction.status, "failed");
  });

  test("Borrower pays scheduled loan installment via Razorpay and enforces ownership", async () => {
    const firstItem = servicingProfile.repaymentSchedule[0];

    // Unrelated borrower cannot pay
    const forbidden = await request("/api/payments/razorpay/order", {
      method: "POST",
      cookie: otherBorrowerCookie,
      body: {
        type: "repayment",
        dealId: String(fundedDeal._id),
        repaymentItemId: String(firstItem._id),
      },
    });
    assert.equal(forbidden.status, 403);

    // Valid borrower creates repayment order
    const orderRes = await request("/api/payments/razorpay/order", {
      method: "POST",
      cookie: borrowerCookie,
      body: {
        type: "repayment",
        dealId: String(fundedDeal._id),
        repaymentItemId: String(firstItem._id),
        currency: "INR",
      },
    });
    assert.equal(orderRes.status, 201);
    assert.equal(orderRes.body.order.dealAmount, firstItem.expectedTotal);

    const paymentId = "pay_sbx_rep_valid1";
    const signature = computeOrderSignature(
      orderRes.body.order.orderId,
      paymentId,
      "razorpay_sandbox"
    );

    const verifyRes = await request("/api/payments/razorpay/verify", {
      method: "POST",
      cookie: borrowerCookie,
      body: {
        razorpay_order_id: orderRes.body.order.orderId,
        razorpay_payment_id: paymentId,
        razorpay_signature: signature,
        method: "netbanking",
      },
    });
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.body.repaymentItem.status, "paid");
    assert.equal(verifyRes.body.repaymentItem.actualReceived, firstItem.expectedTotal);
  });

  test("Razorpay webhook verifies HMAC signature and settles payment idempotently", async () => {
    const orderRes = await request("/api/payments/razorpay/order", {
      method: "POST",
      cookie: investorCookie,
      body: { type: "investment", dealId: String(openDeal._id), amount: 1000 },
    });
    const orderId = orderRes.body.order.orderId;

    const payload = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_wh_test_999",
            order_id: orderId,
            method: "card",
          },
        },
      },
    });

    const badWebhook = await request("/api/payments/razorpay/webhook", {
      method: "POST",
      headers: { "x-razorpay-signature": "invalid_sig" },
      body: JSON.parse(payload),
    });
    assert.equal(badWebhook.status, 400);

    const validSig = crypto
      .createHmac("sha256", testWebhookSecret)
      .update(payload)
      .digest("hex");

    const goodWebhook = await fetch(`${baseUrl}/api/payments/razorpay/webhook`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-razorpay-signature": validSig,
      },
      body: payload,
    });
    assert.equal(goodWebhook.status, 200);

    const updatedDeal = await Deal.findById(openDeal._id).lean();
    assert.equal(updatedDeal.fundedAmount, 4000);
  });

  test("Admin can view ledger, issue payout, and refund captured investment", async () => {
    const denied = await request("/api/admin/transactions", { cookie: investorCookie });
    assert.equal(denied.status, 403);

    const ledgerRes = await request("/api/admin/transactions", { cookie: adminCookie });
    assert.equal(ledgerRes.status, 200);
    assert.ok(ledgerRes.body.transactions.length >= 3);
    assert.ok(ledgerRes.body.summary.capturedVolumeUsd > 0);

    const payoutRes = await request("/api/admin/payouts", {
      method: "POST",
      cookie: adminCookie,
      body: {
        investorId: String(investorUser._id),
        dealId: String(fundedDeal._id),
        amount: 250,
        currency: "INR",
        note: "Q4 yield payout",
      },
    });
    assert.equal(payoutRes.status, 201);
    assert.equal(payoutRes.body.transaction.type, "payout");

    const refundRes = await request(`/api/admin/transactions/${capturedInvestorTxId}/refund`, {
      method: "POST",
      cookie: adminCookie,
      body: { reason: "Duplicate allocation test refund" },
    });
    assert.equal(refundRes.status, 200);
    assert.equal(refundRes.body.transaction.status, "refunded");

    const afterRefundDeal = await Deal.findById(openDeal._id).lean();
    assert.equal(afterRefundDeal.fundedAmount, 2000);
  });
});
