import test, { after, before, describe } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import dotenv from "dotenv";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

import app from "../app.js";
import AuditEvent from "../models/AuditEvent.js";
import Deal from "../models/Deal.js";
import DealDocument from "../models/DealDocument.js";
import Investment from "../models/Investment.js";
import LoanServicing from "../models/LoanServicing.js";
import User from "../models/User.js";
import { resetAllRateLimiters } from "../middleware/rateLimit.js";
import { generateRepaymentSchedule } from "../utils/servicingValidation.js";

dotenv.config();

let server;
let baseUrl;
let adminUser;
let adminCookie;
let investorCookie;
let borrowerCookie;
let fundedDeal;
let servicingDocId;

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

  return {
    status: response.status,
    headers: response.headers,
    body: json,
  };
}

function extractCookieToken(setCookieHeader) {
  return setCookieHeader ? setCookieHeader.split(";")[0] : "";
}

before(async () => {
  await mongoose.connect(process.env.MONGODB_URI, {
    dbName: "CrediFi_test",
  });

  await Promise.all([
    User.deleteMany({}),
    Deal.deleteMany({}),
    DealDocument.deleteMany({}),
    Investment.deleteMany({}),
    LoanServicing.deleteMany({}),
    AuditEvent.deleteMany({}),
  ]);
  resetAllRateLimiters();

  const hash = await bcrypt.hash("ServicePass123!", 10);
  const users = await User.insertMany([
    {
      name: "Servicing Admin",
      email: "s.admin@credifi.test",
      password: hash,
      role: "admin",
    },
    {
      name: "Servicing Investor",
      email: "s.investor@credifi.test",
      password: hash,
      role: "investor",
    },
    {
      name: "Servicing Borrower",
      email: "s.borrower@credifi.test",
      password: hash,
      role: "borrower",
    },
  ]);

  adminUser = users[0];
  const investorUser = users[1];
  const borrowerUser = users[2];

  fundedDeal = await Deal.create({
    dealCode: "CRD-8001",
    title: "Austin Commercial Property Loan",
    borrowerName: "ABC Properties Ltd.",
    assetType: "commercial",
    location: "Austin, TX",
    description: "Funded commercial property loan for servicing tests",
    targetAPY: 12,
    durationMonths: 12,
    minimumInvestment: 500,
    targetAmount: 100000,
    fundedAmount: 100000,
    LTV: 60,
    status: "funded",
    verificationStatus: "approved",
    borrowerUser: borrowerUser._id,
    approvedAt: new Date("2026-10-01T00:00:00Z"),
    approvedBy: adminUser._id,
  });

  await Investment.create({
    investor: investorUser._id,
    deal: fundedDeal._id,
    amount: 25000,
    status: "simulated",
  });

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;

  const login = async (email) => {
    const res = await request("/api/auth/login", {
      method: "POST",
      body: { email, password: "ServicePass123!" },
    });
    assert.equal(res.status, 200);
    return extractCookieToken(res.headers.get("set-cookie"));
  };

  adminCookie = await login("s.admin@credifi.test");
  investorCookie = await login("s.investor@credifi.test");
  borrowerCookie = await login("s.borrower@credifi.test");
});

after(async () => {
  await Promise.all([
    User.deleteMany({}),
    Deal.deleteMany({}),
    DealDocument.deleteMany({}),
    Investment.deleteMany({}),
    LoanServicing.deleteMany({}),
    AuditEvent.deleteMany({}),
  ]);
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.connection.close();
});

