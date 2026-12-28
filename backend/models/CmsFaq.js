import mongoose from "mongoose";

const cmsFaqSchema = new mongoose.Schema(
  {
    question: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300,
    },
    answer: {
      type: String,
      required: true,
      trim: true,
      maxlength: 3000,
    },
    category: {
      type: String,
      enum: ["general", "investing", "borrowing", "security", "payments", "careers"],
      default: "general",
      index: true,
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

cmsFaqSchema.index({ isPublished: 1, category: 1, sortOrder: 1 });

const CmsFaq = mongoose.models.CmsFaq || mongoose.model("CmsFaq", cmsFaqSchema);

export default CmsFaq;
