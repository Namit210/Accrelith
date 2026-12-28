import mongoose from "mongoose";

const cmsBlogPostSchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      maxlength: 160,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 180,
    },
    excerpt: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: 30000,
    },
    category: {
      type: String,
      enum: ["article", "industry_update", "announcement", "guide"],
      default: "article",
      index: true,
    },
    authorName: {
      type: String,
      trim: true,
      maxlength: 100,
      default: "Accrelith Research Team",
    },
    authorRole: {
      type: String,
      trim: true,
      maxlength: 100,
      default: "Editorial",
    },
    coverImageUrl: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },
    videoUrl: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },
    tags: {
      type: [String],
      default: [],
    },
    readTimeMinutes: {
      type: Number,
      min: 1,
      max: 120,
      default: 4,
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ["draft", "published", "archived"],
      default: "draft",
      index: true,
    },
    publishedAt: {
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

cmsBlogPostSchema.index({ status: 1, publishedAt: -1, createdAt: -1 });

const CmsBlogPost =
  mongoose.models.CmsBlogPost || mongoose.model("CmsBlogPost", cmsBlogPostSchema);

export default CmsBlogPost;
