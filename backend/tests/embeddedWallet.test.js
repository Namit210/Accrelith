import test, { after, before, describe } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import crypto from "node:crypto";
import dotenv from "dotenv";
import mongoose from "mongoose";
import { ethers } from "ethers";

import app from "../app.js";
import User from "../models/User.js";
import { resetAllRateLimiters } from "../middleware/rateLimit.js";
import {
  decryptPrivateKey,
  encryptPrivateKey,
} from "../services/embeddedWalletService.js";

dotenv.config();

describe("Embedded Wallet Service & API", () => {
  let server;
  let baseUrl;
  let investorCookie;
  let investorAddress;
  let adminCookie;
  let legacyInvestorId;
  const prevEncKey = process.env.WALLET_ENCRYPTION_KEY;
  const prevNodeEnv = process.env.NODE_ENV;
  const prevChainEnabled = process.env.BLOCKCHAIN_ENABLED;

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
    process.env.NODE_ENV = "test";
    process.env.BLOCKCHAIN_ENABLED = "false";
    await mongoose.connect(process.env.MONGODB_URI, { dbName: "CrediFi_test" });
    await User.deleteMany({});
    resetAllRateLimiters();

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await User.deleteMany({});
    await mongoose.connection.close();
    if (prevEncKey === undefined) delete process.env.WALLET_ENCRYPTION_KEY;
    else process.env.WALLET_ENCRYPTION_KEY = prevEncKey;
    if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevNodeEnv;
    if (prevChainEnabled === undefined) delete process.env.BLOCKCHAIN_ENABLED;
    else process.env.BLOCKCHAIN_ENABLED = prevChainEnabled;
  });

  test("AES-256-GCM encryption roundtrips safely and detects tampering", () => {
    const wallet = ethers.Wallet.createRandom();
    const encrypted = encryptPrivateKey(wallet.privateKey);
    assert.ok(encrypted.startsWith("v1:"));
    assert.equal(encrypted.includes(wallet.privateKey), false);
    assert.equal(decryptPrivateKey(encrypted), wallet.privateKey);

    // Tamper last character
    const tampered =
      encrypted.slice(0, -1) + (encrypted.endsWith("0") ? "1" : "0");
    assert.throws(() => decryptPrivateKey(tampered));
  });

  test("fails closed in production when WALLET_ENCRYPTION_KEY is missing", () => {
    const savedKey = process.env.WALLET_ENCRYPTION_KEY;
    const savedEnv = process.env.NODE_ENV;
    try {
      delete process.env.WALLET_ENCRYPTION_KEY;
      process.env.NODE_ENV = "production";
      const wallet = ethers.Wallet.createRandom();
      assert.throws(() => encryptPrivateKey(wallet.privateKey), /WALLET_ENCRYPTION_KEY/);
    } finally {
      process.env.WALLET_ENCRYPTION_KEY = savedKey;
      process.env.NODE_ENV = savedEnv;
    }
  });

  test("auto-provisions unique embedded wallet on investor signup without leaking encrypted key", async () => {
    const res = await request("/api/auth/register", {
      method: "POST",
      body: {
        name: "Embedded Investor",
        email: "emb.investor@test.local",
        password: "StrongPassword123!",
        role: "investor",
      },
    });
    assert.equal(res.status, 201);
    assert.equal(res.body.user.walletType, "embedded");
    assert.ok(ethers.isAddress(res.body.user.walletAddress));
    assert.equal(res.body.user.embeddedEncryptedKey, undefined);
    investorCookie = res.setCookie.split(";")[0];
    investorAddress = res.body.user.walletAddress;

    // Double-check DB stores ciphertext, not plaintext
    const rawUser = await User.findById(res.body.user.id).select("+embeddedEncryptedKey").lean();
    assert.ok(rawUser.embeddedEncryptedKey.startsWith("v1:"));
  });

  test("password-gated key export rejects wrong password and returns matching private key", async () => {
    const missing = await request("/api/blockchain/wallet/embedded/export", {
      method: "POST",
      cookie: investorCookie,
      body: {},
    });
    assert.equal(missing.status, 400);

    const wrong = await request("/api/blockchain/wallet/embedded/export", {
      method: "POST",
      cookie: investorCookie,
      body: { password: "WrongPassword999!" },
    });
    assert.equal(wrong.status, 401);

    const ok = await request("/api/blockchain/wallet/embedded/export", {
      method: "POST",
      cookie: investorCookie,
      body: { password: "StrongPassword123!" },
    });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.walletAddress, investorAddress);
    const reconstructed = new ethers.Wallet(ok.body.privateKey);
    assert.equal(reconstructed.address.toLowerCase(), investorAddress);
  });

  test("upgrading to MetaMask and unlinking restores embedded wallet", async () => {
    const extWallet = ethers.Wallet.createRandom();
    const nonceRes = await request("/api/blockchain/wallet/nonce", {
      method: "POST",
      cookie: investorCookie,
    });
    assert.equal(nonceRes.status, 200);
    const signature = await extWallet.signMessage(nonceRes.body.message);

    const linkRes = await request("/api/blockchain/wallet/link", {
      method: "POST",
      cookie: investorCookie,
      body: { walletAddress: extWallet.address, signature },
    });
    assert.equal(linkRes.status, 200);
    assert.equal(linkRes.body.wallet.walletType, "metamask");
    assert.equal(linkRes.body.wallet.walletAddress, extWallet.address.toLowerCase());
    assert.equal(linkRes.body.wallet.embeddedWalletAddress, investorAddress);

    const unlinkRes = await request("/api/blockchain/wallet/unlink", {
      method: "DELETE",
      cookie: investorCookie,
    });
    assert.equal(unlinkRes.status, 200);
    assert.equal(unlinkRes.body.wallet.walletType, "embedded");
    assert.equal(unlinkRes.body.wallet.walletAddress, investorAddress);
  });

  test("admin can backfill embedded wallets for legacy investors", async () => {
    const legacy = await User.create({
      name: "Legacy Investor",
      email: "legacy.inv@test.local",
      password: "hashed-password-placeholder",
      role: "investor",
      walletAddress: null,
    });
    legacyInvestorId = legacy._id;

    const admin = await User.create({
      name: "Admin Backfill",
      email: "admin.emb@test.local",
      password: await (await import("bcryptjs")).default.hash("AdminPass123!", 10),
      role: "admin",
    });
    assert.ok(admin._id);
    const loginRes = await request("/api/auth/login", {
      method: "POST",
      body: { email: "admin.emb@test.local", password: "AdminPass123!" },
    });
    adminCookie = loginRes.setCookie.split(";")[0];

    const bfRes = await request("/api/admin/blockchain/identities/backfill-embedded", {
      method: "POST",
      cookie: adminCookie,
    });
    assert.equal(bfRes.status, 200);
    assert.equal(bfRes.body.count, 1);

    const updated = await User.findById(legacyInvestorId).lean();
    assert.equal(updated.walletType, "embedded");
    assert.ok(ethers.isAddress(updated.walletAddress));
  });
});
