import test, { after, before, describe } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import dotenv from "dotenv";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

import app from "../app.js";
import User from "../models/User.js";
import Deal from "../models/Deal.js";
import DealDocument from "../models/DealDocument.js";
import DealVerification from "../models/DealVerification.js";
import AuditEvent from "../models/AuditEvent.js";
import { resetAllRateLimiters } from "../middleware/rateLimit.js";

dotenv.config();

let server;
let baseUrl;
let adminCookie;
let investorCookie;
let borrowerCookie;
let submittedDeal;
let dealDoc;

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
    DealVerification.deleteMany({}),
    AuditEvent.deleteMany({}),
  ]);
  resetAllRateLimiters();

  const hash = await bcrypt.hash("VerifyPass123!", 10);
  const [adminUser, , borrowerUser] = await User.insertMany([
    {
      name: "Verify Admin",
      email: "v.admin@credifi.test",
      password: hash,
      role: "admin",
    },
    {
      name: "Verify Investor",
      email: "v.investor@credifi.test",
      password: hash,
      role: "investor",
    },
    {
      name: "Verify Borrower",
      email: "v.borrower@credifi.test",
      password: hash,
      role: "borrower",
      borrowerProfile: {
        companyName: "Harborstone Holdings LLC",
        propertyAddress: "500 Congress Ave",
        propertyCity: "Austin",
        propertyState: "TX",
        propertyCountry: "USA",
        estimatedPropertyValue: { amount: 2500000, currency: "USD" },
        existingLiabilities: "Senior bridge line $400k",
        previousFundraisingExperience: "2 completed CRE projects",
      },
    },
  ]);

  submittedDeal = await Deal.create({
    dealCode: "CRD-9001",
    title: "Austin Mixed-Use Bridge",
    borrowerName: "Harborstone Holdings LLC",
    assetType: "commercial",
    location: "Austin, TX",
    description: "Verification workflow test deal",
    targetAPY: 11.5,
    durationMonths: 18,
    minimumInvestment: 250,
    targetAmount: 1000000,
    fundedAmount: 0,
    LTV: 60,
    status: "pending_review",
    verificationStatus: "pending_verification",
    borrowerUser: borrowerUser._id,
  });

  dealDoc = await DealDocument.create({
    deal: submittedDeal._id,
    title: "Loan Agreement Draft",
    category: "legal",
    description: "Draft loan agreement",
    fileName: "loan-agreement-v1.pdf",
    fileType: "PDF",
    fileSize: 420000,
    visibility: "investors",
    isPublished: true,
    uploadedBy: borrowerUser._id,
  });

  assert.ok(adminUser);

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;

  const login = async (email) => {
    const res = await request("/api/auth/login", {
      method: "POST",
      body: { email, password: "VerifyPass123!" },
    });
    return extractCookieToken(res.headers.get("set-cookie"));
  };

  adminCookie = await login("v.admin@credifi.test");
  investorCookie = await login("v.investor@credifi.test");
  borrowerCookie = await login("v.borrower@credifi.test");
});

after(async () => {
  await Promise.all([
    User.deleteMany({}),
    Deal.deleteMany({}),
    DealDocument.deleteMany({}),
    DealVerification.deleteMany({}),
    AuditEvent.deleteMany({}),
  ]);
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.connection.close();
});

