import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";

import SiteContent from "../models/SiteContent.js";
import CmsMedia from "../models/CmsMedia.js";
import CmsService from "../models/CmsService.js";
import CmsBlogPost from "../models/CmsBlogPost.js";
import CmsCareer from "../models/CmsCareer.js";
import CmsJobApplication from "../models/CmsJobApplication.js";
import CmsContactInquiry from "../models/CmsContactInquiry.js";
import CmsPartner from "../models/CmsPartner.js";
import CmsTestimonial from "../models/CmsTestimonial.js";
import CmsFaq from "../models/CmsFaq.js";
import CmsAuditLog from "../models/CmsAuditLog.js";
import User from "../models/User.js";
import {
  ADMIN_ACCESS_LEVELS,
  CMS_PERMISSIONS,
  ROLE_DEFAULT_PERMISSIONS,
  resolveUserPermissions,
} from "../middleware/authMiddleware.js";
import { formatZodErrors } from "../utils/validation.js";
import {
  ALLOWED_SITE_CONTENT_KEYS,
  ALLOWED_UPLOAD_MIME_TYPES,
  adminStaffCreateSchema,
  adminStaffUpdateSchema,
  blogCreateSchema,
  blogUpdateSchema,
  careerCreateSchema,
  careerUpdateSchema,
  contactInquiryAdminUpdateSchema,
  contactInquiryPublicSchema,
  faqCreateSchema,
  faqUpdateSchema,
  jobApplicationAdminUpdateSchema,
  jobApplicationPublicSchema,
  mediaCreateSchema,
  mediaUpdateSchema,
  mediaUploadSchema,
  partnerCreateSchema,
  partnerUpdateSchema,
  serviceCreateSchema,
  serviceUpdateSchema,
  siteContentUpdateSchema,
  slugify,
  verifyMagicBytes,
} from "../utils/cmsValidation.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOADS_DIR = path.resolve(__dirname, "..", "uploads", "cms");

function setNoStore(res) {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
}

function sendValidationError(res, zodError) {
  const errors = formatZodErrors(zodError);
  return res.status(400).json({
    success: false,
    code: "VALIDATION_ERROR",
    message: Object.values(errors)[0] || "Invalid request data",
    errors,
  });
}

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id) && String(new mongoose.Types.ObjectId(id)) === String(id);
}

async function logCmsAction(req, { action, resourceType, resourceId = "", summary }) {
  try {
    await CmsAuditLog.create({
      action,
      resourceType,
      resourceId: String(resourceId || ""),
      summary: String(summary || "").slice(0, 300),
      actor: req.user._id,
      actorName: req.user.name || "",
      actorEmail: req.user.email || "",
      actorAccessLevel: req.user.adminAccessLevel || "super_admin",
    });
  } catch (err) {
    console.error("Failed to record CMS audit log:", err.message);
  }
}

async function ensureUniqueSlug(Model, rawSlug, fallbackTitle, excludeId = null) {
  const base = slugify(rawSlug || fallbackTitle, "entry");
  let candidate = base;
  let counter = 2;
  while (counter < 100) {
    const query = { slug: candidate };
    if (excludeId) query._id = { $ne: excludeId };
    const exists = await Model.exists(query);
    if (!exists) return candidate;
    candidate = `${base}-${counter}`;
    counter += 1;
  }
  return `${base}-${Date.now()}`;
}

function mapAdminUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    adminAccessLevel: user.adminAccessLevel || "super_admin",
    adminPermissions: resolveUserPermissions(user),
    adminDepartment: user.adminDepartment || "",
    adminTitle: user.adminTitle || "",
    createdAt: user.createdAt,
  };
}

// =========================================================================
// PUBLIC CMS READ ENDPOINTS (strictly published/open items only)
// =========================================================================

