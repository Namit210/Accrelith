"use client";

import { useState } from "react";
import {
  Building2,
  CreditCard,
  ShieldCheck,
  Smartphone,
  Wallet,
  XCircle,
} from "lucide-react";
import { ModalDialog } from "@/components/dashboard/DashboardPrimitives";
import AccrelithLogo from "@/components/AccrelithLogo";
import { formatMoneyByCurrency } from "@/lib/razorpay";

const PAYMENT_METHODS = [
  { id: "upi", label: "UPI / QR", hint: "GPay, PhonePe, Paytm", icon: Smartphone },
  { id: "card", label: "Card", hint: "Visa, Mastercard, RuPay", icon: CreditCard },
  { id: "netbanking", label: "Netbanking", hint: "HDFC, ICICI, SBI & more", icon: Building2 },
  { id: "wallet", label: "Wallet", hint: "Amazon Pay, Mobikwik", icon: Wallet },
];

/**
 * Native <dialog> Razorpay Sandbox Checkout modal used automatically when
 * RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET are not configured in backend/.env.
 */
export default function RazorpayCheckoutModal({
  open,
  order,
  busy = false,
  onClose,
  onConfirm,
  onSimulateFailure,
}) {
  const [selectedMethod, setSelectedMethod] = useState("upi");

  if (!order) {
    return (
      <ModalDialog open={false} onClose={onClose} title="Razorpay Sandbox Checkout">
        <div />
      </ModalDialog>
    );
  }

  return (
    <ModalDialog
      open={open}
      onClose={busy ? () => {} : onClose}
      title="Razorpay Checkout"
      subtitle="Test Sandbox Mode — no real funds are charged"
      maxWidthClass="max-w-md"
    >
      <div className="space-y-5">
        {/* Order Summary Header */}
        <div className="overflow-hidden rounded-2xl bg-[linear-gradient(135deg,_#141416_0%,_#2a1e5c_55%,_#5e3bee_100%)] p-5 text-white shadow-[0_12px_28px_-10px_rgba(20,20,22,0.45)]">
          <div className="flex items-center justify-between gap-3">
            <AccrelithLogo variant="lockup" tone="dark" size="sm" />
            <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
              Sandbox
            </span>
          </div>

          <div className="mt-4">
            <p className="text-xs text-white/75">{order.description}</p>
            <p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums">
              {formatMoneyByCurrency(order.amount, order.currency)}
            </p>
            {order.currency !== "USD" && (
              <p className="mt-0.5 text-xs text-white/75">
                Settlement equivalent: ${Number(order.dealAmount || 0).toLocaleString()} USD
                {" "}(1 USD = ₹{order.exchangeRate})
              </p>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-3 font-mono text-[11px] text-white/80">
            <span>{order.orderId}</span>
            <span>{order.receipt}</span>
          </div>
        </div>

        {/* Sandbox Notice */}
        <div className="flex items-start gap-2.5 rounded-xl border border-[#f3dfa9] bg-[#fef7e0] px-3.5 py-2.5 text-xs text-[#7a4500]">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#f59e0b]" aria-hidden="true" />
          <p className="leading-relaxed">
            This sandbox verifies a real HMAC-SHA256 signature on your Express server.
            Add live Razorpay API keys in <code className="font-mono">backend/.env</code> to
            switch seamlessly to Razorpay&apos;s live popup.
          </p>
        </div>

        {/* Payment Method Picker */}
        <fieldset className="space-y-2">
          <legend className="text-xs font-semibold uppercase tracking-wider text-[#757882]">
            Select Payment Method
          </legend>
          <div className="grid grid-cols-2 gap-2.5">
            {PAYMENT_METHODS.map((method) => {
              const Icon = method.icon;
              const active = selectedMethod === method.id;
              return (
                <button
                  key={method.id}
                  type="button"
                  disabled={busy}
                  aria-pressed={active}
                  onClick={() => setSelectedMethod(method.id)}
                  className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition ${
                    active
                      ? "border-[#5e3bee] bg-[#f2ecff] shadow-[0_2px_8px_-2px_rgba(109,74,255,0.2)]"
                      : "border-[#ececf1] bg-white hover:border-[#cfc0ff]"
                  }`}
                >
                  <Icon
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      active ? "text-[#5e3bee]" : "text-[#757882]"
                    }`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#141416]">{method.label}</p>
                    <p className="truncate text-[10.5px] text-[#757882]">{method.hint}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* Actions */}
        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={() => onConfirm(selectedMethod)}
            className="btn-m3-razorpay w-full py-3 text-sm font-semibold"
          >
            {busy
              ? "Verifying HMAC signature..."
              : `Pay ${formatMoneyByCurrency(order.amount, order.currency)} (Sandbox)`}
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => onSimulateFailure("Simulated gateway decline in sandbox")}
              className="btn-m3-outlined py-2 text-xs text-[#b91c1c] hover:border-[#f5c6c3] hover:bg-[#fef2f2] hover:text-[#b91c1c]"
            >
              <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
              Simulate Decline
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className="btn-m3-outlined py-2 text-xs"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </ModalDialog>
  );
}
