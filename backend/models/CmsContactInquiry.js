import mongoose from "mongoose";

const cmsContactInquirySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 40,
      default: "",
    },
    company: {
      type: String,
      trim: true,
      maxlength: 140,
      default: "",
    },
    category: {
      type: String,
      enum: ["general", "investor", "borrower", "partnership", "support", "press"],
      default: "general",
      index: true,
    },
    subject: {
      type: String,
      required: true,
      trim: true,
      maxlength: 180,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 4000,
    },
    status: {
      type: String,
      enum: ["new", "in_progress", "resolved", "archived"],
      default: "new",
      index: true,
    },
    adminNotes: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: "",
    },
    handledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

cmsContactInquirySchema.index({ status: 1, createdAt: -1 });

const CmsContactInquiry =
  mongoose.models.CmsContactInquiry ||
  mongoose.model("CmsContactInquiry", cmsContactInquirySchema);

export default CmsContactInquiry;
