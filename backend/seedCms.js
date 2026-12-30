import dotenv from "dotenv";
import mongoose from "mongoose";
import connectDB from "./config/db.js";
import SiteContent from "./models/SiteContent.js";
import CmsMedia from "./models/CmsMedia.js";
import CmsService from "./models/CmsService.js";
import CmsBlogPost from "./models/CmsBlogPost.js";
import CmsCareer from "./models/CmsCareer.js";
import CmsPartner from "./models/CmsPartner.js";
import CmsTestimonial from "./models/CmsTestimonial.js";
import CmsFaq from "./models/CmsFaq.js";

dotenv.config();

const SITE_PAGES = [
  {
    key: "site_settings",
    title: "Global Site Settings & Footer",
    isPublished: true,
    content: {
      companyName: "Accrelith",
      tagline: "From Property Potential to Investment Possibility",
      supportEmail: "care@accrelith.cv",
      salesEmail: "",
      careersEmail: "",
      phone: "",
      addressLine1: "",
      addressLine2: "",
      officeHours: "",
      footerDisclaimer:
        "Accrelith provides private credit and commercial real estate workflow infrastructure. Demo figures and simulated allocations are illustrative.",
      socialLinks: {
        linkedin: "",
        twitter: "",
        youtube: "",
      },
      announcementBar: "",
      announcementUrl: "/blog",
    },
  },
  {
    key: "page_home",
    title: "Home Page",
    isPublished: true,
    content: {
      heroBadge: "Institutional Private Credit & CRE Platform",
      heroHeadline: "Turn private credit into confidence",
      heroSubheadline:
        "Originate commercial real estate loans, govern multi-stage diligence approvals, and unlock fractional asset-backed credit opportunities in one transparent platform.",
      heroPrimaryCtaLabel: "Explore Marketplace",
      heroPrimaryCtaUrl: "/marketplace",
      heroSecondaryCtaLabel: "Explore Our Services",
      heroSecondaryCtaUrl: "/services",
      heroBannerUrl: "",
      heroVideoUrl: "",
      visionEyebrow: "Our Vision",
      visionHeadline: "Making institutional-grade real estate debt transparent and accessible",
      visionDescription:
        "We replace disconnected spreadsheets, opaque email chains, and fragmented servicing workflows with a single verifiable credit lifecycle shared by borrowers, administrators, and investors.",
      usps: [
        {
          title: "Structured Deal Discovery",
          description:
            "Search by asset class, LTV, duration, and target APY with real-time bounded funding progress.",
          highlight: "Transparent underwriting",
        },
        {
          title: "Role-Scoped Data Rooms",
          description:
            "Protect confidential appraisals, legal agreements, and diligence packets with strict server-side authorization.",
          highlight: "Enterprise VDR security",
        },
        {
          title: "Full Servicing & Governance",
          description:
            "Track verification checklists, covenants, repayment schedules, and investor distributions end to end.",
          highlight: "Audit-ready lifecycle",
        },
      ],
      metrics: [],
      ctaHeadline: "Your private credit, your clarity. Accrelith",
      ctaSubheadline:
        "Join institutional investors, commercial developers, and credit operations teams building smarter real estate capital markets.",
    },
  },
  {
    key: "page_about",
    title: "About Us",
    isPublished: true,
    content: {
      eyebrow: "About Accrelith",
      headline: "Rebuilding private credit infrastructure from the ground up",
      subheadline:
        "Accrelith bridges commercial real estate sponsors and disciplined capital providers with institutional diligence, transparent governance, and modern digital workflows.",
      heroBannerUrl: "",
      backgroundTitle: "Our Story & Background",
      backgroundBody:
        "Commercial real estate lending has traditionally lived inside fragmented spreadsheets, PDF attachments, and lengthy email threads. Founders from real estate underwriting, fintech engineering, and regulatory compliance came together to build Accrelith—a unified platform where origination, verification, fractional participation, and post-funding loan servicing operate on one verifiable record.\n\nToday, Accrelith supports borrowers seeking efficient bridge and development financing, investors evaluating risk-adjusted asset-backed yields, and operations teams enforcing audit-ready governance.",
      missionTitle: "Our Mission",
      missionText:
        "To deliver a transparent, secure, and operationally seamless private credit marketplace where every stakeholder has real-time clarity from deal origination through final repayment.",
      visionTitle: "Our Vision",
      visionText:
        "To become the trusted digital operating system for global asset-backed private credit—combining institutional underwriting rigor with effortless modern software.",
      values: [
        {
          title: "Transparency First",
          description: "Clear LTV ratios, covenant status, payment histories, and fee disclosures on every opportunity.",
        },
        {
          title: "Disciplined Governance",
          description: "Every deal clears structured verification stages before reaching investors, backed by immutable audit logs.",
        },
        {
          title: "Security by Design",
          description: "Role-scoped access controls, encrypted sessions, and strict server-side validation protect every workflow.",
        },
        {
          title: "Stakeholder Alignment",
          description: "Faster origination for sponsors, stronger oversight for admins, and clearer reporting for investors.",
        },
      ],
      achievements: [],
      leadership: [
        {
          name: "Amit Chausali",
          role: "Head Of Technology",
          bio: "",
          initials: "AC",
        },
        {
          name: "Anima Mishra",
          role: "Head Of Department",
          bio: "",
          initials: "AM",
        },
      ],
      journey: [],
    },
  },
  {
    key: "page_services",
    title: "Services & Products",
    isPublished: true,
    content: {
      eyebrow: "Services & Products",
      headline: "End-to-end private credit solutions built for scale",
      subheadline:
        "From structured borrower origination and institutional diligence rooms to investor portfolio management and loan servicing automation.",
      heroBannerUrl: "",
      ctaTitle: "Need a tailored capital markets setup?",
      ctaDescription: "Speak with our partnerships and solutions team to configure workflows, data rooms, and onboarding for your organization.",
    },
  },
  {
    key: "page_blog",
    title: "Blog & Insights",
    isPublished: true,
    content: {
      eyebrow: "Blog & Insights",
      headline: "Research, industry updates & company news",
      subheadline:
        "Actionable commentary on commercial real estate debt, underwriting best practices, regulatory readiness, and Accrelith product announcements.",
      heroBannerUrl: "",
    },
  },
  {
    key: "page_careers",
    title: "Careers at Accrelith",
    isPublished: true,
    content: {
      eyebrow: "Careers",
      headline: "Build the future of transparent private credit",
      subheadline:
        "We are looking for builders, credit analysts, compliance specialists, and interns who care deeply about clarity, security, and financial craft.",
      heroBannerUrl: "",
      benefits: [],
    },
  },
  {
    key: "page_contact",
    title: "Contact Us",
    isPublished: true,
    content: {
      eyebrow: "Contact Us",
      headline: "Get in touch with Accrelith",
      subheadline:
        "Have questions about the platform, investing, or submitting a commercial financing deal? Reach out via email or the form below.",
      heroBannerUrl: "",
      addressTitle: "",
      addressLines: [],
      email: "care@accrelith.cv",
      partnershipsEmail: "",
      phone: "",
      supportHours: "",
      emergencySupport: "",
      mapEmbedNote: "",
    },
  },
  {
    key: "page_partners",
    title: "Our Clients & Partners",
    isPublished: true,
    content: {
      eyebrow: "Clients & Partners",
      headline: "Trusted by forward-thinking lenders, sponsors & alliances",
      subheadline:
        "We collaborate with commercial real estate operators, legal diligence firms, payment rails, and institutional advisory partners.",
      heroBannerUrl: "",
      ctaHeadline: "Interested in becoming a strategic partner?",
      ctaDescription: "Collaborate with Accrelith on deal origination, institutional co-investment, underwriting technology, or legal verification.",
    },
  },
  {
    key: "page_testimonials",
    title: "Testimonials & Reviews",
    isPublished: true,
    content: {
      eyebrow: "Testimonials",
      headline: "Stories from investors, borrowers & partners",
      subheadline:
        "Discover how real estate sponsors, credit committees, and capital allocators use Accrelith to move faster with stronger confidence.",
      heroBannerUrl: "",
    },
  },
  {
    key: "page_faqs",
    title: "Frequently Asked Questions",
    isPublished: true,
    content: {
      eyebrow: "FAQs",
      headline: "Answers to common questions",
      subheadline:
        "Everything you need to know about Accrelith’s marketplace, underwriting process, security controls, payments, and career opportunities.",
      heroBannerUrl: "",
    },
  },
  {
    key: "page_legal",
    title: "Privacy Policy & Terms of Service",
    isPublished: true,
    content: {
      eyebrow: "Legal & Compliance",
      headline: "Privacy Policy & Terms of Service",
      subheadline:
        "Clear, accessible documentation covering how Accrelith collects, protects, and governs data and platform usage.",
      lastUpdated: "December 2026",
      privacyPolicy: `## 1. Information We Collect
We collect information you provide directly when creating an account, submitting a financing enquiry, applying for a career opportunity, or communicating with our support team. This includes your name, email address, phone number, organization details, and role-specific profile preferences.

## 2. How We Use Information
We use collected data exclusively to:
- Operate, maintain, and secure the Accrelith platform and role-scoped portals.
- Verify user identities, evaluate submitted loan proposals, and process enquiries or job applications.
- Deliver essential service notices, security alerts, and requested updates.
- Maintain immutable operational audit trails required for platform integrity.

## 3. Data Protection & Security
Accrelith enforces strict access controls, encrypted password hashing (bcrypt), HTTP-only authenticated sessions, request rate limiting, and server-side schema validation across every API endpoint.

## 4. Cookies & Session Storage
We use essential HTTP-only cookies to authenticate signed-in users and protect against cross-site request exposure. We do not sell personal information to third-party advertisers.

## 5. Your Rights & Contact
You may request access, correction, or deletion of your personal contact or application data at any time by contacting care@accrelith.cv.`,
      termsOfService: `## 1. Acceptance of Terms
By accessing or using the Accrelith website, public resources, or authenticated workspaces, you agree to comply with these Terms of Service and all applicable laws and regulations.

## 2. Platform Purpose & Demo Disclaimer
Certain views, sample deals, token series, and payment sandbox flows within this environment operate as illustrative simulations and do not constitute a public offering of securities, investment advice, or a binding lending commitment.

## 3. Account Responsibilities & Role-Based Access
Users must maintain the confidentiality of their credentials and access only resources authorized for their assigned role (Investor, Borrower, or Admin Department). Unauthorized probing, scraping, or privilege escalation is strictly prohibited.

## 4. Content & Intellectual Property
All website copy, branding, logo marks, software architecture, and published research insights remain the intellectual property of Accrelith or its respective licensors unless explicitly stated otherwise.

## 5. Limitation of Liability & Updates
Accrelith strives for continuous accuracy and availability but provides platform content on an "as-is" basis. We reserve the right to update these terms as regulations or product features evolve. Material changes will be reflected with an updated effective date above.`,
    },
  },
];

