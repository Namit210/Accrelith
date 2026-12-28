"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { ShieldCheck } from "lucide-react";
import AuditLogDetailDrawer from "./AuditLogDetailDrawer";
import AuditLogsTab from "./AuditLogsTab";
import ReportDetailDrawer from "./ReportDetailDrawer";
import { ToastStack } from "./ReportsPrimitives";
import ReportsTab from "./ReportsTab";
import { buildReportExportPayload, getReportsBundle } from "./reportsService";
import {
  exportAsCsv,
  exportAsExcel,
  exportAsPrintablePdf,
  getDateRangeLabel,
  nowIsoString,
  slugifyFilename,
} from "./reportsUtils";

export default function AdminReportsAuditPanel({ overview = null, currentUser = null }) {
  const bundle = useMemo(() => getReportsBundle(), []);

  const [activeTab, setActiveTab] = useState("reports");
  const [dateRange, setDateRange] = useState("6m");
  const [customFrom, setCustomFrom] = useState("2026-06-01");
  const [customTo, setCustomTo] = useState("2026-12-26");

  // Immutable append-only session audit ledger (seeded with clearly marked sample entries)
  const [auditLogs, setAuditLogs] = useState(bundle.initialAuditLogs);
  const [reportHistory, setReportHistory] = useState(bundle.initialHistory);

  // Drawers
  const [selectedAuditEntry, setSelectedAuditEntry] = useState(null);
  const [selectedReportDetail, setSelectedReportDetail] = useState(null);

  // Toasts
  const [toasts, setToasts] = useState([]);
  const toastCounter = useRef(0);

  const actorName = currentUser?.name || "Sophia Alvarez";
  const actorId = currentUser?._id ? `ADM-${String(currentUser._id).slice(-4).toUpperCase()}` : "ADM-001";

  const pushToast = useCallback((title, message = "", type = "success") => {
    const id = `rpt-toast-${Date.now()}-${++toastCounter.current}`;
    setToasts((prev) => [...prev.slice(-3), { id, title, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Append-only audit logger: tracks report generation, exports, downloads & sensitive inspections.
  const appendAuditEvent = useCallback(
    ({ action, category = "System Activities", module = "Reports & Audit Logs", referenceId, previousValue, newValue, reason, status = "success" }) => {
      const nextEntry = {
        id: `AUD-${new Date().getUTCFullYear()}-${9100 + Math.floor(Math.random() * 899)}`,
        timestamp: nowIsoString(),
        userName: actorName,
        userId: actorId,
        role: "Admin",
        action,
        category,
        module,
        referenceId,
        status,
        previousValue,
        newValue,
        reason,
        ipAddress: "Client Session",
        transactionHash: null,
        isSample: false,
      };
      setAuditLogs((prev) => [nextEntry, ...prev]);
    },
    [actorId, actorName]
  );

  function executeExport(format, reportPayload) {
    const title = reportPayload.title || reportPayload.name || "Accrelith Report";
    const headers = reportPayload.headers || [];
    const rows = reportPayload.rows || [];
    const baseName = `${slugifyFilename(title)}_${new Date().toISOString().slice(0, 10)}`;

    if (format === "CSV") {
      exportAsCsv(baseName, headers, rows);
      pushToast("CSV exported", `Downloaded ${baseName}.csv`);
    } else if (format === "Excel") {
      exportAsExcel(
        baseName,
        title,
        headers,
        rows,
        `Accrelith Prototype Export · ${new Date().toISOString().slice(0, 10)}`
      );
      pushToast("Excel exported", `Downloaded ${baseName}.xls`);
    } else {
      const res = exportAsPrintablePdf({
        title,
        subtitle: reportPayload.subtitle || reportPayload.description,
        meta: reportPayload.meta || [
          { label: "Category", value: reportPayload.category || "Report" },
          { label: "Exported By", value: actorName },
        ],
        summary: reportPayload.summary || reportPayload.metrics || [],
        headers,
        rows,
      });
      pushToast(
        res.openedPrintView ? "PDF print view opened" : "Printable report downloaded",
        res.openedPrintView
          ? `Use Print → Save as PDF to save ${title}.`
          : `Popup blocked — saved ${baseName}_printable.html instead.`,
        res.openedPrintView ? "blue" : "amber"
      );
    }

    appendAuditEvent({
      action: `${title} Exported (${format})`,
      category: reportPayload.category === "Compliance Report" ? "Compliance Activities" : "System Activities",
      module: "Reports & Audit Logs",
      referenceId: baseName.slice(0, 22).toUpperCase(),
      previousValue: "Report Viewed",
      newValue: `Downloaded (${format})`,
      reason: `Administrator exported ${rows.length} record(s) from Reports & Audit Logs.`,
    });
  }

  function handleGenerateReport({ template, rangeKey, customFrom: cf, customTo: ct, statusFilter }) {
    const label = getDateRangeLabel(rangeKey, cf, ct);
    const id = `RPT-2026-${1202 + reportHistory.length}`;
    const newRecord = {
      id,
      name: `${template.name} (${label})`,
      templateId: template.id,
      category: template.category,
      generatedBy: actorName,
      generatedDate: nowIsoString(),
      format: template.defaultFormat,
      status: "ready",
      dateRangeLabel: label,
      filterSummary: statusFilter === "all" ? "All records" : `Status: ${statusFilter}`,
      rangeKey,
      customFrom: cf,
      customTo: ct,
      statusFilter,
    };

    setReportHistory((prev) => [newRecord, ...prev]);

    appendAuditEvent({
      action: `Report Generated: ${template.name}`,
      category: template.category === "Compliance" ? "Compliance Activities" : "System Activities",
      module: "Reports & Audit Logs",
      referenceId: id,
      previousValue: "Template Selected",
      newValue: `Generated (${template.defaultFormat})`,
      reason: `Range: ${label}. Filter: ${newRecord.filterSummary}.`,
    });

    pushToast("Report generated", `${newRecord.name} is ready to download.`);
  }

  function handleDownloadHistoryReport(historyItem) {
    const payload = buildReportExportPayload({
      templateId: historyItem.templateId,
      rangeKey: historyItem.rangeKey || dateRange,
      customFrom: historyItem.customFrom || customFrom,
      customTo: historyItem.customTo || customTo,
      statusFilter: historyItem.statusFilter || "all",
      auditLogs,
    });
    executeExport(historyItem.format, {
      ...payload,
      title: historyItem.name,
      category: historyItem.category,
    });
  }

  function handleExportAuditLogs(filteredRows) {
    executeExport("CSV", {
      title: "Audit Activity Report",
      category: "Audit Logs",
      headers: [
        "Audit Log ID",
        "Timestamp (UTC)",
        "User Name",
        "User ID",
        "Role",
        "Action",
        "Category",
        "Module",
        "Reference ID",
        "Status",
        "Previous Value",
        "New Value",
        "Reason",
        "IP Address",
        "Transaction Hash",
      ],
      rows: filteredRows.map((a) => [
        a.id,
        a.timestamp,
        a.userName,
        a.userId,
        a.role,
        a.action,
        a.category,
        a.module,
        a.referenceId,
        a.status,
        a.previousValue,
        a.newValue,
        a.reason,
        a.ipAddress || "",
        a.transactionHash || "",
      ]),
    });
  }

  function handleOpenReportDetail(report) {
    setSelectedReportDetail(report);
    if (report.category === "Compliance Report") {
      appendAuditEvent({
        action: "Compliance Report Accessed",
        category: "Compliance Activities",
        module: "Compliance & KYC",
        referenceId: slugifyFilename(report.title).toUpperCase().slice(0, 18),
        previousValue: "Summary View",
        newValue: "Detailed Records Inspected",
        reason: `Administrator opened detailed compliance view for ${report.title}.`,
      });
    }
  }

  return (
    <div className="space-y-5">
      {/* Main Module Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 px-1">
        <div>
          <h1 className="text-2xl font-semibold text-[#141416] sm:text-3xl">
            Reports &amp; Audit Logs
          </h1>
          <p className="mt-1 text-sm text-[#5c5f66]">
            Monitor platform performance, financial activities and administrative accountability.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e6e6eb] bg-white px-3 py-1 text-[11px] font-medium text-[#5c5f66]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#16794c]" strokeWidth={1.75} aria-hidden="true" />
            Admin RBAC · Read-Only Audit
          </span>
          <span className="inline-flex items-center rounded-full border border-[#f3dca0] bg-[#fef7e0]/70 px-3 py-1 text-[11px] font-medium text-[#9a5b00]">
            {bundle.dataSource.label}
          </span>
        </div>
      </div>

      {/* Main Navigation Tabs (Reports | Audit Logs) */}
      <div className="border-b border-[#e6e6eb]">
        <div
          role="tablist"
          aria-label="Reports and audit logs sections"
          className="flex gap-6 overflow-x-auto"
        >
          <button
            id="reports-main-tab-reports"
            type="button"
            role="tab"
            aria-selected={activeTab === "reports"}
            onClick={() => setActiveTab("reports")}
            className={`relative shrink-0 whitespace-nowrap pb-2.5 text-sm font-medium transition ${
              activeTab === "reports"
                ? "text-[#141416] after:absolute after:inset-x-0 after:bottom-0 after:border-b-2 after:border-[#141416]"
                : "text-[#5c5f66] hover:text-[#141416]"
            }`}
          >
            Reports
          </button>

          <button
            id="reports-main-tab-audit"
            type="button"
            role="tab"
            aria-selected={activeTab === "audit"}
            onClick={() => setActiveTab("audit")}
            className={`relative shrink-0 whitespace-nowrap pb-2.5 text-sm font-medium transition ${
              activeTab === "audit"
                ? "text-[#141416] after:absolute after:inset-x-0 after:bottom-0 after:border-b-2 after:border-[#141416]"
                : "text-[#5c5f66] hover:text-[#141416]"
            }`}
          >
            Audit Logs
            <span className="ml-2 rounded-full bg-[#f4f5f7] px-2 py-0.5 text-[11px] text-[#5c5f66] tabular-nums">
              {auditLogs.length}
            </span>
          </button>
        </div>
      </div>

      {/* Tab Panels */}
      <div
        role="tabpanel"
        aria-labelledby="reports-main-tab-reports"
        hidden={activeTab !== "reports"}
      >
        {activeTab === "reports" && (
          <ReportsTab
            bundle={bundle}
            liveOverview={overview}
            auditLogs={auditLogs}
            reportHistory={reportHistory}
            dateRange={dateRange}
            customFrom={customFrom}
            customTo={customTo}
            onDateRangeChange={setDateRange}
            onCustomFromChange={setCustomFrom}
            onCustomToChange={setCustomTo}
            onOpenReportDetail={handleOpenReportDetail}
            onExportReport={executeExport}
            onGenerateReport={handleGenerateReport}
            onDownloadHistoryReport={handleDownloadHistoryReport}
          />
        )}
      </div>

      <div
        role="tabpanel"
        aria-labelledby="reports-main-tab-audit"
        hidden={activeTab !== "audit"}
      >
        {activeTab === "audit" && (
          <AuditLogsTab
            auditLogs={auditLogs}
            onSelectLog={setSelectedAuditEntry}
            onExportAudit={handleExportAuditLogs}
          />
        )}
      </div>

      {/* Right-Side Drawers */}
      <AuditLogDetailDrawer
        key={selectedAuditEntry?.id || "audit-none"}
        entry={selectedAuditEntry}
        onClose={() => setSelectedAuditEntry(null)}
      />

      <ReportDetailDrawer
        key={selectedReportDetail?.title || selectedReportDetail?.name || "rpt-none"}
        report={selectedReportDetail}
        onClose={() => setSelectedReportDetail(null)}
        onExport={executeExport}
      />

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
