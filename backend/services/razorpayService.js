import crypto from "crypto";
import Razorpay from "razorpay";

const DEFAULT_USD_TO_INR = Number(process.env.RAZORPAY_USD_TO_INR || 84);

function getConfiguredKeys() {
  const keyId = (process.env.RAZORPAY_KEY_ID || "").trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || "").trim();
  const webhookSecret = (process.env.RAZORPAY_WEBHOOK_SECRET || "").trim();
  return { keyId, keySecret, webhookSecret };
}

export function isRazorpayLiveConfigured() {
  const { keyId, keySecret } = getConfiguredKeys();
  return Boolean(keyId && keySecret);
}

export function isRazorpayXLiveConfigured() {
  const accountNumber = (process.env.RAZORPAYX_ACCOUNT_NUMBER || "").trim();
  return Boolean(isRazorpayLiveConfigured() && accountNumber);
}

export function isSandboxAllowed() {
  if (isRazorpayLiveConfigured()) return false;
  if (process.env.NODE_ENV === "production") {
    return process.env.ALLOW_PAYMENT_SANDBOX === "true";
  }
  return process.env.ALLOW_PAYMENT_SANDBOX !== "false";
}

export function getPaymentProviderMode() {
  if (isRazorpayLiveConfigured()) return "razorpay";
  if (isSandboxAllowed()) return "razorpay_sandbox";
  return "disabled";
}

export function getRazorpayCurrency() {
  const configured = (process.env.RAZORPAY_CURRENCY || "INR").trim().toUpperCase();
  return ["INR", "USD"].includes(configured) ? configured : "INR";
}

export function getUsdToInrRate() {
  const rate = Number(process.env.RAZORPAY_USD_TO_INR || DEFAULT_USD_TO_INR);
  return Number.isFinite(rate) && rate > 0 ? rate : 84;
}

export function getPublicPaymentConfig() {
  const mode = getPaymentProviderMode();
  const { keyId, webhookSecret } = getConfiguredKeys();
  const defaultCurrency = getRazorpayCurrency();
  const usdToInrRate = getUsdToInrRate();

  return {
    provider: mode,
    isLive: mode === "razorpay",
    isSandbox: mode === "razorpay_sandbox",
    enabled: mode !== "disabled",
    keyId: mode === "razorpay" ? keyId : null,
    currency: defaultCurrency,
    supportedCurrencies: ["INR", "USD"],
    usdToInrRate,
    webhookConfigured: Boolean(webhookSecret),
  };
}

function getSandboxSigningSecret() {
  return crypto
    .createHmac("sha256", process.env.JWT_SECRET || "accrelith-sandbox-key")
    .update("razorpay-sandbox-v1")
    .digest("hex");
}

let cachedClient = null;
let cachedKeyFingerprint = "";

function getRazorpayClient() {
  const { keyId, keySecret } = getConfiguredKeys();
  if (!keyId || !keySecret) return null;

  const fingerprint = `${keyId}:${keySecret.slice(0, 6)}`;
  if (!cachedClient || cachedKeyFingerprint !== fingerprint) {
    cachedClient = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });
    cachedKeyFingerprint = fingerprint;
  }
  return cachedClient;
}

export function convertAmountForCheckout(dealAmountUsd, targetCurrency = "INR") {
  const usd = Number(dealAmountUsd);
  const currency = String(targetCurrency || "INR").toUpperCase();
  const rate = currency === "INR" ? getUsdToInrRate() : 1;
  const chargeAmount = Number((usd * rate).toFixed(2));
  const amountSubunits = Math.round(chargeAmount * 100);

  return {
    dealAmount: Number(usd.toFixed(2)),
    dealCurrency: "USD",
    currency,
    exchangeRate: rate,
    amount: chargeAmount,
    amountSubunits,
  };
}

export async function createGatewayOrder({
  amountSubunits,
  currency,
  receipt,
  notes = {},
}) {
  const mode = getPaymentProviderMode();

  if (mode === "disabled") {
    const err = new Error(
      "Razorpay is not configured. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to enable payments."
    );
    err.statusCode = 503;
    err.code = "PAYMENT_GATEWAY_DISABLED";
    throw err;
  }

  if (mode === "razorpay") {
    const client = getRazorpayClient();
    const order = await client.orders.create({
      amount: amountSubunits,
      currency,
      receipt,
      notes,
    });
    return {
      provider: "razorpay",
      orderId: order.id,
      amountSubunits: order.amount,
      currency: order.currency,
      receipt: order.receipt,
      status: order.status,
      keyId: getConfiguredKeys().keyId,
    };
  }

  // Sandbox mode (clearly labeled, never claims to charge real money)
  const suffix = crypto.randomBytes(6).toString("hex");
  const orderId = `order_sbx_${suffix}`;
  return {
    provider: "razorpay_sandbox",
    orderId,
    amountSubunits,
    currency,
    receipt,
    status: "created",
    keyId: null,
  };
}