export async function getPublicBootstrap(req, res, next) {
  try {
    setNoStore(res);
    const [pages, services, posts, partners, testimonials, faqs, careersCount] =
      await Promise.all([
        SiteContent.find({ isPublished: true }).lean(),
        CmsService.find({ isPublished: true }).sort({ sortOrder: 1, createdAt: -1 }).lean(),
        CmsBlogPost.find({ status: "published" })
          .sort({ isFeatured: -1, publishedAt: -1, createdAt: -1 })
          .limit(6)
          .lean(),
        CmsPartner.find({ isPublished: true }).sort({ sortOrder: 1, createdAt: -1 }).lean(),
        CmsTestimonial.find({ isPublished: true }).sort({ sortOrder: 1, createdAt: -1 }).lean(),
        CmsFaq.find({ isPublished: true }).sort({ sortOrder: 1, createdAt: -1 }).lean(),
        CmsCareer.countDocuments({ status: "open" }),
      ]);

    const pagesMap = {};
    for (const p of pages) {
      pagesMap[p.key] = { key: p.key, title: p.title, content: p.content, updatedAt: p.updatedAt };
    }

    return res.status(200).json({
      success: true,
      pages: pagesMap,
      services,
      posts,
      partners,
      testimonials,
      faqs,
      openCareersCount: careersCount,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getPublicPageByKey(req, res, next) {
  try {
    setNoStore(res);
    const key = String(req.params.key || "").trim().toLowerCase();
    if (!ALLOWED_SITE_CONTENT_KEYS.includes(key)) {
      return res.status(404).json({ success: false, message: "Page content not found" });
    }
    const page = await SiteContent.findOne({ key, isPublished: true }).lean();
    return res.status(200).json({
      success: true,
      page: page || null,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getPublicServices(req, res, next) {
  try {
    setNoStore(res);
    const filter = { isPublished: true };
    const category = String(req.query.category || "").trim();
    if (["service", "product", "solution"].includes(category)) {
      filter.category = category;
    }
    const services = await CmsService.find(filter).sort({ sortOrder: 1, createdAt: -1 }).lean();
    return res.status(200).json({ success: true, services });
  } catch (err) {
    return next(err);
  }
}

export async function getPublicBlogPosts(req, res, next) {
  try {
    setNoStore(res);
    const filter = { status: "published" };
    const category = String(req.query.category || "").trim();
    if (["article", "industry_update", "announcement", "guide"].includes(category)) {
      filter.category = category;
    }
    const search = String(req.query.q || "").trim();
    if (search) {
      const safeRegex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$or = [{ title: safeRegex }, { excerpt: safeRegex }, { tags: safeRegex }];
    }
    const posts = await CmsBlogPost.find(filter)
      .sort({ isFeatured: -1, publishedAt: -1, createdAt: -1 })
      .lean();
    return res.status(200).json({ success: true, posts });
  } catch (err) {
    return next(err);
  }
}

export async function getPublicBlogPostBySlug(req, res, next) {
  try {
    setNoStore(res);
    const slug = String(req.params.slug || "").trim().toLowerCase();
    const post = await CmsBlogPost.findOne({ slug, status: "published" }).lean();
    if (!post) {
      return res.status(404).json({ success: false, message: "Article not found" });
    }
    const related = await CmsBlogPost.find({
      status: "published",
      _id: { $ne: post._id },
    })
      .sort({ publishedAt: -1 })
      .limit(3)
      .select("slug title excerpt category publishedAt readTimeMinutes coverImageUrl")
      .lean();
    return res.status(200).json({ success: true, post, related });
  } catch (err) {
    return next(err);
  }
}

export async function getPublicCareers(req, res, next) {
  try {
    setNoStore(res);
    const filter = { status: "open" };
    const employmentType = String(req.query.type || "").trim();
    if (["full_time", "part_time", "internship", "contract"].includes(employmentType)) {
      filter.employmentType = employmentType;
    }
    const careers = await CmsCareer.find(filter)
      .sort({ isFeatured: -1, createdAt: -1 })
      .lean();
    return res.status(200).json({ success: true, careers });
  } catch (err) {
    return next(err);
  }
}

export async function getPublicPartners(req, res, next) {
  try {
    setNoStore(res);
    const filter = { isPublished: true };
    const partnerType = String(req.query.type || "").trim();
    if (["client", "partner", "strategic_alliance", "collaboration"].includes(partnerType)) {
      filter.partnerType = partnerType;
    }
    const partners = await CmsPartner.find(filter).sort({ sortOrder: 1, createdAt: -1 }).lean();
    return res.status(200).json({ success: true, partners });
  } catch (err) {
    return next(err);
  }
}

export async function getPublicTestimonials(req, res, next) {
  try {
    setNoStore(res);
    const filter = { isPublished: true };
    const category = String(req.query.category || "").trim();
    if (["investor", "borrower", "partner", "institutional"].includes(category)) {
      filter.category = category;
    }
    const testimonials = await CmsTestimonial.find(filter)
      .sort({ sortOrder: 1, createdAt: -1 })
      .lean();
    const total = testimonials.length;
    const avgRating =
      total > 0
        ? Number((testimonials.reduce((acc, t) => acc + (t.rating || 5), 0) / total).toFixed(1))
        : 5.0;
    return res.status(200).json({
      success: true,
      testimonials,
      summary: { total, averageRating: avgRating },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getPublicFaqs(req, res, next) {
  try {
    setNoStore(res);
    const filter = { isPublished: true };
    const category = String(req.query.category || "").trim();
    if (["general", "investing", "borrowing", "security", "payments", "careers"].includes(category)) {
      filter.category = category;
    }
    const faqs = await CmsFaq.find(filter).sort({ sortOrder: 1, createdAt: -1 }).lean();
    return res.status(200).json({ success: true, faqs });
  } catch (err) {
    return next(err);
  }
}

export async function getPublicMedia(req, res, next) {
  try {
    setNoStore(res);
    const media = await CmsMedia.find({ isActive: true })
      .sort({ createdAt: -1 })
      .select("title altText description mediaType url category createdAt")
      .lean();
    return res.status(200).json({ success: true, media });
  } catch (err) {
    return next(err);
  }
}

export async function serveUploadedMedia(req, res) {
  const filename = path.basename(String(req.params.filename || ""));
  if (!/^[a-f0-9-]{36}\.(png|jpg|webp|gif|mp4|webm)$/i.test(filename)) {
    return res.status(404).json({ success: false, message: "Media file not found" });
  }
  const filePath = path.join(UPLOADS_DIR, filename);
  if (!filePath.startsWith(UPLOADS_DIR)) {
    return res.status(403).json({ success: false, message: "Forbidden" });
  }
  try {
    await fs.access(filePath);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Disposition", "inline");
    res.setHeader("Cache-Control", "public, max-age=86400, immutable");
    return res.sendFile(filePath);
  } catch {
    return res.status(404).json({ success: false, message: "Media file not found" });
  }
}

// =========================================================================
// PUBLIC FORM SUBMISSIONS (Rate-limited + Honeypot + Zod Validated)
// =========================================================================

export async function submitPublicContactInquiry(req, res, next) {
  try {
    const parsed = contactInquiryPublicSchema.safeParse(req.body);
    if (!parsed.success) return sendValidationError(res, parsed.error);

    // Honeypot triggered: silently accept without saving spam
    if (parsed.data.website) {
      return res.status(201).json({
        success: true,
        message: "Thank you for contacting Accrelith. Our team will respond shortly.",
      });
    }

    const { website: _honeypot, ...payload } = parsed.data;
    const inquiry = await CmsContactInquiry.create({ ...payload, status: "new" });

    return res.status(201).json({
      success: true,
      message: "Your enquiry has been received. Our team will reach out within one business day.",
      inquiryId: inquiry._id,
    });
  } catch (err) {
    return next(err);
  }
}

export async function submitPublicJobApplication(req, res, next) {
  try {
    const parsed = jobApplicationPublicSchema.safeParse(req.body);
    if (!parsed.success) return sendValidationError(res, parsed.error);

    // Honeypot check
    if (parsed.data.website) {
      return res.status(201).json({
        success: true,
        message: "Application received successfully.",
      });
    }

    if (!isValidObjectId(parsed.data.jobId)) {
      return res.status(400).json({ success: false, message: "Invalid job opening reference" });
    }

    const job = await CmsCareer.findOne({ _id: parsed.data.jobId, status: "open" }).lean();
    if (!job) {
      return res.status(404).json({
        success: false,
        message: "This position is no longer accepting applications",
      });
    }

    const { website: _honeypot, jobId, ...payload } = parsed.data;
    const application = await CmsJobApplication.create({
      ...payload,
      job: job._id,
      jobTitle: job.title,
      status: "new",
    });

    return res.status(201).json({
      success: true,
      message: `Your application for ${job.title} has been submitted successfully.`,
      applicationId: application._id,
    });
  } catch (err) {
    return next(err);
  }
}

// =========================================================================
// ADMIN CMS OVERVIEW & AUDIT
// =========================================================================

export async function getAdminCmsOverview(req, res, next) {
  try {
    setNoStore(res);
    const [
      pagesCount,
      mediaCount,
      servicesCount,
      publishedPostsCount,
      draftPostsCount,
      openCareersCount,
      newApplicationsCount,
      totalApplicationsCount,
      newInquiriesCount,
      totalInquiriesCount,
      partnersCount,
      testimonialsCount,
      faqsCount,
      adminsCount,
      recentAudit,
    ] = await Promise.all([
      SiteContent.countDocuments(),
      CmsMedia.countDocuments(),
      CmsService.countDocuments(),
      CmsBlogPost.countDocuments({ status: "published" }),
      CmsBlogPost.countDocuments({ status: "draft" }),
      CmsCareer.countDocuments({ status: "open" }),
      CmsJobApplication.countDocuments({ status: "new" }),
      CmsJobApplication.countDocuments(),
      CmsContactInquiry.countDocuments({ status: "new" }),
      CmsContactInquiry.countDocuments(),
      CmsPartner.countDocuments(),
      CmsTestimonial.countDocuments(),
      CmsFaq.countDocuments(),
      User.countDocuments({ role: "admin" }),
      CmsAuditLog.find().sort({ createdAt: -1 }).limit(15).lean(),
    ]);

    return res.status(200).json({
      success: true,
      counts: {
        pages: pagesCount,
        media: mediaCount,
        services: servicesCount,
        publishedPosts: publishedPostsCount,
        draftPosts: draftPostsCount,
        openCareers: openCareersCount,
        newApplications: newApplicationsCount,
        totalApplications: totalApplicationsCount,
        newInquiries: newInquiriesCount,
        totalInquiries: totalInquiriesCount,
        partners: partnersCount,
        testimonials: testimonialsCount,
        faqs: faqsCount,
        admins: adminsCount,
      },
      myPermissions: resolveUserPermissions(req.user),
      myAccessLevel: req.user.adminAccessLevel || "super_admin",
      availablePermissions: CMS_PERMISSIONS,
      availableAccessLevels: ADMIN_ACCESS_LEVELS,
      roleDefaults: ROLE_DEFAULT_PERMISSIONS,
      recentAudit,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getAdminCmsAuditLogs(req, res, next) {
  try {
    setNoStore(res);
    const logs = await CmsAuditLog.find().sort({ createdAt: -1 }).limit(100).lean();
    return res.status(200).json({ success: true, logs });
  } catch (err) {
    return next(err);
  }
}

// =========================================================================
// ADMIN: SITE CONTENT & PAGES
// =========================================================================

export async function getAdminSiteContents(req, res, next) {
  try {
    setNoStore(res);
    const pages = await SiteContent.find().sort({ key: 1 }).lean();
    return res.status(200).json({ success: true, pages });
  } catch (err) {
    return next(err);
  }
}

export async function upsertAdminSiteContent(req, res, next) {
  try {
    const key = String(req.params.key || "").trim().toLowerCase();
    if (!ALLOWED_SITE_CONTENT_KEYS.includes(key)) {
      return res.status(400).json({
        success: false,
        message: `Unsupported page content key: ${key}`,
      });
    }
    const parsed = siteContentUpdateSchema.safeParse(req.body);
    if (!parsed.success) return sendValidationError(res, parsed.error);

    const page = await SiteContent.findOneAndUpdate(
      { key },
      {
        $set: {
          key,
          title: parsed.data.title,
          content: parsed.data.content,
          isPublished: parsed.data.isPublished,
          updatedBy: req.user._id,
          updatedByName: req.user.name || req.user.email,
        },
      },
      { new: true, upsert: true, runValidators: true }
    );

    await logCmsAction(req, {
      action: "UPDATE",
      resourceType: "SiteContent",
      resourceId: key,
      summary: `Updated CMS page content "${parsed.data.title}" (${key})`,
    });

    return res.status(200).json({ success: true, page });
  } catch (err) {
    return next(err);
  }
}

// =========================================================================
// ADMIN: MEDIA LIBRARY (URL + SAFE BINARY UPLOAD)
// =========================================================================

export async function getAdminMedia(req, res, next) {
  try {
    setNoStore(res);
    const media = await CmsMedia.find().sort({ createdAt: -1 }).lean();
    return res.status(200).json({ success: true, media });
  } catch (err) {
    return next(err);
  }
}

export async function createAdminMedia(req, res, next) {
  try {
    const parsed = mediaCreateSchema.safeParse(req.body);
    if (!parsed.success) return sendValidationError(res, parsed.error);
    const item = await CmsMedia.create({ ...parsed.data, uploadedBy: req.user._id });
    await logCmsAction(req, {
      action: "CREATE",
      resourceType: "CmsMedia",
      resourceId: item._id,
      summary: `Added media asset "${item.title}" (${item.mediaType})`,
    });
    return res.status(201).json({ success: true, item });
  } catch (err) {
    return next(err);
  }
}

export async function uploadAdminMediaFile(req, res, next) {
  try {
    const parsed = mediaUploadSchema.safeParse(req.body);
    if (!parsed.success) return sendValidationError(res, parsed.error);

    const { title, altText, description, mediaType, category, mimeType, base64Data } = parsed.data;
    const typeInfo = ALLOWED_UPLOAD_MIME_TYPES[mimeType];
    if (!typeInfo) {
      return res.status(400).json({ success: false, message: "Unsupported file type" });
    }

    const stripped = base64Data.includes(",") ? base64Data.split(",").pop() : base64Data;
    const buffer = Buffer.from(stripped, "base64");
    const MAX_BYTES = 5 * 1024 * 1024;
    if (buffer.length === 0 || buffer.length > MAX_BYTES) {
      return res.status(413).json({
        success: false,
        message: "File must be between 1 byte and 5 MB",
      });
    }

    if (!verifyMagicBytes(buffer, mimeType)) {
      return res.status(400).json({
        success: false,
        message: "File contents do not match the declared file type",
      });
    }

    await fs.mkdir(UPLOADS_DIR, { recursive: true });
    const fileName = `${crypto.randomUUID()}.${typeInfo.ext}`;
    const targetPath = path.join(UPLOADS_DIR, fileName);
    await fs.writeFile(targetPath, buffer);

    const url = `/api/cms/uploads/${fileName}`;
    const item = await CmsMedia.create({
      title,
      altText,
      description,
      mediaType: mediaType || typeInfo.mediaType,
      category,
      url,
      storageFileName: fileName,
      mimeType,
      sizeBytes: buffer.length,
      isActive: true,
      uploadedBy: req.user._id,
    });

    await logCmsAction(req, {
      action: "UPLOAD",
      resourceType: "CmsMedia",
      resourceId: item._id,
      summary: `Uploaded media "${item.title}" (${mimeType}, ${Math.round(buffer.length / 1024)} KB)`,
    });

    return res.status(201).json({ success: true, item });
  } catch (err) {
    return next(err);
  }
}

export async function updateAdminMedia(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid media ID" });
    }
    const parsed = mediaUpdateSchema.safeParse(req.body);
    if (!parsed.success) return sendValidationError(res, parsed.error);

    const item = await CmsMedia.findByIdAndUpdate(
      req.params.id,
      { $set: parsed.data },
      { new: true, runValidators: true }
    );
    if (!item) return res.status(404).json({ success: false, message: "Media item not found" });

    await logCmsAction(req, {
      action: "UPDATE",
      resourceType: "CmsMedia",
      resourceId: item._id,
      summary: `Updated media "${item.title}"`,
    });
    return res.status(200).json({ success: true, item });
  } catch (err) {
    return next(err);
  }
}

export async function deleteAdminMedia(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid media ID" });
    }
    const item = await CmsMedia.findByIdAndDelete(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: "Media item not found" });

    if (item.storageFileName) {
      const safeName = path.basename(item.storageFileName);
      const target = path.join(UPLOADS_DIR, safeName);
      if (target.startsWith(UPLOADS_DIR)) {
        await fs.unlink(target).catch(() => {});
      }
    }

    await logCmsAction(req, {
      action: "DELETE",
      resourceType: "CmsMedia",
      resourceId: req.params.id,
      summary: `Deleted media "${item.title}"`,
    });
    return res.status(200).json({ success: true, message: "Media item deleted" });
  } catch (err) {
    return next(err);
  }
}

// =========================================================================
// ADMIN: SERVICES / PRODUCTS / PRICING
// =========================================================================

export async function getAdminServices(req, res, next) {
  try {
    setNoStore(res);
    const services = await CmsService.find().sort({ sortOrder: 1, createdAt: -1 }).lean();
    return res.status(200).json({ success: true, services });
  } catch (err) {
    return next(err);
  }
}

export async function createAdminService(req, res, next) {
  try {
    const parsed = serviceCreateSchema.safeParse(req.body);
    if (!parsed.success) return sendValidationError(res, parsed.error);
    const slug = await ensureUniqueSlug(CmsService, parsed.data.slug, parsed.data.name);
    const service = await CmsService.create({
      ...parsed.data,
      slug,
      updatedBy: req.user._id,
    });
    await logCmsAction(req, {
      action: "CREATE",
      resourceType: "CmsService",
      resourceId: service._id,
      summary: `Created service/product "${service.name}"`,
    });
    return res.status(201).json({ success: true, service });
  } catch (err) {
    return next(err);
  }
}

export async function updateAdminService(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid service ID" });
    }
    const parsed = serviceUpdateSchema.safeParse(req.body);
    if (!parsed.success) return sendValidationError(res, parsed.error);
    const updates = { ...parsed.data, updatedBy: req.user._id };
    if (updates.slug) {
      updates.slug = await ensureUniqueSlug(CmsService, updates.slug, updates.name || "service", req.params.id);
    }
    const service = await CmsService.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true }
    );
    if (!service) return res.status(404).json({ success: false, message: "Service not found" });
    await logCmsAction(req, {
      action: "UPDATE",
      resourceType: "CmsService",
      resourceId: service._id,
      summary: `Updated service/product "${service.name}"`,
    });
    return res.status(200).json({ success: true, service });
  } catch (err) {
    return next(err);
  }
}

export async function deleteAdminService(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid service ID" });
    }
    const service = await CmsService.findByIdAndDelete(req.params.id);
    if (!service) return res.status(404).json({ success: false, message: "Service not found" });
    await logCmsAction(req, {
      action: "DELETE",
      resourceType: "CmsService",
      resourceId: req.params.id,
      summary: `Deleted service/product "${service.name}"`,
    });
    return res.status(200).json({ success: true, message: "Service deleted" });
  } catch (err) {
    return next(err);
  }
}

// =========================================================================
// ADMIN: BLOG / INSIGHTS & ANNOUNCEMENTS
// =========================================================================

export async function getAdminBlogPosts(req, res, next) {
  try {
    setNoStore(res);
    const posts = await CmsBlogPost.find().sort({ createdAt: -1 }).lean();
    return res.status(200).json({ success: true, posts });
  } catch (err) {
    return next(err);
  }
}

export async function createAdminBlogPost(req, res, next) {
  try {
    const parsed = blogCreateSchema.safeParse(req.body);
    if (!parsed.success) return sendValidationError(res, parsed.error);
    const slug = await ensureUniqueSlug(CmsBlogPost, parsed.data.slug, parsed.data.title);
    const publishedAt = parsed.data.status === "published" ? new Date() : null;
    const post = await CmsBlogPost.create({
      ...parsed.data,
      slug,
      publishedAt,
      updatedBy: req.user._id,
    });
    await logCmsAction(req, {
      action: parsed.data.status === "published" ? "PUBLISH" : "CREATE",
      resourceType: "CmsBlogPost",
      resourceId: post._id,
      summary: `Created article "${post.title}" (${post.status})`,
    });
    return res.status(201).json({ success: true, post });
  } catch (err) {
    return next(err);
  }
}

export async function updateAdminBlogPost(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid post ID" });
    }
    const existing = await CmsBlogPost.findById(req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: "Article not found" });

    const parsed = blogUpdateSchema.safeParse(req.body);
    if (!parsed.success) return sendValidationError(res, parsed.error);

    const updates = { ...parsed.data, updatedBy: req.user._id };
    if (updates.slug && updates.slug !== existing.slug) {
      updates.slug = await ensureUniqueSlug(CmsBlogPost, updates.slug, updates.title || existing.title, existing._id);
    }
    if (updates.status === "published" && !existing.publishedAt) {
      updates.publishedAt = new Date();
    }

    const post = await CmsBlogPost.findByIdAndUpdate(
      existing._id,
      { $set: updates },
      { new: true, runValidators: true }
    );
    const action =
      updates.status && updates.status !== existing.status
        ? updates.status === "published"
          ? "PUBLISH"
          : "UNPUBLISH"
        : "UPDATE";
    await logCmsAction(req, {
      action,
      resourceType: "CmsBlogPost",
      resourceId: post._id,
      summary: `Updated article "${post.title}" (${post.status})`,
    });
    return res.status(200).json({ success: true, post });
  } catch (err) {
    return next(err);
  }
}

export async function deleteAdminBlogPost(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid post ID" });
    }
    const post = await CmsBlogPost.findByIdAndDelete(req.params.id);
    if (!post) return res.status(404).json({ success: false, message: "Article not found" });
    await logCmsAction(req, {
      action: "DELETE",
      resourceType: "CmsBlogPost",
      resourceId: req.params.id,
      summary: `Deleted article "${post.title}"`,
    });
    return res.status(200).json({ success: true, message: "Article deleted" });
  } catch (err) {
    return next(err);
  }
}

