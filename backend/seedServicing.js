import dotenv from "dotenv";
import mongoose from "mongoose";
import connectDB from "./config/db.js";
import AuditEvent from "./models/AuditEvent.js";
import Deal from "./models/Deal.js";
import DealDocument from "./models/DealDocument.js";
import Investment from "./models/Investment.js";
import LoanServicing from "./models/LoanServicing.js";
import User from "./models/User.js";
import {
  addMonths,
  evaluateAndSyncAlerts,
  generateRepaymentSchedule,
  recomputeLoanMetrics,
} from "./utils/servicingValidation.js";

dotenv.config();

const seedServicing = async () => {
  if (
    process.env.NODE_ENV === "production" &&
    !process.argv.includes("--force")
  ) {
    console.error("Refusing to run seedServicing in production without --force flag.");
    process.exit(1);
  }

  try {
    await connectDB();

    const admin = await User.findOne({ role: "admin" }).lean();
    const investor = await User.findOne({ email: "investor@credifi.demo" }).lean();
    const borrower = await User.findOne({ email: "borrower@credifi.demo" }).lean();

    if (!admin) {
      console.log("No admin user found. Run `npm run seed:users` first.");
      return;
    }

    const now = new Date("2026-12-20T12:00:00Z");

    const seededFundedDeals = [
      {
        loanId: "ACC-0042",
        dealCode: "ACC-0042",
        title: "Austin Commercial Property Loan",
        borrowerName: "ABC Properties Ltd.",
        assetType: "commercial",
        location: "Austin, Texas, USA",
        description:
          "Funded commercial office & retail property loan in downtown Austin secured by first-lien mortgage.",
        targetAPY: 10.5,
        durationMonths: 12,
        minimumInvestment: 250,
        targetAmount: 100000,
        fundedAmount: 100000,
        LTV: 58.0,
        status: "funded",
        verificationStatus: "approved",
        loanStatus: "attention_required",
        startDate: new Date("2026-09-01T00:00:00Z"),
        repaymentStructure: "interest_only_bullet",
        investorAllocation: 25000,
      },
      {
        loanId: "ACC-0045",
        dealCode: "ACC-0045",
        title: "Denver Logistics Equipment Facility",
        borrowerName: "Summit Industrial Holdings LLC",
        assetType: "industrial",
        location: "Denver, Colorado, USA",
        description:
          "Asset-backed debt facility secured by warehouse robotics and industrial fleet equipment.",
        targetAPY: 11.2,
        durationMonths: 18,
        minimumInvestment: 500,
        targetAmount: 250000,
        fundedAmount: 250000,
        LTV: 52.5,
        status: "funded",
        verificationStatus: "approved",
        loanStatus: "active",
        startDate: new Date("2026-10-01T00:00:00Z"),
        repaymentStructure: "interest_only_bullet",
        investorAllocation: 40000,
      },
      {
        loanId: "ACC-0048",
        dealCode: "ACC-0048",
        title: "Tampa Multifamily Rehab Bridge",
        borrowerName: "Bayshore Residential Partners",
        assetType: "multifamily",
        location: "Tampa, Florida, USA",
        description:
          "18-month rehab bridge facility secured by a 24-unit multifamily apartment community.",
        targetAPY: 12.0,
        durationMonths: 18,
        minimumInvestment: 250,
        targetAmount: 400000,
        fundedAmount: 400000,
        LTV: 63.0,
        status: "funded",
        verificationStatus: "approved",
        loanStatus: "delinquent",
        startDate: new Date("2026-08-01T00:00:00Z"),
        repaymentStructure: "interest_only_bullet",
        investorAllocation: 15000,
      },
    ];

    for (const def of seededFundedDeals) {
      let deal = await Deal.findOne({ dealCode: def.dealCode });
      if (!deal) {
        deal = await Deal.create({
          dealCode: def.dealCode,
          title: def.title,
          borrowerName: def.borrowerName,
          assetType: def.assetType,
          location: def.location,
          description: def.description,
          targetAPY: def.targetAPY,
          durationMonths: def.durationMonths,
          minimumInvestment: def.minimumInvestment,
          targetAmount: def.targetAmount,
          fundedAmount: def.fundedAmount,
          LTV: def.LTV,
          status: def.status,
          verificationStatus: def.verificationStatus,
          borrowerUser: borrower ? borrower._id : null,
          approvedAt: def.startDate,
          approvedBy: admin._id,
        });
      }

      if (investor) {
        const existingInv = await Investment.exists({
          investor: investor._id,
          deal: deal._id,
        });
        if (!existingInv) {
          await Investment.create({
            investor: investor._id,
            deal: deal._id,
            amount: def.investorAllocation,
            status: "simulated",
            note: "Seeded demo position for loan servicing visibility",
          });
        }
      }

      const existingProfile = await LoanServicing.findOne({ loanId: def.loanId });
      if (existingProfile) continue;

      const schedule = generateRepaymentSchedule({
        principalAmount: def.targetAmount,
        interestRate: def.targetAPY,
        durationMonths: def.durationMonths,
        startDate: def.startDate,
        structure: def.repaymentStructure,
        now,
      });

      if (def.loanId === "ACC-0042") {
        // Months 1 & 2 paid, Month 3 due/paid partial, rest upcoming
        schedule[0].status = "paid";
        schedule[0].actualReceived = schedule[0].expectedTotal;
        schedule[0].paymentDate = new Date("2026-10-01T10:00:00Z");
        schedule[0].referenceCode = "REP-0042-01";
        schedule[0].onChainRef = "0x9f3a81e2c4b7d1098a5f014e7d21c6a0b44e0042";
        schedule[0].verifiedBy = admin._id;
        schedule[0].verifiedByName = admin.name;
        schedule[0].verifiedAt = new Date("2026-10-02T14:00:00Z");

        schedule[1].status = "paid";
        schedule[1].actualReceived = schedule[1].expectedTotal;
        schedule[1].paymentDate = new Date("2026-11-01T09:30:00Z");
        schedule[1].referenceCode = "REP-0042-02";
        schedule[1].verifiedBy = admin._id;
        schedule[1].verifiedByName = admin.name;
        schedule[1].verifiedAt = new Date("2026-11-02T11:15:00Z");

        schedule[2].status = "paid";
        schedule[2].actualReceived = schedule[2].expectedTotal;
        schedule[2].paymentDate = new Date("2026-12-01T11:00:00Z");
        schedule[2].referenceCode = "REP-0042-03";
        schedule[2].verifiedBy = admin._id;
        schedule[2].verifiedByName = admin.name;
        schedule[2].verifiedAt = new Date("2026-12-02T16:20:00Z");

        schedule[3].status = "due";
      } else if (def.loanId === "ACC-0045") {
        schedule[0].status = "paid";
        schedule[0].actualReceived = schedule[0].expectedTotal;
        schedule[0].paymentDate = new Date("2026-11-01T10:00:00Z");
        schedule[0].referenceCode = "REP-0045-01";
        schedule[0].verifiedBy = admin._id;
        schedule[0].verifiedByName = admin.name;
        schedule[0].verifiedAt = new Date("2026-11-01T17:00:00Z");

        schedule[1].status = "paid";
        schedule[1].actualReceived = schedule[1].expectedTotal;
        schedule[1].paymentDate = new Date("2026-12-01T10:00:00Z");
        schedule[1].referenceCode = "REP-0045-02";
        schedule[1].verifiedBy = admin._id;
        schedule[1].verifiedByName = admin.name;
        schedule[1].verifiedAt = new Date("2026-12-02T10:00:00Z");

        schedule[2].status = "upcoming";
      } else if (def.loanId === "ACC-0048") {
        schedule[0].status = "paid";
        schedule[0].actualReceived = schedule[0].expectedTotal;
        schedule[0].paymentDate = new Date("2026-09-01T12:00:00Z");
        schedule[0].referenceCode = "REP-0048-01";
        schedule[0].verifiedBy = admin._id;
        schedule[0].verifiedByName = admin.name;
        schedule[0].verifiedAt = new Date("2026-09-02T12:00:00Z");

        schedule[1].status = "paid";
        schedule[1].actualReceived = schedule[1].expectedTotal;
        schedule[1].paymentDate = new Date("2026-10-02T12:00:00Z");
        schedule[1].referenceCode = "REP-0048-02";
        schedule[1].verifiedBy = admin._id;
        schedule[1].verifiedByName = admin.name;
        schedule[1].verifiedAt = new Date("2026-10-03T09:00:00Z");

        schedule[2].status = "partially_paid";
        schedule[2].actualReceived = 2000;
        schedule[2].paymentDate = new Date("2026-11-05T15:00:00Z");
        schedule[2].referenceCode = "REP-0048-03P";
        schedule[2].verificationNote = "Borrower remitted partial interest; balance under review.";

        schedule[3].status = "overdue";
      }

      const profile = new LoanServicing({
        loanId: def.loanId,
        deal: deal._id,
        borrowerName: def.borrowerName,
        dealName: def.title,
        principalAmount: def.targetAmount,
        outstandingAmount: def.targetAmount,
        interestRate: def.targetAPY,
        durationMonths: def.durationMonths,
        repaymentStructure: def.repaymentStructure,
        startDate: def.startDate,
        maturityDate: addMonths(def.startDate, def.durationMonths),
        loanStatus: def.loanStatus,
        summaryNotes:
          def.loanId === "ACC-0042"
            ? "Occupancy dip flagged in December 2026 report; updated operating plan requested."
            : def.loanId === "ACC-0045"
              ? "All repayments current; covenants compliant."
              : "Installment #4 overdue and partial #3 under follow-up with borrower.",
        assignedOfficer: admin._id,
        assignedOfficerName: admin.name,
        assignedOfficerEmail: admin.email,
        repaymentSchedule: schedule,
        performanceReports:
          def.loanId === "ACC-0042"
            ? [
                {
                  reportingPeriod: "December 2026",
                  status: "requires_attention",
                  projectProgress: "Tenant fit-out phase 85% complete.",
                  revenueSummary: "Rental revenue down 8% MoM due to two suite vacancies.",
                  cashFlowStatus: "Sufficient for current interest, buffer tightening.",
                  financialObligationsStatus: "All scheduled payments verified through Dec 1.",
                  observation:
                    "Property occupancy has decreased compared with the previous reporting period. The borrower has been asked to submit an updated financial statement and operating plan.",
                  issuesIdentified: "Two mid-size retail suites awaiting replacement leases.",
                  recordedBy: admin._id,
                  recordedByName: admin.name,
                  recordedByEmail: admin.email,
                  recordedAt: new Date("2026-12-12T10:30:00Z"),
                  publishedToInvestors: true,
                },
              ]
            : def.loanId === "ACC-0045"
              ? [
                  {
                    reportingPeriod: "December 2026",
                    status: "on_track",
                    projectProgress: "Fleet deployment 100% operational.",
                    revenueSummary: "Logistics utilization at 94%, exceeding underwritten forecast.",
                    cashFlowStatus: "Strong debt-service coverage (1.58x DSCR).",
                    financialObligationsStatus: "Fully compliant.",
                    observation:
                      "Equipment utilization remains healthy and revenue collections exceed projections.",
                    recordedBy: admin._id,
                    recordedByName: admin.name,
                    recordedByEmail: admin.email,
                    recordedAt: new Date("2026-12-14T15:00:00Z"),
                    publishedToInvestors: true,
                  },
                ]
              : [
                  {
                    reportingPeriod: "December 2026",
                    status: "critical",
                    projectProgress: "Unit renovations delayed by 6 weeks due to HVAC supply.",
                    revenueSummary: "Projected rent ramp delayed to Q1 2027.",
                    cashFlowStatus: "Tight liquidity reserve; borrower seeking bridge extension discussion.",
                    financialObligationsStatus: "Partial payment on Installment #3; #4 overdue.",
                    observation:
                      "Construction delays pushed leasing schedule back. Servicing team initiated heightened monitoring and repayment follow-up.",
                    issuesIdentified: "Contractor delay and overdue monthly interest installment.",
                    recordedBy: admin._id,
                    recordedByName: admin.name,
                    recordedByEmail: admin.email,
                    recordedAt: new Date("2026-12-18T11:00:00Z"),
                    publishedToInvestors: true,
                  },
                ],
        collaterals:
          def.loanId === "ACC-0042"
            ? [
                {
                  assetName: "Austin Commercial Property (400 Congress Plaza)",
                  assetType: "commercial_property",
                  description: "First-lien mortgage on 3-story commercial office & retail building.",
                  latestValuation: 175000,
                  previousValuation: 180000,
                  valuationDate: new Date("2026-11-15T00:00:00Z"),
                  insuranceProvider: "LoneStar Commercial Mutual",
                  insuranceStatus: "valid",
                  insuranceExpiryDate: new Date("2027-09-01T00:00:00Z"),
                  conditionStatus: "good",
                  lastInspectionDate: new Date("2026-09-20T00:00:00Z"),
                  lienStatus: "perfected",
                  ownershipNotes: "Title verified and UCC/mortgage lien recorded.",
                  valueChangeNotes: "Minor 2.7% softening due to temporary vacancy.",
                  updatedByName: admin.name,
                  updatedAt: new Date("2026-12-12T10:30:00Z"),
                },
              ]
            : def.loanId === "ACC-0045"
              ? [
                  {
                    assetName: "Denver Automated Warehouse Equipment Pool",
                    assetType: "equipment",
                    description: "Senior perfected lien over 14 automated pallet movers and racks.",
                    latestValuation: 480000,
                    previousValuation: 475000,
                    valuationDate: new Date("2026-12-01T00:00:00Z"),
                    insuranceProvider: "Rocky Mountain Casualty",
                    insuranceStatus: "valid",
                    insuranceExpiryDate: new Date("2027-10-01T00:00:00Z"),
                    conditionStatus: "good",
                    lastInspectionDate: new Date("2026-11-28T00:00:00Z"),
                    lienStatus: "perfected",
                    ownershipNotes: "UCC-1 filing active and verified.",
                    updatedByName: admin.name,
                    updatedAt: new Date("2026-12-10T09:00:00Z"),
                  },
                ]
              : [
                  {
                    assetName: "Tampa Bayshore 24-Unit Multifamily",
                    assetType: "residential_property",
                    description: "First mortgage secured against 24-unit apartment asset.",
                    latestValuation: 590000,
                    previousValuation: 680000,
                    valuationDate: new Date("2026-12-05T00:00:00Z"),
                    insuranceProvider: "Gulf Coast Underwriters",
                    insuranceStatus: "expiring_soon",
                    insuranceExpiryDate: new Date("2027-01-10T00:00:00Z"),
                    conditionStatus: "requires_inspection",
                    lastInspectionDate: new Date("2026-08-05T00:00:00Z"),
                    lienStatus: "perfected",
                    ownershipNotes: "Ownership verified; updated renovation inspection due.",
                    valueChangeNotes: "As-is appraisal adjusted down 13.2% pending rehab completion.",
                    updatedByName: admin.name,
                    updatedAt: new Date("2026-12-18T11:00:00Z"),
                  },
                ],
        covenants:
          def.loanId === "ACC-0042"
            ? [
                {
                  name: "Insurance validity",
                  category: "insurance",
                  threshold: "Active policy",
                  currentValue: "Valid until Sep 2027",
                  dueDate: new Date("2027-09-01T00:00:00Z"),
                  status: "compliant",
                  notes: "Verified hazard and general liability policy.",
                  lastCheckedByName: admin.name,
                  lastCheckedAt: new Date("2026-12-15T10:00:00Z"),
                },
                {
                  name: "Quarterly financial report",
                  category: "reporting",
                  threshold: "Due within 15 days of quarter end",
                  currentValue: "Awaiting Q4 filing",
                  dueDate: new Date("2027-01-15T00:00:00Z"),
                  status: "pending",
                  notes: "Borrower requested to submit early with updated operating plan.",
                  lastCheckedByName: admin.name,
                  lastCheckedAt: new Date("2026-12-15T10:00:00Z"),
                },
                {
                  name: "Minimum DSCR",
                  category: "financial",
                  threshold: ">= 1.25x",
                  currentValue: "1.29x",
                  dueDate: new Date("2027-01-15T00:00:00Z"),
                  status: "compliant",
                  notes: "Still above covenant floor; monitoring closely due to vacancy dip.",
                  lastCheckedByName: admin.name,
                  lastCheckedAt: new Date("2026-12-12T10:00:00Z"),
                },
                {
                  name: "Collateral inspection",
                  category: "collateral",
                  threshold: "Semi-annual",
                  currentValue: "Scheduled Q1 2027",
                  dueDate: new Date("2027-03-01T00:00:00Z"),
                  status: "due",
                  notes: "Site walk scheduled with third-party inspector.",
                  lastCheckedByName: admin.name,
                  lastCheckedAt: new Date("2026-12-12T10:00:00Z"),
                },
              ]
            : def.loanId === "ACC-0045"
              ? [
                  {
                    name: "Insurance validity",
                    category: "insurance",
                    threshold: "Active equipment coverage",
                    currentValue: "Valid until Oct 2027",
                    status: "compliant",
                    notes: "All-risk policy verified.",
                    lastCheckedByName: admin.name,
                    lastCheckedAt: new Date("2026-12-10T10:00:00Z"),
                  },
                  {
                    name: "Minimum DSCR",
                    category: "financial",
                    threshold: ">= 1.25x",
                    currentValue: "1.58x",
                    status: "compliant",
                    notes: "Comfortable coverage cushion.",
                    lastCheckedByName: admin.name,
                    lastCheckedAt: new Date("2026-12-14T10:00:00Z"),
                  },
                ]
              : [
                  {
                    name: "Minimum DSCR",
                    category: "financial",
                    threshold: ">= 1.20x",
                    currentValue: "0.94x",
                    dueDate: new Date("2026-12-15T00:00:00Z"),
                    status: "violated",
                    notes:
                      "Below agreement floor due to delayed unit turnover. Flagged for review — does not automatically trigger default.",
                    lastCheckedByName: admin.name,
                    lastCheckedAt: new Date("2026-12-18T11:00:00Z"),
                  },
                  {
                    name: "Insurance validity",
                    category: "insurance",
                    threshold: "Active builder's risk policy",
                    currentValue: "Expiring Jan 2027",
                    dueDate: new Date("2027-01-10T00:00:00Z"),
                    status: "pending",
                    notes: "Renewal quote requested from borrower broker.",
                    lastCheckedByName: admin.name,
                    lastCheckedAt: new Date("2026-12-18T11:00:00Z"),
                  },
                ],
        communications:
          def.loanId === "ACC-0042"
            ? [
                {
                  direction: "outbound",
                  channel: "email",
                  category: "financial_explanation",
                  subject: "Request for updated operating plan & Q4 financials",
                  message:
                    "Hi ABC Properties team, following our December 2026 review we noticed property occupancy softened slightly. Please submit an updated financial statement and leasing operating plan by Dec 28.",
                  participants: "ABC Properties Ltd.",
                  status: "awaiting_reply",
                  visibleToBorrower: true,
                  loggedBy: admin._id,
                  loggedByName: admin.name,
                  loggedByEmail: admin.email,
                  loggedAt: new Date("2026-12-15T14:00:00Z"),
                },
                {
                  direction: "outbound",
                  channel: "portal_message",
                  category: "collateral_update",
                  subject: "Insurance document renewal confirmation",
                  message: "Please confirm your current hazard insurance binder remains active through Q3 2027.",
                  participants: "ABC Properties Ltd.",
                  status: "closed",
                  visibleToBorrower: true,
                  loggedBy: admin._id,
                  loggedByName: admin.name,
                  loggedByEmail: admin.email,
                  loggedAt: new Date("2026-12-15T09:00:00Z"),
                },
              ]
            : def.loanId === "ACC-0048"
              ? [
                  {
                    direction: "outbound",
                    channel: "phone",
                    category: "repayment_difficulty",
                    subject: "Overdue Installment #4 & Partial #3 follow-up",
                    message:
                      "Spoke with Bayshore CFO regarding delayed HVAC delivery and partial November interest. Borrower committed to submitting a revised catch-up payment schedule by Dec 27.",
                    participants: "Bayshore Residential Partners",
                    status: "awaiting_reply",
                    visibleToBorrower: true,
                    loggedBy: admin._id,
                    loggedByName: admin.name,
                    loggedByEmail: admin.email,
                    loggedAt: new Date("2026-12-19T16:30:00Z"),
                  },
                ]
              : [],
        investorUpdates:
          def.loanId === "ACC-0042"
            ? [
                {
                  eventType: "monitoring_completed",
                  statusBadge: "attention_required",
                  title: "Latest servicing update",
                  summary:
                    "The servicing team has identified a decline in the property's occupancy rate. The borrower has been contacted and requested to submit an updated financial performance report.",
                  actionsTaken: [
                    "Financial performance reviewed.",
                    "Borrower contacted for clarification.",
                    "Updated report requested.",
                  ],
                  nextUpdate: "After report review",
                  published: true,
                  publishedBy: admin._id,
                  publishedByName: admin.name,
                  publishedAt: new Date("2026-12-16T12:00:00Z"),
                },
              ]
            : def.loanId === "ACC-0045"
              ? [
                  {
                    eventType: "monitoring_completed",
                    statusBadge: "on_track",
                    title: "December 2026 monitoring completed",
                    summary:
                      "All scheduled interest payments are verified current and equipment utilization stands at 94%. Covenants remain fully compliant.",
                    actionsTaken: [
                      "Installment #2 verified paid.",
                      "DSCR confirmed at 1.58x.",
                      "Insurance policy verified active.",
                    ],
                    nextUpdate: "Next monthly reporting cycle",
                    published: true,
                    publishedBy: admin._id,
                    publishedByName: admin.name,
                    publishedAt: new Date("2026-12-14T15:30:00Z"),
                  },
                ]
              : [
                  {
                    eventType: "repayment_issue",
                    statusBadge: "critical",
                    title: "Repayment delay & covenant review underway",
                    summary:
                      "Installment #4 is overdue and DSCR dipped below the covenant floor following renovation supply delays. The servicing team has contacted the borrower and flagged the covenant for review under the loan agreement.",
                    actionsTaken: [
                      "Overdue repayment alert escalated.",
                      "Covenant breach flagged for review (not automatic default).",
                      "Borrower contacted for revised catch-up plan.",
                    ],
                    nextUpdate: "Following borrower catch-up plan review",
                    published: true,
                    publishedBy: admin._id,
                    publishedByName: admin.name,
                    publishedAt: new Date("2026-12-19T17:00:00Z"),
                  },
                ],
        onChainAuditRefs: [
          {
            label: `${def.loanId} Servicing Profile Initialization Hash`,
            eventType: "servicing_init",
            network: "Demo Registry (Illustrative)",
            txHash: `0x7a4e91c2b80f3d11${def.loanId.replace(/[^A-Z0-9]/g, "").toLowerCase()}88f4c`,
            note: "Tamper-evident hash anchoring initial loan servicing record. Off-chain documents stay private.",
            recordedByName: admin.name,
            recordedAt: def.startDate,
          },
        ],
        lastMonitoredAt: new Date("2026-12-18T12:00:00Z"),
        lastMonitoredByName: admin.name,
      });

      recomputeLoanMetrics(profile);
      evaluateAndSyncAlerts(profile, now);
      await profile.save();

      // Seed continuous servicing documents & activity log entries for ACC-0042
      if (def.loanId === "ACC-0042") {
        const docs = [
          {
            title: "December 2026 Financial Report",
            category: "monthly_financial",
            description: "Monthly income statement, rent roll, and occupancy report.",
            fileName: "abc-properties-dec-2026-financials.pdf",
            fileType: "PDF",
            fileSize: 412000,
            visibility: "investors",
            isPublished: true,
            uploadedBy: borrower ? borrower._id : admin._id,
            submittedByName: "ABC Properties Ltd.",
            submittedByRole: "borrower",
            servicingStage: true,
            verificationStatus: "verified",
            adminComments: "Reviewed; occupancy dip noted in performance monitoring.",
            reviewedBy: admin._id,
            reviewedByName: admin.name,
            reviewedByEmail: admin.email,
            reviewedAt: new Date("2026-12-12T10:30:00Z"),
            documentHash: "sha256:8e4c19a2d7b3f104e98a6c2d5b7f1e0a3c8d4e9f",
            createdAt: new Date("2026-12-10T09:00:00Z"),
          },
          {
            title: "Commercial Hazard Insurance Certificate",
            category: "insurance",
            description: "Renewed hazard and liability policy binder.",
            fileName: "austin-commercial-insurance-2027.pdf",
            fileType: "PDF",
            fileSize: 285000,
            visibility: "investors",
            isPublished: true,
            uploadedBy: borrower ? borrower._id : admin._id,
            submittedByName: "ABC Properties Ltd.",
            submittedByRole: "borrower",
            servicingStage: true,
            verificationStatus: "verified",
            adminComments: "Policy valid through Sep 1, 2027.",
            reviewedBy: admin._id,
            reviewedByName: admin.name,
            reviewedByEmail: admin.email,
            reviewedAt: new Date("2026-12-19T11:00:00Z"),
            createdAt: new Date("2026-12-18T14:20:00Z"),
          },
        ];

        for (const d of docs) {
          await DealDocument.create({ deal: deal._id, ...d });
        }

        await AuditEvent.insertMany([
          {
            eventType: "SERVICING_DOCUMENT_UPLOADED",
            entityType: "DealDocument",
            entityId: profile._id,
            deal: deal._id,
            actor: borrower ? borrower._id : admin._id,
            actorRole: "borrower",
            actorName: "ABC Properties Ltd.",
            summary: "Financial report uploaded",
            createdAt: new Date("2026-12-10T09:00:00Z"),
          },
          {
            eventType: "SERVICING_DOCUMENT_REVIEWED",
            entityType: "DealDocument",
            entityId: profile._id,
            deal: deal._id,
            actor: admin._id,
            actorRole: "admin",
            actorEmail: admin.email,
            actorName: "Servicing Officer",
            summary: "Financial report reviewed",
            createdAt: new Date("2026-12-12T10:30:00Z"),
          },
          {
            eventType: "BORROWER_COMMUNICATION_LOGGED",
            entityType: "LoanServicing",
            entityId: profile._id,
            deal: deal._id,
            actor: admin._id,
            actorRole: "admin",
            actorEmail: admin.email,
            actorName: "Servicing Officer",
            summary: "Insurance document requested",
            createdAt: new Date("2026-12-15T09:00:00Z"),
          },
          {
            eventType: "SERVICING_DOCUMENT_UPLOADED",
            entityType: "DealDocument",
            entityId: profile._id,
            deal: deal._id,
            actor: borrower ? borrower._id : admin._id,
            actorRole: "borrower",
            actorName: "ABC Properties Ltd.",
            summary: "Insurance document received",
            createdAt: new Date("2026-12-18T14:20:00Z"),
          },
        ]);
      } else {
        await AuditEvent.create({
          eventType: "LOAN_SERVICING_CREATED",
          entityType: "LoanServicing",
          entityId: profile._id,
          deal: deal._id,
          actor: admin._id,
          actorRole: "admin",
          actorEmail: admin.email,
          actorName: admin.name,
          summary: `Servicing profile ${def.loanId} initialized for ${def.title}`,
        });
      }
    }

    console.log("Loan Servicing demo records seeded successfully (ACC-0042, ACC-0045, ACC-0048)!");
  } catch (error) {
    console.error("Servicing seeding failed:", error);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
};

seedServicing();