export function computeOrderSignature(orderId, paymentId, provider = getPaymentProviderMode()) {
  const secret =
    provider === "razorpay"
      ? getConfiguredKeys().keySecret
      : getSandboxSigningSecret();

  if (!secret) {
    return "";
  }

  return crypto
    .createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
}

function safeHexEqual(expected, received) {
  if (typeof expected !== "string" || typeof received !== "string") return false;
  if (!expected || !received || expected.length !== received.length) return false;
  try {
    return crypto.timingSafeEqual(
      Buffer.from(expected, "utf8"),
      Buffer.from(received, "utf8")
    );
  } catch {
    return false;
  }
}

export function verifyPaymentSignature({ orderId, paymentId, signature, provider }) {
  if (!orderId || !paymentId || !signature) return false;
  const expected = computeOrderSignature(orderId, paymentId, provider);
  return safeHexEqual(expected, signature);
}

export function createSandboxPaymentCredentials(orderId) {
  const paymentId = `pay_sbx_${crypto.randomBytes(6).toString("hex")}`;
  const signature = computeOrderSignature(orderId, paymentId, "razorpay_sandbox");
  return { paymentId, signature };
}

export function verifyWebhookSignature(rawBody, signatureHeader) {
  const { webhookSecret } = getConfiguredKeys();
  if (!webhookSecret || !signatureHeader || !rawBody) return false;
  const payload = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody));
  const expected = crypto
    .createHmac("sha256", webhookSecret)
    .update(payload)
    .digest("hex");
  return safeHexEqual(expected, String(signatureHeader));
}

export async function issueGatewayRefund({ paymentId, amountSubunits, provider, notes = {} }) {
  if (provider === "razorpay" && isRazorpayLiveConfigured()) {
    const client = getRazorpayClient();
    const refund = await client.payments.refund(paymentId, {
      amount: amountSubunits,
      notes,
    });
    return {
      refundId: refund.id,
      status: refund.status || "processed",
    };
  }

  return {
    refundId: `rfnd_sbx_${crypto.randomBytes(5).toString("hex")}`,
    status: "processed",
  };
}

/**
 * Initiates a borrower loan disbursement via RazorpayX Payouts API when live
 * keys + RAZORPAYX_ACCOUNT_NUMBER are configured, or via labeled Sandbox mode.
 */
export async function createRazorpayXPayout({
  amountSubunits,
  currency = "INR",
  method = "bank_transfer",
  accountHolderName,
  accountNumber,
  ifscCode,
  upiId,
  referenceId,
  narration = "Accrelith loan",
}) {
  if (isRazorpayXLiveConfigured()) {
    const { keyId, keySecret } = getConfiguredKeys();
    const sourceAccount = (process.env.RAZORPAYX_ACCOUNT_NUMBER || "").trim();
    const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString("base64");

    const fundAccount =
      method === "upi"
        ? {
            account_type: "vpa",
            vpa: { address: upiId },
            contact: { name: accountHolderName, type: "vendor" },
          }
        : {
            account_type: "bank_account",
            bank_account: {
              name: accountHolderName,
              ifsc: ifscCode,
              account_number: accountNumber,
            },
            contact: { name: accountHolderName, type: "vendor" },
          };

    const response = await fetch("https://api.razorpay.com/v1/payouts", {
      method: "POST",
      headers: {
        Authorization: `Basic ${authHeader}`,
        "Content-Type": "application/json",
        "X-Payout-Idempotency": referenceId,
      },
      body: JSON.stringify({
        account_number: sourceAccount,
        amount: amountSubunits,
        currency,
        mode: method === "upi" ? "UPI" : "IMPS",
        purpose: "payout",
        fund_account: fundAccount,
        queue_if_low_balance: true,
        reference_id: referenceId,
        narration: String(narration).slice(0, 30),
      }),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const err = new Error(
        data?.error?.description || "RazorpayX payout request failed"
      );
      err.statusCode = response.status >= 400 ? response.status : 502;
      err.code = "RAZORPAYX_PAYOUT_FAILED";
      throw err;
    }

    return {
      payoutId: data.id,
      status: data.status || "processing",
      provider: "razorpay",
    };
  }

  if (!isSandboxAllowed()) {
    const err = new Error(
      "RazorpayX is not configured. Set RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, and RAZORPAYX_ACCOUNT_NUMBER."
    );
    err.statusCode = 503;
    err.code = "PAYOUT_GATEWAY_DISABLED";
    throw err;
  }

  return {
    payoutId: `pout_sbx_disb_${crypto.randomBytes(6).toString("hex")}`,
    status: "processed",
    provider: "razorpay_sandbox",
  };
}