// =========================================================================
// ADMIN: CAREERS & JOB APPLICATIONS
// =========================================================================

export async function getAdminCareers(req, res, next) {
  try {
    setNoStore(res);
    const careers = await CmsCareer.find().sort({ createdAt: -1 }).lean();
    const counts = await CmsJobApplication.aggregate([
      { $group: { _id: "$job", count: { $sum: 1 } } },
    ]);
    const countMap = new Map(counts.map((c) => [String(c._id), c.count]));
    const enriched = careers.map((job) => ({
      ...job,
      applicationCount: countMap.get(String(job._id)) || 0,
    }));
    return res.status(200).json({ success: true, careers: enriched });
  } catch (err) {
    return next(err);
  }
}

export async function createAdminCareer(req, res, next) {
  try {
    const parsed = careerCreateSchema.safeParse(req.body);
    if (!parsed.success) return sendValidationError(res, parsed.error);
    const slug = await ensureUniqueSlug(CmsCareer, parsed.data.slug, parsed.data.title);
    const deadline = parsed.data.applicationDeadline ? new Date(parsed.data.applicationDeadline) : null;
    const career = await CmsCareer.create({
      ...parsed.data,
      slug,
      applicationDeadline: deadline && !Number.isNaN(deadline.getTime()) ? deadline : null,
      updatedBy: req.user._id,
    });
    await logCmsAction(req, {
      action: "CREATE",
      resourceType: "CmsCareer",
      resourceId: career._id,
      summary: `Created career opening "${career.title}" (${career.employmentType})`,
    });
    return res.status(201).json({ success: true, career });
  } catch (err) {
    return next(err);
  }
}