describe("Loan Servicing Module (Sections A-H + Investor/Borrower Views)", () => {
  test("generateRepaymentSchedule produces 12 interest-only + maturity principal installments", () => {
    const schedule = generateRepaymentSchedule({
      principalAmount: 100000,
      interestRate: 12,
      durationMonths: 12,
      startDate: new Date("2026-01-01T00:00:00Z"),
      structure: "interest_only_bullet",
    });

    assert.equal(schedule.length, 12);
    assert.equal(schedule[0].expectedInterest, 1000);
    assert.equal(schedule[0].expectedPrincipal, 0);
    assert.equal(schedule[0].remainingBalance, 100000);
    assert.equal(schedule[11].expectedInterest, 1000);
    assert.equal(schedule[11].expectedPrincipal, 100000);
    assert.equal(schedule[11].remainingBalance, 0);
  });

  test("blocks unauthenticated, investor, and borrower access to admin servicing routes", async () => {
    const unauth = await request("/api/admin/servicing/loans");
    assert.equal(unauth.status, 401);

    const inv = await request("/api/admin/servicing/loans", { cookie: investorCookie });
    assert.equal(inv.status, 403);

    const bor = await request("/api/admin/servicing/loans", { cookie: borrowerCookie });
    assert.equal(bor.status, 403);
  });

  test("A — Loan Overview auto-enrolls funded deal and supports search/status filters", async () => {
    const res = await request("/api/admin/servicing/loans?q=Austin", {
      cookie: adminCookie,
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.loans.length, 1);
    assert.equal(res.body.loans[0].loanId, "ACC-8001");
    assert.equal(res.body.loans[0].principalAmount, 100000);
    assert.equal(res.body.loans[0].durationMonths, 12);
    assert.ok(res.body.architectureBoundary.repaymentManagement);
  });

  test("B — Repayment Schedule Monitoring verifies payment and logs audit ref", async () => {
    const detail = await request(`/api/admin/servicing/loans/${fundedDeal._id}`, {
      cookie: adminCookie,
    });
    assert.equal(detail.status, 200);
    const firstItem = detail.body.loan.repaymentSchedule[0];

    const updated = await request(
      `/api/admin/servicing/loans/${fundedDeal._id}/schedule/${firstItem._id}`,
      {
        method: "PATCH",
        cookie: adminCookie,
        body: {
          status: "paid",
          actualReceived: firstItem.expectedTotal,
          referenceCode: "REP-TEST-01",
          onChainRef: "0xabc123def4567890",
          verificationNote: "Wire reconciled with repayment desk",
          publishToInvestors: true,
        },
      }
    );

    assert.equal(updated.status, 200);
    const updatedItem = updated.body.loan.repaymentSchedule.find(
      (i) => i.installmentNumber === 1
    );
    assert.equal(updatedItem.status, "paid");
    assert.equal(updatedItem.referenceCode, "REP-TEST-01");
    assert.ok(
      updated.body.loan.onChainAuditRefs.some((r) => r.txHash === "0xabc123def4567890")
    );
  });

  test("C — Borrower Performance Monitoring flags risk and transitions active loan to attention_required", async () => {
    const res = await request(`/api/admin/servicing/loans/${fundedDeal._id}/performance`, {
      method: "POST",
      cookie: adminCookie,
      body: {
        reportingPeriod: "December 2026",
        status: "requires_attention",
        observation:
          "Property occupancy has decreased compared with the previous reporting period. Updated report requested.",
        publishToInvestors: true,
        investorNextUpdate: "After report review",
      },
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.loan.loanStatus, "attention_required");
    assert.ok(
      res.body.loan.alerts.some((a) => a.type === "financial_deterioration")
    );
  });

  test("D — Collateral & Covenant Monitoring flags expired insurance and violated covenant without auto-defaulting", async () => {
    const colRes = await request(`/api/admin/servicing/loans/${fundedDeal._id}/collateral`, {
      method: "POST",
      cookie: adminCookie,
      body: {
        assetName: "Austin Retail Annex",
        assetType: "commercial_property",
        latestValuation: 130000,
        previousValuation: 160000,
        insuranceStatus: "expired",
        conditionStatus: "fair",
        lienStatus: "perfected",
      },
    });
    assert.equal(colRes.status, 201);
    assert.ok(colRes.body.loan.alerts.some((a) => a.type === "collateral_issue"));

    const covRes = await request(`/api/admin/servicing/loans/${fundedDeal._id}/covenants`, {
      method: "POST",
      cookie: adminCookie,
      body: {
        name: "Minimum DSCR Test",
        category: "financial",
        threshold: ">= 1.25x",
        currentValue: "1.08x",
        status: "violated",
        publishToInvestors: true,
      },
    });
    assert.equal(covRes.status, 201);
    // Must flag alert for review and NOT automatically default the loan
    assert.equal(covRes.body.loan.loanStatus, "attention_required");
    assert.ok(covRes.body.loan.alerts.some((a) => a.type === "covenant_breach"));
  });

  test("E — Financial Documents upload and review persist servicing metadata", async () => {
    const uploadRes = await request(`/api/admin/servicing/loans/${fundedDeal._id}/documents`, {
      method: "POST",
      cookie: adminCookie,
      body: {
        title: "December 2026 Financial Statement",
        category: "monthly_financial",
        fileName: "dec-2026-financials.pdf",
        submittedByName: "ABC Properties Ltd.",
        submittedByRole: "borrower",
        visibility: "investors",
        isPublished: true,
      },
    });
    assert.equal(uploadRes.status, 201);
    servicingDocId = uploadRes.body.document._id;

    const reviewRes = await request(`/api/admin/servicing/documents/${servicingDocId}`, {
      method: "PATCH",
      cookie: adminCookie,
      body: {
        verificationStatus: "verified",
        adminComments: "INTERNAL_ONLY_SECRET_REVIEW_NOTE",
        publishToInvestors: true,
      },
    });
    assert.equal(reviewRes.status, 200);
    assert.equal(reviewRes.body.document.verificationStatus, "verified");
  });

  test("F & G — Alerts assignment/resolution & Borrower Communication privacy scoping", async () => {
    const createAlert = await request(`/api/admin/servicing/loans/${fundedDeal._id}/alerts`, {
      method: "POST",
      cookie: adminCookie,
      body: {
        type: "missing_report",
        severity: "medium",
        title: "Q4 operating plan overdue",
        trigger: "Borrower has not submitted requested operating plan",
        assignedToId: String(adminUser._id),
      },
    });
    assert.equal(createAlert.status, 201);
    const alertId = createAlert.body.loan.alerts[0]._id;

    const resolveAlert = await request(
      `/api/admin/servicing/loans/${fundedDeal._id}/alerts/${alertId}`,
      {
        method: "PATCH",
        cookie: adminCookie,
        body: {
          status: "resolved",
          resolutionNotes: "Borrower submitted report via portal",
        },
      }
    );
    assert.equal(resolveAlert.status, 200);
    const resolved = resolveAlert.body.loan.alerts.find((a) => String(a._id) === String(alertId));
    assert.equal(resolved.status, "resolved");

    // Borrower-visible message
    await request(`/api/admin/servicing/loans/${fundedDeal._id}/communications`, {
      method: "POST",
      cookie: adminCookie,
      body: {
        direction: "outbound",
        channel: "email",
        category: "missing_document",
        subject: "Updated operating plan request",
        message: "Please submit the updated operating plan this week.",
        visibleToBorrower: true,
      },
    });

    // Internal-only note
    await request(`/api/admin/servicing/loans/${fundedDeal._id}/communications`, {
      method: "POST",
      cookie: adminCookie,
      body: {
        direction: "internal_note",
        channel: "email",
        category: "general",
        subject: "INTERNAL_PRIVATE_NOTE",
        message: "Should never leak to investor or borrower views",
        visibleToBorrower: false,
      },
    });
  });

  test("H & Investor/Borrower views — Activity log records history and investor/borrower views stay strictly scoped", async () => {
    const adminDetail = await request(`/api/admin/servicing/loans/${fundedDeal._id}`, {
      cookie: adminCookie,
    });
    assert.equal(adminDetail.status, 200);
    assert.ok(adminDetail.body.activityLog.length >= 6);

    const investorRes = await request("/api/investor/overview", { cookie: investorCookie });
    assert.equal(investorRes.status, 200);
    assert.equal(investorRes.body.loanServicingSummaries.length, 1);
    assert.ok(investorRes.body.servicingUpdates.length >= 3);
    const investorText = JSON.stringify(investorRes.body);
    assert.equal(investorText.includes("INTERNAL_ONLY_SECRET_REVIEW_NOTE"), false);
    assert.equal(investorText.includes("INTERNAL_PRIVATE_NOTE"), false);

    const borrowerRes = await request("/api/borrower/overview", { cookie: borrowerCookie });
    assert.equal(borrowerRes.status, 200);
    assert.equal(borrowerRes.body.servicingLoans.length, 1);
    assert.equal(borrowerRes.body.servicingLoans[0].communications.length, 1);
    const borrowerText = JSON.stringify(borrowerRes.body);
    assert.equal(borrowerText.includes("INTERNAL_PRIVATE_NOTE"), false);
  });
});
