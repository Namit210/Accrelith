"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Percent,
  RefreshCw,
  Send,
  Sparkles,
  Zap,
} from "lucide-react";
import {
  EmptyState,
  KpiStrip,
  StatusPill,
} from "@/components/dashboard/DashboardPrimitives";
import { apiFetch } from "@/lib/api";
import { useToast } from "@/context/ToastContext";
import { formatMoneyByCurrency } from "@/lib/razorpay";
import {
  formatCurrency,
  formatCurrencyExact,
  formatDate,
} from "@/lib/formatters";

export default function AdminDistributionPanel({ onDistributed, onOpenLedger }) {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  const [selectedDealId, setSelectedDealId] = useState(null);
  const [selectedInstallmentIds, setSelectedInstallmentIds] = useState([]);
  const [feePercentInput, setFeePercentInput] = useState("");
  const [currency, setCurrency] = useState("INR");
  const [note, setNote] = useState("");

  const [preview, setPreview] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [lastBatch, setLastBatch] = useState(null);

  function applyLoanSelection(loan) {
    if (!loan) {
      setSelectedDealId(null);
      setSelectedInstallmentIds([]);
      setPreview(null);
      return;
    }
    setSelectedDealId(loan.dealId);
    const readyIds = loan.installments
      .filter((i) => i.undistributedAmount > 0.009)
      .map((i) => String(i._id));
    setSelectedInstallmentIds(readyIds);
    setFeePercentInput(String(loan.servicingFeePercent ?? 1.5));
    setLastBatch(null);
  }

  useEffect(() => {
    let active = true;
    apiFetch("/admin/distributions/loans")
      .then((res) => {
        if (!active) return;
        setData(res);

        const list = res.loans || [];
        const current = list.find((l) => String(l.dealId) === String(selectedDealId));
        const nextLoan = current || list.find((l) => l.readyInstallmentsCount > 0) || list[0] || null;
        if (nextLoan) {
          setSelectedDealId(nextLoan.dealId);
          setSelectedInstallmentIds(
            nextLoan.installments
              .filter((i) => i.undistributedAmount > 0.009)
              .map((i) => String(i._id))
          );
          setFeePercentInput(String(nextLoan.servicingFeePercent ?? 1.5));
        }
      })
      .catch((err) => {
        if (!active) return;
        toast.error(err.message || "Unable to load distributable loans", { title: "Distribution error" });
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey]);

  const loans = useMemo(() => data?.loans ?? [], [data]);
  const summary = data?.summary ?? {};

  const activeLoan = useMemo(
    () => loans.find((l) => String(l.dealId) === String(selectedDealId)) || null,
    [loans, selectedDealId]
  );

  // Fetch live pro-rata preview from backend whenever selection/fee/currency changes
  useEffect(() => {
    if (!activeLoan || selectedInstallmentIds.length === 0) {
      return undefined;
    }

    let active = true;
    const feeNum = feePercentInput === "" ? undefined : Number(feePercentInput);
    const validFee =
      feeNum !== undefined && Number.isFinite(feeNum) && feeNum >= 0 && feeNum <= 25
        ? feeNum
        : undefined;

    apiFetch("/admin/distributions/preview", {
      method: "POST",
      body: JSON.stringify({
        dealId: activeLoan.dealId,
        installmentIds: selectedInstallmentIds,
        ...(validFee !== undefined ? { feePercent: validFee } : {}),
        currency,
      }),
    })
      .then((res) => {
        if (!active) return;
        setPreview(res.preview);
      })
      .catch((err) => {
        if (!active) return;
        setPreview(null);
        toast.error(err.message || "Preview failed", { title: "Preview error" });
      })
      .finally(() => {
        if (active) setLoadingPreview(false);
      });

    return () => {
      active = false;
    };
  }, [activeLoan, selectedInstallmentIds, feePercentInput, currency, toast]);

  function toggleInstallment(id) {
    const key = String(id);
    setSelectedInstallmentIds((prev) =>
      prev.includes(key) ? prev.filter((x) => x !== key) : [...prev, key]
    );
  }

  function selectAllReady() {
    if (!activeLoan) return;
    setSelectedInstallmentIds(
      activeLoan.installments
        .filter((i) => i.undistributedAmount > 0.009)
        .map((i) => String(i._id))
    );
  }

  async function handleToggleAutoDistribute() {
    if (!activeLoan) return;
    setSavingSettings(true);
    try {
      const nextVal = !activeLoan.autoDistributePayouts;
      await apiFetch(`/admin/distributions/loans/${activeLoan.dealId}/settings`, {
        method: "PATCH",
        body: JSON.stringify({ autoDistributePayouts: nextVal }),
      });
      toast.success(
        nextVal
          ? `Future Razorpay repayments for ${activeLoan.loanId} will split & pay investors automatically.`
          : `Payouts for ${activeLoan.loanId} now require manual Admin approval.`,
        { title: nextVal ? "Auto-Distribute enabled" : "Auto-Distribute disabled" }
      );
      setReloadKey((k) => k + 1);
    } catch (err) {
      toast.error(err.message || "Could not update setting", { title: "Settings error" });
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleSaveFeeDefault() {
    if (!activeLoan) return;
    const val = Number(feePercentInput);
    if (!Number.isFinite(val) || val < 0 || val > 25) {
      toast.warning("Servicing fee must be between 0% and 25%.", { title: "Invalid fee" });
      return;
    }
    setSavingSettings(true);
    try {
      await apiFetch(`/admin/distributions/loans/${activeLoan.dealId}/settings`, {
        method: "PATCH",
        body: JSON.stringify({ servicingFeePercent: val }),
      });
      toast.success(`Default servicing fee for ${activeLoan.loanId} saved as ${val}%.`, { title: "Fee saved" });
      setReloadKey((k) => k + 1);
    } catch (err) {
      toast.error(err.message || "Failed to save fee percent", { title: "Settings error" });
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleApproveAndDistribute() {
    if (!activeLoan || selectedInstallmentIds.length === 0) return;
    setExecuting(true);
    try {
      const res = await apiFetch("/admin/distributions/execute", {
        method: "POST",
        body: JSON.stringify({
          dealId: activeLoan.dealId,
          installmentIds: selectedInstallmentIds,
          feePercent: feePercentInput === "" ? undefined : Number(feePercentInput),
          currency,
          note,
        }),
      });
      setLastBatch(res.distribution);
      setNote("");
      toast.payout(res.message, { title: "Payouts distributed" });
      setReloadKey((k) => k + 1);
      if (onDistributed) onDistributed();
    } catch (err) {
      toast.error(err.message || "Distribution failed", { title: "Distribution error" });
    } finally {
      setExecuting(false);
    }
  }

  const kpiItems = [
    {
      label: "Ready to Distribute",
      value: formatCurrencyExact(summary.undistributedTotalUsd ?? 0),
      subtext: `${summary.readyInstallmentsCount ?? 0} paid installment(s) awaiting payout`,
      valueClassName: "text-[#4b29d6]",
    },
    {
      label: "Total Distributed",
      value: formatCurrencyExact(summary.distributedTotalUsd ?? 0),
      subtext: "Pro-rata across investors",
      valueClassName: "text-[#146c43]",
    },
    {
      label: "Default Servicing Fee",
      value: `${summary.defaultFeePercent ?? 1.5}%`,
      subtext: "Deducted automatically",
      valueClassName: "text-[#9a5700]",
    },
    {
      label: "Auto-Approve Loans",
      value: `${summary.autoApproveEnabledCount ?? 0} / ${summary.loansCount ?? 0}`,
      subtext: "Instant payout on repayment",
    },
  ];

  return (
    <div className="space-y-5">
      <KpiStrip items={kpiItems} ariaLabel="Pro-rata distribution summary" />

      {lastBatch && onOpenLedger && (
        <div className="flex justify-end">
          <button type="button" onClick={onOpenLedger} className="btn-m3-tonal px-3.5 py-1.5 text-xs">
            View batch {lastBatch.batchId} in Ledger
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {loading ? (
        <div className="m3-card h-56 animate-pulse" />
      ) : loans.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="No funded loans ready yet"
          description="Once a deal reaches 100% funded, it auto-enrolls into Loan Servicing and appears here for pro-rata payout calculation."
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Left: Serviced Loan Picker */}
          <aside className="space-y-2.5 lg:col-span-4">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#757882]">
                Serviced Loans
              </h2>
              <button
                type="button"
                onClick={() => setReloadKey((k) => k + 1)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#5e3bee] hover:underline"
              >
                <RefreshCw className="h-3 w-3" />
                Refresh
              </button>
            </div>

            {loans.map((loan) => {
              const selected = String(loan.dealId) === String(selectedDealId);
              return (
                <button
                  key={loan.loanId}
                  type="button"
                  onClick={() => applyLoanSelection(loan)}
                  className={`w-full rounded-2xl border p-4 text-left transition ${
                    selected
                      ? "border-[#5e3bee] bg-[#f2ecff] shadow-[0_6px_18px_-8px_rgba(109,74,255,0.35)]"
                      : "border-[#ececf1] bg-white hover:border-[#cfc0ff]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-[#4b29d6]">
                      {loan.loanId}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {loan.autoDistributePayouts && (
                        <StatusPill tone="teal">Auto</StatusPill>
                      )}
                      {loan.readyInstallmentsCount > 0 ? (
                        <StatusPill tone="green">
                          {loan.readyInstallmentsCount} ready
                        </StatusPill>
                      ) : (
                        <StatusPill tone="neutral">Up to date</StatusPill>
                      )}
                    </div>
                  </div>
                  <p className="mt-1.5 truncate text-sm font-semibold text-[#141416]">
                    {loan.dealTitle}
                  </p>
                  <div className="mt-2 flex items-center justify-between text-xs text-[#5c5f66] tabular-nums">
                    <span>{loan.investorCount} investor(s)</span>
                    <span className="font-semibold text-[#141416]">
                      {formatCurrencyExact(loan.undistributedTotalUsd)}
                    </span>
                  </div>
                </button>
              );
            })}
          </aside>

          {/* Right: Settings + Installments + Auto-Calculated Pro-Rata Split */}
          <div className="space-y-5 lg:col-span-8">
            {activeLoan && (
              <>
                {/* Mode & Fee Settings Card */}
                <div className="m3-card p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <span className="font-mono text-xs font-semibold text-[#5e3bee]">
                        {activeLoan.dealCode} · {activeLoan.loanId}
                      </span>
                      <h2 className="mt-0.5 text-lg font-semibold text-[#141416]">
                        {activeLoan.dealTitle}
                      </h2>
                      <p className="text-xs text-[#757882]">
                        Total invested capital (confirmed + simulated):{" "}
                        <strong className="text-[#141416]">
                          {formatCurrency(activeLoan.totalInvestedCapital)}
                        </strong>{" "}
                        across {activeLoan.investorCount} investor(s)
                      </p>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={Boolean(activeLoan.autoDistributePayouts)}
                      disabled={savingSettings}
                      onClick={handleToggleAutoDistribute}
                      className={`group inline-flex items-center gap-2.5 rounded-full border py-1.5 pl-3.5 pr-2 text-xs font-semibold transition-all disabled:opacity-55 ${
                        activeLoan.autoDistributePayouts
                          ? "border-[#5e3bee] bg-[#f2ecff] text-[#4b29d6] shadow-[0_4px_14px_-4px_rgba(109,74,255,0.35)]"
                          : "border-[#e2e2ea] bg-[#f4f7f9] text-[#5c5f66] hover:border-[#b7a2ff]"
                      }`}
                    >
                      <Zap
                        className={`h-3.5 w-3.5 ${
                          activeLoan.autoDistributePayouts ? "text-[#059669]" : "text-[#9ca3af]"
                        }`}
                        aria-hidden="true"
                      />
                      <span>Auto-Distribute</span>
                      <span
                        aria-hidden="true"
                        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 ${
                          activeLoan.autoDistributePayouts
                            ? "bg-[linear-gradient(135deg,_#059669_0%,_#5e3bee_100%)]"
                            : "bg-[#c5d1d8]"
                        }`}
                      >
                        <span
                          className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                            activeLoan.autoDistributePayouts ? "translate-x-5" : "translate-x-0"
                          }`}
                        />
                      </span>
                    </button>
                  </div>

                  {/* Fee & Currency Controls */}
                  <div className="grid gap-3 border-t border-[#f2f2f6] pt-4 sm:grid-cols-3">
                    <div>
                      <label htmlFor="dist-fee" className="mb-1 flex items-center gap-1 text-xs font-medium text-[#5c5f66]">
                        <Percent className="h-3 w-3" />
                        Servicing Fee (%)
                      </label>
                      <div className="flex gap-1.5">
                        <input
                          id="dist-fee"
                          type="number"
                          min="0"
                          max="25"
                          step="0.1"
                          value={feePercentInput}
                          onChange={(e) => setFeePercentInput(e.target.value)}
                          className="w-full rounded-xl border border-[#e2e2ea] bg-white px-3 py-1.5 text-sm tabular-nums text-[#141416]"
                        />
                        <button
                          type="button"
                          disabled={savingSettings}
                          onClick={handleSaveFeeDefault}
                          className="btn-m3-tonal shrink-0 px-3 py-1.5 text-xs"
                          title="Save as default fee for this loan"
                        >
                          Save
                        </button>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="dist-currency" className="mb-1 block text-xs font-medium text-[#5c5f66]">
                        Payout Currency
                      </label>
                      <select
                        id="dist-currency"
                        value={currency}
                        onChange={(e) => setCurrency(e.target.value)}
                        className="w-full rounded-xl border border-[#e2e2ea] bg-white px-3 py-2 text-sm text-[#141416]"
                      >
                        <option value="INR">INR (₹)</option>
                        <option value="USD">USD ($)</option>
                      </select>
                    </div>

                    <div>
                      <label htmlFor="dist-note" className="mb-1 block text-xs font-medium text-[#5c5f66]">
                        Distribution Note
                      </label>
                      <input
                        id="dist-note"
                        type="text"
                        maxLength={240}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="e.g. Monthly interest payout"
                        className="w-full rounded-xl border border-[#e2e2ea] bg-white px-3 py-1.5 text-sm text-[#141416]"
                      />
                    </div>
                  </div>
                </div>

                {/* Paid Installments Checklist */}
                <div className="m3-card p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#141416]">
                      Select Collected Installments to Distribute
                    </h3>
                    <button
                      type="button"
                      onClick={selectAllReady}
                      className="text-xs font-medium text-[#5e3bee] hover:underline"
                    >
                      Select all undistributed
                    </button>
                  </div>

                  {activeLoan.installments.filter((i) => i.actualReceived > 0).length === 0 ? (
                    <p className="rounded-xl bg-[#faf9fd] p-4 text-xs text-[#757882]">
                      No borrower repayments have been collected yet on this loan.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#f2f2f6] rounded-xl border border-[#ececf1]">
                      {activeLoan.installments
                        .filter((i) => i.actualReceived > 0)
                        .map((item) => {
                          const canDistribute = item.undistributedAmount > 0.009;
                          const checked = selectedInstallmentIds.includes(String(item._id));
                          return (
                            <label
                              key={item._id}
                              className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs ${
                                canDistribute
                                  ? "cursor-pointer hover:bg-[#f8f6ff]"
                                  : "bg-[#fafbfc] opacity-75"
                              }`}
                            >
                              <div className="flex items-center gap-3">
                                <input
                                  type="checkbox"
                                  disabled={!canDistribute}
                                  checked={canDistribute && checked}
                                  onChange={() => toggleInstallment(item._id)}
                                  className="h-4 w-4 rounded accent-[#5e3bee]"
                                />
                                <div>
                                  <span className="font-mono font-semibold text-[#141416]">
                                    Installment #{item.installmentNumber}
                                  </span>
                                  <span className="ml-2 text-[#757882]">
                                    Due {formatDate(item.dueDate)}
                                  </span>
                                </div>
                              </div>

                              <div className="flex items-center gap-3 tabular-nums">
                                <span className="text-[#5c5f66]">
                                  Collected: <strong>{formatCurrencyExact(item.actualReceived)}</strong>
                                </span>
                                {canDistribute ? (
                                  <StatusPill tone="green">
                                    Ready: {formatCurrencyExact(item.undistributedAmount)}
                                  </StatusPill>
                                ) : (
                                  <StatusPill tone="teal">
                                    Distributed {item.distributionBatchId ? `(${item.distributionBatchId})` : ""}
                                  </StatusPill>
                                )}
                              </div>
                            </label>
                          );
                        })}
                    </div>
                  )}
                </div>

                {/* Auto-Calculated Pro-Rata Split Preview */}
                {selectedInstallmentIds.length > 0 && (
                  <div className="m3-card overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ececf1] px-5 py-4">
                      <div>
                        <h3 className="text-sm font-semibold text-[#141416]">
                          Pro-Rata Split Preview
                        </h3>
                        <p className="text-xs text-[#757882]">
                          Exact-cent waterfall — rounding remainder goes to the largest investor.
                        </p>
                      </div>
                      {loadingPreview && (
                        <span className="text-xs text-[#757882]">Recalculating...</span>
                      )}
                    </div>

                    {preview && (
                      <>
                        {/* Gross -> Fee -> Net Strip */}
                        <div className="grid grid-cols-1 gap-3 border-b border-[#f2f2f6] bg-[#faf9fd] px-4 py-3 text-xs tabular-nums min-[420px]:grid-cols-3 sm:px-5">
                          <div>
                            <p className="text-[#757882]">Gross Collected</p>
                            <p className="mt-0.5 text-sm font-semibold text-[#141416]">
                              {formatCurrencyExact(preview.grossAmountUsd)}
                            </p>
                          </div>
                          <div>
                            <p className="text-[#757882]">
                              Servicing Fee ({preview.feePercent}%)
                            </p>
                            <p className="mt-0.5 text-sm font-semibold text-[#9a5700]">
                              − {formatCurrencyExact(preview.platformFeeUsd)}
                            </p>
                          </div>
                          <div>
                            <p className="text-[#757882]">Net to Investors</p>
                            <p className="mt-0.5 text-sm font-semibold text-[#146c43]">
                              {formatCurrencyExact(preview.netDistributableUsd)}
                            </p>
                          </div>
                        </div>

                        {preview.recipients.length === 0 ? (
                          <p className="p-5 text-xs text-[#757882]">
                            No confirmed or simulated investors are attached to this deal yet.
                          </p>
                        ) : (
                          <>
                            <div className="dash-table-wrap">
                              <table className="dash-table">
                                <thead>
                                  <tr className="border-b border-[#ececf1] text-[11px] font-semibold uppercase tracking-wider text-[#757882]">
                                    <th scope="col" className="px-5 py-3">Investor</th>
                                    <th scope="col" className="px-4 py-3">Invested</th>
                                    <th scope="col" className="px-4 py-3">Share</th>
                                    <th scope="col" className="px-4 py-3">Gross</th>
                                    <th scope="col" className="px-4 py-3">Fee</th>
                                    <th scope="col" className="px-5 py-3 text-right">Net Payout</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {preview.recipients.map((rec) => (
                                    <tr key={rec.investorId} className="border-b border-[#f2f2f6] last:border-b-0">
                                      <th scope="row" className="px-5 py-3 font-normal">
                                        <p className="text-xs font-semibold text-[#141416]">{rec.name}</p>
                                        <p className="text-[11px] text-[#757882]">{rec.email}</p>
                                      </th>
                                      <td data-label="Invested" className="px-4 py-3 text-xs tabular-nums text-[#5c5f66]">
                                        {formatCurrency(rec.investedUsd)}
                                      </td>
                                      <td data-label="Share" className="px-4 py-3 text-xs font-semibold tabular-nums text-[#4b29d6]">
                                        {rec.ownershipPercent.toFixed(2)}%
                                      </td>
                                      <td data-label="Gross" className="px-4 py-3 text-xs tabular-nums text-[#5c5f66]">
                                        {formatCurrencyExact(rec.grossShareUsd)}
                                      </td>
                                      <td data-label="Fee" className="px-4 py-3 text-xs tabular-nums text-[#9a5700]">
                                        −{formatCurrencyExact(rec.feeShareUsd)}
                                      </td>
                                      <td data-label="Net Payout" className="px-5 py-3 text-right tabular-nums">
                                        <p className="text-sm font-semibold text-[#146c43]">
                                          {formatMoneyByCurrency(rec.payoutAmount, rec.payoutCurrency)}
                                        </p>
                                        {rec.payoutCurrency !== "USD" && (
                                          <p className="text-[11px] text-[#757882]">
                                            {formatCurrencyExact(rec.netShareUsd)}
                                          </p>
                                        )}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#ececf1] px-5 py-4">
                              <p className="text-xs text-[#757882]">
                                Creates {preview.recipients.length} payout record(s) and publishes an Investor Update.
                              </p>
                              <button
                                type="button"
                                disabled={executing || loadingPreview}
                                onClick={handleApproveAndDistribute}
                                className="btn-m3-razorpay px-6 py-2.5 text-sm font-semibold"
                              >
                                <Send className="h-4 w-4" aria-hidden="true" />
                                {executing
                                  ? "Distributing..."
                                  : `Approve & Distribute ${formatCurrencyExact(preview.netDistributableUsd)}`}
                              </button>
                            </div>
                          </>
                        )}
                      </>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
