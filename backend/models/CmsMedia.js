import mongoose from "mongoose";

const cmsMediaSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    altText: {
      type: String,
      trim: true,
      maxlength: 240,
      default: "",
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    mediaType: {
      type: String,
      enum: ["image", "banner", "video", "logo"],
      default: "image",
      index: true,
    },
    url: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    storageFileName: {
      type: String,
      trim: true,
      default: "",
    },
    mimeType: {
      type: String,
      trim: true,
      default: "",
    },
    sizeBytes: {
      type: Number,
      min: 0,
      default: 0,
    },
    category: {
      type: String,
      trim: true,
      maxlength: 60,
      default: "general",
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

const CmsMedia =
  mongoose.models.CmsMedia || mongoose.model("CmsMedia", cmsMediaSchema);

export default CmsMedia;
