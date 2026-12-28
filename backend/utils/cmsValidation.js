import { z } from "zod";
import { ADMIN_ACCESS_LEVELS, CMS_PERMISSIONS } from "../middleware/authMiddleware.js";

/**
 * Validates that a URL is either empty, a relative path starting with a single "/",
 * or an http/https URL. Rejects javascript:, vbscript:, data:, and protocol-relative "//".
 */
export function isSafeUrl(value) {
  if (value === "" || value === undefined || value === null) return true;
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export const safeUrlSchema = (maxLen = 1000) =>
  z
    .string()
    .trim()
    .max(maxLen, `URL must be at most ${maxLen} characters`)
    .refine(isSafeUrl, "URL must start with https://, http://, or a single '/'")
    .optional()
    .default("");

export const requiredSafeUrlSchema = (maxLen = 1000) =>
  z
    .string({ error: "URL is required" })
    .trim()
    .min(1, "URL is required")
    .max(maxLen, `URL must be at most ${maxLen} characters`)
    .refine(isSafeUrl, "URL must start with https://, http://, or a single '/'");

export function slugify(input, fallback = "item") {
  const cleaned = String(input || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 110);
  return cleaned || fallback;
}

export const ALLOWED_SITE_CONTENT_KEYS = [
  "site_settings",
  "page_home",
  "page_about",
  "page_services",
  "page_blog",
  "page_careers",
  "page_contact",
  "page_partners",
  "page_testimonials",
  "page_faqs",
  "page_legal",
];

export const siteContentUpdateSchema = z.object({
  title: z.string().trim().min(2, "Title is required").max(160),
  content: z.record(z.string(), z.unknown()).refine(
    (obj) => JSON.stringify(obj).length <= 80000,
    "Content payload exceeds maximum allowed size"
  ),
  isPublished: z.boolean().optional().default(true),
});

export const mediaCreateSchema = z.object({
  title: z.string().trim().min(2, "Title is required").max(140),
  altText: z.string().trim().max(240).optional().default(""),
  description: z.string().trim().max(500).optional().default(""),
  mediaType: z.enum(["image", "banner", "video", "logo"]).default("image"),
  url: requiredSafeUrlSchema(1000),
  category: z.string().trim().max(60).optional().default("general"),
  isActive: z.boolean().optional().default(true),
});

export const mediaUpdateSchema = mediaCreateSchema.partial();

export const ALLOWED_UPLOAD_MIME_TYPES = {
  "image/png": { ext: "png", mediaType: "image" },
  "image/jpeg": { ext: "jpg", mediaType: "image" },
  "image/webp": { ext: "webp", mediaType: "image" },
  "image/gif": { ext: "gif", mediaType: "image" },
  "video/mp4": { ext: "mp4", mediaType: "video" },
  "video/webm": { ext: "webm", mediaType: "video" },
};

export function verifyMagicBytes(buffer, mimeType) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return false;
  switch (mimeType) {
    case "image/png":
      return (
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47
      );
    case "image/jpeg":
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    case "image/gif": {
      const header = buffer.subarray(0, 6).toString("ascii");
      return header === "GIF87a" || header === "GIF89a";
    }
    case "image/webp":
      return (
        buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
        buffer.subarray(8, 12).toString("ascii") === "WEBP"
      );
    case "video/mp4":
      return buffer.subarray(4, 8).toString("ascii") === "ftyp";
    case "video/webm":
      return (
        buffer[0] === 0x1a &&
        buffer[1] === 0x45 &&
        buffer[2] === 0xdf &&
        buffer[3] === 0xa3
      );
    default:
      return false;
  }
}

export const mediaUploadSchema = z.object({
  title: z.string().trim().min(2, "Title is required").max(140),
  altText: z.string().trim().max(240).optional().default(""),
  description: z.string().trim().max(500).optional().default(""),
  mediaType: z.enum(["image", "banner", "video", "logo"]).optional().default("image"),
  category: z.string().trim().max(60).optional().default("general"),
  mimeType: z.enum(Object.keys(ALLOWED_UPLOAD_MIME_TYPES), {
    error: "Only PNG, JPEG, WebP, GIF, MP4, and WebM files are allowed",
  }),
  base64Data: z
    .string({ error: "File data is required" })
    .min(16, "File data is empty")
    .max(7_000_000, "File exceeds maximum allowed upload size (5MB)"),
});