describe("Deal Verification API", () => {
  test("blocks unauthenticated, investor, and borrower access", async () => {
    const unauth = await request("/api/admin/verification/deals");
    assert.equal(unauth.status, 401);

    const inv = await request("/api/admin/verification/deals", {
      cookie: investorCookie,
    });
    assert.equal(inv.status, 403);

    const bor = await request(`/api/admin/verification/deals/${submittedDeal._id}`, {
      cookie: borrowerCookie,
    });
    assert.equal(bor.status, 403);
  });

  test("lists submitted deals with status counts and filters", async () => {
    const res = await request("/api/admin/verification/deals?status=pending_verification", {
      cookie: adminCookie,
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.counts.pending_verification, 1);
    assert.equal(res.body.deals.length, 1);
    assert.equal(res.body.deals[0].dealCode, "CRD-9001");

    const empty = await request("/api/admin/verification/deals?status=approved", {
      cookie: adminCookie,
    });
    assert.equal(empty.status, 200);
    assert.equal(empty.body.deals.length, 0);
  });

  test("initializes workspace with pre-populated borrower, property, and financial fields", async () => {
    const res = await request(`/api/admin/verification/deals/${submittedDeal._id}`, {
      cookie: adminCookie,
    });
    assert.equal(res.status, 200);
    assert.equal(
      res.body.verification.borrower.businessName.value,
      "Harborstone Holdings LLC"
    );
    assert.equal(
      res.body.verification.property.address.value,
      "500 Congress Ave, Austin, TX, USA"
    );
    assert.equal(res.body.verification.financial.ltvRatio.value, "60%");
    assert.equal(res.body.verification.legal.spvDocs.status, "not_applicable");
    assert.equal(res.body.documents.length, 1);
  });

  test("saves section checks, auto-advances to in_review, records issues and audit evidence", async () => {
    const res = await request(
      `/api/admin/verification/deals/${submittedDeal._id}/sections/borrower`,
      {
        method: "PATCH",
        cookie: adminCookie,
        body: {
          fullName: { value: "Verify Borrower", status: "verified", notes: "ID matched" },
          taxDetails: {
            value: "EIN 12-3456789",
            status: "issue_found",
            notes: "EIN certificate pending updated signature",
          },
        },
      }
    );
    assert.equal(res.status, 200);
    assert.equal(res.body.verification.status, "in_review");
    assert.equal(res.body.verification.issuesFound.length, 1);
    assert.equal(res.body.verification.issuesFound[0].itemKey, "taxDetails");
    assert.equal(res.body.auditEvents[0].eventType, "DEAL_VERIFICATION_ISSUE_RECORDED");

    const legalRes = await request(
      `/api/admin/verification/deals/${submittedDeal._id}/sections/legal`,
      {
        method: "PATCH",
        cookie: adminCookie,
        body: {
          spvUsed: true,
          spvDocs: { value: "Harborstone SPV LLC", status: "verified", notes: "Reviewed" },
          loanAgreement: { value: "Draft v1", status: "verified", notes: "Clean" },
        },
      }
    );
    assert.equal(legalRes.status, 200);
    assert.equal(legalRes.body.verification.legal.spvUsed, true);
    assert.equal(legalRes.body.verification.legal.spvDocs.status, "verified");
  });

  test("enforces rejection reason, tracks document version history, and hides internal comments from investors", async () => {
    const badReject = await request(
      `/api/admin/verification/documents/${dealDoc._id}`,
      {
        method: "PATCH",
        cookie: adminCookie,
        body: { verificationStatus: "rejected" },
      }
    );
    assert.equal(badReject.status, 400);

    const rejectRes = await request(
      `/api/admin/verification/documents/${dealDoc._id}`,
      {
        method: "PATCH",
        cookie: adminCookie,
        body: {
          verificationStatus: "rejected",
          adminComments: "Secret internal compliance comment",
          rejectionReason: "Missing lender execution page",
        },
      }
    );
    assert.equal(rejectRes.status, 200);
    assert.equal(rejectRes.body.document.verificationStatus, "rejected");
    assert.ok(rejectRes.body.document.versionHistory.length >= 2);

    const verRes = await request(
      `/api/admin/verification/documents/${dealDoc._id}/versions`,
      {
        method: "POST",
        cookie: adminCookie,
        body: {
          fileName: "loan-agreement-v2.pdf",
          fileType: "PDF",
          fileSize: 450000,
          note: "Uploaded executed signature page",
        },
      }
    );
    assert.equal(verRes.status, 201);
    assert.equal(verRes.body.document.version, 2);
    assert.equal(verRes.body.document.verificationStatus, "pending_review");

    const dlRes = await fetch(
      `${baseUrl}/api/admin/verification/documents/${dealDoc._id}/download`,
      { headers: { Cookie: adminCookie } }
    );
    assert.equal(dlRes.status, 200);
    const dlText = await dlRes.text();
    assert.match(dlText, /loan-agreement-v2\.pdf/);
  });

  test("saves risk assessment, enforces decision reason rules, authorizes approval & logs audit trail", async () => {
    const riskRes = await request(
      `/api/admin/verification/deals/${submittedDeal._id}/sections/risk`,
      {
        method: "PATCH",
        cookie: adminCookie,
        body: {
          borrower: { level: "low", notes: "Strong track record" },
          property: { level: "medium", notes: "Secondary market" },
          financial: { level: "low", notes: "Healthy DSCR" },
          legal: { level: "low", notes: "Docs vetted" },
          overall: { level: "medium", notes: "Acceptable risk-adjusted yield" },
          internalNotes: "Committee approved subject to final closing checklist.",
        },
      }
    );
    assert.equal(riskRes.status, 200);
    assert.equal(riskRes.body.verification.risk.overall.level, "medium");

    const missingReason = await request(
      `/api/admin/verification/deals/${submittedDeal._id}/decision`,
      {
        method: "POST",
        cookie: adminCookie,
        body: { status: "more_info_required", reason: "" },
      }
    );
    assert.equal(missingReason.status, 400);

    const approveRes = await request(
      `/api/admin/verification/deals/${submittedDeal._id}/decision`,
      {
        method: "POST",
        cookie: adminCookie,
        body: {
          status: "approved",
          reason: "All underwriting items cleared",
          internalNotes: "Authorized for marketplace listing",
          publishDeal: true,
        },
      }
    );
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.body.verification.status, "approved");
    // Without an active Token Series, deal moves to draft instead of publishing directly
    assert.equal(approveRes.body.deal.status, "draft");
    assert.equal(approveRes.body.publishBlockedByTokenSeries, true);
    assert.equal(approveRes.body.verification.decision.authorizedByEmail, "v.admin@credifi.test");
    assert.equal(approveRes.body.auditEvents[0].eventType, "DEAL_VERIFICATION_AUTHORIZED");

    // Admin creates & confirms an active Token Series, then publishes the deal to open
    const createSeriesRes = await request(`/api/admin/deals/${submittedDeal._id}/token-series`, {
      method: "POST",
      cookie: adminCookie,
      body: {
        totalIllustrativePrincipal: submittedDeal.targetAmount,
        unitCount: 1000,
        unitDenomination: submittedDeal.targetAmount / 1000,
      },
    });
    assert.equal(createSeriesRes.status, 201);
    const confirmSeriesRes = await request(
      `/api/admin/token-series/${createSeriesRes.body.tokenSeries._id}/confirm`,
      { method: "POST", cookie: adminCookie, body: {} }
    );
    assert.equal(confirmSeriesRes.status, 200);

    const publishRes = await request(`/api/admin/deals/${submittedDeal._id}/status`, {
      method: "PATCH",
      cookie: adminCookie,
      body: { status: "open" },
    });
    assert.equal(publishRes.status, 200);
    assert.equal(publishRes.body.deal.status, "open");

    // Verify internal adminComments/rejectionReason never leak to investor VDR endpoint
    const vdrRes = await request(`/api/documents/${submittedDeal._id}`, {
      cookie: investorCookie,
    });
    assert.equal(vdrRes.status, 200);
    assert.equal(vdrRes.body.documents[0].adminComments, undefined);
    assert.equal(vdrRes.body.documents[0].rejectionReason, undefined);
  });
});