const SERVICES = [
  {
    slug: "fractional-cre-marketplace",
    name: "Fractional CRE Credit Marketplace",
    category: "product",
    tagline: "Discover senior-secured real estate debt opportunities with transparent metrics.",
    description:
      "Browse vetted multifamily, commercial, industrial, and residential bridge lending deals with real-time funding velocity, target APY, LTV ratios, duration filters, and clear collateral summaries.",
    features: [
      "Low minimum ticket thresholds starting at $100 in demo mode",
      "Real-time funding caps enforced server-side",
      "Filter by asset class, target yield, term, and status",
      "Direct access to linked diligence data rooms",
    ],
    pricingLabel: "0.75% Annual Servicing Fee",
    priceAmount: 0.75,
    currency: "USD",
    billingPeriod: "annual servicing",
    ctaText: "Explore Marketplace",
    ctaUrl: "/marketplace",
    iconName: "Compass",
    isFeatured: true,
    isPublished: true,
    sortOrder: 1,
  },
  {
    slug: "borrower-origination-suite",
    name: "Structured Borrower Origination",
    category: "service",
    tagline: "Fast, standardized intake for commercial bridge & development financing.",
    description:
      "Sponsors submit structured project economics, capital stacks, collateral details, and supporting documentation through a guided borrower portal directly into our credit verification queue.",
    features: [
      "Guided deal intake with automatic validation",
      "Real-time review status tracking (draft, pending, open, funded)",
      "Integrated document versioning for underwriting",
      "Dedicated credit operations communication log",
    ],
    pricingLabel: "1.0% – 2.0% Origination Fee",
    priceAmount: 1.5,
    currency: "USD",
    billingPeriod: "per closed facility",
    ctaText: "Submit a Deal",
    ctaUrl: "/register",
    iconName: "Building2",
    isFeatured: true,
    isPublished: true,
    sortOrder: 2,
  },
  {
    slug: "role-scoped-data-rooms",
    name: "Protected Virtual Data Rooms (VDR)",
    category: "product",
    tagline: "Audit-ready diligence vaults with strict server-side permissioning.",
    description:
      "Centralize loan summaries, property appraisals, financial statements, legal opinions, and compliance packets with instant publish controls, visibility tiers, and version history.",
    features: [
      "Role-scoped visibility (Public, Investors, Admin)",
      "Version tracking & verification sign-offs",
      "Instant publish/unpublish toggles in Admin Panel",
      "Immutable audit trail for compliance reviews",
    ],
    pricingLabel: "Included with Active Deals",
    priceAmount: 0,
    currency: "USD",
    billingPeriod: "included",
    ctaText: "View Data Rooms",
    ctaUrl: "/data-room",
    iconName: "FolderLock",
    isFeatured: true,
    isPublished: true,
    sortOrder: 3,
  },
  {
    slug: "loan-servicing-distributions",
    name: "Loan Servicing & Distribution Engine",
    category: "solution",
    tagline: "Automate repayment schedules, covenant alerts, and pro-rata investor payouts.",
    description:
      "Post-funding operations unified in one workspace: track borrower repayments, verify incoming wires/Razorpay payments, monitor collateral health, and distribute net returns pro-rata.",
    features: [
      "Automated pro-rata investor split calculations",
      "Covenant monitoring & delinquency early-warning alerts",
      "Default & recovery workflow management",
      "Downloadable operational & audit reports",
    ],
    pricingLabel: "$499 / mo Enterprise",
    priceAmount: 499,
    currency: "USD",
    billingPeriod: "monthly",
    ctaText: "Request Demo",
    ctaUrl: "/contact",
    iconName: "Activity",
    isFeatured: true,
    isPublished: true,
    sortOrder: 4,
  },
  {
    slug: "institutional-advisory",
    name: "Credit Structuring & Advisory",
    category: "service",
    tagline: "Tailored underwriting frameworks for family offices and private credit funds.",
    description:
      "Work alongside Accrelith’s credit and technology teams to design custom LTV policies, diligence checklists, investor onboarding flows, and branded portal deployments.",
    features: [
      "Bespoke credit committee checklists",
      "Custom KYC/KYB onboarding schemas",
      "Dedicated CMS & Admin Department role setup",
      "Quarterly portfolio health reviews",
    ],
    pricingLabel: "Custom Engagement",
    priceAmount: null,
    currency: "USD",
    billingPeriod: "custom",
    ctaText: "Contact Advisory",
    ctaUrl: "/contact",
    iconName: "ShieldCheck",
    isFeatured: false,
    isPublished: true,
    sortOrder: 5,
  },
  {
    slug: "token-series-lifecycle",
    name: "Digital Participation & Ledger Governance",
    category: "solution",
    tagline: "Model tranche allocations with pause, resume, and audit-ready event logs.",
    description:
      "Configure structured participation series attached to approved deals with lifecycle controls, confirmation gates, and verifiable event histories across every administrative action.",
    features: [
      "Draft, Confirm, Pause, Resume, and Cancel controls",
      "Traceable event logs with actor timestamps",
      "Aligned with server-side deal funding limits",
      "Future-ready architecture for institutional settlement",
    ],
    pricingLabel: "Custom Licensing",
    priceAmount: null,
    currency: "USD",
    billingPeriod: "custom",
    ctaText: "Speak With Sales",
    ctaUrl: "/contact",
    iconName: "Layers",
    isFeatured: false,
    isPublished: true,
    sortOrder: 6,
  },
];

