import test, { after, before, describe } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import crypto from "node:crypto";
import dotenv from "dotenv";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

import app from "../app.js";
import AuditEvent from "../models/AuditEvent.js";
import Deal from "../models/Deal.js";
import PaymentTransaction from "../models/PaymentTransaction.js";
import User from "../models/User.js";
import { resetAllRateLimiters } from "../middleware/rateLimit.js";

dotenv.config();

describe("Borrower Payout Details & Loan Disbursements", () => {
  let server;
  let baseUrl;
  let borrower;
  let borrowerCookie;
  let adminCookie;
  let fundedDeal;
  let openDeal;
  const prevEnc = process.env.WALLET_ENCRYPTION_KEY;
  const prevChain = process.env.BLOCKCHAIN_ENABLED;
  const prevRzpKey = process.env.RAZORPAY_KEY_ID;
  const prevRzpX = process.env.RAZORPAYX_ACCOUNT_NUMBER;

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
    return { status: response.status, setCookie: response.headers.get("set-cookie"), body: json };
  }

  before(async () => {
    process.env.WALLET_ENCRYPTION_KEY = crypto.randomBytes(32).toString("hex");
    process.env.BLOCKCHAIN_ENABLED = "false";
    process.env.RAZORPAY_KEY_ID = "";
    process.env.RAZORPAYX_ACCOUNT_NUMBER = "";
    process.env.ALLOW_PAYMENT_SANDBOX = "true";

    await mongoose.connect(process.env.MONGODB_URI, { dbName: "CrediFi_test" });
    await Promise.all([
      User.deleteMany({}),
      Deal.deleteMany({}),
      PaymentTransaction.deleteMany({}),
      AuditEvent.deleteMany({}),
    ]);
    resetAllRateLimiters();

    const hash = await bcrypt.hash("Pass12345!", 10);
    [borrower] = await User.create([
      { name: "Disb Borrower", email: "disb.bor@test.local", password: hash, role: "borrower" },
      { name: "Disb Admin", email: "disb.adm@test.local", password: hash, role: "admin" },
    ]);

    fundedDeal = await Deal.create({
      dealCode: "DISB-001",
      title: "Funded Logistics Warehouse",
      borrowerName: "Disb Borrower LLC",
      assetType: "industrial",
      location: "Pune, India",
      targetAPY: 11,
      durationMonths: 12,
      minimumInvestment: 500,
      targetAmount: 10000,
      fundedAmount: 10000,
      LTV: 55,
      status: "funded",
      borrowerUser: borrower._id,
    });

    openDeal = await Deal.create({
      dealCode: "DISB-OPEN",
      title: "Still Raising Deal",
      borrowerName: "Disb Borrower LLC",
      assetType: "commercial",
      location: "Mumbai, India",
      targetAPY: 11,
      durationMonths: 12,
      minimumInvestment: 500,
      targetAmount: 10000,
      fundedAmount: 2000,
      LTV: 55,
      status: "open",
      borrowerUser: borrower._id,
    });

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    const bLogin = await request("/api/auth/login", {
      method: "POST",
      body: { email: "disb.bor@test.local", password: "Pass12345!" },
    });
    borrowerCookie = bLogin.setCookie.split(";")[0];

    const aLogin = await request("/api/auth/login", {
      method: "POST",
      body: { email: "disb.adm@test.local", password: "Pass12345!" },
    });
    adminCookie = aLogin.setCookie.split(";")[0];
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await Promise.all([
      User.deleteMany({}),
      Deal.deleteMany({}),
      PaymentTransaction.deleteMany({}),
      AuditEvent.deleteMany({}),
    ]);
    await mongoose.connection.close();
    if (prevEnc === undefined) delete process.env.WALLET_ENCRYPTION_KEY;
    else process.env.WALLET_ENCRYPTION_KEY = prevEnc;
    if (prevChain === undefined) delete process.env.BLOCKCHAIN_ENABLED;
    else process.env.BLOCKCHAIN_ENABLED = prevChain;
    if (prevRzpKey === undefined) delete process.env.RAZORPAY_KEY_ID;
    else process.env.RAZORPAY_KEY_ID = prevRzpKey;
    if (prevRzpX === undefined) delete process.env.RAZORPAYX_ACCOUNT_NUMBER;
    else process.env.RAZORPAYX_ACCOUNT_NUMBER = prevRzpX;
  });

  test("blocks disbursement on non-funded deal and when payout details are missing", async () => {
    const notFunded = await request(`/api/admin/disbursements/${openDeal._id}`, {
      method: "POST",
      cookie: adminCookie,
      body: {},
    });
    assert.equal(notFunded.status, 409);
    assert.equal(notFunded.body.code, "DEAL_NOT_FUNDED");

    const noBank = await request(`/api/admin/disbursements/${fundedDeal._id}`, {
      method: "POST",
      cookie: adminCookie,
      body: {},
    });
    assert.equal(noBank.status, 409);
    assert.equal(noBank.body.code, "PAYOUT_DETAILS_MISSING");
  });

  test("borrower saves encrypted bank account and never leaks raw number", async () => {
    const saveRes = await request("/api/borrower/payout-details", {
      method: "PUT",
      cookie: borrowerCookie,
      body: {
        method: "bank_transfer",
        accountHolderName: "Disb Borrower LLC",
        bankName: "HDFC Bank",
        accountNumber: "50100999881234",
        ifscCode: "HDFC0001234",
      },
    });
    assert.equal(saveRes.status, 200);
    assert.equal(saveRes.body.payoutDetails.accountNumberMasked, "••••1234");
    assert.equal(saveRes.body.payoutDetails.encryptedAccountNumber, undefined);

    const rawUser = await User.findById(borrower._id)
      .select("+payoutDetails.encryptedAccountNumber")
      .lean();
    assert.ok(rawUser.payoutDetails.encryptedAccountNumber.startsWith("v1:"));
    assert.equal(
      rawUser.payoutDetails.encryptedAccountNumber.includes("50100999881234"),
      false
    );
  });

  test("admin disburses funded deal once via sandbox and blocks double disbursement", async () => {
    const listRes = await request("/api/admin/disbursements", { cookie: adminCookie });
    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.disbursements.length, 1);
    assert.equal(
      listRes.body.disbursements[0].borrowerUser.payoutDetails.accountNumberMasked,
      "••••1234"
    );

    const disbRes = await request(`/api/admin/disbursements/${fundedDeal._id}`, {
      method: "POST",
      cookie: adminCookie,
      body: { currency: "INR" },
    });
    assert.equal(disbRes.status, 200);
    assert.equal(disbRes.body.disbursement.amountUsd, 10000);
    assert.equal(disbRes.body.disbursement.provider, "razorpay_sandbox");
    assert.ok(disbRes.body.disbursement.payoutId.startsWith("pout_sbx_disb_"));

    const updatedDeal = await Deal.findById(fundedDeal._id).lean();
    assert.equal(updatedDeal.disbursementStatus, "disbursed");
    assert.equal(updatedDeal.disbursedAmount, 10000);

    const tx = await PaymentTransaction.findById(disbRes.body.disbursement.transactionId).lean();
    assert.equal(tx.type, "disbursement");
    assert.equal(tx.status, "captured");

    const audit = await AuditEvent.findOne({
      deal: fundedDeal._id,
      eventType: "BORROWER_FUNDS_DISBURSED",
    }).lean();
    assert.ok(audit);

    // Double disbursement blocked
    const dup = await request(`/api/admin/disbursements/${fundedDeal._id}`, {
      method: "POST",
      cookie: adminCookie,
      body: {},
    });
    assert.equal(dup.status, 409);
    assert.equal(dup.body.code, "ALREADY_DISBURSED");
  });
});
