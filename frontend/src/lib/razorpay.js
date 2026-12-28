"use client";

let razorpayScriptPromise = null;

export function loadRazorpayCheckoutScript() {
  if (typeof window === "undefined") {
    return Promise.resolve(false);
  }
  if (window.Razorpay) {
    return Promise.resolve(true);
  }
  if (razorpayScriptPromise) {
    return razorpayScriptPromise;
  }

  razorpayScriptPromise = new Promise((resolve) => {
    const existing = document.querySelector(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(true));
      existing.addEventListener("error", () => resolve(false));
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => {
      razorpayScriptPromise = null;
      resolve(false);
    };
    document.body.appendChild(script);
  });

  return razorpayScriptPromise;
}

export async function openLiveRazorpayCheckout({
  order,
  onSuccess,
  onDismiss,
  onFailure,
}) {
  const loaded = await loadRazorpayCheckoutScript();
  if (!loaded || !window.Razorpay) {
    throw new Error("Could not load Razorpay Checkout SDK. Check your connection.");
  }

  const options = {
    key: order.keyId,
    amount: order.amountSubunits,
    currency: order.currency,
    name: "Accrelith",
    description: order.description || "Accrelith Transaction",
    order_id: order.orderId,
    prefill: {
      name: order.prefill?.name || "",
      email: order.prefill?.email || "",
      contact: order.prefill?.contact || "",
    },
    notes: {
      dealCode: order.deal?.dealCode || "",
      receipt: order.receipt || "",
    },
    theme: {
      color: "#5E3BEE",
    },
    modal: {
      ondismiss: () => {
        if (onDismiss) onDismiss();
      },
    },
    handler: (response) => {
      if (onSuccess) onSuccess(response);
    },
  };

  const rzp = new window.Razorpay(options);
  rzp.on("payment.failed", (resp) => {
    if (onFailure) {
      onFailure(resp?.error?.description || "Payment failed at Razorpay gateway");
    }
  });
  rzp.open();
}

export function formatMoneyByCurrency(amount, currency = "INR") {
  const num = Number(amount);
  const code = String(currency || "INR").toUpperCase();
  if (!Number.isFinite(num)) {
    return code === "INR" ? "₹0" : "$0";
  }
  return new Intl.NumberFormat(code === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency: code,
    maximumFractionDigits: num % 1 === 0 ? 0 : 2,
  }).format(num);
}

export function downloadTransactionReceipt(tx) {
  if (!tx || typeof window === "undefined") return;
  const payload = {
    platform: "Accrelith",
    receipt: tx.receipt,
    status: tx.status,
    type: tx.type,
    provider: tx.provider,
    dealCode: tx.deal?.dealCode || tx.metadata?.dealCode || null,
    dealTitle: tx.deal?.title || tx.metadata?.dealTitle || null,
    chargedAmount: tx.amount,
    chargedCurrency: tx.currency,
    settlementAmountUsd: tx.dealAmount,
    exchangeRate: tx.exchangeRate,
    razorpayOrderId: tx.razorpayOrderId,
    razorpayPaymentId: tx.razorpayPaymentId,
    razorpayRefundId: tx.razorpayRefundId || null,
    method: tx.method || null,
    createdAt: tx.createdAt,
    capturedAt: tx.capturedAt || null,
    refundedAt: tx.refundedAt || null,
    note: tx.note || "",
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${tx.receipt || "accrelith-receipt"}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