export async function updateAdminCareer(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid career ID" });
    }
    const parsed = careerUpdateSchema.safeParse(req.body);
    if (!parsed.success) return sendValidationError(res, parsed.error);
    const updates = { ...parsed.data, updatedBy: req.user._id };
    if (updates.slug) {
      updates.slug = await ensureUniqueSlug(CmsCareer, updates.slug, updates.title || "role", req.params.id);
    }
    if ("applicationDeadline" in updates) {
      const deadline = updates.applicationDeadline ? new Date(updates.applicationDeadline) : null;
      updates.applicationDeadline = deadline && !Number.isNaN(deadline.getTime()) ? deadline : null;
    }
    const career = await CmsCareer.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true }
    );
    if (!career) return res.status(404).json({ success: false, message: "Job opening not found" });
    await logCmsAction(req, {
      action: "UPDATE",
      resourceType: "CmsCareer",
      resourceId: career._id,
      summary: `Updated career opening "${career.title}" (${career.status})`,
    });
    return res.status(200).json({ success: true, career });
  } catch (err) {
    return next(err);
  }
}

export async function deleteAdminCareer(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid career ID" });
    }
    const career = await CmsCareer.findByIdAndDelete(req.params.id);
    if (!career) return res.status(404).json({ success: false, message: "Job opening not found" });
    await logCmsAction(req, {
      action: "DELETE",
      resourceType: "CmsCareer",
      resourceId: req.params.id,
      summary: `Deleted career opening "${career.title}"`,
    });
    return res.status(200).json({ success: true, message: "Job opening deleted" });
  } catch (err) {
    return next(err);
  }
}