const BLOG_POSTS = [];

const CAREERS = [];

const PARTNERS = [];

const TESTIMONIALS = [];

const FAQS = [
  {
    question: "What is Accrelith and how does the platform work?",
    answer:
      "Accrelith is a modern private credit and commercial real estate lending platform. Borrowers submit structured financing proposals, Admin Department credit teams verify collateral and legal documents through a controlled queue, and investors discover approved opportunities with transparent APY, LTV, duration, and role-scoped Data Room metadata.",
    category: "general",
    isFeatured: true,
    isPublished: true,
    sortOrder: 1,
  },
  {
    question: "How does Accrelith vet commercial real estate deals before publishing?",
    answer:
      "Every submitted deal enters our pending review queue and passes a six-stage verification workflow covering borrower identity, property collateral, financial stress testing, legal documentation, compliance checks, and final approval authorization before becoming visible on the Marketplace.",
    category: "investing",
    isFeatured: true,
    isPublished: true,
    sortOrder: 2,
  },
  {
    question: "Who can access confidential Data Room documents?",
    answer:
      "Access is strictly enforced server-side by role and ownership. Public visitors see only explicitly public metadata, verified investors access published investor-tier documentation, borrowers access their own deal records, and authorized administrators manage publication toggles and versions.",
    category: "security",
    isFeatured: true,
    isPublished: true,
    sortOrder: 3,
  },
  {
    question: "How can a borrower apply for bridge or development financing?",
    answer:
      "Register for a Borrower account, navigate to the Borrower Dashboard, and submit a deal proposal with property type, location, target funding amount, duration, and supporting documentation details. You can track verification progress in real time directly in your portal.",
    category: "borrowing",
    isFeatured: true,
    isPublished: true,
    sortOrder: 4,
  },
  {
    question: "Can the Admin Department update website content without developers?",
    answer:
      "Yes. All 10 website pages are connected to our dynamic CMS inside the Admin Dashboard. Authorized staff can add, edit, publish, unpublish, and delete page text, media, services, pricing, blog articles, career openings, applications, partner logos, testimonials, FAQs, and legal policies instantly.",
    category: "general",
    isFeatured: false,
    isPublished: true,
    sortOrder: 5,
  },
  {
    question: "How are payments and investor distributions processed?",
    answer:
      "Accrelith integrates Razorpay checkout flows (including sandbox test mode) and an automated distribution engine that calculates pro-rata investor splits net of servicing fees while logging every transaction inside an audit-ready ledger.",
    category: "payments",
    isFeatured: false,
    isPublished: true,
    sortOrder: 6,
  },
  {
    question: "Are real securities or funds active in this prototype environment?",
    answer:
      "No. Demo deals, synthetic balances, token series, and test payments operate strictly as an illustrative prototype for evaluating workflows and platform capabilities.",
    category: "general",
    isFeatured: false,
    isPublished: true,
    sortOrder: 7,
  },
  {
    question: "How do I apply for a job or internship at Accrelith?",
    answer:
      "Visit our Careers page, filter by full-time or internship roles, and submit the online application form directly on any open position. Our HR team reviews every application inside the Admin CMS.",
    category: "careers",
    isFeatured: false,
    isPublished: true,
    sortOrder: 8,
  },
];

