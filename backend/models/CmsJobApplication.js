import mongoose from "mongoose";

const cmsJobApplicationSchema = new mongoose.Schema(
  {
    job: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CmsCareer",
      required: true,
      index: true,
    },
    jobTitle: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    applicantName: {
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
    location: {
      type: String,
      trim: true,
      maxlength: 120,
      default: "",
    },
    yearsExperience: {
      type: String,
      trim: true,
      maxlength: 40,
      default: "",
    },
    linkedinUrl: {
      type: String,
      trim: true,
      maxlength: 400,
      default: "",
    },
    portfolioUrl: {
      type: String,
      trim: true,
      maxlength: 400,
      default: "",
    },
    resumeUrl: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    coverLetter: {
      type: String,
      trim: true,
      maxlength: 4000,
      default: "",
    },
    status: {
      type: String,
      enum: [
        "new",
        "reviewing",
        "shortlisted",
        "interview",
        "offered",
        "rejected",
      ],
      default: "new",
      index: true,
    },
    adminNotes: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: "",
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

cmsJobApplicationSchema.index({ status: 1, createdAt: -1 });

const CmsJobApplication =
  mongoose.models.CmsJobApplication ||
  mongoose.model("CmsJobApplication", cmsJobApplicationSchema);

export default CmsJobApplication;