export async function getAdminJobApplications(req, res, next) {
  try {
    setNoStore(res);
    const filter = {};
    if (req.query.status && ["new", "reviewing", "shortlisted", "interview", "offered", "rejected"].includes(req.query.status)) {
      filter.status = req.query.status;
    }
    const applications = await CmsJobApplication.find(filter).sort({ createdAt: -1 }).lean();
    return res.status(200).json({ success: true, applications });
  } catch (err) {
    return next(err);
  }
}

export async function updateAdminJobApplication(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid application ID" });
    }
    const parsed = jobApplicationAdminUpdateSchema.safeParse(req.body);
    if (!parsed.success) return sendValidationError(res, parsed.error);
    const application = await CmsJobApplication.findByIdAndUpdate(
      req.params.id,
      { $set: { ...parsed.data, reviewedBy: req.user._id } },
      { new: true, runValidators: true }
    );
    if (!application) {
      return res.status(404).json({ success: false, message: "Application not found" });
    }
    await logCmsAction(req, {
      action: "STATUS_CHANGE",
      resourceType: "CmsJobApplication",
      resourceId: application._id,
      summary: `Updated application for "${application.applicantName}" (${application.status})`,
    });
    return res.status(200).json({ success: true, application });
  } catch (err) {
    return next(err);
  }
}

