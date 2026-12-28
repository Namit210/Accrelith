import express from "express";
import { protect, authorize, requireCmsPermission } from "../middleware/authMiddleware.js";
import { createRateLimiter } from "../middleware/rateLimit.js";
import {
  createAdminBlogPost,
  createAdminCareer,
  createAdminFaq,
  createAdminMedia,
  createAdminPartner,
  createAdminService,
  createAdminStaff,
  createAdminTestimonial,
  deleteAdminBlogPost,
  deleteAdminCareer,
  deleteAdminContactInquiry,
  deleteAdminFaq,
  deleteAdminJobApplication,
  deleteAdminMedia,
  deleteAdminPartner,
  deleteAdminService,
  deleteAdminTestimonial,
  getAdminBlogPosts,
  getAdminCareers,
  getAdminCmsAuditLogs,
  getAdminCmsOverview,
  getAdminContactInquiries,
  getAdminFaqs,
  getAdminJobApplications,
  getAdminMedia,
  getAdminPartners,
  getAdminServices,
  getAdminSiteContents,
  getAdminStaff,
  getAdminTestimonials,
  getPublicBlogPostBySlug,
  getPublicBlogPosts,
  getPublicBootstrap,
  getPublicCareers,
  getPublicFaqs,
  getPublicMedia,
  getPublicPageByKey,
  getPublicPartners,
  getPublicServices,
  getPublicTestimonials,
  serveUploadedMedia,
  submitPublicContactInquiry,
  submitPublicJobApplication,
  updateAdminBlogPost,
  updateAdminCareer,
  updateAdminContactInquiry,
  updateAdminFaq,
  updateAdminJobApplication,
  updateAdminMedia,
  updateAdminPartner,
  updateAdminService,
  updateAdminStaff,
  updateAdminTestimonial,
  uploadAdminMediaFile,
  upsertAdminSiteContent,
} from "../controllers/cmsController.js";

const router = express.Router();

const publicFormLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.PUBLIC_FORM_RATE_LIMIT_MAX || 25),
  message: "Too many submissions received. Please wait a few minutes before trying again.",
  keyPrefix: "cms_public_form",
});

// ==================== PUBLIC CMS ROUTES ====================
router.get("/cms/bootstrap", getPublicBootstrap);
router.get("/cms/pages/:key", getPublicPageByKey);
router.get("/cms/services", getPublicServices);
router.get("/cms/blog", getPublicBlogPosts);
router.get("/cms/blog/:slug", getPublicBlogPostBySlug);
router.get("/cms/careers", getPublicCareers);
router.get("/cms/partners", getPublicPartners);
router.get("/cms/testimonials", getPublicTestimonials);
router.get("/cms/faqs", getPublicFaqs);
router.get("/cms/media", getPublicMedia);
router.get("/cms/uploads/:filename", serveUploadedMedia);

router.post("/cms/contact", publicFormLimiter, submitPublicContactInquiry);
router.post("/cms/careers/apply", publicFormLimiter, submitPublicJobApplication);

// ==================== ADMIN CMS ROUTES (RBAC PROTECTED) ====================
const adminOnly = [protect, authorize("admin")];

// Overview & Audit (readable by any Admin Department role including viewer)
router.get("/admin/cms/overview", ...adminOnly, getAdminCmsOverview);
router.get("/admin/cms/audit", ...adminOnly, getAdminCmsAuditLogs);

// Site Content / Pages
router.get("/admin/cms/pages", ...adminOnly, getAdminSiteContents);
router.put(
  "/admin/cms/pages/:key",
  ...adminOnly,
  requireCmsPermission("cms:pages"),
  upsertAdminSiteContent
);

// Media Library
router.get("/admin/cms/media", ...adminOnly, getAdminMedia);
router.post(
  "/admin/cms/media",
  ...adminOnly,
  requireCmsPermission("cms:media"),
  createAdminMedia
);
router.post(
  "/admin/cms/media/upload",
  express.json({ limit: "7mb" }),
  ...adminOnly,
  requireCmsPermission("cms:media"),
  uploadAdminMediaFile
);
router.patch(
  "/admin/cms/media/:id",
  ...adminOnly,
  requireCmsPermission("cms:media"),
  updateAdminMedia
);
router.delete(
  "/admin/cms/media/:id",
  ...adminOnly,
  requireCmsPermission("cms:media"),
  deleteAdminMedia
);

// Services / Products / Pricing
router.get("/admin/cms/services", ...adminOnly, getAdminServices);
router.post(
  "/admin/cms/services",
  ...adminOnly,
  requireCmsPermission("cms:services"),
  createAdminService
);
router.patch(
  "/admin/cms/services/:id",
  ...adminOnly,
  requireCmsPermission("cms:services"),
  updateAdminService
);
router.delete(
  "/admin/cms/services/:id",
  ...adminOnly,
  requireCmsPermission("cms:services"),
  deleteAdminService
);

