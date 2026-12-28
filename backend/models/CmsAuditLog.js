import mongoose from "mongoose";

const cmsAuditLogSchema = new mongoose.Schema(
  {
    action: {
      type: String,
      enum: [
        "CREATE",
        "UPDATE",
        "DELETE",
        "PUBLISH",
        "UNPUBLISH",
        "STATUS_CHANGE",
        "UPLOAD",
        "ROLE_UPDATE",
      ],
      required: true,
      index: true,
    },
    resourceType: {
      type: String,
      enum: [
        "SiteContent",
        "CmsMedia",
        "CmsService",
        "CmsBlogPost",
        "CmsCareer",
        "CmsJobApplication",
        "CmsContactInquiry",
        "CmsPartner",
        "CmsTestimonial",
        "CmsFaq",
        "AdminAccess",
      ],
      required: true,
      index: true,
    },
    resourceId: {
      type: String,
      trim: true,
      default: "",
    },
    summary: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300,
    },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    actorName: {
      type: String,
      trim: true,
      default: "",
    },
    actorEmail: {
      type: String,
      trim: true,
      default: "",
    },
    actorAccessLevel: {
      type: String,
      trim: true,
      default: "super_admin",
    },
  },
  { timestamps: true }
);

cmsAuditLogSchema.index({ createdAt: -1 });

const CmsAuditLog =
  mongoose.models.CmsAuditLog || mongoose.model("CmsAuditLog", cmsAuditLogSchema);

export default CmsAuditLog;
