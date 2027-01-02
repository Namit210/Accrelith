import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";

import app, { getAllowedOrigins, normalizeOrigin } from "../app.js";
import {
  calculateFundingProgress,
  computeSimulatedUnits,
  createTokenSeriesSchema,
  dealsQuerySchema,
  escapeRegex,
  isDealEligibleForTokenSeries,
  isValidObjectId,
  loginSchema,
  reconcileTokenSeriesValues,
  registerSchema,
} from "../utils/validation.js";
import { getCookieOptions } from "../controllers/authController.js";

test("calculateFundingProgress guards zero/invalid targets and caps at 100%", () => {
  assert.equal(calculateFundingProgress(500, 1000), 50);
  assert.equal(calculateFundingProgress(1500, 1000), 100);
  assert.equal(calculateFundingProgress(100, 0), 0);
  assert.equal(calculateFundingProgress(100, -500), 0);
  assert.equal(calculateFundingProgress(-50, 1000), 0);
  assert.equal(calculateFundingProgress("bad", 1000), 0);
});

test("registerSchema normalizes email and rejects admin self-registration", () => {
  const valid = registerSchema.safeParse({
    name: "  Alice Investor  ",
    email: "  ALICE@Example.COM ",
    password: "password123",
    role: "investor",
  });
  assert.equal(valid.success, true);
  assert.equal(valid.data.email, "alice@example.com");
  assert.equal(valid.data.name, "Alice Investor");

  const adminAttempt = registerSchema.safeParse({
    name: "Eve Admin",
    email: "eve@example.com",
    password: "password123",
    role: "admin",
  });
  assert.equal(adminAttempt.success, false);
});

test("loginSchema rejects NoSQL operator objects", () => {
  const injection = loginSchema.safeParse({
    email: { $ne: "" },
    password: { $gt: "" },
  });
  assert.equal(injection.success, false);
});

test("dealsQuerySchema validates and caps pagination and sort values", () => {
  const valid = dealsQuerySchema.safeParse({
    q: "Austin",
    assetType: "multifamily",
    minAPY: "10",
    sort: "apy-high",
    page: "2",
    limit: "10",
  });
  assert.equal(valid.success, true);
  assert.equal(valid.data.minAPY, 10);
  assert.equal(valid.data.page, 2);
  assert.equal(valid.data.limit, 10);

  const overCap = dealsQuerySchema.safeParse({ limit: "500" });
  assert.equal(overCap.success, false);

  const badSort = dealsQuerySchema.safeParse({ sort: "invalid" });
  assert.equal(badSort.success, false);
});

test("isValidObjectId and escapeRegex handle malformed inputs safely", () => {
  assert.equal(isValidObjectId("507f1f77bcf86cd799439011"), true);
  assert.equal(isValidObjectId("not-an-object-id"), false);
  assert.equal(escapeRegex("a+b(c)?[d]"), "a\\+b\\(c\\)\\?\\[d\\]");
});

test("getCookieOptions switches to SameSite=None and Secure for HTTPS/Render deployments", () => {
  const prevEnv = process.env.NODE_ENV;
  const prevClient = process.env.CLIENT_URL;
  const prevRender = process.env.RENDER;

  try {
    process.env.NODE_ENV = "development";
    process.env.CLIENT_URL = "http://localhost:3000";
    delete process.env.RENDER;

    const localOpts = getCookieOptions({ secure: false, headers: {} });
    assert.equal(localOpts.httpOnly, true);
    assert.equal(localOpts.secure, false);
    assert.equal(localOpts.sameSite, "lax");
    assert.equal(localOpts.path, "/");

    process.env.NODE_ENV = "production";
    process.env.CLIENT_URL = "https://credifi.vercel.app";

    const prodOpts = getCookieOptions({
      secure: true,
      headers: { "x-forwarded-proto": "https" },
    });
    assert.equal(prodOpts.httpOnly, true);
    assert.equal(prodOpts.secure, true);
    assert.equal(prodOpts.sameSite, "none");
    assert.equal(prodOpts.path, "/");
  } finally {
    process.env.NODE_ENV = prevEnv;
    process.env.CLIENT_URL = prevClient;
    if (prevRender === undefined) {
      delete process.env.RENDER;
    } else {
      process.env.RENDER = prevRender;
    }
  }
});

test("isDealEligibleForTokenSeries allows draft/open/funded deals and rejects others", () => {
  assert.equal(isDealEligibleForTokenSeries({ status: "draft" }).eligible, true);
  assert.equal(isDealEligibleForTokenSeries({ status: "open" }).eligible, true);
  assert.equal(isDealEligibleForTokenSeries({ status: "funded" }).eligible, true);
  assert.equal(isDealEligibleForTokenSeries({ status: "pending_review" }).eligible, false);
  assert.equal(isDealEligibleForTokenSeries({ status: "declined" }).eligible, false);
  assert.equal(isDealEligibleForTokenSeries({ status: "closed" }).eligible, false);
});

