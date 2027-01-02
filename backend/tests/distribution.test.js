import test, { after, before, describe } from "node:test";
import assert from "node:assert/strict";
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
import { calculateProRataDistribution } from "../services/distributionService.js";
import { generateRepaymentSchedule } from "../utils/servicingValidation.js";

dotenv.config();

describe("Pro-Rata Distribution Math (Pure Unit Tests)", () => {
  test("splits 60/40 repayment with 1.5% platform servicing fee accurately", () => {
    const result = calculateProRataDistribution({
      investments: [
        { investor: { _id: "invA", name: "Investor A", email: "a@test.com" }, amount: 60000, status: "confirmed" },
        { investor: { _id: "invB", name: "Investor B", email: "b@test.com" }, amount: 40000, status: "simulated" },
        { investor: { _id: "invRefunded", name: "Refunded", email: "r@test.com" }, amount: 20000, status: "refunded" },
      ],
      grossAmountUsd: 3000,
      feePercent: 1.5,
      currency: "USD",
    });

    assert.equal(result.totalInvestedUsd, 100000);
    assert.equal(result.platformFeeUsd, 45);
    assert.equal(result.netDistributableUsd, 2955);
    assert.equal(result.recipients.length, 2);

    assert.equal(result.recipients[0].investorId, "invA");
    assert.equal(result.recipients[0].ownershipPercent, 60);
    assert.equal(result.recipients[0].netShareUsd, 1773);

    assert.equal(result.recipients[1].investorId, "invB");
    assert.equal(result.recipients[1].ownershipPercent, 40);
    assert.equal(result.recipients[1].netShareUsd, 1182);
  });

  test("handles awkward 3-way rounding remainder so sum equals net EXACTLY", () => {
    const result = calculateProRataDistribution({
      investments: [
        { investor: { _id: "u1", name: "U1", email: "1@t.com" }, amount: 1000, status: "confirmed" },
        { investor: { _id: "u2", name: "U2", email: "2@t.com" }, amount: 1000, status: "confirmed" },
        { investor: { _id: "u3", name: "U3", email: "3@t.com" }, amount: 1000, status: "simulated" },
      ],
      grossAmountUsd: 100,
      feePercent: 1.5,
      currency: "USD",
    });

    const sumNet = Number(
      result.recipients.reduce((s, r) => s + r.netShareUsd, 0).toFixed(2)
    );
    assert.equal(result.platformFeeUsd, 1.5);
    assert.equal(result.netDistributableUsd, 98.5);
    assert.equal(sumNet, 98.5);
  });
});

