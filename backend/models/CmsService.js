import mongoose from "mongoose";

const cmsServiceSchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      maxlength: 120,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    category: {
      type: String,
      enum: ["service", "product", "solution"],
      default: "service",
      index: true,
    },
    tagline: {
      type: String,
      trim: true,
      maxlength: 220,
      default: "",
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    features: {
      type: [String],
      default: [],
    },
    pricingLabel: {
      type: String,
      trim: true,
      maxlength: 120,
      default: "Custom Pricing",
    },
    priceAmount: {
      type: Number,
      min: 0,
      default: null,
    },
    currency: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: 5,
      default: "USD",
    },
    billingPeriod: {
      type: String,
      trim: true,
      maxlength: 60,
      default: "",
    },
    ctaText: {
      type: String,
      trim: true,
      maxlength: 60,
      default: "Learn More",
    },
    ctaUrl: {
      type: String,
      trim: true,
      maxlength: 300,
      default: "/contact",
    },
    mediaUrl: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },
    iconName: {
      type: String,
      trim: true,
      maxlength: 40,
      default: "Layers",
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

cmsServiceSchema.index({ isPublished: 1, sortOrder: 1, createdAt: -1 });

const CmsService =
  mongoose.models.CmsService || mongoose.model("CmsService", cmsServiceSchema);

export default CmsService;
