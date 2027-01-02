import crypto from "crypto";
import bcrypt from "bcryptjs";
import { ethers } from "ethers";
import User from "../models/User.js";
import {
  computeIdentityHash,
  getBlockchainConfig,
  isWalletVerified,
  registerInvestorIdentity,
} from "./blockchainService.js";

const CIPHER_ALGO = "aes-256-gcm";
const IV_BYTES = 12;
const KEY_VERSION = 1;

let warnedDevFallback = false;

/**
 * Derives a 32-byte AES-256 encryption key.
 * In production, WALLET_ENCRYPTION_KEY MUST be explicitly configured (fail closed).
 */
function getEncryptionKey() {
  const raw = (process.env.WALLET_ENCRYPTION_KEY || "").trim();
  if (raw) {
    if (/^[a-fA-F0-9]{64}$/.test(raw)) {
      return Buffer.from(raw, "hex");
    }
    return crypto.createHash("sha256").update(raw).digest();
  }

  if (process.env.NODE_ENV === "production") {
    const err = new Error(
      "WALLET_ENCRYPTION_KEY must be set in production to protect embedded wallet keys."
    );
    err.statusCode = 500;
    err.code = "WALLET_KEY_NOT_CONFIGURED";
    throw err;
  }

  if (!warnedDevFallback) {
    warnedDevFallback = true;
    console.warn(
      "[embeddedWallet] WALLET_ENCRYPTION_KEY not set; using dev-only key derived from JWT_SECRET. Set a dedicated 64-hex-char WALLET_ENCRYPTION_KEY in production."
    );
  }
  const seed = process.env.JWT_SECRET || "accrelith-dev-only-wallet-secret";
  return crypto.createHash("sha256").update(`embedded-wallet:${seed}`).digest();
}