// Blog / Insights & Announcements
router.get("/admin/cms/blog", ...adminOnly, getAdminBlogPosts);
router.post(
  "/admin/cms/blog",
  ...adminOnly,
  requireCmsPermission("cms:blog"),
  createAdminBlogPost
);
router.patch(
  "/admin/cms/blog/:id",
  ...adminOnly,
  requireCmsPermission("cms:blog"),
  updateAdminBlogPost
);
router.delete(
  "/admin/cms/blog/:id",
  ...adminOnly,
  requireCmsPermission("cms:blog"),
  deleteAdminBlogPost
);

// Careers & Job Openings
router.get("/admin/cms/careers", ...adminOnly, getAdminCareers);
router.post(
  "/admin/cms/careers",
  ...adminOnly,
  requireCmsPermission("cms:careers"),
  createAdminCareer
);
router.patch(
  "/admin/cms/careers/:id",
  ...adminOnly,
  requireCmsPermission("cms:careers"),
  updateAdminCareer
);
router.delete(
  "/admin/cms/careers/:id",
  ...adminOnly,
  requireCmsPermission("cms:careers"),
  deleteAdminCareer
);

// Job Applications (requires cms:applications for read/write of PII)
router.get(
  "/admin/cms/applications",
  ...adminOnly,
  requireCmsPermission("cms:applications", "cms:careers"),
  getAdminJobApplications
);
router.patch(
  "/admin/cms/applications/:id",
  ...adminOnly,
  requireCmsPermission("cms:applications"),
  updateAdminJobApplication
);
router.delete(
  "/admin/cms/applications/:id",
  ...adminOnly,
  requireCmsPermission("cms:applications"),
  deleteAdminJobApplication
);

// Contact Inquiries (requires cms:applications for PII protection)
router.get(
  "/admin/cms/inquiries",
  ...adminOnly,
  requireCmsPermission("cms:applications", "cms:pages"),
  getAdminContactInquiries
);
router.patch(
  "/admin/cms/inquiries/:id",
  ...adminOnly,
  requireCmsPermission("cms:applications"),
  updateAdminContactInquiry
);
router.delete(
  "/admin/cms/inquiries/:id",
  ...adminOnly,
  requireCmsPermission("cms:applications"),
  deleteAdminContactInquiry
);

// Clients / Partners / Alliances
router.get("/admin/cms/partners", ...adminOnly, getAdminPartners);
router.post(
  "/admin/cms/partners",
  ...adminOnly,
  requireCmsPermission("cms:partners"),
  createAdminPartner
);
router.patch(
  "/admin/cms/partners/:id",
  ...adminOnly,
  requireCmsPermission("cms:partners"),
  updateAdminPartner
);
router.delete(
  "/admin/cms/partners/:id",
  ...adminOnly,
  requireCmsPermission("cms:partners"),
  deleteAdminPartner
);

// Testimonials / Reviews
router.get("/admin/cms/testimonials", ...adminOnly, getAdminTestimonials);
router.post(
  "/admin/cms/testimonials",
  ...adminOnly,
  requireCmsPermission("cms:testimonials"),
  createAdminTestimonial
);
router.patch(
  "/admin/cms/testimonials/:id",
  ...adminOnly,
  requireCmsPermission("cms:testimonials"),
  updateAdminTestimonial
);
router.delete(
  "/admin/cms/testimonials/:id",
  ...adminOnly,
  requireCmsPermission("cms:testimonials"),
  deleteAdminTestimonial
);

// FAQs
router.get("/admin/cms/faqs", ...adminOnly, getAdminFaqs);
router.post(
  "/admin/cms/faqs",
  ...adminOnly,
  requireCmsPermission("cms:faqs"),
  createAdminFaq
);
router.patch(
  "/admin/cms/faqs/:id",
  ...adminOnly,
  requireCmsPermission("cms:faqs"),
  updateAdminFaq
);
router.delete(
  "/admin/cms/faqs/:id",
  ...adminOnly,
  requireCmsPermission("cms:faqs"),
  deleteAdminFaq
);

// Admin Department Staff Roles & Permissions
router.get(
  "/admin/cms/staff",
  ...adminOnly,
  requireCmsPermission("cms:users"),
  getAdminStaff
);
router.post(
  "/admin/cms/staff",
  ...adminOnly,
  requireCmsPermission("cms:users"),
  createAdminStaff
);
router.patch(
  "/admin/cms/staff/:id",
  ...adminOnly,
  requireCmsPermission("cms:users"),
  updateAdminStaff
);

export default router;