const stringListSchema = (maxItems = 25, maxLen = 200) =>
  z.array(z.string().trim().min(1).max(maxLen)).max(maxItems).optional().default([]);

export const serviceCreateSchema = z.object({
  slug: z.string().trim().max(120).optional(),
  name: z.string().trim().min(2, "Name is required").max(140),
  category: z.enum(["service", "product", "solution"]).default("service"),
  tagline: z.string().trim().max(220).optional().default(""),
  description: z.string().trim().min(10, "Description must be at least 10 characters").max(2000),
  features: stringListSchema(20, 200),
  pricingLabel: z.string().trim().max(120).optional().default("Custom Pricing"),
  priceAmount: z.coerce.number().min(0).max(1_000_000_000).nullable().optional(),
  currency: z.string().trim().toUpperCase().min(3).max(5).optional().default("USD"),
  billingPeriod: z.string().trim().max(60).optional().default(""),
  ctaText: z.string().trim().max(60).optional().default("Learn More"),
  ctaUrl: safeUrlSchema(300),
  mediaUrl: safeUrlSchema(1000),
  iconName: z.string().trim().max(40).optional().default("Layers"),
  isFeatured: z.boolean().optional().default(false),
  isPublished: z.boolean().optional().default(true),
  sortOrder: z.coerce.number().int().min(0).max(9999).optional().default(0),
});

export const serviceUpdateSchema = serviceCreateSchema.partial();

export const blogCreateSchema = z.object({
  slug: z.string().trim().max(160).optional(),
  title: z.string().trim().min(4, "Title must be at least 4 characters").max(180),
  excerpt: z.string().trim().min(10, "Excerpt must be at least 10 characters").max(500),
  content: z.string().trim().min(20, "Article content must be at least 20 characters").max(30000),
  category: z.enum(["article", "industry_update", "announcement", "guide"]).default("article"),
  authorName: z.string().trim().min(2).max(100).optional().default("Accrelith Research Team"),
  authorRole: z.string().trim().max(100).optional().default("Editorial"),
  coverImageUrl: safeUrlSchema(1000),
  videoUrl: safeUrlSchema(1000),
  tags: stringListSchema(15, 50),
  readTimeMinutes: z.coerce.number().int().min(1).max(120).optional().default(4),
  isFeatured: z.boolean().optional().default(false),
  status: z.enum(["draft", "published", "archived"]).optional().default("draft"),
});

export const blogUpdateSchema = blogCreateSchema.partial();

export const careerCreateSchema = z.object({
  slug: z.string().trim().max(140).optional(),
  title: z.string().trim().min(3, "Job title is required").max(140),
  department: z.string().trim().min(2, "Department is required").max(80),
  location: z.string().trim().min(2, "Location is required").max(120),
  workMode: z.enum(["onsite", "hybrid", "remote"]).default("hybrid"),
  employmentType: z
    .enum(["full_time", "part_time", "internship", "contract"])
    .default("full_time"),
  experienceLevel: z.string().trim().max(80).optional().default("Mid-Level"),
  compensation: z.string().trim().max(120).optional().default("Competitive"),
  summary: z.string().trim().min(10, "Summary must be at least 10 characters").max(1500),
  responsibilities: stringListSchema(25, 280),
  requirements: stringListSchema(25, 280),
  status: z.enum(["open", "paused", "closed"]).optional().default("open"),
  isFeatured: z.boolean().optional().default(false),
  applicationDeadline: z.string().optional().nullable(),
});

export const careerUpdateSchema = careerCreateSchema.partial();

export const jobApplicationPublicSchema = z.object({
  jobId: z.string().trim().min(12, "Valid job ID is required").max(40),
  applicantName: z.string().trim().min(2, "Full name is required").max(120),
  email: z.string().trim().toLowerCase().email("Valid email is required").max(254),
  phone: z
    .string()
    .trim()
    .regex(/^[+0-9()\-\s]{7,25}$/, "Please enter a valid phone number")
    .optional()
    .or(z.literal("")),
  location: z.string().trim().max(120).optional().default(""),
  yearsExperience: z.string().trim().max(40).optional().default(""),
  linkedinUrl: safeUrlSchema(400),
  portfolioUrl: safeUrlSchema(400),
  resumeUrl: safeUrlSchema(500),
  coverLetter: z.string().trim().min(15, "Please include a short cover note (at least 15 characters)").max(4000),
  website: z.string().max(200).optional().default(""), // honeypot
});