test("createTokenSeriesSchema and reconcileTokenSeriesValues enforce arithmetic and target bounds", () => {
  const valid = createTokenSeriesSchema.safeParse({
    totalIllustrativePrincipal: 50000,
    unitCount: 500,
    unitDenomination: 100,
  });
  assert.equal(valid.success, true);

  const mismatch = createTokenSeriesSchema.safeParse({
    totalIllustrativePrincipal: 50000,
    unitCount: 400,
    unitDenomination: 100,
  });
  assert.equal(mismatch.success, false);

  const fractionalUnits = createTokenSeriesSchema.safeParse({
    totalIllustrativePrincipal: 250,
    unitCount: 2.5,
    unitDenomination: 100,
  });
  assert.equal(fractionalUnits.success, false);

  const overTarget = reconcileTokenSeriesValues({
    totalIllustrativePrincipal: 60000,
    unitCount: 600,
    unitDenomination: 100,
    dealTargetAmount: 50000,
  });
  assert.equal(overTarget.valid, false);
});

test("computeSimulatedUnits calculates units safely with zero/invalid guards", () => {
  assert.equal(computeSimulatedUnits(25000, 1000), 25);
  assert.equal(computeSimulatedUnits(1500, 1000), 1.5);
  assert.equal(computeSimulatedUnits(1000, 0), 0);
  assert.equal(computeSimulatedUnits(-100, 100), 0);
});

test("isWholeTokenAmount accepts exact whole-token multiples and rejects fractional amounts", async () => {
  const { isWholeTokenAmount } = await import("../utils/validation.js");
  assert.equal(isWholeTokenAmount(100, 100), true);
  assert.equal(isWholeTokenAmount(500, 100), true);
  assert.equal(isWholeTokenAmount(30.3, 10.1), true);
  assert.equal(isWholeTokenAmount(250, 100), false);
  assert.equal(isWholeTokenAmount(150.5, 100), false);
  assert.equal(isWholeTokenAmount(0, 100), false);
  assert.equal(isWholeTokenAmount(100, 0), false);
});

test("normalizeOrigin and getAllowedOrigins handle quotes, paths, casing, and multiple origins", () => {
  const prevClient = process.env.CLIENT_URL;
  try {
    assert.equal(
      normalizeOrigin(' "https://CrediFi.vercel.app/login/" '),
      "https://credifi.vercel.app"
    );
    assert.equal(normalizeOrigin("https://example.com///"), "https://example.com");
    assert.equal(normalizeOrigin(""), "");

    process.env.CLIENT_URL =
      ' "https://CrediFi.vercel.app/", https://www.credifi.app/dashboard , http://localhost:3000 ';
    assert.deepEqual(getAllowedOrigins(), [
      "https://credifi.vercel.app",
      "https://www.credifi.app",
      "http://localhost:3000",
    ]);
  } finally {
    if (prevClient === undefined) {
      delete process.env.CLIENT_URL;
    } else {
      process.env.CLIENT_URL = prevClient;
    }
  }
});

test("CORS reads CLIENT_URL dynamically, allows preflight, attaches headers on JSON parse errors, and blocks unknown origins", async () => {
  const prevClient = process.env.CLIENT_URL;
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // Update CLIENT_URL after app.js was already imported
    process.env.CLIENT_URL = "https://prod-app.vercel.app/";

    const preflight = await fetch(`${baseUrl}/api/auth/login`, {
      method: "OPTIONS",
      headers: {
        Origin: "https://prod-app.vercel.app",
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "content-type",
      },
    });
    assert.equal(preflight.status, 204);
    assert.equal(
      preflight.headers.get("access-control-allow-origin"),
      "https://prod-app.vercel.app"
    );
    assert.equal(preflight.headers.get("access-control-allow-credentials"), "true");

    // Malformed JSON should return 400 WITH CORS headers
    const badJson = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: {
        Origin: "https://prod-app.vercel.app",
        "Content-Type": "application/json",
      },
      body: "{bad-json",
    });
    assert.equal(badJson.status, 400);
    assert.equal(
      badJson.headers.get("access-control-allow-origin"),
      "https://prod-app.vercel.app"
    );

    // Unknown origin should be rejected with 403 and no allow-origin header
    const blocked = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: "https://evil.example.com" },
    });
    assert.equal(blocked.status, 403);
    assert.equal(blocked.headers.get("access-control-allow-origin"), null);
    const blockedBody = await blocked.json();
    assert.equal(blockedBody.code, "CORS_FORBIDDEN");
  } finally {
    if (prevClient === undefined) {
      delete process.env.CLIENT_URL;
    } else {
      process.env.CLIENT_URL = prevClient;
    }
    await new Promise((resolve) => server.close(resolve));
  }
});
