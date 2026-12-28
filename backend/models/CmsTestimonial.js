import mongoose from "mongoose";

const cmsTestimonialSchema = new mongoose.Schema(
  {
    authorName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    authorRole: {
      type: String,
      trim: true,
      maxlength: 120,
      default: "",
    },
    companyName: {
      type: String,
      trim: true,
      maxlength: 140,
      default: "",
    },
    category: {
      type: String,
      enum: ["investor", "borrower", "partner", "institutional"],
      default: "investor",
      index: true,
    },
    rating: {
      type: Number,
      min: 1,
      max: 5,
      default: 5,
    },
    headline: {
      type: String,
      trim: true,
      maxlength: 180,
      default: "",
    },
    quote: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1500,
    },
    avatarUrl: {
      type: String,
      trim: true,
      maxlength: 1000,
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

cmsTestimonialSchema.index({ isPublished: 1, sortOrder: 1, createdAt: -1 });

const CmsTestimonial =
  mongoose.models.CmsTestimonial ||
  mongoose.model("CmsTestimonial", cmsTestimonialSchema);

export default CmsTestimonial;
