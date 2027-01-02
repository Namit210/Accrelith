"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Blocks,
  CheckCircle2,
  Copy,
  ExternalLink,
  Fingerprint,
  Lock,
  RefreshCw,
  SearchCheck,
  ShieldAlert,
  ShieldCheck,
  Unlock,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useToast } from "@/context/ToastContext";

function shortHash(value, head = 8, tail = 6) {
  if (!value) return "—";
  if (value.length <= head + tail + 3) return value;
  return `${value.slice(0, head)}...${value.slice(-tail)}`;
}

export default function AdminBlockchainPanel({ deals = [] }) {
  const toast = useToast();
  const [status, setStatus] = useState(null);
  const [identities, setIdentities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState("");

  // Manual wallet allowlist form
  const [manualWallet, setManualWallet] = useState("");
  const [manualCountry, setManualCountry] = useState("840");

  // Audit anchor form
  const [anchorForm, setAnchorForm] = useState({
    dealId: "",
    label: "",
    eventType: "AUDIT_RECORD",
    payload: "",
    note: "",
  });
  const [lastAnchor, setLastAnchor] = useState(null);

  // Hash verifier
  const [verifyInput, setVerifyInput] = useState("");
  const [verifyResult, setVerifyResult] = useState(null);

  const [reloadNonce, setReloadNonce] = useState(0);

  const loadAll = useCallback(() => {
    setReloadNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiFetch("/blockchain/status"),
      apiFetch("/admin/blockchain/identities"),
    ])
      .then(([statusRes, idRes]) => {
        if (!active) return;
        setStatus(statusRes.blockchain || null);
        setIdentities(idRes.identities || []);
      })
      .catch((err) => {
        if (!active) return;
        toast.error(err?.message || "Failed to load blockchain status");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadNonce, toast]);

  function copyText(text, label = "Copied") {
    if (!text || !navigator?.clipboard) return;
    navigator.clipboard.writeText(text);
    toast.success(`${label}: ${shortHash(text)}`);
  }

  async function handleBackfillEmbedded() {
    setBusyKey("backfill");
    try {
      const res = await apiFetch("/admin/blockchain/identities/backfill-embedded", {
        method: "POST",
      });
      toast.success(res.message || "Embedded wallets provisioned.");
      await loadAll();
    } catch (err) {
      toast.error(err?.message || "Failed to provision embedded wallets");
    } finally {
      setBusyKey("");
    }
  }

  async function handleRegisterIdentity({ userId, walletAddress, countryCode = 840 }) {
    const key = `reg:${userId || walletAddress}`;
    setBusyKey(key);
    try {
      const res = await apiFetch("/admin/blockchain/identity/register", {
        method: "POST",
        body: JSON.stringify({ userId, walletAddress, countryCode: Number(countryCode) }),
      });
      toast.success(res.message || "Wallet verified on-chain.");
      setManualWallet("");
      await loadAll();
    } catch (err) {
      toast.error(err?.message || "On-chain KYC registration failed", {
        title: "Registration error",
      });
    } finally {
      setBusyKey("");
    }
  }

  async function handleFreezeToggle(user, frozen) {
    setBusyKey(`frz:${user._id}`);
    try {
      const res = await apiFetch("/admin/blockchain/identity/freeze", {
        method: "POST",
        body: JSON.stringify({
          userId: user._id,
          walletAddress: user.walletAddress,
          frozen,
        }),
      });
      toast.success(res.message || "Wallet freeze status updated.");
      await loadAll();
    } catch (err) {
      toast.error(err?.message || "Failed to update freeze status");
    } finally {
      setBusyKey("");
    }
  }

  async function handleRemoveIdentity(user) {
    setBusyKey(`rem:${user._id}`);
    try {
      const res = await apiFetch("/admin/blockchain/identity/remove", {
        method: "POST",
        body: JSON.stringify({
          userId: user._id,
          walletAddress: user.walletAddress,
        }),
      });
      toast.info(res.message || "Removed from on-chain allowlist.");
      await loadAll();
    } catch (err) {
      toast.error(err?.message || "Failed to remove identity");
    } finally {
      setBusyKey("");
    }
  }

  async function handleAnchorSubmit(e) {
    e.preventDefault();
    setBusyKey("anchor");
    try {
      const res = await apiFetch("/admin/blockchain/anchor", {
        method: "POST",
        body: JSON.stringify(anchorForm),
      });
      setLastAnchor(res.anchor);
      setVerifyInput(res.anchor.contentHash);
      toast.success(res.message || "Hash anchored on-chain.");
      setAnchorForm({
        dealId: anchorForm.dealId,
        label: "",
        eventType: "AUDIT_RECORD",
        payload: "",
        note: "",
      });
      await loadAll();
    } catch (err) {
      toast.error(err?.message || "Failed to anchor audit record on-chain");
    } finally {
      setBusyKey("");
    }
  }

  async function handleVerifyHash(e) {
    e.preventDefault();
    if (!verifyInput.trim()) return;
    setBusyKey("verify");
    try {
      const res = await apiFetch(
        `/blockchain/verify-anchor/${encodeURIComponent(verifyInput.trim())}`
      );
      setVerifyResult(res.verification);
    } catch (err) {
      toast.error(err?.message || "Verification failed");
    } finally {
      setBusyKey("");
    }
  }

  const explorer = status?.explorerUrl || "";
  const contractRows = [
    {
      label: "Identity Registry (KYC Allowlist)",
      address: status?.contracts?.identityRegistry,
    },
    {
      label: "RWA Token Series Factory",
      address: status?.contracts?.tokenFactory,
    },
    {
      label: "Audit Anchor Registry",
      address: status?.contracts?.auditAnchor,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Network & Deployment Status */}
      <section className="dash-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--nav-active-bg)] text-[var(--nav-active-ink)]">
              <Blocks className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold text-[var(--ink-primary)]">
                  Blockchain Network &amp; ERC-3643 Contracts
                </h2>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                    status?.rpcConnected && status?.canWrite
                      ? "bg-[var(--accent-positive-bg)] text-[var(--accent-positive-text)]"
                      : status?.rpcConnected
                        ? "bg-[var(--accent-amber-bg)] text-[var(--accent-amber-text)]"
                        : "bg-[var(--accent-negative-bg)] text-[var(--accent-negative-text)]"
                  }`}
                >
                  {status?.rpcConnected && status?.canWrite
                    ? "Connected · Read/Write"
                    : status?.rpcConnected
                      ? "Connected · Read-Only"
                      : "Not Connected"}
                </span>
              </div>
              <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                {loading ? "Checking blockchain connection..." : status?.message}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={loadAll}
            className="btn-m3-outlined px-4 py-2 text-sm font-semibold"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            Refresh
          </button>
        </div>

        {/* Summary Stats */}
        <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-4">
            <p className="text-xs font-medium text-[var(--ink-muted)]">Network / Chain ID</p>
            <p className="mt-1 text-lg font-bold text-[var(--ink-primary)]">
              {status?.networkLabel || "—"}
            </p>
            <p className="text-xs text-[var(--ink-muted)]">
              Chain ID {status?.chainId ?? "—"}
              {status?.blockNumber != null ? ` · Block #${status.blockNumber}` : ""}
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-4">
            <p className="text-xs font-medium text-[var(--ink-muted)]">Deployed Token Series</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--ink-primary)]">
              {status?.deployedSeriesCount ?? 0}
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-4">
            <p className="text-xs font-medium text-[var(--ink-muted)]">Verified Wallets</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--ink-primary)]">
              {status?.registeredWalletCount ?? 0}
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-4">
            <p className="text-xs font-medium text-[var(--ink-muted)]">Anchored Audit Hashes</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--ink-primary)]">
              {status?.totalAnchors ?? 0}
            </p>
          </div>
        </div>

        {/* Core Contract Addresses */}
        <div className="mt-5 grid gap-3 md:grid-cols-3">
          {contractRows.map((c) => (
            <div
              key={c.label}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-4"
            >
              <p className="text-xs font-medium text-[var(--ink-muted)]">{c.label}</p>
              {c.address ? (
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <span className="truncate font-mono text-sm font-semibold text-[var(--ink-primary)]">
                    {shortHash(c.address, 8, 6)}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => copyText(c.address, c.label)}
                      className="rounded-md p-1.5 text-[var(--ink-muted)] hover:bg-[var(--surface-inset)] hover:text-[var(--ink-primary)]"
                      aria-label={`Copy ${c.label}`}
                    >
                      <Copy className="h-4 w-4" aria-hidden="true" />
                    </button>
                    {explorer && (
                      <a
                        href={`${explorer}/address/${c.address}`}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-md p-1.5 text-[var(--ink-muted)] hover:bg-[var(--surface-inset)] hover:text-[var(--ink-primary)]"
                        aria-label={`Open ${c.label} on explorer`}
                      >
                        <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </div>
              ) : (
                <p className="mt-1.5 text-sm text-[var(--ink-muted)]">Not deployed yet</p>
              )}
            </div>
          ))}
        </div>

        {status?.deployerAddress && (
          <p className="mt-4 text-sm text-[var(--ink-secondary)]">
            Admin Relayer Wallet:{" "}
            <span className="font-mono font-semibold text-[var(--ink-primary)]">
              {shortHash(status.deployerAddress, 8, 6)}
            </span>{" "}
            · Balance:{" "}
            <span className="font-semibold tabular-nums text-[var(--ink-primary)]">
              {Number(status.deployerBalance || 0).toFixed(4)}
            </span>{" "}
            native token
          </p>
        )}

        {!status?.canWrite && (
          <div className="mt-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--accent-amber-bg)] p-4 text-sm text-[var(--accent-amber-text)]">
            <p className="font-semibold">Quick Setup to Enable Live On-Chain Writes</p>
            <p className="mt-1">
              1. Local dev: run <code className="rounded bg-black/10 px-1.5 py-0.5">cd contracts && npx hardhat node</code>, then in a second terminal run{" "}
              <code className="rounded bg-black/10 px-1.5 py-0.5">npm run deploy:local</code>.<br />
              2. Testnet (Polygon Amoy / Base Sepolia): set{" "}
              <code className="rounded bg-black/10 px-1.5 py-0.5">BLOCKCHAIN_DEPLOYER_PRIVATE_KEY</code> and run{" "}
              <code className="rounded bg-black/10 px-1.5 py-0.5">npm run deploy:amoy</code>, then copy the printed contract addresses into <code className="rounded bg-black/10 px-1.5 py-0.5">backend/.env</code>.
            </p>
          </div>
        )}
      </section>

      {/* On-Chain Identity / KYC Registry */}
      <section className="dash-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
          <div className="flex items-start gap-3">
            <Fingerprint className="mt-0.5 h-5 w-5 text-[#5e3bee]" aria-hidden="true" />
            <div>
              <h2 className="text-lg font-bold text-[var(--ink-primary)]">
                On-Chain KYC / Identity Registry
              </h2>
              <p className="mt-0.5 text-sm text-[var(--ink-secondary)]">
                Every investor gets an encrypted embedded wallet automatically (or can link MetaMask). Only verified, unfrozen wallets registered in <code className="font-mono text-xs">AccrelithIdentityRegistry</code> can receive or transfer ERC-3643 tokens.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={Boolean(busyKey)}
            onClick={handleBackfillEmbedded}
            className="btn-m3-tonal shrink-0 px-4 py-2 text-xs font-semibold"
          >
            {busyKey === "backfill" ? "Provisioning..." : "Create Missing Embedded Wallets"}
          </button>
        </div>

        {/* Manual Whitelist Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleRegisterIdentity({
              walletAddress: manualWallet.trim(),
              countryCode: Number(manualCountry),
            });
          }}
          className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-4"
        >
          <input
            type="text"
            required
            value={manualWallet}
            onChange={(e) => setManualWallet(e.target.value)}
            placeholder="0x... wallet address to verify on-chain"
            className="min-w-[260px] flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] px-3.5 py-2.5 font-mono text-sm text-[var(--ink-primary)]"
          />
          <select
            value={manualCountry}
            onChange={(e) => setManualCountry(e.target.value)}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)]"
          >
            <option value="840">USA (840)</option>
            <option value="356">India (356)</option>
            <option value="826">UK (826)</option>
            <option value="702">Singapore (702)</option>
            <option value="784">UAE (784)</option>
          </select>
          <button
            type="submit"
            disabled={Boolean(busyKey)}
            className="btn-m3-primary px-5 py-2.5 text-sm font-semibold"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Verify Wallet On-Chain
          </button>
        </form>

        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {identities.map((u) => {
            const hasWallet = Boolean(u.walletAddress);
            const isVerified = u.kycOnChainStatus === "verified";
            const isFrozen = u.kycOnChainStatus === "frozen";
            return (
              <article
                key={u._id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-base font-bold text-[var(--ink-primary)]">
                        {u.name}
                      </p>
                      {hasWallet && (
                        <span className="rounded-full bg-[var(--surface-inset)] px-2 py-0.5 text-[11px] font-semibold capitalize text-[var(--ink-secondary)]">
                          {u.walletType === "embedded" ? "Embedded" : "MetaMask"}
                        </span>
                      )}
                    </div>
                    <p className="truncate text-sm text-[var(--ink-secondary)]">{u.email}</p>
                    <p className="mt-1 font-mono text-xs text-[var(--ink-muted)]">
                      {hasWallet ? u.walletAddress : "No wallet provisioned yet"}
                    </p>
                  </div>

                  <span
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                      isFrozen
                        ? "bg-[var(--accent-negative-bg)] text-[var(--accent-negative-text)]"
                        : isVerified
                          ? "bg-[var(--accent-positive-bg)] text-[var(--accent-positive-text)]"
                          : "bg-[var(--surface-inset)] text-[var(--ink-muted)]"
                    }`}
                  >
                    {isFrozen ? "Frozen" : isVerified ? "Verified" : "Not Registered"}
                  </span>
                </div>

                {hasWallet && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-3">
                    {!isVerified && !isFrozen && (
                      <button
                        type="button"
                        disabled={Boolean(busyKey)}
                        onClick={() =>
                          handleRegisterIdentity({
                            userId: u._id,
                            walletAddress: u.walletAddress,
                            countryCode: u.kycCountryCode || 840,
                          })
                        }
                        className="btn-m3-primary px-3.5 py-1.5 text-xs font-semibold"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        Verify KYC
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={Boolean(busyKey)}
                      onClick={() => handleFreezeToggle(u, !isFrozen)}
                      className="btn-m3-outlined px-3.5 py-1.5 text-xs font-semibold"
                    >
                      {isFrozen ? (
                        <>
                          <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                          Unfreeze
                        </>
                      ) : (
                        <>
                          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                          Freeze
                        </>
                      )}
                    </button>

                    {(isVerified || isFrozen) && (
                      <button
                        type="button"
                        disabled={Boolean(busyKey)}
                        onClick={() => handleRemoveIdentity(u)}
                        className="btn-m3-outlined px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-negative-text)]"
                      >
                        <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                        Revoke
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* Audit Hash Anchoring & Public Verifier */}
      <div className="grid gap-5 lg:grid-cols-2">
        <form onSubmit={handleAnchorSubmit} className="dash-card space-y-4 p-6">
          <div>
            <h2 className="text-lg font-bold text-[var(--ink-primary)]">
              Anchor Audit Record On-Chain
            </h2>
            <p className="mt-0.5 text-sm text-[var(--ink-secondary)]">
              Store an immutable SHA-256 hash in <code className="font-mono text-xs">AccrelithAuditAnchor</code>.
            </p>
          </div>

          <select
            value={anchorForm.dealId}
            onChange={(e) => setAnchorForm((p) => ({ ...p, dealId: e.target.value }))}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)]"
          >
            <option value="">Global / No specific deal</option>
            {deals.map((d) => (
              <option key={d._id} value={d._id}>
                {d.dealCode} — {d.title}
              </option>
            ))}
          </select>

          <input
            type="text"
            required
            placeholder="Record label (e.g. Q4 Servicing Report PDF) *"
            value={anchorForm.label}
            onChange={(e) => setAnchorForm((p) => ({ ...p, label: e.target.value }))}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)]"
          />

          <textarea
            rows={2}
            required
            placeholder="Document text, report JSON, or SHA-256 hash to anchor *"
            value={anchorForm.payload}
            onChange={(e) => setAnchorForm((p) => ({ ...p, payload: e.target.value }))}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-3.5 py-2.5 font-mono text-sm text-[var(--ink-primary)]"
          />

          <button
            type="submit"
            disabled={busyKey === "anchor"}
            className="btn-m3-primary w-full justify-center py-2.5 text-sm font-semibold"
          >
            {busyKey === "anchor" ? "Anchoring..." : "Anchor Hash On-Chain"}
          </button>

          {lastAnchor && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--accent-positive-bg)] p-3.5 text-xs text-[var(--accent-positive-text)]">
              <p className="font-semibold">Anchored in block #{lastAnchor.blockNumber}</p>
              <p className="mt-1 break-all font-mono">Hash: {lastAnchor.contentHash}</p>
              <p className="mt-0.5 break-all font-mono">Tx: {lastAnchor.txHash}</p>
            </div>
          )}
        </form>

        <form onSubmit={handleVerifyHash} className="dash-card space-y-4 p-6">
          <div>
            <h2 className="text-lg font-bold text-[var(--ink-primary)]">
              Verify On-Chain Hash
            </h2>
            <p className="mt-0.5 text-sm text-[var(--ink-secondary)]">
              Check if a SHA-256 hash or raw document text was genuinely anchored on-chain.
            </p>
          </div>

          <textarea
            rows={3}
            required
            placeholder="Paste 0x... content hash or original document text"
            value={verifyInput}
            onChange={(e) => setVerifyInput(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-3.5 py-2.5 font-mono text-sm text-[var(--ink-primary)]"
          />

          <button
            type="submit"
            disabled={busyKey === "verify"}
            className="btn-m3-tonal w-full justify-center py-2.5 text-sm font-semibold"
          >
            <SearchCheck className="h-4 w-4" aria-hidden="true" />
            {busyKey === "verify" ? "Verifying..." : "Verify Against Smart Contract"}
          </button>

          {verifyResult && (
            <div
              className={`rounded-xl border border-[var(--border-subtle)] p-4 text-sm ${
                verifyResult.exists
                  ? "bg-[var(--accent-positive-bg)] text-[var(--accent-positive-text)]"
                  : "bg-[var(--accent-negative-bg)] text-[var(--accent-negative-text)]"
              }`}
            >
              {verifyResult.exists ? (
                <div className="space-y-1">
                  <p className="flex items-center gap-1.5 font-bold">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    Verified On-Chain
                  </p>
                  <p>Deal: {verifyResult.dealCode}</p>
                  <p>Ref: {verifyResult.metadataRef}</p>
                  <p>Anchored: {new Date(verifyResult.anchoredAt).toLocaleString()}</p>
                  <p className="break-all font-mono text-xs">By: {verifyResult.submitter}</p>
                </div>
              ) : (
                <p className="font-semibold">
                  Not found on-chain. This hash has not been anchored.
                </p>
              )}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