const MEDIA_SEED = [
  {
    title: "Accrelith Primary Brand Logo",
    altText: "Accrelith full logo lockup",
    description: "Official SVG brand lockup used across public headers and documents.",
    mediaType: "logo",
    url: "/logo.svg",
    category: "branding",
    isActive: true,
  },
  {
    title: "Accrelith Emblem Mark",
    altText: "Accrelith geometric icon mark",
    description: "Compact vector icon mark suitable for favicons, badges, and compact sidebars.",
    mediaType: "logo",
    url: "/logo-mark.svg",
    category: "branding",
    isActive: true,
  },
];

async function seedCms() {
  try {
    await connectDB();

    for (const page of SITE_PAGES) {
      await SiteContent.updateOne(
        { key: page.key },
        { $setOnInsert: page },
        { upsert: true }
      );
    }

    for (const svc of SERVICES) {
      await CmsService.updateOne(
        { slug: svc.slug },
        { $setOnInsert: svc },
        { upsert: true }
      );
    }

    for (const post of BLOG_POSTS) {
      await CmsBlogPost.updateOne(
        { slug: post.slug },
        { $setOnInsert: post },
        { upsert: true }
      );
    }

    for (const job of CAREERS) {
      await CmsCareer.updateOne(
        { slug: job.slug },
        { $setOnInsert: job },
        { upsert: true }
      );
    }

    for (const partner of PARTNERS) {
      await CmsPartner.updateOne(
        { name: partner.name },
        { $setOnInsert: partner },
        { upsert: true }
      );
    }

    for (const item of TESTIMONIALS) {
      await CmsTestimonial.updateOne(
        { authorName: item.authorName, companyName: item.companyName },
        { $setOnInsert: item },
        { upsert: true }
      );
    }

    for (const faq of FAQS) {
      await CmsFaq.updateOne(
        { question: faq.question },
        { $setOnInsert: faq },
        { upsert: true }
      );
    }

    for (const media of MEDIA_SEED) {
      await CmsMedia.updateOne(
        { url: media.url },
        { $setOnInsert: media },
        { upsert: true }
      );
    }

    console.log(
      `CMS seeded successfully: ${SITE_PAGES.length} pages, ${SERVICES.length} services, ${BLOG_POSTS.length} articles, ${CAREERS.length} careers, ${PARTNERS.length} partners, ${TESTIMONIALS.length} testimonials, ${FAQS.length} FAQs, ${MEDIA_SEED.length} media items.`
    );
  } catch (err) {
    console.error("CMS seeding failed:", err);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
}

seedCms();