export const jobApplicationAdminUpdateSchema = z.object({
  status: z
    .enum(["new", "reviewing", "shortlisted", "interview", "offered", "rejected"])
    .optional(),
  adminNotes: z.string().trim().max(2000).optional(),
});

export const contactInquiryPublicSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(120),
  email: z.string().trim().toLowerCase().email("Valid email is required").max(254),
  phone: z
    .string()
    .trim()
    .regex(/^[+0-9()\-\s]{7,25}$/, "Please enter a valid phone number")
    .optional()
    .or(z.literal("")),
  company: z.string().trim().max(140).optional().default(""),
  category: z
    .enum(["general", "investor", "borrower", "partnership", "support", "press"])
    .default("general"),
  subject: z.string().trim().min(3, "Subject is required").max(180),
  message: z.string().trim().min(10, "Message must be at least 10 characters").max(4000),
  website: z.string().max(200).optional().default(""), // honeypot
});

export const contactInquiryAdminUpdateSchema = z.object({
  status: z.enum(["new", "in_progress", "resolved", "archived"]).optional(),
  adminNotes: z.string().trim().max(2000).optional(),
});

export const partnerCreateSchema = z.object({
  name: z.string().trim().min(2, "Partner name is required").max(140),
  partnerType: z
    .enum(["client", "partner", "strategic_alliance", "collaboration"])
    .default("partner"),
  industry: z.string().trim().max(100).optional().default(""),
  description: z.string().trim().max(800).optional().default(""),
  logoUrl: safeUrlSchema(1000),
  websiteUrl: safeUrlSchema(500),
  isFeatured: z.boolean().optional().default(false),
  isPublished: z.boolean().optional().default(true),
  sortOrder: z.coerce.number().int().min(0).max(9999).optional().default(0),
});

export const partnerUpdateSchema = partnerCreateSchema.partial();

export const testimonialCreateSchema = z.object({
  authorName: z.string().trim().min(2, "Author name is required").max(120),
  authorRole: z.string().trim().max(120).optional().default(""),
  companyName: z.string().trim().max(140).optional().default(""),
  category: z
    .enum(["investor", "borrower", "partner", "institutional"])
    .default("investor"),
  rating: z.coerce.number().int().min(1).max(5).default(5),
  headline: z.string().trim().max(180).optional().default(""),
  quote: z.string().trim().min(10, "Quote must be at least 10 characters").max(1500),
  avatarUrl: safeUrlSchema(1000),
  isFeatured: z.boolean().optional().default(false),
  isPublished: z.boolean().optional().default(true),
  sortOrder: z.coerce.number().int().min(0).max(9999).optional().default(0),
});

export const testimonialUpdateSchema = testimonialCreateSchema.partial();

export const faqCreateSchema = z.object({
  question: z.string().trim().min(5, "Question must be at least 5 characters").max(300),
  answer: z.string().trim().min(10, "Answer must be at least 10 characters").max(3000),
  category: z
    .enum(["general", "investing", "borrowing", "security", "payments", "careers"])
    .default("general"),
  isFeatured: z.boolean().optional().default(false),
  isPublished: z.boolean().optional().default(true),
  sortOrder: z.coerce.number().int().min(0).max(9999).optional().default(0),
});

export const faqUpdateSchema = faqCreateSchema.partial();

export const adminStaffCreateSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(100),
  email: z.string().trim().toLowerCase().email("Valid email is required").max(254),
  password: z
    .string()
    .min(10, "Admin password must be at least 10 characters")
    .max(128),
  adminAccessLevel: z.enum(ADMIN_ACCESS_LEVELS).default("content_editor"),
  adminPermissions: z.array(z.enum(CMS_PERMISSIONS)).optional(),
  adminDepartment: z.string().trim().max(100).optional().default(""),
  adminTitle: z.string().trim().max(100).optional().default(""),
});

export const adminStaffUpdateSchema = z.object({
  adminAccessLevel: z.enum(ADMIN_ACCESS_LEVELS).optional(),
  adminPermissions: z.array(z.enum(CMS_PERMISSIONS)).optional(),
  adminDepartment: z.string().trim().max(100).optional(),
  adminTitle: z.string().trim().max(100).optional(),
});
