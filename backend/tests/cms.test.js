import test, { after, before, describe } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import dotenv from "dotenv";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

import app from "../app.js";
import User from "../models/User.js";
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
import { resetAllRateLimiters } from "../middleware/rateLimit.js";

dotenv.config();

let server;
let baseUrl;
let superAdminCookie;
let hrAdminCookie;
let viewerAdminCookie;
let investorCookie;
let createdJobId;

async function request(path, { method = "GET", body, cookie } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (cookie) headers.Cookie = cookie;
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  return {
    status: response.status,
    headers: response.headers,
    setCookie: response.headers.get("set-cookie"),
    body: json,
  };
}

function cookieFrom(setCookie) {
  return setCookie ? setCookie.split(";")[0] : "";
}

before(async () => {
  await mongoose.connect(process.env.MONGODB_URI, { dbName: "CrediFi_test" });
  resetAllRateLimiters();

  await Promise.all([
    User.deleteMany({ email: /@cms\.test$/ }),
    SiteContent.deleteMany({}),
    CmsMedia.deleteMany({}),
    CmsService.deleteMany({}),
    CmsBlogPost.deleteMany({}),
    CmsCareer.deleteMany({}),
    CmsJobApplication.deleteMany({}),
    CmsContactInquiry.deleteMany({}),
    CmsPartner.deleteMany({}),
    CmsTestimonial.deleteMany({}),
    CmsFaq.deleteMany({}),
    CmsAuditLog.deleteMany({}),
  ]);

  const hash = await bcrypt.hash("StrongPass123!", 10);
  await User.insertMany([
    { name: "Super CMS Admin", email: "super@cms.test", password: hash, role: "admin", adminAccessLevel: "super_admin" },
    { name: "HR Admin", email: "hr@cms.test", password: hash, role: "admin", adminAccessLevel: "hr_manager", adminPermissions: ["cms:careers", "cms:applications", "cms:media"] },
    { name: "Viewer Admin", email: "viewer@cms.test", password: hash, role: "admin", adminAccessLevel: "viewer", adminPermissions: [] },
    { name: "Regular Investor", email: "investor@cms.test", password: hash, role: "investor" },
  ]);

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  superAdminCookie = cookieFrom((await request("/api/auth/login", { method: "POST", body: { email: "super@cms.test", password: "StrongPass123!" } })).setCookie);
  hrAdminCookie = cookieFrom((await request("/api/auth/login", { method: "POST", body: { email: "hr@cms.test", password: "StrongPass123!" } })).setCookie);
  viewerAdminCookie = cookieFrom((await request("/api/auth/login", { method: "POST", body: { email: "viewer@cms.test", password: "StrongPass123!" } })).setCookie);
  investorCookie = cookieFrom((await request("/api/auth/login", { method: "POST", body: { email: "investor@cms.test", password: "StrongPass123!" } })).setCookie);
});

after(async () => {
  await Promise.all([
    User.deleteMany({ email: /@cms\.test$/ }),
    SiteContent.deleteMany({}),
    CmsMedia.deleteMany({}),
    CmsService.deleteMany({}),
    CmsBlogPost.deleteMany({}),
    CmsCareer.deleteMany({}),
    CmsJobApplication.deleteMany({}),
    CmsContactInquiry.deleteMany({}),
    CmsPartner.deleteMany({}),
    CmsTestimonial.deleteMany({}),
    CmsFaq.deleteMany({}),
    CmsAuditLog.deleteMany({}),
  ]);
  await new Promise((resolve) => server.close(resolve));
  await mongoose.connection.close();
});

