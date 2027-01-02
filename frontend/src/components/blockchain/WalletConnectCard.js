"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  KeyRound,
  Link2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Unlink,
  Wallet,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useToast } from "@/context/ToastContext";

function shortAddr(addr) {
  if (!addr) return "";
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

export default function WalletConnectCard({ onLinkedChange }) {
  const toast = useToast();
  const exportDialogRef = useRef(null);

  const [wallet, setWallet] = useState(null);
  const [chainStatus, setChainStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [hasProvider, setHasProvider] = useState(true);

  // Password-gated private key export state
  const [exportPassword, setExportPassword] = useState("");
  const [exportBusy, setExportBusy] = useState(false);
  const [exportedKey, setExportedKey] = useState("");
  const [exportError, setExportError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      apiFetch("/blockchain/wallet/me"),
      apiFetch("/blockchain/status"),
    ])
      .then(([wRes, sRes]) => {
        if (!active) return;
        setWallet(wRes.wallet || null);
        setChainStatus(sRes.blockchain || null);
      })
      .catch(() => {
        // ignore initial error
      })
      .finally(() => {
        if (!active) return;
        setHasProvider(typeof window !== "undefined" && Boolean(window.ethereum));
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleProvisionEmbedded() {
    setBusy(true);
    try {
      const res = await apiFetch("/blockchain/wallet/embedded/provision", {
        method: "POST",
      });
      setWallet(res.wallet);
      onLinkedChange?.(res.wallet);
      toast.success(res.message || "Embedded wallet ready.", {
        title: "Embedded wallet created",
      });
    } catch (err) {
      toast.error(err?.message || "Failed to create embedded wallet.");
    } finally {
      setBusy(false);
    }
  }

  async function handleConnectAndVerify() {
    if (typeof window === "undefined" || !window.ethereum) {
      toast.error(
        "MetaMask (or an EVM browser wallet) was not detected. Install MetaMask or keep using your built-in embedded wallet.",
        { title: "Wallet not found" }
      );
      return;
    }

    setBusy(true);
    try {
      const accounts = await window.ethereum.request({
        method: "eth_requestAccounts",
      });
      const address = accounts?.[0];
      if (!address) {
        throw new Error("No wallet account selected.");
      }

      const nonceRes = await apiFetch("/blockchain/wallet/nonce", {
        method: "POST",
      });

      const signature = await window.ethereum.request({
        method: "personal_sign",
        params: [nonceRes.message, address],
      });

      const linkRes = await apiFetch("/blockchain/wallet/link", {
        method: "POST",
        body: JSON.stringify({
          walletAddress: address,
          signature,
        }),
      });

      setWallet(linkRes.wallet);
      onLinkedChange?.(linkRes.wallet);
      toast.success(
        `Upgraded active wallet to MetaMask (${shortAddr(address)}).`,
        { title: "MetaMask linked" }
      );
    } catch (err) {
      toast.error(err?.message || "Wallet verification cancelled or failed.", {
        title: "Link failed",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleUnlink() {
    setBusy(true);
    try {
      const res = await apiFetch("/blockchain/wallet/unlink", { method: "DELETE" });
      setWallet(
        res.wallet || {
          walletAddress: null,
          walletType: "none",
          walletVerified: false,
          kycOnChainStatus: "not_registered",
        }
      );
      onLinkedChange?.(res.wallet || null);
      toast.info(res.message || "External MetaMask unlinked.", {
        title: "Wallet updated",
      });
    } catch (err) {
      toast.error(err?.message || "Failed to unlink wallet");
    } finally {
      setBusy(false);
    }
  }

  function openExportDialog() {
    setExportPassword("");
    setExportedKey("");
    setExportError("");
    exportDialogRef.current?.showModal();
  }

  function closeExportDialog() {
    exportDialogRef.current?.close();
    setExportPassword("");
    setExportedKey("");
    setExportError("");
  }

  async function handleExportSubmit(e) {
    e.preventDefault();
    setExportBusy(true);
    setExportError("");
    try {
      const res = await apiFetch("/blockchain/wallet/embedded/export", {
        method: "POST",
        body: JSON.stringify({ password: exportPassword }),
      });
      setExportedKey(res.privateKey || "");
      setExportPassword("");
    } catch (err) {
      setExportError(err?.message || "Failed to export private key.");
    } finally {
      setExportBusy(false);
    }
  }

  function handleCopy(value, label = "Copied to clipboard.") {
    if (!value || !navigator?.clipboard) return;
    navigator.clipboard.writeText(value);
    toast.success(label);
  }

  const isEmbedded = wallet?.walletType === "embedded";
  const isMetaMask = wallet?.walletType === "metamask";

  const kycBadge = (() => {
    if (wallet?.kycOnChainStatus === "frozen") {
      return {
        label: "Frozen On-Chain",
        className:
          "bg-[var(--accent-negative-bg)] text-[var(--accent-negative-text)]",
        Icon: ShieldAlert,
      };
    }
    if (wallet?.onChainVerified === true || wallet?.kycOnChainStatus === "verified") {
      return {
        label: "KYC Verified On-Chain",
        className:
          "bg-[var(--accent-positive-bg)] text-[var(--accent-positive-text)]",
        Icon: ShieldCheck,
      };
    }
    return {
      label: "Pending On-Chain Allowlist",
      className: "bg-[var(--accent-amber-bg)] text-[var(--accent-amber-text)]",
      Icon: ShieldAlert,
    };
  })();

  const KycIcon = kycBadge.Icon;
  const explorer = chainStatus?.explorerUrl || "";

  return (
    <div className="dash-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--surface-inset)] text-[var(--ink-primary)]">
            <Wallet className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-[var(--ink-primary)]">
                On-Chain Wallet (ERC-3643 Identity)
              </h2>
              {isEmbedded && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-blue-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-blue-text)]">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  Embedded Wallet
                </span>
              )}
              {isMetaMask && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-positive-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-positive-text)]">
                  MetaMask Linked
                </span>
              )}
            </div>
            <p className="mt-0.5 text-sm text-[var(--ink-secondary)]">
              {isEmbedded
                ? "Your personal blockchain wallet was created automatically — no browser extension required. Tokens are minted straight to this address on "
                : "Your active wallet for verified RWA tokens on "}
              <span className="font-medium text-[var(--ink-primary)]">
                {chainStatus?.networkLabel || "Polygon / EVM"}
              </span>
              {chainStatus?.chainId ? ` (Chain ID ${chainStatus.chainId})` : ""}.
            </p>
          </div>
        </div>

        {!loading && !wallet?.walletAddress && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleProvisionEmbedded}
              className="btn-m3-primary px-4 py-2.5 text-sm font-semibold"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              {busy ? "Creating..." : "Create Embedded Wallet"}
            </button>
            {hasProvider ? (
              <button
                type="button"
                disabled={busy}
                onClick={handleConnectAndVerify}
                className="btn-m3-outlined px-4 py-2.5 text-sm font-semibold"
              >
                <Link2 className="h-4 w-4" aria-hidden="true" />
                Connect MetaMask
              </button>
            ) : (
              <a
                href="https://metamask.io/download/"
                target="_blank"
                rel="noreferrer"
                className="btn-m3-outlined px-4 py-2.5 text-sm font-semibold"
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                Install MetaMask →
              </a>
            )}
          </div>
        )}
      </div>

      {!loading && wallet?.walletAddress && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-4">
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 font-mono text-sm font-semibold text-[var(--ink-primary)]">
              <CheckCircle2
                className="h-4 w-4 text-[var(--accent-positive-text)]"
                aria-hidden="true"
              />
              {shortAddr(wallet.walletAddress)}
              <button
                type="button"
                onClick={() => handleCopy(wallet.walletAddress, "Copied wallet address.")}
                aria-label="Copy wallet address"
                className="rounded-md p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              {explorer && (
                <a
                  href={`${explorer}/address/${wallet.walletAddress}`}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="View wallet on block explorer"
                  className="rounded-md p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
            </span>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${kycBadge.className}`}
            >
              <KycIcon className="h-3.5 w-3.5" aria-hidden="true" />
              {kycBadge.label}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {wallet?.hasEmbeddedWallet && (
              <button
                type="button"
                onClick={openExportDialog}
                className="btn-m3-outlined px-3.5 py-1.5 text-xs font-semibold"
              >
                <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                Export Key
              </button>
            )}

            {isEmbedded ? (
              hasProvider ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleConnectAndVerify}
                  className="btn-m3-tonal px-3.5 py-1.5 text-xs font-semibold"
                >
                  <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Upgrade to MetaMask
                </button>
              ) : (
                <a
                  href="https://metamask.io/download/"
                  target="_blank"
                  rel="noreferrer"
                  className="btn-m3-outlined px-3.5 py-1.5 text-xs font-semibold"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  Install MetaMask →
                </a>
              )
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={handleUnlink}
                className="btn-m3-outlined px-3.5 py-1.5 text-xs font-semibold"
              >
                <Unlink className="h-3.5 w-3.5" aria-hidden="true" />
                {wallet?.hasEmbeddedWallet ? "Switch Back to Embedded" : "Unlink"}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Password-gated private key export modal */}
      <dialog
        ref={exportDialogRef}
        aria-labelledby="export-key-title"
        onClose={() => {
          setExportPassword("");
          setExportedKey("");
          setExportError("");
        }}
        className="m-auto w-full max-w-md rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface)] p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3
              id="export-key-title"
              className="text-lg font-bold text-[var(--ink-primary)]"
            >
              Export Embedded Wallet Key
            </h3>
            <p className="mt-1 text-xs text-[var(--ink-secondary)]">
              Re-enter your account password to reveal your AES-256-GCM encrypted private key so you can import it into MetaMask.
            </p>
          </div>
          <button
            type="button"
            onClick={closeExportDialog}
            aria-label="Close export modal"
            className="rounded-full p-1 text-[var(--ink-muted)] hover:bg-[var(--surface-inset)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {!exportedKey ? (
          <form onSubmit={handleExportSubmit} className="mt-4 space-y-3">
            <label
              htmlFor="export-wallet-password"
              className="block text-xs font-medium text-[var(--ink-secondary)]"
            >
              Current Account Password
            </label>
            <input
              id="export-wallet-password"
              type="password"
              required
              value={exportPassword}
              onChange={(e) => setExportPassword(e.target.value)}
              placeholder="Enter password to decrypt key"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)]"
            />
            {exportError && (
              <p role="alert" className="text-xs font-medium text-[var(--accent-negative-text)]">
                {exportError}
              </p>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={closeExportDialog}
                className="btn-m3-outlined px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={exportBusy}
                className="btn-m3-primary px-4 py-2 text-xs font-semibold"
              >
                {exportBusy ? "Verifying..." : "Reveal Private Key"}
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-4 space-y-3">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--accent-amber-bg)] p-3 text-xs text-[var(--accent-amber-text)]">
              <strong>Security Warning:</strong> Never share this private key or paste it into untrusted websites. Anyone with this key controls your wallet.
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-3">
              <p className="text-[11px] font-medium text-[var(--ink-muted)]">Private Key</p>
              <p className="mt-1 break-all font-mono text-xs text-[var(--ink-primary)]">
                {exportedKey}
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => handleCopy(exportedKey, "Copied private key.")}
                className="btn-m3-primary px-4 py-2 text-xs font-semibold"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy Key
              </button>
              <button
                type="button"
                onClick={closeExportDialog}
                className="btn-m3-outlined px-4 py-2 text-xs font-semibold"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
