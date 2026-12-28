import mongoose from "mongoose";

const cmsCareerSchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      maxlength: 140,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    department: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    location: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    workMode: {
      type: String,
      enum: ["onsite", "hybrid", "remote"],
      default: "hybrid",
    },
    employmentType: {
      type: String,
      enum: ["full_time", "part_time", "internship", "contract"],
      default: "full_time",
      index: true,
    },
    experienceLevel: {
      type: String,
      trim: true,
      maxlength: 80,
      default: "Mid-Level",
    },
    compensation: {
      type: String,
      trim: true,
      maxlength: 120,
      default: "Competitive",
    },
    summary: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1500,
    },
    responsibilities: {
      type: [String],
      default: [],
    },
    requirements: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: ["open", "paused", "closed"],
      default: "open",
      index: true,
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    applicationDeadline: {
      type: Date,
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

cmsCareerSchema.index({ status: 1, createdAt: -1 });

const CmsCareer =
  mongoose.models.CmsCareer || mongoose.model("CmsCareer", cmsCareerSchema);

export default CmsCareer;
