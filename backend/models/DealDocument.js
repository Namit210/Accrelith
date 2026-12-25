
import mongoose from "mongoose";

const dealDocumentSchema = new mongoose.Schema(
  {
    deal: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Deal",
      required: true,
      index: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
    },

    category: {
      type: String,
      enum: [
        "loan_summary",
        "property",
        "financial",
        "legal",
        "due_diligence",
        "monthly_financial",
        "quarterly_report",
        "bank_statement",
        "valuation_update",
        "insurance",
        "inspection_report",
        "compliance_certificate",
        "other",
      ],
      required: true,
    },

    description: {
      type: String,
      default: "",
    },

    fileName: {
      type: String,
      required: true,
    },

    fileUrl: {
      type: String,
      default: "",
    },

    fileType: {
      type: String,
      default: "PDF",
    },

    fileSize: {
      type: Number,
      default: 0,
    },

    visibility: {
      type: String,
      enum: ["public", "investors", "admin"],
      default: "investors",
    },

    isPublished: {
      type: Boolean,
      default: false,
    },

    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },

    submittedByName: {
      type: String,
      trim: true,
      default: "",
    },

    submittedByRole: {
      type: String,
      enum: ["", "borrower", "admin", "servicing_officer", "other"],
      default: "",
    },

    servicingStage: {
      type: Boolean,
      default: false,
      index: true,
    },

    documentHash: {
      type: String,
      trim: true,
      maxlength: 128,
      default: "",
    },

    version: {
      type: Number,
      default: 1,
      min: 1,
    },

    verificationStatus: {
      type: String,
      enum: ["pending_review", "verified", "rejected", "more_info_required"],
      default: "pending_review",
      index: true,
    },

    adminComments: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: "",
    },

    rejectionReason: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },

    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    reviewedByName: {
      type: String,
      trim: true,
      default: "",
    },

    reviewedByEmail: {
      type: String,
      trim: true,
      default: "",
    },

    reviewedAt: {
      type: Date,
      default: null,
    },

    versionHistory: {
      type: [
        new mongoose.Schema(
          {
            version: { type: Number, required: true, min: 1 },
            fileName: { type: String, required: true },
            fileType: { type: String, default: "PDF" },
            fileSize: { type: Number, default: 0 },
            verificationStatus: {
              type: String,
              enum: ["pending_review", "verified", "rejected", "more_info_required"],
              default: "pending_review",
            },
            note: { type: String, trim: true, maxlength: 1000, default: "" },
            updatedBy: {
              type: mongoose.Schema.Types.ObjectId,
              ref: "User",
              default: null,
            },
            updatedByName: { type: String, trim: true, default: "" },
            updatedByEmail: { type: String, trim: true, default: "" },
            updatedAt: { type: Date, default: Date.now },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

dealDocumentSchema.index({ deal: 1, isPublished: 1, visibility: 1, createdAt: -1 });

const DealDocument =
  mongoose.models.DealDocument ||
  mongoose.model("DealDocument", dealDocumentSchema);

export default DealDocument;
