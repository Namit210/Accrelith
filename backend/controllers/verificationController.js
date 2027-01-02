import Deal from "../models/Deal.js";
import DealDocument from "../models/DealDocument.js";
import DealVerification from "../models/DealVerification.js";
import TokenSeries from "../models/TokenSeries.js";
import AuditEvent from "../models/AuditEvent.js";
import { formatZodErrors, isValidObjectId } from "../utils/validation.js";
import {
  ITEM_LABELS_BY_SECTION,
  RISK_DIMENSION_KEYS,
  SECTION_DEFINITIONS,
  SECTION_SCHEMAS,
  VERIFICATION_STATUS_LABELS,
  buildInitialVerificationPayload,
  computeChecklistProgress,
  documentVerificationUpdateSchema,
  documentVersionSchema,
  isSafeHttpUrl,
  resolveVerificationStatus,
  sanitizeDownloadFilename,
  verificationDecisionSchema,
  verificationQuerySchema,
} from "../utils/verificationValidation.js";

const DOC_ADMIN_SELECT =
  "_id deal title category description fileName fileType fileSize fileUrl visibility isPublished version verificationStatus adminComments rejectionReason reviewedBy reviewedByName reviewedByEmail reviewedAt versionHistory uploadedBy createdAt updatedAt";

function serializeAdminDocument(doc) {
  const safeExternalUrl = isSafeHttpUrl(doc.fileUrl) ? doc.fileUrl : "";
  const history = Array.isArray(doc.versionHistory) && doc.versionHistory.length > 0
    ? doc.versionHistory
    : [
        {
          version: Number(doc.version || 1),
          fileName: doc.fileName,
          fileType: doc.fileType || "PDF",
          fileSize: Number(doc.fileSize || 0),
          verificationStatus: doc.verificationStatus || "pending_review",
          note: "Initial record uploaded",
          updatedBy: doc.uploadedBy || null,
          updatedByName: "",
          updatedByEmail: "",
          updatedAt: doc.createdAt,
        },
      ];

  return {
    _id: doc._id,
    deal: doc.deal,
    title: doc.title,
    category: doc.category,
    description: doc.description || "",
    fileName: doc.fileName,
    fileType: doc.fileType || "PDF",
    fileSize: Number(doc.fileSize || 0),
    visibility: doc.visibility,
    isPublished: Boolean(doc.isPublished),
    version: Number(doc.version || 1),
    verificationStatus: doc.verificationStatus || "pending_review",
    adminComments: doc.adminComments || "",
    rejectionReason: doc.rejectionReason || "",
    reviewedBy: doc.reviewedBy || null,
    reviewedByName: doc.reviewedByName || "",
    reviewedByEmail: doc.reviewedByEmail || "",
    reviewedAt: doc.reviewedAt || null,
    versionHistory: history,
    hasExternalFile: Boolean(safeExternalUrl),
    isPlaceholder: !safeExternalUrl,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function buildActorSnapshot(user) {
  return {
    id: user._id,
    name: user.name || "Administrator",
    email: user.email || "",
    role: user.role || "admin",
  };
}

async function logAuditEvent({
  eventType,
  entityType,
  entityId,
  dealId,
  actor,
  summary,
  metadata = {},
}) {
  return AuditEvent.create({
    eventType,
    entityType,
    entityId,
    deal: dealId,
    tokenSeries: null,
    actor: actor.id,
    actorRole: actor.role,
    actorEmail: actor.email,
    summary: String(summary).slice(0, 300),
    metadata,
  });
}

function syncIssuesForSection(verification, section, actor, now) {
  const retained = (verification.issuesFound || []).filter(
    (issue) => issue.section !== section
  );
  const defs = SECTION_DEFINITIONS[section] || [];
  const secData = verification[section] || {};
  const added = [];

  for (const def of defs) {
    if (section === "legal" && def.key === "spvDocs" && !secData.spvUsed) {
      continue;
    }
    const item = secData[def.key];
    if (
      item &&
      (item.status === "issue_found" || item.status === "more_info_required")
    ) {
      added.push({
        section,
        itemKey: def.key,
        itemLabel: def.label,
        status: item.status,
        description:
          item.notes?.trim() ||
          `${def.label} marked as ${item.status.replace(/_/g, " ")}`,
        recordedBy: item.checkedBy || actor.id,
        recordedByName: item.checkedByName || actor.name,
        recordedByEmail: item.checkedByEmail || actor.email,
        recordedAt: item.checkedAt || now,
      });
    }
  }

  verification.issuesFound = [...retained, ...added];
  return added;
}

async function ensureVerificationDoc(deal) {
  let verification = await DealVerification.findOne({ deal: deal._id });
  if (!verification) {
    const initialStatus = resolveVerificationStatus(deal, null);
    verification = await DealVerification.create(
      buildInitialVerificationPayload(deal, initialStatus)
    );
  }
  return verification;
}

/**
 * GET /api/admin/verification/deals
 * Lists all deals with verification progress, doc stats, issues, and filter counts.
 */
export const getAdminVerificationDeals = async (req, res, next) => {
  try {
    const parsed = verificationQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      const errors = formatZodErrors(parsed.error);
      return res.status(400).json({
        success: false,
        code: "VALIDATION_ERROR",
        message: Object.values(errors)[0] || "Invalid verification filter",
        errors,
      });
    }

    const { status, q } = parsed.data;

    const [deals, verifications, docStats] = await Promise.all([
      Deal.find()
        .populate("borrowerUser", "name email")
        .sort({ createdAt: -1 })
        .lean(),
      DealVerification.find().lean(),
      DealDocument.aggregate([
        {
          $group: {
            _id: {
              deal: "$deal",
              status: { $ifNull: ["$verificationStatus", "pending_review"] },
            },
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const verificationByDeal = new Map(
      verifications.map((v) => [String(v.deal), v])
    );

    const docCountsByDeal = new Map();
    for (const row of docStats) {
      const key = String(row._id.deal);
      const current = docCountsByDeal.get(key) || {
        total: 0,
        verified: 0,
        rejected: 0,
        more_info_required: 0,
        pending_review: 0,
      };
      current.total += row.count;
      if (current[row._id.status] !== undefined) {
        current[row._id.status] += row.count;
      }
      docCountsByDeal.set(key, current);
    }

    const counts = {
      all: deals.length,
      pending_verification: 0,
      in_review: 0,
      more_info_required: 0,
      approved: 0,
      rejected: 0,
    };

    const enriched = deals.map((deal) => {
      const verification = verificationByDeal.get(String(deal._id)) || null;
      const effectiveStatus = resolveVerificationStatus(deal, verification);
      if (counts[effectiveStatus] !== undefined) {
        counts[effectiveStatus] += 1;
      }

      const progress = computeChecklistProgress(verification);
      const docs = docCountsByDeal.get(String(deal._id)) || {
        total: 0,
        verified: 0,
        rejected: 0,
        more_info_required: 0,
        pending_review: 0,
      };
      const openDocIssues = docs.rejected + docs.more_info_required;
      const openIssuesCount = progress.issues + progress.moreInfo + openDocIssues;

      return {
        _id: deal._id,
        dealCode: deal.dealCode,
        title: deal.title,
        borrowerName: deal.borrowerName,
        borrowerUser: deal.borrowerUser || null,
        assetType: deal.assetType,
        location: deal.location,
        targetAmount: deal.targetAmount,
        fundedAmount: deal.fundedAmount,
        targetAPY: deal.targetAPY,
        durationMonths: deal.durationMonths,
        LTV: deal.LTV,
        status: deal.status,
        verificationStatus: effectiveStatus,
        createdAt: deal.createdAt,
        updatedAt: deal.updatedAt,
        checklist: progress,
        documentsSummary: docs,
        openIssuesCount,
        overallRisk: verification?.risk?.overall?.level || "unassessed",
        lastReviewedByName: verification?.lastReviewedByName || "",
        lastReviewedByEmail: verification?.lastReviewedByEmail || "",
        lastReviewedAt: verification?.lastReviewedAt || null,
        authorizedByName: verification?.decision?.authorizedByName || "",
        authorizedByEmail: verification?.decision?.authorizedByEmail || "",
        authorizedAt: verification?.decision?.authorizedAt || null,
      };
    });

    const queryLower = q.toLowerCase();
    const filtered = enriched.filter((deal) => {
      if (status !== "all" && deal.verificationStatus !== status) return false;
      if (!queryLower) return true;
      return [
        deal.dealCode,
        deal.title,
        deal.borrowerName,
        deal.location,
        deal.borrowerUser?.email,
      ].some((val) =>
        String(val ?? "")
          .toLowerCase()
          .includes(queryLower)
      );
    });

    return res.status(200).json({
      success: true,
      counts,
      deals: filtered,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/admin/verification/deals/:dealId
 * Returns complete verification workspace data (A-F, documents with history, audit log).
 */
export const getAdminVerificationDetail = async (req, res, next) => {
  try {
    const { dealId } = req.params;
    if (!isValidObjectId(dealId)) {
      return res.status(400).json({
        success: false,
        code: "INVALID_ID",
        message: "Invalid deal identifier",
      });
    }

    const deal = await Deal.findById(dealId)
      .populate(
        "borrowerUser",
        "name email phone countryOfResidence customerType companyDetails borrowerProfile createdAt"
      )
      .lean();

    if (!deal) {
      return res.status(404).json({
        success: false,
        code: "DEAL_NOT_FOUND",
        message: "Deal not found",
      });
    }

    const verification = await ensureVerificationDoc(deal);

    const [rawDocs, auditEvents] = await Promise.all([
      DealDocument.find({ deal: deal._id })
        .select(DOC_ADMIN_SELECT)
        .sort({ createdAt: -1 })
        .lean(),
      AuditEvent.find({ deal: deal._id })
        .populate("actor", "name email role")
        .sort({ createdAt: -1 })
        .limit(100)
        .lean(),
    ]);

    const documents = rawDocs.map(serializeAdminDocument);
    const verificationObj = verification.toObject();
    const progress = computeChecklistProgress(verificationObj);

    // Collect document-level issues alongside checklist issues for complete visibility
    const docIssues = documents
      .filter(
        (d) =>
          d.verificationStatus === "rejected" ||
          d.verificationStatus === "more_info_required"
      )
      .map((d) => ({
        section: "document",
        itemKey: String(d._id),
        itemLabel: d.title,
        status: d.verificationStatus,
        description:
          d.verificationStatus === "rejected"
            ? d.rejectionReason || d.adminComments || "Document rejected"
            : d.adminComments || "More information requested for document",
        recordedByName: d.reviewedByName || "",
        recordedByEmail: d.reviewedByEmail || "",
        recordedAt: d.reviewedAt || d.updatedAt,
      }));

    return res.status(200).json({
      success: true,
      deal,
      verification: verificationObj,
      progress,
      documents,
      issues: [...(verificationObj.issuesFound || []), ...docIssues],
      auditEvents,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * PATCH /api/admin/verification/deals/:dealId/sections/:section
 * Saves updates to one verification section (borrower | property | financial | legal | risk)
 * and records immutable audit evidence of what was checked, who checked it, and issues found.
 */
export const updateVerificationSection = async (req, res, next) => {
  try {
    const { dealId, section } = req.params;
    if (!isValidObjectId(dealId)) {
      return res.status(400).json({
        success: false,
        code: "INVALID_ID",
        message: "Invalid deal identifier",
      });
    }

    const schema = SECTION_SCHEMAS[section];
    if (!schema) {
      return res.status(400).json({
        success: false,
        code: "INVALID_SECTION",
        message: "Section must be one of: borrower, property, financial, legal, risk",
      });
    }

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const errors = formatZodErrors(parsed.error);
      return res.status(400).json({
        success: false,
        code: "VALIDATION_ERROR",
        message: Object.values(errors)[0] || "Invalid verification data",
        errors,
      });
    }

    const deal = await Deal.findById(dealId)
      .populate(
        "borrowerUser",
        "name email phone countryOfResidence customerType companyDetails borrowerProfile"
      )
      .lean();

    if (!deal) {
      return res.status(404).json({
        success: false,
        code: "DEAL_NOT_FOUND",
        message: "Deal not found",
      });
    }

    const verification = await ensureVerificationDoc(deal);
    const actor = buildActorSnapshot(req.user);
    const now = new Date();
    const changedItems = [];
    const newIssues = [];

    if (section === "risk") {
      if (!verification.risk) verification.risk = {};

      for (const dimKey of RISK_DIMENSION_KEYS) {
        const incoming = parsed.data[dimKey];
        if (!incoming) continue;
        const current = verification.risk[dimKey] || { level: "unassessed", notes: "" };
        const levelChanged = incoming.level !== undefined && incoming.level !== current.level;
        const notesChanged = incoming.notes !== undefined && incoming.notes !== current.notes;

        if (levelChanged || notesChanged) {
          verification.risk[dimKey] = {
            level: incoming.level ?? current.level ?? "unassessed",
            notes: incoming.notes ?? current.notes ?? "",
            assessedBy: actor.id,
            assessedByName: actor.name,
            assessedByEmail: actor.email,
            assessedAt: now,
          };
          changedItems.push({
            key: dimKey,
            label: `${dimKey[0].toUpperCase()}${dimKey.slice(1)} Risk`,
            previousLevel: current.level || "unassessed",
            newLevel: verification.risk[dimKey].level,
          });
        }
      }

      if (
        parsed.data.internalNotes !== undefined &&
        parsed.data.internalNotes !== verification.risk.internalNotes
      ) {
        verification.risk.internalNotes = parsed.data.internalNotes;
        changedItems.push({ key: "internalNotes", label: "Internal Risk Notes" });
      }
      verification.markModified("risk");
    } else {
      if (!verification[section]) verification[section] = {};

      if (section === "legal" && parsed.data.spvUsed !== undefined) {
        const prevSpv = Boolean(verification.legal.spvUsed);
        if (prevSpv !== parsed.data.spvUsed) {
          verification.legal.spvUsed = parsed.data.spvUsed;
          changedItems.push({
            key: "spvUsed",
            label: "SPV Used",
            previousValue: String(prevSpv),
            newValue: String(parsed.data.spvUsed),
          });
          if (!parsed.data.spvUsed && verification.legal.spvDocs) {
            verification.legal.spvDocs.status = "not_applicable";
          } else if (
            parsed.data.spvUsed &&
            verification.legal.spvDocs?.status === "not_applicable"
          ) {
            verification.legal.spvDocs.status = "pending";
          }
        }
      }

      const defs = SECTION_DEFINITIONS[section] || [];
      for (const def of defs) {
        const incoming = parsed.data[def.key];
        if (!incoming) continue;

        const current = verification[section][def.key] || {
          value: "",
          status: "pending",
          notes: "",
        };

        const valueChanged = incoming.value !== undefined && incoming.value !== (current.value || "");
        const statusChanged = incoming.status !== undefined && incoming.status !== (current.status || "pending");
        const notesChanged = incoming.notes !== undefined && incoming.notes !== (current.notes || "");

        if (valueChanged || statusChanged || notesChanged) {
          const nextStatus = incoming.status ?? current.status ?? "pending";
          const nextNotes = incoming.notes ?? current.notes ?? "";
          verification[section][def.key] = {
            value: incoming.value ?? current.value ?? "",
            status: nextStatus,
            notes: nextNotes,
            checkedBy: actor.id,
            checkedByName: actor.name,
            checkedByEmail: actor.email,
            checkedAt: now,
          };
          changedItems.push({
            key: def.key,
            label: ITEM_LABELS_BY_SECTION[section]?.[def.key] || def.key,
            previousStatus: current.status || "pending",
            newStatus: nextStatus,
            note: nextNotes.slice(0, 160),
          });
          if (
            statusChanged &&
            (nextStatus === "issue_found" || nextStatus === "more_info_required")
          ) {
            newIssues.push({
              item: def.label,
              status: nextStatus,
              note: nextNotes.slice(0, 200),
            });
          }
        }
      }

      verification.markModified(section);
      syncIssuesForSection(verification, section, actor, now);
      verification.markModified("issuesFound");
    }

    // Automatically move from pending_verification -> in_review on first review action
    const prevOverallStatus = verification.status;
    if (verification.status === "pending_verification" && changedItems.length > 0) {
      verification.status = "in_review";
      await Deal.updateOne(
        { _id: deal._id },
        { $set: { verificationStatus: "in_review" } }
      );
    }

    verification.lastReviewedBy = actor.id;
    verification.lastReviewedByName = actor.name;
    verification.lastReviewedByEmail = actor.email;
    verification.lastReviewedAt = now;
    await verification.save();

    if (changedItems.length > 0) {
      const sectionLabel = `${section[0].toUpperCase()}${section.slice(1)}`;
      await logAuditEvent({
        eventType:
          newIssues.length > 0
            ? "DEAL_VERIFICATION_ISSUE_RECORDED"
            : "DEAL_VERIFICATION_UPDATED",
        entityType: "DealVerification",
        entityId: verification._id,
        dealId: deal._id,
        actor,
        summary:
          newIssues.length > 0
            ? `${sectionLabel} verification flagged ${newIssues.length} issue(s) on ${deal.dealCode}`
            : `Updated ${sectionLabel} verification (${changedItems.length} item${changedItems.length === 1 ? "" : "s"}) on ${deal.dealCode}`,
        metadata: {
          section,
          changedItems,
          issuesFlagged: newIssues,
          statusAutoAdvanced:
            prevOverallStatus !== verification.status
              ? `${prevOverallStatus} -> ${verification.status}`
              : null,
        },
      });
    }

    const verificationObj = verification.toObject();
    const auditEvents = await AuditEvent.find({ deal: deal._id })
      .populate("actor", "name email role")
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    return res.status(200).json({
      success: true,
      message: `${section[0].toUpperCase()}${section.slice(1)} verification saved`,
      verification: verificationObj,
      progress: computeChecklistProgress(verificationObj),
      auditEvents,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /api/admin/verification/deals/:dealId/decision
 * Records an admin verification status decision and authorization metadata.
 */
export const updateVerificationDecision = async (req, res, next) => {
  try {
    const { dealId } = req.params;
    if (!isValidObjectId(dealId)) {
      return res.status(400).json({
        success: false,
        code: "INVALID_ID",
        message: "Invalid deal identifier",
      });
    }

    const parsed = verificationDecisionSchema.safeParse(req.body);
    if (!parsed.success) {
      const errors = formatZodErrors(parsed.error);
      return res.status(400).json({
        success: false,
        code: "VALIDATION_ERROR",
        message: Object.values(errors)[0] || "Invalid decision payload",
        errors,
      });
    }

    const deal = await Deal.findById(dealId).populate(
      "borrowerUser",
      "name email companyDetails borrowerProfile"
    );
    if (!deal) {
      return res.status(404).json({
        success: false,
        code: "DEAL_NOT_FOUND",
        message: "Deal not found",
      });
    }

    const verification = await ensureVerificationDoc(deal);
    const actor = buildActorSnapshot(req.user);
    const now = new Date();
    const previousStatus = verification.status;
    const { status, reason, internalNotes, publishDeal } = parsed.data;
    const isFinalAuthorization = status === "approved" || status === "rejected";

    verification.status = status;
    verification.lastReviewedBy = actor.id;
    verification.lastReviewedByName = actor.name;
    verification.lastReviewedByEmail = actor.email;
    verification.lastReviewedAt = now;

    verification.decision = {
      reason: reason || verification.decision?.reason || "",
      internalNotes: internalNotes || verification.decision?.internalNotes || "",
      publishedOnApprove: status === "approved" ? Boolean(publishDeal) : false,
      authorizedBy: isFinalAuthorization ? actor.id : verification.decision?.authorizedBy || null,
      authorizedByName: isFinalAuthorization
        ? actor.name
        : verification.decision?.authorizedByName || "",
      authorizedByEmail: isFinalAuthorization
        ? actor.email
        : verification.decision?.authorizedByEmail || "",
      authorizedAt: isFinalAuthorization ? now : verification.decision?.authorizedAt || null,
    };

    if (internalNotes) {
      verification.risk = verification.risk || {};
      verification.risk.internalNotes = internalNotes;
      verification.markModified("risk");
    }

    verification.markModified("decision");
    await verification.save();

    // Sync verification status on Deal (and only publish to marketplace if an active Token Series exists)
    const dealUpdate = { verificationStatus: status };
    let publishBlockedByTokenSeries = false;
    if (status === "approved" && deal.status !== "funded" && deal.status !== "closed") {
      dealUpdate.approvedAt = now;
      dealUpdate.approvedBy = actor.id;
      if (publishDeal) {
        const activeSeries = await TokenSeries.findOne({
          deal: deal._id,
          dealVersion: Number(deal.version || 1),
          status: "active",
        }).lean();
        if (activeSeries) {
          dealUpdate.status = "open";
        } else {
          dealUpdate.status = "draft";
          publishBlockedByTokenSeries = true;
        }
      } else if (deal.status === "pending_review") {
        dealUpdate.status = "draft";
      }
    } else if (status === "rejected" && deal.status !== "funded" && deal.status !== "closed") {
      dealUpdate.status = "declined";
    }

    const updatedDeal = await Deal.findByIdAndUpdate(
      deal._id,
      { $set: dealUpdate },
      { returnDocument: "after" }
    )
      .populate(
        "borrowerUser",
        "name email phone countryOfResidence customerType companyDetails borrowerProfile createdAt"
      )
      .lean();

    const statusLabel = VERIFICATION_STATUS_LABELS[status] || status;
    const progress = computeChecklistProgress(verification.toObject());

    await logAuditEvent({
      eventType: isFinalAuthorization
        ? "DEAL_VERIFICATION_AUTHORIZED"
        : "DEAL_VERIFICATION_STATUS_CHANGED",
      entityType: "DealVerification",
      entityId: verification._id,
      dealId: deal._id,
      actor,
      summary: isFinalAuthorization
        ? `${actor.name} authorized "${statusLabel}" for ${deal.dealCode}${publishDeal && status === "approved" ? " and published to marketplace" : ""}`
        : `Changed ${deal.dealCode} verification status: ${VERIFICATION_STATUS_LABELS[previousStatus] || previousStatus} → ${statusLabel}`,
      metadata: {
        previousStatus,
        newStatus: status,
        reason,
        internalNotes: internalNotes.slice(0, 500),
        publishDeal: Boolean(publishDeal && status === "approved"),
        checklistProgress: progress,
        overallRisk: verification.risk?.overall?.level || "unassessed",
        openIssuesCount: (verification.issuesFound || []).length,
      },
    });

    const auditEvents = await AuditEvent.find({ deal: deal._id })
      .populate("actor", "name email role")
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    return res.status(200).json({
      success: true,
      message: publishBlockedByTokenSeries
        ? `${deal.dealCode} approved as Draft — create & confirm an active Token Series before publishing to the Marketplace.`
        : `${deal.dealCode} marked as ${statusLabel}`,
      publishBlockedByTokenSeries,
      deal: updatedDeal,
      verification: verification.toObject(),
      progress,
      auditEvents,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * PATCH /api/admin/verification/documents/:docId
 * Verifies, rejects, or requests more info on a deal document with full audit & version trail.
 */
export const updateDocumentVerification = async (req, res, next) => {
  try {
    const { docId } = req.params;
    if (!isValidObjectId(docId)) {
      return res.status(400).json({
        success: false,
        code: "INVALID_ID",
        message: "Invalid document identifier",
      });
    }

    const parsed = documentVerificationUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      const errors = formatZodErrors(parsed.error);
      return res.status(400).json({
        success: false,
        code: "VALIDATION_ERROR",
        message: Object.values(errors)[0] || "Invalid document verification update",
        errors,
      });
    }

    const doc = await DealDocument.findById(docId);
    if (!doc) {
      return res.status(404).json({
        success: false,
        code: "DOCUMENT_NOT_FOUND",
        message: "Document not found",
      });
    }

    const actor = buildActorSnapshot(req.user);
    const now = new Date();
    const prevStatus = doc.verificationStatus || "pending_review";

    if (parsed.data.verificationStatus !== undefined) {
      doc.verificationStatus = parsed.data.verificationStatus;
    }
    if (parsed.data.adminComments !== undefined) {
      doc.adminComments = parsed.data.adminComments;
    }
    if (parsed.data.verificationStatus === "rejected") {
      doc.rejectionReason = parsed.data.rejectionReason || "";
    } else if (parsed.data.rejectionReason !== undefined) {
      doc.rejectionReason = parsed.data.rejectionReason;
    } else if (
      parsed.data.verificationStatus === "verified" ||
      parsed.data.verificationStatus === "pending_review"
    ) {
      doc.rejectionReason = "";
    }
    if (parsed.data.isPublished !== undefined) {
      doc.isPublished = parsed.data.isPublished;
    }

    doc.reviewedBy = actor.id;
    doc.reviewedByName = actor.name;
    doc.reviewedByEmail = actor.email;
    doc.reviewedAt = now;

    // Seed initial history entry if this is a legacy document without history
    if (!Array.isArray(doc.versionHistory) || doc.versionHistory.length === 0) {
      doc.versionHistory = [
        {
          version: Number(doc.version || 1),
          fileName: doc.fileName,
          fileType: doc.fileType || "PDF",
          fileSize: Number(doc.fileSize || 0),
          verificationStatus: prevStatus,
          note: "Initial upload",
          updatedBy: doc.uploadedBy || null,
          updatedByName: "",
          updatedByEmail: "",
          updatedAt: doc.createdAt || now,
        },
      ];
    }

    const historyNote =
      doc.verificationStatus === "rejected"
        ? `Rejected: ${doc.rejectionReason}`
        : doc.adminComments || `Marked as ${doc.verificationStatus.replace(/_/g, " ")}`;

    doc.versionHistory.push({
      version: Number(doc.version || 1),
      fileName: doc.fileName,
      fileType: doc.fileType || "PDF",
      fileSize: Number(doc.fileSize || 0),
      verificationStatus: doc.verificationStatus,
      note: historyNote.slice(0, 1000),
      updatedBy: actor.id,
      updatedByName: actor.name,
      updatedByEmail: actor.email,
      updatedAt: now,
    });

    await doc.save();

    await logAuditEvent({
      eventType: "DOCUMENT_VERIFICATION_UPDATED",
      entityType: "DealDocument",
      entityId: doc._id,
      dealId: doc.deal,
      actor,
      summary: `Document "${doc.title}" marked ${doc.verificationStatus.replace(/_/g, " ")}`,
      metadata: {
        documentTitle: doc.title,
        fileName: doc.fileName,
        version: doc.version,
        previousStatus: prevStatus,
        newStatus: doc.verificationStatus,
        adminComments: doc.adminComments,
        rejectionReason: doc.rejectionReason,
      },
    });

    const auditEvents = await AuditEvent.find({ deal: doc.deal })
      .populate("actor", "name email role")
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    return res.status(200).json({
      success: true,
      message: `Document marked as ${doc.verificationStatus.replace(/_/g, " ")}`,
      document: serializeAdminDocument(doc.toObject()),
      auditEvents,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /api/admin/verification/documents/:docId/versions
 * Adds a new version entry to a document and resets verification to pending_review.
 */
export const addDocumentVersion = async (req, res, next) => {
  try {
    const { docId } = req.params;
    if (!isValidObjectId(docId)) {
      return res.status(400).json({
        success: false,
        code: "INVALID_ID",
        message: "Invalid document identifier",
      });
    }

    const parsed = documentVersionSchema.safeParse(req.body);
    if (!parsed.success) {
      const errors = formatZodErrors(parsed.error);
      return res.status(400).json({
        success: false,
        code: "VALIDATION_ERROR",
        message: Object.values(errors)[0] || "Invalid document version data",
        errors,
      });
    }

    const doc = await DealDocument.findById(docId);
    if (!doc) {
      return res.status(404).json({
        success: false,
        code: "DOCUMENT_NOT_FOUND",
        message: "Document not found",
      });
    }

    const actor = buildActorSnapshot(req.user);
    const now = new Date();

    if (!Array.isArray(doc.versionHistory) || doc.versionHistory.length === 0) {
      doc.versionHistory = [
        {
          version: Number(doc.version || 1),
          fileName: doc.fileName,
          fileType: doc.fileType || "PDF",
          fileSize: Number(doc.fileSize || 0),
          verificationStatus: doc.verificationStatus || "pending_review",
          note: "Initial upload",
          updatedBy: doc.uploadedBy || null,
          updatedByName: "",
          updatedByEmail: "",
          updatedAt: doc.createdAt || now,
        },
      ];
    }

    const nextVersion = Number(doc.version || 1) + 1;
    doc.version = nextVersion;
    doc.fileName = parsed.data.fileName;
    doc.fileType = parsed.data.fileType || doc.fileType || "PDF";
    doc.fileSize = parsed.data.fileSize || doc.fileSize || 0;
    doc.verificationStatus = "pending_review";
    doc.rejectionReason = "";
    doc.reviewedBy = null;
    doc.reviewedByName = "";
    doc.reviewedByEmail = "";
    doc.reviewedAt = null;

    doc.versionHistory.push({
      version: nextVersion,
      fileName: doc.fileName,
      fileType: doc.fileType,
      fileSize: doc.fileSize,
      verificationStatus: "pending_review",
      note: parsed.data.note || `Uploaded version v${nextVersion}`,
      updatedBy: actor.id,
      updatedByName: actor.name,
      updatedByEmail: actor.email,
      updatedAt: now,
    });

    await doc.save();

    await logAuditEvent({
      eventType: "DOCUMENT_VERSION_ADDED",
      entityType: "DealDocument",
      entityId: doc._id,
      dealId: doc.deal,
      actor,
      summary: `Uploaded v${nextVersion} for document "${doc.title}" (${doc.fileName})`,
      metadata: {
        documentTitle: doc.title,
        version: nextVersion,
        fileName: doc.fileName,
        note: parsed.data.note,
      },
    });

    const auditEvents = await AuditEvent.find({ deal: doc.deal })
      .populate("actor", "name email role")
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    return res.status(201).json({
      success: true,
      message: `Added version v${nextVersion} for ${doc.title}`,
      document: serializeAdminDocument(doc.toObject()),
      auditEvents,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/admin/verification/documents/:docId/download
 * Safe admin download endpoint: redirects only to safe http/https URLs if present,
 * otherwise returns a downloadable verification dossier summary for placeholder metadata.
 */
export const downloadAdminDocumentSummary = async (req, res, next) => {
  try {
    const { docId } = req.params;
    if (!isValidObjectId(docId)) {
      return res.status(400).json({
        success: false,
        code: "INVALID_ID",
        message: "Invalid document identifier",
      });
    }

    const doc = await DealDocument.findById(docId)
      .select(DOC_ADMIN_SELECT)
      .lean();
    if (!doc) {
      return res.status(404).json({
        success: false,
        code: "DOCUMENT_NOT_FOUND",
        message: "Document not found",
      });
    }

    if (isSafeHttpUrl(doc.fileUrl)) {
      return res.redirect(302, doc.fileUrl);
    }

    const deal = await Deal.findById(doc.deal).select("dealCode title").lean();
    const serialized = serializeAdminDocument(doc);
    const lines = [
      "ACCRELITH — DOCUMENT VERIFICATION RECORD (PROTOTYPE METADATA)",
      "==============================================================",
      `Deal:               ${deal?.dealCode || "N/A"} — ${deal?.title || "N/A"}`,
      `Document Title:     ${serialized.title}`,
      `Category:           ${serialized.category}`,
      `Placeholder File:   ${serialized.fileName} (${serialized.fileType}, ${serialized.fileSize} bytes)`,
      `Version:            v${serialized.version}`,
      `Upload Date:        ${serialized.createdAt ? new Date(serialized.createdAt).toISOString() : "N/A"}`,
      `Verification:       ${serialized.verificationStatus}`,
      `Reviewed By:        ${serialized.reviewedByName ? `${serialized.reviewedByName} (${serialized.reviewedByEmail})` : "Pending"}`,
      `Reviewed At:        ${serialized.reviewedAt ? new Date(serialized.reviewedAt).toISOString() : "N/A"}`,
      `Admin Comments:     ${serialized.adminComments || "None"}`,
      `Rejection Reason:   ${serialized.rejectionReason || "None"}`,
      "",
      "VERSION HISTORY",
      "---------------",
      ...serialized.versionHistory.map(
        (h) =>
          `v${h.version} | ${h.fileName} | ${h.verificationStatus} | ${h.updatedByName || h.updatedByEmail || "System"} | ${h.updatedAt ? new Date(h.updatedAt).toISOString() : "N/A"} | ${h.note || ""}`
      ),
      "",
      "NOTE: No binary document file is attached in this Web2 demo prototype.",
    ];

    const downloadName = sanitizeDownloadFilename(
      `${deal?.dealCode || "deal"}-${serialized.title}-v${serialized.version}.txt`
    );
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${downloadName}"`);
    return res.status(200).send(lines.join("\n"));
  } catch (error) {
    return next(error);
  }
};
