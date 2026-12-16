import mongoose from "mongoose";

export const AUDIT_EVENT_TYPES = [
  "TOKEN_SERIES_CREATED",
  "TOKEN_SERIES_CONFIRMED",
  "TOKEN_SERIES_PAUSED",
  "TOKEN_SERIES_RESUMED",
  "TOKEN_SERIES_CANCELLED",
];

const auditEventSchema = new mongoose.Schema(
  {
    eventType: {
      type: String,
      enum: AUDIT_EVENT_TYPES,
      required: true,
      index: true,
    },

    entityType: {
      type: String,
      enum: ["TokenSeries", "Deal"],
      default: "TokenSeries",
      required: true,
    },

    entityId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true,
    },

    deal: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Deal",
      required: true,
      index: true,
    },

    tokenSeries: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "TokenSeries",
      default: null,
      index: true,
    },

    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    actorRole: {
      type: String,
      trim: true,
      default: "admin",
    },

    actorEmail: {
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

    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
  }
);

auditEventSchema.index({ deal: 1, createdAt: -1 });
auditEventSchema.index({ tokenSeries: 1, createdAt: -1 });

const AuditEvent =
  mongoose.models.AuditEvent || mongoose.model("AuditEvent", auditEventSchema);

export default AuditEvent;
