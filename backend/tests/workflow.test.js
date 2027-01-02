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
import Investment from "../models/Investment.js";
import { resetAllRateLimiters } from "../middleware/rateLimit.js";

dotenv.config();

let server;
let baseUrl;
let borrowerCookie;
let otherBorrowerCookie;
let investorCookie;
let adminCookie;
let postedDealId;
let postedDocId;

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
    setCookie: response.headers.get("set-cookie"),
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
  ]);

  const hash = await bcrypt.hash("WorkflowPass123!", 10);
  await User.create([
    { name: "Borrower One", email: "b1@credifi.test", password: hash, role: "borrower" },
    { name: "Borrower Two", email: "b2@credifi.test", password: hash, role: "borrower" },
    { name: "Investor One", email: "i1@credifi.test", password: hash, role: "investor" },
    { name: "Admin One", email: "a1@credifi.test", password: hash, role: "admin" },
  ]);

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;

  resetAllRateLimiters();

  borrowerCookie = extractCookieToken(
    (
      await request("/auth/login", {
        method: "POST",
        body: { email: "b1@credifi.test", password: "WorkflowPass123!" },
      })
    ).setCookie
  );

  otherBorrowerCookie = extractCookieToken(
    (
      await request("/auth/login", {
        method: "POST",
        body: { email: "b2@credifi.test", password: "WorkflowPass123!" },
      })
    ).setCookie
  );

  investorCookie = extractCookieToken(
    (
      await request("/auth/login", {
        method: "POST",
        body: { email: "i1@credifi.test", password: "WorkflowPass123!" },
      })
    ).setCookie
  );

  adminCookie = extractCookieToken(
    (
      await request("/auth/login", {
        method: "POST",
        body: { email: "a1@credifi.test", password: "WorkflowPass123!" },
      })
    ).setCookie
  );
});