export async function deleteAdminJobApplication(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid application ID" });
    }
    const application = await CmsJobApplication.findByIdAndDelete(req.params.id);
    if (!application) {
      return res.status(404).json({ success: false, message: "Application not found" });
    }
    await logCmsAction(req, {
      action: "DELETE",
      resourceType: "CmsJobApplication",
      resourceId: req.params.id,
      summary: `Deleted application from "${application.applicantName}"`,
    });
    return res.status(200).json({ success: true, message: "Application deleted" });
  } catch (err) {
    return next(err);
  }
}

// =========================================================================
// ADMIN: CONTACT INQUIRIES
// =========================================================================

export async function getAdminContactInquiries(req, res, next) {
  try {
    setNoStore(res);
    const filter = {};
    if (req.query.status && ["new", "in_progress", "resolved", "archived"].includes(req.query.status)) {
      filter.status = req.query.status;
    }
    const inquiries = await CmsContactInquiry.find(filter).sort({ createdAt: -1 }).lean();
    return res.status(200).json({ success: true, inquiries });
  } catch (err) {
    return next(err);
  }
}

export async function updateAdminContactInquiry(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid inquiry ID" });
    }
    const parsed = contactInquiryAdminUpdateSchema.safeParse(req.body);
    if (!parsed.success) return sendValidationError(res, parsed.error);
    const inquiry = await CmsContactInquiry.findByIdAndUpdate(
      req.params.id,
      { $set: { ...parsed.data, handledBy: req.user._id } },
      { new: true, runValidators: true }
    );
    if (!inquiry) return res.status(404).json({ success: false, message: "Inquiry not found" });
    await logCmsAction(req, {
      action: "STATUS_CHANGE",
      resourceType: "CmsContactInquiry",
      resourceId: inquiry._id,
      summary: `Updated inquiry from "${inquiry.name}" (${inquiry.status})`,
    });
    return res.status(200).json({ success: true, inquiry });
  } catch (err) {
    return next(err);
  }
}

export async function deleteAdminContactInquiry(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid inquiry ID" });
    }
    const inquiry = await CmsContactInquiry.findByIdAndDelete(req.params.id);
    if (!inquiry) return res.status(404).json({ success: false, message: "Inquiry not found" });
    await logCmsAction(req, {
      action: "DELETE",
      resourceType: "CmsContactInquiry",
      resourceId: req.params.id,
      summary: `Deleted inquiry from "${inquiry.name}"`,
    });
    return res.status(200).json({ success: true, message: "Inquiry deleted" });
  } catch (err) {
    return next(err);
  }
}