describe("Auto-Enroll & Pro-Rata Distribution API", () => {
  let server;
  let baseUrl;
  let invA, invB, borrower, admin;
  let invACookie, invBCookie, borrowerCookie, adminCookie;
  let deal;

  async function request(path, { method = "GET", body, cookie } = {}) {
    const headers = { "Content-Type": "application/json" };
    if (cookie) headers.Cookie = cookie;
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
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

  async function login(email) {
    const res = await request("/api/auth/login", {
      method: "POST",
      body: { email, password: "TestPassword123!" },
    });
    return res.headers.get("set-cookie").split(";")[0];
  }

  before(async () => {
    process.env.RAZORPAY_KEY_ID = "";
    process.env.RAZORPAY_KEY_SECRET = "";
    process.env.ALLOW_PAYMENT_SANDBOX = "true";
    process.env.PLATFORM_SERVICING_FEE_PERCENT = "1.5";

    await mongoose.connect(process.env.MONGODB_URI, { dbName: "CrediFi_test" });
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

    const hash = await bcrypt.hash("TestPassword123!", 10);
    [invA, invB, borrower, admin] = await User.create([
      { name: "Investor Alpha", email: "alpha.dist@test.local", password: hash, role: "investor" },
      { name: "Investor Beta", email: "beta.dist@test.local", password: hash, role: "investor" },
      { name: "Borrower Dist", email: "bor.dist@test.local", password: hash, role: "borrower" },
      { name: "Admin Dist", email: "adm.dist@test.local", password: hash, role: "admin" },
    ]);

    deal = await Deal.create({
      dealCode: "DIST-100",
      title: "Hyderabad Commercial Tower",
      borrowerName: "Borrower Dist Corp",
      assetType: "commercial",
      location: "Hyderabad, India",
      targetAPY: 12,
      durationMonths: 18,
      minimumInvestment: 1000,
      targetAmount: 100000,
      fundedAmount: 0,
      LTV: 55,
      status: "open",
      verificationStatus: "approved",
      borrowerUser: borrower._id,
    });

    await TokenSeries.create({
      deal: deal._id,
      dealCode: deal.dealCode,
      dealVersion: 1,
      seriesCode: "DIST-100-S1",
      seriesName: "Hyderabad Commercial Series A",
      symbol: "HYD-DIST1",
      totalIllustrativePrincipal: 100000,
      unitCount: 1000,
      unitDenomination: 100,
      status: "active",
      createdBy: admin._id,
      confirmedBy: admin._id,
      confirmedAt: new Date(),
    });

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    invACookie = await login("alpha.dist@test.local");
    invBCookie = await login("beta.dist@test.local");
    borrowerCookie = await login("bor.dist@test.local");
    adminCookie = await login("adm.dist@test.local");
  });

  after(async () => {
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

  test("Auto-enrolls deal into LoanServicing when funding hits 100% (60/40 mix)", async () => {
    // Investor A invests $60,000 via simulated
    const simRes = await request("/api/investor/investments", {
      method: "POST",
      cookie: invACookie,
      body: { dealId: String(deal._id), amount: 60000 },
    });
    assert.equal(simRes.status, 201);

    // Investor B funds remaining $40,000 via Razorpay sandbox -> hits 100%!
    const orderRes = await request("/api/payments/razorpay/order", {
      method: "POST",
      cookie: invBCookie,
      body: { type: "investment", dealId: String(deal._id), amount: 40000, currency: "USD" },
    });
    assert.equal(orderRes.status, 201);

    const verifyRes = await request("/api/payments/razorpay/verify", {
      method: "POST",
      cookie: invBCookie,
      body: { razorpay_order_id: orderRes.body.order.orderId, sandboxConfirm: true, method: "upi" },
    });
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.body.deal.status, "funded");

    // LoanServicing MUST already exist automatically!
    const profile = await LoanServicing.findOne({ deal: deal._id }).lean();
    assert.ok(profile, "Expected LoanServicing to be auto-created on 100% funding");
    assert.equal(profile.repaymentSchedule.length, 18);
  });

  test("Borrower pays 3 of 18 installments -> Admin previews 60/40 split & distributes once", async () => {
    const profile = await LoanServicing.findOne({ deal: deal._id });
    const firstThree = profile.repaymentSchedule.slice(0, 3);

    // Mark first 3 paid ($1,000 each = $3,000 collected)
    for (const item of firstThree) {
      item.actualReceived = item.expectedTotal;
      item.status = "paid";
      item.paymentDate = new Date();
    }
    await profile.save();

    // Non-admin blocked
    const denied = await request("/api/admin/distributions/loans", { cookie: invACookie });
    assert.equal(denied.status, 403);

    // Preview split for installments #1-#3
    const previewRes = await request("/api/admin/distributions/preview", {
      method: "POST",
      cookie: adminCookie,
      body: {
        dealId: String(deal._id),
        installmentIds: firstThree.map((i) => String(i._id)),
        currency: "USD",
      },
    });
    assert.equal(previewRes.status, 200);
    assert.equal(previewRes.body.preview.grossAmountUsd, 3000);
    assert.equal(previewRes.body.preview.feePercent, 1.5);
    assert.equal(previewRes.body.preview.platformFeeUsd, 45);
    assert.equal(previewRes.body.preview.netDistributableUsd, 2955);

    // Execute distribution
    const execRes = await request("/api/admin/distributions/execute", {
      method: "POST",
      cookie: adminCookie,
      body: {
        dealId: String(deal._id),
        installmentIds: firstThree.map((i) => String(i._id)),
        currency: "USD",
        note: "Q1 distribution",
      },
    });
    assert.equal(execRes.status, 201);
    assert.equal(execRes.body.distribution.payoutsCount, 2);

    const payouts = await PaymentTransaction.find({
      deal: deal._id,
      type: "payout",
    }).lean();
    assert.equal(payouts.length, 2);

    // Double-distribution MUST be blocked!
    const dupRes = await request("/api/admin/distributions/execute", {
      method: "POST",
      cookie: adminCookie,
      body: {
        dealId: String(deal._id),
        installmentIds: firstThree.map((i) => String(i._id)),
        currency: "USD",
      },
    });
    assert.equal(dupRes.status, 409);
    assert.equal(dupRes.body.code, "NOTHING_TO_DISTRIBUTE");
  });

  test("Auto-Distribute ON mode automatically sends pro-rata payouts when installment #4 is paid", async () => {
    const toggleRes = await request(`/api/admin/distributions/loans/${deal._id}/settings`, {
      method: "PATCH",
      cookie: adminCookie,
      body: { autoDistributePayouts: true, servicingFeePercent: 2 },
    });
    assert.equal(toggleRes.status, 200);
    assert.equal(toggleRes.body.settings.autoDistributePayouts, true);
    assert.equal(toggleRes.body.settings.servicingFeePercent, 2);

    const profile = await LoanServicing.findOne({ deal: deal._id }).lean();
    const item4 = profile.repaymentSchedule[3];

    const orderRes = await request("/api/payments/razorpay/order", {
      method: "POST",
      cookie: borrowerCookie,
      body: {
        type: "repayment",
        dealId: String(deal._id),
        repaymentItemId: String(item4._id),
        currency: "USD",
      },
    });
    assert.equal(orderRes.status, 201);

    const verifyRes = await request("/api/payments/razorpay/verify", {
      method: "POST",
      cookie: borrowerCookie,
      body: {
        razorpay_order_id: orderRes.body.order.orderId,
        sandboxConfirm: true,
        method: "netbanking",
      },
    });
    assert.equal(verifyRes.status, 200);

    // Verify 2 NEW auto payouts were created for installment #4 with 2% fee ($980 net)
    const item4Payouts = await PaymentTransaction.find({
      deal: deal._id,
      type: "payout",
      installmentNumber: 4,
    }).lean();
    assert.equal(item4Payouts.length, 2);
    const sumNet = Number(
      item4Payouts.reduce((s, p) => s + Number(p.dealAmount), 0).toFixed(2)
    );
    assert.equal(sumNet, 980);
  });
});