describe("CMS API, Live Publishing, Validation & Admin RBAC", () => {
  test("Super admin updates Home page and public endpoint reflects it with no-store", async () => {
    const put = await request("/api/admin/cms/pages/page_home", {
      method: "PUT",
      cookie: superAdminCookie,
      body: {
        title: "Home Page",
        isPublished: true,
        content: { heroHeadline: "Dynamic CMS Headline Live" },
      },
    });
    assert.equal(put.status, 200);

    const pub = await request("/api/cms/pages/page_home");
    assert.equal(pub.status, 200);
    assert.match(pub.headers.get("cache-control") || "", /no-store/i);
    assert.equal(pub.body.page.content.heroHeadline, "Dynamic CMS Headline Live");
  });

  test("RBAC blocks investor, viewer, and out-of-scope HR admin from page edits", async () => {
    const inv = await request("/api/admin/cms/pages/page_home", {
      method: "PUT",
      cookie: investorCookie,
      body: { title: "Hack", content: {} },
    });
    assert.equal(inv.status, 403);

    const viewer = await request("/api/admin/cms/pages/page_home", {
      method: "PUT",
      cookie: viewerAdminCookie,
      body: { title: "Viewer Edit", content: {} },
    });
    assert.equal(viewer.status, 403);

    const hr = await request("/api/admin/cms/pages/page_home", {
      method: "PUT",
      cookie: hrAdminCookie,
      body: { title: "HR Edit", content: {} },
    });
    assert.equal(hr.status, 403);
    assert.equal(hr.body.code, "INSUFFICIENT_CMS_PERMISSION");
  });

  test("HR admin CAN manage careers and applications", async () => {
    const job = await request("/api/admin/cms/careers", {
      method: "POST",
      cookie: hrAdminCookie,
      body: {
        title: "Credit Analyst",
        department: "Underwriting",
        location: "Austin, TX",
        workMode: "hybrid",
        employmentType: "full_time",
        summary: "Evaluate commercial real estate loans and diligence metadata.",
        status: "open",
      },
    });
    assert.equal(job.status, 201);
    createdJobId = job.body.career._id;

    const appRes = await request("/api/cms/careers/apply", {
      method: "POST",
      body: {
        jobId: createdJobId,
        applicantName: "Jordan Lee",
        email: "jordan@example.com",
        coverLetter: "I have four years of commercial real estate credit underwriting experience.",
        resumeUrl: "https://example.com/resume.pdf",
      },
    });
    assert.equal(appRes.status, 201);

    const listApps = await request("/api/admin/cms/applications", { cookie: hrAdminCookie });
    assert.equal(listApps.status, 200);
    assert.equal(listApps.body.applications.length, 1);
    assert.equal(listApps.body.applications[0].applicantName, "Jordan Lee");
  });

  test("Draft blog posts never leak publicly", async () => {
    const draft = await request("/api/admin/cms/blog", {
      method: "POST",
      cookie: superAdminCookie,
      body: {
        title: "Internal Draft Only",
        excerpt: "This draft article should never appear on public endpoints.",
        content: "## Secret\nDraft body text for internal editorial review only.",
        status: "draft",
      },
    });
    assert.equal(draft.status, 201);

    const pub = await request("/api/cms/blog");
    assert.equal(pub.status, 200);
    assert.equal(pub.body.posts.length, 0);

    const direct = await request(`/api/cms/blog/${draft.body.post.slug}`);
    assert.equal(direct.status, 404);
  });

  test("Rejects javascript: URLs and SVG uploads for XSS safety", async () => {
    const badMedia = await request("/api/admin/cms/media", {
      method: "POST",
      cookie: superAdminCookie,
      body: {
        title: "Bad XSS Link",
        mediaType: "image",
        url: "javascript:alert(1)",
      },
    });
    assert.equal(badMedia.status, 400);

    const svgUpload = await request("/api/admin/cms/media/upload", {
      method: "POST",
      cookie: superAdminCookie,
      body: {
        title: "Bad SVG",
        mimeType: "image/svg+xml",
        base64Data: Buffer.from("<svg><script>alert(1)</script></svg>").toString("base64"),
      },
    });
    assert.equal(svgUpload.status, 400);
  });

  test("Contact enquiry form persists and rejects invalid emails", async () => {
    const invalid = await request("/api/cms/contact", {
      method: "POST",
      body: { name: "Alex", email: "not-an-email", subject: "Hello", message: "Valid length message here." },
    });
    assert.equal(invalid.status, 400);

    const valid = await request("/api/cms/contact", {
      method: "POST",
      body: {
        name: "Alex Morgan",
        email: "alex@example.com",
        subject: "Institutional Partnership",
        category: "partnership",
        message: "We would love to discuss partnering on multifamily credit origination.",
      },
    });
    assert.equal(valid.status, 201);

    const inbox = await request("/api/admin/cms/inquiries", { cookie: superAdminCookie });
    assert.equal(inbox.status, 200);
    assert.equal(inbox.body.inquiries.length, 1);
  });

  test("Audit logs record CMS edits and only super admins can manage staff", async () => {
    const hrStaff = await request("/api/admin/cms/staff", { cookie: hrAdminCookie });
    assert.equal(hrStaff.status, 403);

    const audit = await request("/api/admin/cms/audit", { cookie: superAdminCookie });
    assert.equal(audit.status, 200);
    assert.ok(audit.body.logs.length >= 3);
  });
});