// =========================================================================
// ADMIN: PARTNERS / CLIENTS / ALLIANCES
// =========================================================================

export async function getAdminPartners(req, res, next) {
  try {
    setNoStore(res);
    const partners = await CmsPartner.find().sort({ sortOrder: 1, createdAt: -1 }).lean();
    return res.status(200).json({ success: true, partners });
  } catch (err) {
    return next(err);
  }
}

export async function createAdminPartner(req, res, next) {
  try {
    const parsed = partnerCreateSchema.safeParse(req.body);
    if (!parsed.success) return sendValidationError(res, parsed.error);
    const partner = await CmsPartner.create({ ...parsed.data, updatedBy: req.user._id });
    await logCmsAction(req, {
      action: "CREATE",
      resourceType: "CmsPartner",
      resourceId: partner._id,
      summary: `Added partner/client "${partner.name}"`,
    });
    return res.status(201).json({ success: true, partner });
  } catch (err) {
    return next(err);
  }
}

export async function updateAdminPartner(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid partner ID" });
    }
    const parsed = partnerUpdateSchema.safeParse(req.body);
    if (!parsed.success) return sendValidationError(res, parsed.error);
    const partner = await CmsPartner.findByIdAndUpdate(
      req.params.id,
      { $set: { ...parsed.data, updatedBy: req.user._id } },
      { new: true, runValidators: true }
    );
    if (!partner) return res.status(404).json({ success: false, message: "Partner not found" });
    await logCmsAction(req, {
      action: "UPDATE",
      resourceType: "CmsPartner",
      resourceId: partner._id,
      summary: `Updated partner/client "${partner.name}"`,
    });
    return res.status(200).json({ success: true, partner });
  } catch (err) {
    return next(err);
  }
}

export async function deleteAdminPartner(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid partner ID" });
    }
    const partner = await CmsPartner.findByIdAndDelete(req.params.id);
    if (!partner) return res.status(404).json({ success: false, message: "Partner not found" });
    await logCmsAction(req, {
      action: "DELETE",
      resourceType: "CmsPartner",
      resourceId: req.params.id,
      summary: `Deleted partner/client "${partner.name}"`,
    });
    return res.status(200).json({ success: true, message: "Partner deleted" });
  } catch (err) {
    return next(err);
  }
}

// =========================================================================
// ADMIN: TESTIMONIALS / REVIEWS
// =========================================================================

export async function getAdminTestimonials(req, res, next) {
  try {
    setNoStore(res);
    const testimonials = await CmsTestimonial.find().sort({ sortOrder: 1, createdAt: -1 }).lean();
    return res.status(200).json({ success: true, testimonials });
  } catch (err) {
    return next(err);
  }
}

export async function createAdminTestimonial(req, res, next) {
  try {
    const parsed = testimonialCreateSchema.safeParse(req.body);
    if (!parsed.success) return sendValidationError(res, parsed.error);
    const testimonial = await CmsTestimonial.create({ ...parsed.data, updatedBy: req.user._id });
    await logCmsAction(req, {
      action: "CREATE",
      resourceType: "CmsTestimonial",
      resourceId: testimonial._id,
      summary: `Added testimonial from "${testimonial.authorName}"`,
    });
    return res.status(201).json({ success: true, testimonial });
  } catch (err) {
    return next(err);
  }
}

export async function updateAdminTestimonial(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid testimonial ID" });
    }
    const parsed = testimonialUpdateSchema.safeParse(req.body);
    if (!parsed.success) return sendValidationError(res, parsed.error);
    const testimonial = await CmsTestimonial.findByIdAndUpdate(
      req.params.id,
      { $set: { ...parsed.data, updatedBy: req.user._id } },
      { new: true, runValidators: true }
    );
    if (!testimonial) return res.status(404).json({ success: false, message: "Testimonial not found" });
    await logCmsAction(req, {
      action: "UPDATE",
      resourceType: "CmsTestimonial",
      resourceId: testimonial._id,
      summary: `Updated testimonial from "${testimonial.authorName}"`,
    });
    return res.status(200).json({ success: true, testimonial });
  } catch (err) {
    return next(err);
  }
}

export async function deleteAdminTestimonial(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid testimonial ID" });
    }
    const testimonial = await CmsTestimonial.findByIdAndDelete(req.params.id);
    if (!testimonial) return res.status(404).json({ success: false, message: "Testimonial not found" });
    await logCmsAction(req, {
      action: "DELETE",
      resourceType: "CmsTestimonial",
      resourceId: req.params.id,
      summary: `Deleted testimonial from "${testimonial.authorName}"`,
    });
    return res.status(200).json({ success: true, message: "Testimonial deleted" });
  } catch (err) {
    return next(err);
  }
}

// =========================================================================
// ADMIN: FAQs
// =========================================================================

export async function getAdminFaqs(req, res, next) {
  try {
    setNoStore(res);
    const faqs = await CmsFaq.find().sort({ sortOrder: 1, createdAt: -1 }).lean();
    return res.status(200).json({ success: true, faqs });
  } catch (err) {
    return next(err);
  }
}

export async function createAdminFaq(req, res, next) {
  try {
    const parsed = faqCreateSchema.safeParse(req.body);
    if (!parsed.success) return sendValidationError(res, parsed.error);
    const faq = await CmsFaq.create({ ...parsed.data, updatedBy: req.user._id });
    await logCmsAction(req, {
      action: "CREATE",
      resourceType: "CmsFaq",
      resourceId: faq._id,
      summary: `Added FAQ "${faq.question.slice(0, 80)}"`,
    });
    return res.status(201).json({ success: true, faq });
  } catch (err) {
    return next(err);
  }
}