after(async () => {
  await Promise.all([
    User.deleteMany({}),
    Deal.deleteMany({}),
    DealDocument.deleteMany({}),
    Investment.deleteMany({}),
  ]);
  await mongoose.connection.close();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

describe("End-to-End Prototype Workflow: Borrower -> Admin -> Investor", () => {
  test("Borrower submits a new deal (starts in pending_review and is hidden from marketplace)", async () => {
    const res = await request("/borrower/deals", {
      method: "POST",
      cookie: borrowerCookie,
      body: {
        title: "Denver Logistics Facility Loan",
        borrowerName: "Mile High Industrial LLC",
        assetType: "industrial",
        location: "Denver, Colorado, USA",
        description: "Senior bridge loan on a 120,000 sq ft logistics warehouse.",
        targetAPY: 11.75,
        durationMonths: 18,
        minimumInvestment: 500,
        targetAmount: 10000,
        LTV: 60,
      },
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.deal.status, "pending_review");
    assert.equal(res.body.deal.fundedAmount, 0);
    postedDealId = res.body.deal._id;

    // Not visible in public marketplace until admin approves
    const publicRes = await request("/deals");
    assert.equal(publicRes.status, 200);
    assert.equal(
      publicRes.body.deals.some((d) => d._id === postedDealId),
      false
    );

    // Investor cannot post a borrower deal
    const forbiddenRes = await request("/borrower/deals", {
      method: "POST",
      cookie: investorCookie,
      body: {
        title: "Unauthorized Deal",
        assetType: "commercial",
        location: "Nowhere",
        targetAPY: 10,
        durationMonths: 12,
        minimumInvestment: 100,
        targetAmount: 5000,
        LTV: 50,
      },
    });
    assert.equal(forbiddenRes.status, 403);
  });

  test("Borrower can attach placeholder document metadata to own deal, not another borrower's deal", async () => {
    const docRes = await request(`/borrower/deals/${postedDealId}/documents`, {
      method: "POST",
      cookie: borrowerCookie,
      body: {
        title: "Logistics Appraisal Summary",
        category: "property",
        description: "Placeholder property overview metadata.",
        fileName: "denver-appraisal-demo.pdf",
        fileType: "PDF",
        fileSize: 320000,
      },
    });

    assert.equal(docRes.status, 201);
    assert.equal(docRes.body.document.isPlaceholder, true);
    postedDocId = docRes.body.document._id;

    const otherDocRes = await request(`/borrower/deals/${postedDealId}/documents`, {
      method: "POST",
      cookie: otherBorrowerCookie,
      body: {
        title: "Tampered Doc",
        category: "legal",
        fileName: "tamper.pdf",
      },
    });
    assert.equal(otherDocRes.status, 403);
  });

  test("Investor cannot simulate investment on pending_review deal; Admin approves it to open", async () => {
    const earlyInvest = await request("/investor/investments", {
      method: "POST",
      cookie: investorCookie,
      body: { dealId: postedDealId, amount: 1000 },
    });
    assert.equal(earlyInvest.status, 409);

    // Non-admin cannot change status
    const nonAdminStatus = await request(`/admin/deals/${postedDealId}/status`, {
      method: "PATCH",
      cookie: borrowerCookie,
      body: { status: "open" },
    });
    assert.equal(nonAdminStatus.status, 403);

    // Admin cannot publish deal without an active Token Series
    const blockedPublish = await request(`/admin/deals/${postedDealId}/status`, {
      method: "PATCH",
      cookie: adminCookie,
      body: { status: "open" },
    });
    assert.equal(blockedPublish.status, 409);
    assert.equal(blockedPublish.body.code, "TOKEN_SERIES_REQUIRED");

    // Move to draft, create & confirm an active Token Series, then publish to open
    const draftRes = await request(`/admin/deals/${postedDealId}/status`, {
      method: "PATCH",
      cookie: adminCookie,
      body: { status: "draft" },
    });
    assert.equal(draftRes.status, 200);

    const seriesRes = await request(`/admin/deals/${postedDealId}/token-series`, {
      method: "POST",
      cookie: adminCookie,
      body: {
        totalIllustrativePrincipal: 10000,
        unitCount: 100,
        unitDenomination: 100,
      },
    });
    assert.equal(seriesRes.status, 201);
    const confirmRes = await request(
      `/admin/token-series/${seriesRes.body.tokenSeries._id}/confirm`,
      { method: "POST", cookie: adminCookie, body: {} }
    );
    assert.equal(confirmRes.status, 200);

    // Now Admin approves & publishes deal
    const approveRes = await request(`/admin/deals/${postedDealId}/status`, {
      method: "PATCH",
      cookie: adminCookie,
      body: { status: "open" },
    });
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.body.deal.status, "open");

    // Now visible on public marketplace
    const publicRes = await request("/deals");
    assert.equal(
      publicRes.body.deals.some((d) => d._id === postedDealId),
      true
    );
  });

  test("Investor simulates investment with minimum/cap guards and updates portfolio + deal funding", async () => {
    // Below minimum ($500)
    const belowMin = await request("/investor/investments", {
      method: "POST",
      cookie: investorCookie,
      body: { dealId: postedDealId, amount: 100 },
    });
    assert.equal(belowMin.status, 400);

    // Above target ($10,000)
    const aboveMax = await request("/investor/investments", {
      method: "POST",
      cookie: investorCookie,
      body: { dealId: postedDealId, amount: 20000 },
    });
    assert.equal(aboveMax.status, 400);

    // Valid partial simulated allocation ($4,000)
    const invest1 = await request("/investor/investments", {
      method: "POST",
      cookie: investorCookie,
      body: { dealId: postedDealId, amount: 4000, note: "Initial demo allocation" },
    });
    assert.equal(invest1.status, 201);
    assert.equal(invest1.body.isSimulated, true);
    assert.equal(invest1.body.deal.fundedAmount, 4000);
    assert.equal(invest1.body.deal.status, "open");

    // Valid remaining allocation ($6,000) fills target and transitions deal to funded
    const invest2 = await request("/investor/investments", {
      method: "POST",
      cookie: investorCookie,
      body: { dealId: postedDealId, amount: 6000 },
    });
    assert.equal(invest2.status, 201);
    assert.equal(invest2.body.deal.fundedAmount, 10000);
    assert.equal(invest2.body.deal.status, "funded");

    // Investor portfolio reflects simulated positions
    const portfolioRes = await request("/investor/overview", {
      cookie: investorCookie,
    });
    assert.equal(portfolioRes.status, 200);
    assert.equal(portfolioRes.body.summary.totalAllocated, 10000);
    assert.equal(portfolioRes.body.summary.totalInvestments, 2);
    assert.equal(portfolioRes.body.positions.length, 2);
  });

  test("Admin can manage documents, overview, and delete a deal", async () => {
    const toggleDoc = await request(`/admin/documents/${postedDocId}`, {
      method: "PATCH",
      cookie: adminCookie,
      body: { isPublished: false },
    });
    assert.equal(toggleDoc.status, 200);
    assert.equal(toggleDoc.body.document.isPublished, false);

    const overview = await request("/admin/overview", { cookie: adminCookie });
    assert.equal(overview.status, 200);
    assert.equal(overview.body.summary.simulatedInvestmentsCount, 2);
    assert.equal(overview.body.summary.simulatedInvestmentsVolume, 10000);

    const deleteRes = await request(`/admin/deals/${postedDealId}`, {
      method: "DELETE",
      cookie: adminCookie,
    });
    assert.equal(deleteRes.status, 200);
  });
});

describe("Customer Onboarding API (Email Check + Investor/Borrower Profiles)", () => {
  test("POST /api/auth/check-email reports availability accurately", async () => {
    const taken = await request("/auth/check-email", {
      method: "POST",
      body: { email: "i1@credifi.test" },
    });
    assert.equal(taken.status, 200);
    assert.equal(taken.body.available, false);

    const available = await request("/auth/check-email", {
      method: "POST",
      body: { email: "fresh.customer@credifi.test" },
    });
    assert.equal(available.status, 200);
    assert.equal(available.body.available, true);

    const invalid = await request("/auth/check-email", {
      method: "POST",
      body: { email: "not-an-email" },
    });
    assert.equal(invalid.status, 400);
  });

  test("Full Investor onboarding persists investorProfile and consents safely", async () => {
    const res = await request("/auth/register", {
      method: "POST",
      body: {
        name: "Onboarded Investor",
        email: "onboard.investor@credifi.test",
        password: "StrongPassword123",
        role: "investor",
        phone: "+1 512 555 0199",
        countryOfResidence: "United States",
        customerType: "company",
        companyDetails: {
          legalCompanyName: "Oakridge Capital LLC",
          registrationCountry: "United States",
          businessEmail: "ops@oakridge.test",
          designation: "Managing Partner",
        },
        investorProfile: {
          investmentExperience: "Experienced",
          investmentInterests: ["Real Estate Debt", "Multifamily Property Loans"],
          investmentRange: "$25,000 – $100,000",
          preferredDuration: "12–18 months",
          investmentObjectives: ["Regular Income", "Portfolio Diversification"],
          riskPreference: "Moderate",
          referralSource: "LinkedIn",
        },
        consents: {
          termsAccepted: true,
          privacyAccepted: true,
          marketingOptIn: false,
        },
      },
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.user.role, "investor");
    assert.equal(res.body.user.onboardingCompleted, true);
    assert.equal(res.body.user.password, undefined);

    const saved = await User.findOne({ email: "onboard.investor@credifi.test" }).lean();
    assert.equal(saved.customerType, "company");
    assert.equal(saved.companyDetails.legalCompanyName, "Oakridge Capital LLC");
    assert.equal(saved.investorProfile.riskPreference, "Moderate");
    assert.equal(saved.borrowerProfile, undefined);
    assert.equal(saved.consents.termsAccepted, true);
  });

  test("Full Borrower onboarding persists borrowerProfile and ignores investor fields", async () => {
    const res = await request("/auth/register", {
      method: "POST",
      body: {
        name: "Onboarded Borrower",
        email: "onboard.borrower@credifi.test",
        password: "StrongPassword123",
        role: "borrower",
        phone: "+1 305 555 0144",
        countryOfResidence: "United States",
        customerType: "company",
        companyDetails: {
          legalCompanyName: "Sunbelt Holdings LLC",
          registrationCountry: "United States",
          designation: "Founder",
        },
        borrowerProfile: {
          companyName: "Sunbelt Holdings LLC",
          registrationCountry: "United States",
          designation: "Founder",
          financingPurpose: "Bridge Financing",
          fundingRequirement: "$1 Million – $5 Million",
          projectDescription: "Refinancing and light value-add renovation of a 36-unit multifamily asset.",
          propertyCountry: "United States",
          propertyState: "Florida",
          propertyCity: "Tampa",
          propertyType: "Multifamily",
          estimatedPropertyValue: { amount: 4500000, currency: "USD" },
          existingEquity: { amount: null, currency: "USD", notDetermined: true },
          preferredLoanDuration: "18–24 Months",
          fundingTimeline: "Within 30 Days",
        },
        consents: {
          termsAccepted: true,
          privacyAccepted: true,
          marketingOptIn: true,
        },
      },
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.user.role, "borrower");
    assert.equal(res.body.user.onboardingCompleted, true);

    const saved = await User.findOne({ email: "onboard.borrower@credifi.test" }).lean();
    assert.equal(saved.borrowerProfile.propertyCity, "Tampa");
    assert.equal(saved.borrowerProfile.existingEquity.notDetermined, true);
    assert.equal(saved.investorProfile, undefined);
  });
});
