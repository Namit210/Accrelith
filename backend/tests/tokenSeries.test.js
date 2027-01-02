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
import TokenSeries from "../models/TokenSeries.js";
import AuditEvent from "../models/AuditEvent.js";
import { resetAllRateLimiters } from "../middleware/rateLimit.js";

dotenv.config();

let server;
let baseUrl;
let adminCookie;
let investorCookie;
let borrowerCookie;
let pendingDeal;
let approvedDeal;
let createdSeriesId;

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
    TokenSeries.deleteMany({}),
    AuditEvent.deleteMany({}),
  ]);

  const hash = await bcrypt.hash("SeriesPass123!", 10);
  await User.create([
    { name: "Series Admin", email: "ts.admin@credifi.test", password: hash, role: "admin" },
    { name: "Series Investor", email: "ts.investor@credifi.test", password: hash, role: "investor" },
    { name: "Series Borrower", email: "ts.borrower@credifi.test", password: hash, role: "borrower" },
  ]);

  pendingDeal = await Deal.create({
    dealCode: "TS-PEND",
    title: "Pending Approval Facility",
    borrowerName: "Pending Borrower LLC",
    assetType: "commercial",
    location: "Chicago, Illinois",
    description: "Deal awaiting approval.",
    targetAPY: 10.5,
    durationMonths: 12,
    minimumInvestment: 500,
    targetAmount: 100000,
    fundedAmount: 0,
    LTV: 60,
    status: "pending_review",
    version: 1,
  });

  approvedDeal = await Deal.create({
    dealCode: "TS-OPEN",
    title: "Approved Bridge Credit Deal",
    borrowerName: "Approved Borrower LLC",
    assetType: "multifamily",
    location: "Austin, Texas",
    description: "Deal that has passed approval workflow.",
    targetAPY: 11.5,
    durationMonths: 18,
    minimumInvestment: 500,
    targetAmount: 50000,
    fundedAmount: 0,
    LTV: 58,
    status: "open",
    version: 1,
  });

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;

  resetAllRateLimiters();

  adminCookie = extractCookieToken(
    (
      await request("/auth/login", {
        method: "POST",
        body: { email: "ts.admin@credifi.test", password: "SeriesPass123!" },
      })
    ).setCookie
  );

  investorCookie = extractCookieToken(
    (
      await request("/auth/login", {
        method: "POST",
        body: { email: "ts.investor@credifi.test", password: "SeriesPass123!" },
      })
    ).setCookie
  );

  borrowerCookie = extractCookieToken(
    (
      await request("/auth/login", {
        method: "POST",
        body: { email: "ts.borrower@credifi.test", password: "SeriesPass123!" },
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
    TokenSeries.deleteMany({}),
    AuditEvent.deleteMany({}),
  ]);
  await mongoose.connection.close();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

describe("Demo Token Series Lifecycle & Audit History", () => {
  test("Rejects non-admin access, ineligible deals, and non-reconciling values", async () => {
    const nonAdmin = await request(`/admin/deals/${approvedDeal._id}/token-series`, {
      method: "POST",
      cookie: investorCookie,
      body: {
        totalIllustrativePrincipal: 50000,
        unitCount: 500,
        unitDenomination: 100,
      },
    });
    assert.equal(nonAdmin.status, 403);

    const borrowerForbidden = await request(`/admin/deals/${approvedDeal._id}/token-series`, {
      method: "POST",
      cookie: borrowerCookie,
      body: {
        totalIllustrativePrincipal: 50000,
        unitCount: 500,
        unitDenomination: 100,
      },
    });
    assert.equal(borrowerForbidden.status, 403);

    // Deal has not passed approval workflow (pending_review)
    const ineligible = await request(`/admin/deals/${pendingDeal._id}/token-series`, {
      method: "POST",
      cookie: adminCookie,
      body: {
        totalIllustrativePrincipal: 100000,
        unitCount: 1000,
        unitDenomination: 100,
      },
    });
    assert.equal(ineligible.status, 409);
    assert.equal(ineligible.body.code, "DEAL_NOT_ELIGIBLE");

    // Values do not reconcile (500 * 100 !== 40000)
    const mismatch = await request(`/admin/deals/${approvedDeal._id}/token-series`, {
      method: "POST",
      cookie: adminCookie,
      body: {
        totalIllustrativePrincipal: 40000,
        unitCount: 500,
        unitDenomination: 100,
      },
    });
    assert.equal(mismatch.status, 400);
    assert.equal(mismatch.body.code, "VALIDATION_ERROR");

    // Principal exceeds deal targetAmount (60000 > 50000)
    const exceedsTarget = await request(`/admin/deals/${approvedDeal._id}/token-series`, {
      method: "POST",
      cookie: adminCookie,
      body: {
        totalIllustrativePrincipal: 60000,
        unitCount: 600,
        unitDenomination: 100,
      },
    });
    assert.equal(exceedsTarget.status, 400);
  });

  test("Admin creates draft TokenSeries, records TOKEN_SERIES_CREATED audit event, and blocks duplicate active series for same deal/version", async () => {
    const createRes = await request(`/admin/deals/${approvedDeal._id}/token-series`, {
      method: "POST",
      cookie: adminCookie,
      body: {
        totalIllustrativePrincipal: 50000,
        unitCount: 500,
        unitDenomination: 100,
        notes: "Initial simulation tranche",
      },
    });

    assert.equal(createRes.status, 201);
    assert.equal(createRes.body.tokenSeries.status, "draft");
    assert.equal(createRes.body.tokenSeries.isSimulation, true);
    assert.equal(createRes.body.tokenSeries.isLiveOffer, false);
    assert.equal(createRes.body.tokenSeries.dealVersion, 1);
    assert.equal(createRes.body.auditEvent.eventType, "TOKEN_SERIES_CREATED");
    createdSeriesId = createRes.body.tokenSeries._id;

    // Duplicate series for same deal/version is rejected while draft exists
    const dupRes = await request(`/admin/deals/${approvedDeal._id}/token-series`, {
      method: "POST",
      cookie: adminCookie,
      body: {
        totalIllustrativePrincipal: 50000,
        unitCount: 500,
        unitDenomination: 100,
      },
    });
    assert.equal(dupRes.status, 409);
    assert.equal(dupRes.body.code, "ACTIVE_SERIES_EXISTS");

    // Draft series must NOT be visible on public deal endpoints before confirmation
    const publicDeal = await request(`/deals/${approvedDeal._id}`);
    assert.equal(publicDeal.status, 200);
    assert.equal(publicDeal.body.deal.tokenSeries, null);
  });

  test("Admin confirms demo series -> visible as simulation; Investor sees simulated allocation and unit balance", async () => {
    // Before confirmation, investing is blocked with 409 TOKEN_SERIES_REQUIRED
    const preConfirmInvest = await request("/investor/investments", {
      method: "POST",
      cookie: investorCookie,
      body: { dealId: approvedDeal._id, amount: 2500, note: "Pre-confirm test" },
    });
    assert.equal(preConfirmInvest.status, 409);
    assert.equal(preConfirmInvest.body.code, "TOKEN_SERIES_REQUIRED");

    // Before confirmation, investor overview does not report active unit balance
    const preOverview = await request("/investor/overview", { cookie: investorCookie });
    assert.equal(preOverview.status, 200);
    assert.equal(preOverview.body.tokenHoldings.length, 0);
    assert.equal(preOverview.body.summary.totalSimulatedUnits, 0);

    // Admin confirms demo series
    const confirmRes = await request(`/admin/token-series/${createdSeriesId}/confirm`, {
      method: "POST",
      cookie: adminCookie,
      body: {},
    });
    assert.equal(confirmRes.status, 200);
    assert.equal(confirmRes.body.tokenSeries.status, "active");
    assert.equal(confirmRes.body.tokenSeries.isSimulation, true);
    assert.equal(confirmRes.body.tokenSeries.isLiveOffer, false);
    assert.equal(confirmRes.body.auditEvent.eventType, "TOKEN_SERIES_CONFIRMED");

    // Public deal detail now exposes the series strictly as a simulation, not a live offer
    const publicDeal = await request(`/deals/${approvedDeal._id}`);
    assert.equal(publicDeal.status, 200);
    assert.ok(publicDeal.body.deal.tokenSeries);
    assert.equal(publicDeal.body.deal.tokenSeries.status, "active");
    assert.equal(publicDeal.body.deal.tokenSeries.isSimulation, true);
    assert.equal(publicDeal.body.deal.tokenSeries.isLiveOffer, false);

    // Investor places allocations after confirmation ($2,500 + $1,500 = 40 units @ $100)
    const firstInvest = await request("/investor/investments", {
      method: "POST",
      cookie: investorCookie,
      body: { dealId: approvedDeal._id, amount: 2500, note: "First confirmed test" },
    });
    assert.equal(firstInvest.status, 201);
    assert.equal(firstInvest.body.simulatedUnits, 25);

    // Fractional token purchase rejected (1550 / 100 = 15.5 tokens)
    const fractionalInvest = await request("/investor/investments", {
      method: "POST",
      cookie: investorCookie,
      body: { dealId: approvedDeal._id, amount: 1550, note: "Fractional test" },
    });
    assert.equal(fractionalInvest.status, 400);
    assert.equal(fractionalInvest.body.code, "WHOLE_TOKENS_REQUIRED");

    const postConfirmInvest = await request("/investor/investments", {
      method: "POST",
      cookie: investorCookie,
      body: { dealId: approvedDeal._id, amount: 1500, note: "Post-confirm test" },
    });
    assert.equal(postConfirmInvest.status, 201);
    assert.equal(postConfirmInvest.body.simulatedUnits, 15);

    // Investor dashboard shows total simulated allocation ($4,000) and unit balance (40 units)
    const overview = await request("/investor/overview", { cookie: investorCookie });
    assert.equal(overview.status, 200);
    assert.equal(overview.body.summary.totalAllocated, 4000);
    assert.equal(overview.body.summary.totalSimulatedUnits, 40);
    assert.equal(overview.body.summary.activeSimulatedSeriesCount, 1);
    assert.equal(overview.body.tokenHoldings.length, 1);
    assert.equal(overview.body.tokenHoldings[0].totalAllocatedAmount, 4000);
    assert.equal(overview.body.tokenHoldings[0].unitBalance, 40);
    assert.equal(overview.body.tokenHoldings[0].tokenSeries.isLiveOffer, false);
    assert.equal(overview.body.positions.length, 2);
  });

  test("Admin can pause, resume, and cancel demo series with full audit event history, and recreate after cancel", async () => {
    // Pause active series
    const pauseRes = await request(`/admin/token-series/${createdSeriesId}/pause`, {
      method: "POST",
      cookie: adminCookie,
      body: { reason: "Reviewing unit denomination" },
    });
    assert.equal(pauseRes.status, 200);
    assert.equal(pauseRes.body.tokenSeries.status, "paused");
    assert.equal(pauseRes.body.auditEvent.eventType, "TOKEN_SERIES_PAUSED");

    // Duplicate creation still blocked while paused
    const blockedWhilePaused = await request(
      `/admin/deals/${approvedDeal._id}/token-series`,
      {
        method: "POST",
        cookie: adminCookie,
        body: {
          totalIllustrativePrincipal: 50000,
          unitCount: 500,
          unitDenomination: 100,
        },
      }
    );
    assert.equal(blockedWhilePaused.status, 409);

    // Resume paused series
    const resumeRes = await request(`/admin/token-series/${createdSeriesId}/resume`, {
      method: "POST",
      cookie: adminCookie,
      body: { reason: "Resuming demo simulation" },
    });
    assert.equal(resumeRes.status, 200);
    assert.equal(resumeRes.body.tokenSeries.status, "active");
    assert.equal(resumeRes.body.auditEvent.eventType, "TOKEN_SERIES_RESUMED");

    // Cancel series
    const cancelRes = await request(`/admin/token-series/${createdSeriesId}/cancel`, {
      method: "POST",
      cookie: adminCookie,
      body: { reason: "Replacing with updated tranche" },
    });
    assert.equal(cancelRes.status, 200);
    assert.equal(cancelRes.body.tokenSeries.status, "cancelled");
    assert.equal(cancelRes.body.auditEvent.eventType, "TOKEN_SERIES_CANCELLED");

    // Cancelled series cannot be paused/confirmed again
    const mutateCancelled = await request(
      `/admin/token-series/${createdSeriesId}/pause`,
      { method: "POST", cookie: adminCookie, body: {} }
    );
    assert.equal(mutateCancelled.status, 409);
    assert.equal(mutateCancelled.body.code, "SERIES_ALREADY_CANCELLED");

    // Cancelled series is no longer visible on public deal or investor active holdings
    const publicDeal = await request(`/deals/${approvedDeal._id}`);
    assert.equal(publicDeal.body.deal.tokenSeries, null);

    const investorOverview = await request("/investor/overview", {
      cookie: investorCookie,
    });
    assert.equal(investorOverview.body.tokenHoldings.length, 0);
    assert.equal(investorOverview.body.summary.totalSimulatedUnits, 0);

    // Event history contains all 5 actions in chronological order (newest first)
    const eventsRes = await request(
      `/admin/token-series/${createdSeriesId}/events`,
      { cookie: adminCookie }
    );
    assert.equal(eventsRes.status, 200);
    assert.deepEqual(
      eventsRes.body.events.map((e) => e.eventType),
      [
        "TOKEN_SERIES_CANCELLED",
        "TOKEN_SERIES_RESUMED",
        "TOKEN_SERIES_PAUSED",
        "TOKEN_SERIES_CONFIRMED",
        "TOKEN_SERIES_CREATED",
      ]
    );

    // Now that v1 series is cancelled, admin CAN create a replacement series for v1
    const recreateRes = await request(
      `/admin/deals/${approvedDeal._id}/token-series`,
      {
        method: "POST",
        cookie: adminCookie,
        body: {
          totalIllustrativePrincipal: 50000,
          unitCount: 1000,
          unitDenomination: 50,
        },
      }
    );
    assert.equal(recreateRes.status, 201);
    assert.equal(recreateRes.body.tokenSeries.unitCount, 1000);
    assert.equal(recreateRes.body.tokenSeries.unitDenomination, 50);
  });
});