export async function updateAdminFaq(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid FAQ ID" });
    }
    const parsed = faqUpdateSchema.safeParse(req.body);
    if (!parsed.success) return sendValidationError(res, parsed.error);
    const faq = await CmsFaq.findByIdAndUpdate(
      req.params.id,
      { $set: { ...parsed.data, updatedBy: req.user._id } },
      { new: true, runValidators: true }
    );
    if (!faq) return res.status(404).json({ success: false, message: "FAQ not found" });
    await logCmsAction(req, {
      action: "UPDATE",
      resourceType: "CmsFaq",
      resourceId: faq._id,
      summary: `Updated FAQ "${faq.question.slice(0, 80)}"`,
    });
    return res.status(200).json({ success: true, faq });
  } catch (err) {
    return next(err);
  }
}

export async function deleteAdminFaq(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid FAQ ID" });
    }
    const faq = await CmsFaq.findByIdAndDelete(req.params.id);
    if (!faq) return res.status(404).json({ success: false, message: "FAQ not found" });
    await logCmsAction(req, {
      action: "DELETE",
      resourceType: "CmsFaq",
      resourceId: req.params.id,
      summary: `Deleted FAQ "${faq.question.slice(0, 80)}"`,
    });
    return res.status(200).json({ success: true, message: "FAQ deleted" });
  } catch (err) {
    return next(err);
  }
}

// =========================================================================
// ADMIN: DEPARTMENT ROLES & PERMISSIONS (SUPER ADMIN / cms:users)
// =========================================================================

export async function getAdminStaff(req, res, next) {
  try {
    setNoStore(res);
    const admins = await User.find({ role: "admin" }).sort({ createdAt: -1 }).lean();
    return res.status(200).json({
      success: true,
      staff: admins.map(mapAdminUser),
      availablePermissions: CMS_PERMISSIONS,
      availableAccessLevels: ADMIN_ACCESS_LEVELS,
      roleDefaults: ROLE_DEFAULT_PERMISSIONS,
    });
  } catch (err) {
    return next(err);
  }
}

export async function createAdminStaff(req, res, next) {
  try {
    const parsed = adminStaffCreateSchema.safeParse(req.body);
    if (!parsed.success) return sendValidationError(res, parsed.error);

    const exists = await User.exists({ email: parsed.data.email });
    if (exists) {
      return res.status(409).json({
        success: false,
        code: "EMAIL_EXISTS",
        message: "An account with this email already exists",
      });
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const perms = Array.isArray(parsed.data.adminPermissions)
      ? parsed.data.adminPermissions
      : ROLE_DEFAULT_PERMISSIONS[parsed.data.adminAccessLevel] || [];

    const staffUser = await User.create({
      name: parsed.data.name,
      email: parsed.data.email,
      password: passwordHash,
      role: "admin",
      adminAccessLevel: parsed.data.adminAccessLevel,
      adminPermissions: perms,
      adminDepartment: parsed.data.adminDepartment,
      adminTitle: parsed.data.adminTitle,
      isEmailVerified: true,
      onboardingCompleted: true,
    });

    await logCmsAction(req, {
      action: "CREATE",
      resourceType: "AdminAccess",
      resourceId: staffUser._id,
      summary: `Created admin staff "${staffUser.email}" (${staffUser.adminAccessLevel})`,
    });

    return res.status(201).json({ success: true, member: mapAdminUser(staffUser) });
  } catch (err) {
    return next(err);
  }
}

export async function updateAdminStaff(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid admin user ID" });
    }
    const parsed = adminStaffUpdateSchema.safeParse(req.body);
    if (!parsed.success) return sendValidationError(res, parsed.error);

    const target = await User.findOne({ _id: req.params.id, role: "admin" });
    if (!target) {
      return res.status(404).json({ success: false, message: "Admin staff member not found" });
    }

    // Safety guard: prevent stripping own cms:users permission
    const isSelf = String(target._id) === String(req.user._id);
    if (isSelf) {
      const nextLevel = parsed.data.adminAccessLevel || target.adminAccessLevel;
      const nextPerms =
        parsed.data.adminPermissions !== undefined
          ? parsed.data.adminPermissions
          : ROLE_DEFAULT_PERMISSIONS[nextLevel] || [];
      if (nextLevel !== "super_admin" && !nextPerms.includes("cms:users")) {
        return res.status(400).json({
          success: false,
          message: "You cannot remove your own Roles & Access management permission.",
        });
      }
    }

    if (parsed.data.adminAccessLevel !== undefined) {
      target.adminAccessLevel = parsed.data.adminAccessLevel;
      if (parsed.data.adminPermissions === undefined) {
        target.adminPermissions =
          parsed.data.adminAccessLevel === "super_admin"
            ? undefined
            : [...(ROLE_DEFAULT_PERMISSIONS[parsed.data.adminAccessLevel] || [])];
      }
    }
    if (parsed.data.adminPermissions !== undefined) {
      target.adminPermissions = parsed.data.adminPermissions;
    }
    if (parsed.data.adminDepartment !== undefined) {
      target.adminDepartment = parsed.data.adminDepartment;
    }
    if (parsed.data.adminTitle !== undefined) {
      target.adminTitle = parsed.data.adminTitle;
    }

    await target.save();

    await logCmsAction(req, {
      action: "ROLE_UPDATE",
      resourceType: "AdminAccess",
      resourceId: target._id,
      summary: `Updated CMS permissions for "${target.email}" (${target.adminAccessLevel})`,
    });

    return res.status(200).json({ success: true, member: mapAdminUser(target) });
  } catch (err) {
    return next(err);
  }
}