export function encryptSecret(plaintext) {
  if (!plaintext || typeof plaintext !== "string") {
    throw new Error("Secret value is required for encryption");
  }
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(CIPHER_ALGO, key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  return `v${KEY_VERSION}:${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptSecret(payload) {
  if (!payload || typeof payload !== "string") {
    throw new Error("Encrypted payload is missing");
  }
  const parts = payload.split(":");
  if (parts.length !== 4) {
    throw new Error("Malformed encrypted payload");
  }
  const [, ivHex, tagHex, dataHex] = parts;
  const key = getEncryptionKey();
  const decipher = crypto.createDecipheriv(
    CIPHER_ALGO,
    key,
    Buffer.from(ivHex, "hex")
  );
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, "hex")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

export function encryptPrivateKey(privateKey) {
  if (!privateKey || !/^0x[a-fA-F0-9]{64}$/.test(privateKey)) {
    throw new Error("Invalid private key format for encryption");
  }
  return encryptSecret(privateKey);
}

export function decryptPrivateKey(payload) {
  return decryptSecret(payload);
}

/**
 * Ensures an investor has an active EVM wallet (idempotent).
 * Never overwrites an existing MetaMask or embedded wallet.
 */
export async function provisionEmbeddedWalletForUser(userOrId) {
  const userId = typeof userOrId === "object" ? userOrId._id || userOrId.id : userOrId;
  const user = await User.findById(userId).select("+embeddedEncryptedKey");
  if (!user) return null;

  // Already has an active wallet (either MetaMask or embedded)
  if (user.walletAddress) {
    if (!user.walletType || user.walletType === "none") {
      user.walletType =
        user.embeddedWalletAddress === user.walletAddress ? "embedded" : "metamask";
      await user.save();
    }
    return {
      created: false,
      walletAddress: user.walletAddress,
      walletType: user.walletType,
      embeddedWalletAddress: user.embeddedWalletAddress,
      walletVerified: Boolean(user.walletVerified),
      kycOnChainStatus: user.kycOnChainStatus || "not_registered",
    };
  }

  // Restore previously created embedded wallet if somehow unlinked
  if (user.embeddedWalletAddress && user.embeddedEncryptedKey) {
    user.walletAddress = user.embeddedWalletAddress;
    user.walletType = "embedded";
    user.walletVerified = true;
    user.walletLinkedAt = user.walletLinkedAt || new Date();
    await user.save();
    return {
      created: false,
      walletAddress: user.walletAddress,
      walletType: user.walletType,
      embeddedWalletAddress: user.embeddedWalletAddress,
      walletVerified: true,
      kycOnChainStatus: user.kycOnChainStatus || "not_registered",
    };
  }

  // Generate fresh unique EVM wallet & encrypt private key at rest
  const wallet = ethers.Wallet.createRandom();
  const address = wallet.address.toLowerCase();
  const encryptedKey = encryptPrivateKey(wallet.privateKey);
  const now = new Date();

  user.embeddedWalletAddress = address;
  user.embeddedEncryptedKey = encryptedKey;
  user.embeddedKeyVersion = KEY_VERSION;
  user.embeddedCreatedAt = now;
  user.walletAddress = address;
  user.walletType = "embedded";
  user.walletVerified = true;
  user.walletLinkedAt = now;

  await user.save();

  return {
    created: true,
    walletAddress: address,
    walletType: "embedded",
    embeddedWalletAddress: address,
    walletVerified: true,
    kycOnChainStatus: user.kycOnChainStatus || "not_registered",
  };
}

/**
 * Verifies user password and returns the decrypted embedded private key so
 * the user can import their embedded wallet into MetaMask anytime.
 */
export async function exportEmbeddedPrivateKeyForUser(userId, currentPassword) {
  if (!currentPassword || typeof currentPassword !== "string") {
    const err = new Error("Current account password is required to export your wallet key.");
    err.statusCode = 400;
    err.code = "PASSWORD_REQUIRED";
    throw err;
  }

  const user = await User.findById(userId).select("+password +embeddedEncryptedKey");
  if (!user) {
    const err = new Error("User not found");
    err.statusCode = 404;
    err.code = "USER_NOT_FOUND";
    throw err;
  }

  const isMatch = await bcrypt.compare(currentPassword, user.password);
  if (!isMatch) {
    const err = new Error("Incorrect password. Cannot export wallet private key.");
    err.statusCode = 401;
    err.code = "INVALID_PASSWORD";
    throw err;
  }

  if (!user.embeddedEncryptedKey || !user.embeddedWalletAddress) {
    const err = new Error("This account does not have an embedded wallet to export.");
    err.statusCode = 404;
    err.code = "NO_EMBEDDED_WALLET";
    throw err;
  }

  const privateKey = decryptPrivateKey(user.embeddedEncryptedKey);
  return {
    walletAddress: user.embeddedWalletAddress,
    privateKey,
  };
}

/**
 * Idempotently ensures a non-frozen investor wallet is registered in AccrelithIdentityRegistry
 * on-chain. Returns { whitelisted, skipped, txHash, reason }.
 */
export async function ensureInvestorWhitelistedOnChain(userOrId) {
  const cfg = getBlockchainConfig();
  if (!cfg.canWrite) {
    return { whitelisted: false, skipped: true, reason: "blockchain_not_writable" };
  }

  const userId = typeof userOrId === "object" ? userOrId._id || userOrId.id : userOrId;
  const user = await User.findById(userId);
  if (!user || !user.walletAddress) {
    return { whitelisted: false, skipped: true, reason: "no_wallet" };
  }

  if (user.kycOnChainStatus === "frozen") {
    return { whitelisted: false, skipped: true, reason: "wallet_frozen" };
  }

  const alreadyVerified = await isWalletVerified(user.walletAddress);
  if (alreadyVerified) {
    if (user.kycOnChainStatus !== "verified") {
      user.kycOnChainStatus = "verified";
      await user.save();
    }
    return { whitelisted: true, alreadyRegistered: true, walletAddress: user.walletAddress };
  }

  const receipt = await registerInvestorIdentity({
    walletAddress: user.walletAddress,
    countryCode: Number(user.kycCountryCode || 840),
    identityHash: computeIdentityHash(user),
  });

  user.kycOnChainStatus = "verified";
  user.kycRegisteredTxHash = receipt.txHash;
  await user.save();

  return {
    whitelisted: true,
    alreadyRegistered: false,
    walletAddress: user.walletAddress,
    txHash: receipt.txHash,
  };
}

/**
 * Backfills embedded wallets for all existing investor users without an active wallet.
 */
export async function backfillInvestorEmbeddedWallets() {
  const investors = await User.find({
    role: "investor",
    $or: [
      { walletAddress: null },
      { walletAddress: { $exists: false } },
      { walletAddress: "" },
    ],
  })
    .select("_id name email")
    .lean();

  const results = [];
  for (const inv of investors) {
    const res = await provisionEmbeddedWalletForUser(inv._id);
    if (res) {
      results.push({
        userId: inv._id,
        email: inv.email,
        walletAddress: res.walletAddress,
        created: res.created,
      });
    }
  }
  return results;
}
