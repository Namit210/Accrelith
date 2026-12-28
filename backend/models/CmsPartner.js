import mongoose from "mongoose";

const cmsPartnerSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    partnerType: {
      type: String,
      enum: ["client", "partner", "strategic_alliance", "collaboration"],
      default: "partner",
      index: true,
    },
    industry: {
      type: String,
      trim: true,
      maxlength: 100,
      default: "",
    },
    description: {
      type: String,
      trim: true,
      maxlength: 800,
      default: "",
    },
    logoUrl: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },
    websiteUrl: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    isPublished: {
      type: Boolean,
      default: true,
      index: true,
    },
    sortOrder: {
      type: Number,
      default: 0,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

cmsPartnerSchema.index({ isPublished: 1, sortOrder: 1, createdAt: -1 });

const CmsPartner =
  mongoose.models.CmsPartner || mongoose.model("CmsPartner", cmsPartnerSchema);

export default CmsPartner;
