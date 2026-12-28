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
      supportEmail: "support@accrelith.com",
      salesEmail: "partnerships@accrelith.com",
      careersEmail: "careers@accrelith.com",
      phone: "+1 (512) 555-0194",
      addressLine1: "400 Congress Ave, Suite 1800",
      addressLine2: "Austin, TX 78701, United States",
      officeHours: "Mon – Fri · 9:00 AM – 6:00 PM CST",
      footerDisclaimer:
        "Accrelith combines institutional private-credit infrastructure with transparent role-based governance. Demo figures and simulated allocations are illustrative.",
      socialLinks: {
        linkedin: "https://linkedin.com",
        twitter: "https://x.com",
        youtube: "https://youtube.com",
      },
      announcementBar: "New Q1 2026 Private Credit Outlook & Structured Origination Suite is live",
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
      metrics: [
        { label: "Target Annualized Yield", value: "10.5%–12.8%", note: "Senior-secured CRE notes" },
        { label: "Average Loan-to-Value", value: "58.6%", note: "Conservative collateral cushions" },
        { label: "Verification Controls", value: "6-Stage", note: "Diligence & compliance sign-off" },
        { label: "Portal Availability", value: "24/7", note: "Real-time investor & borrower access" },
      ],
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
      achievements: [
        { metric: "$42M+", label: "Deal Pipeline Modeled", detail: "Across multifamily, commercial, and mixed-use CRE" },
        { metric: "99.9%", label: "Audit Traceability", detail: "Every approval and status change logged with actor identity" },
        { metric: "6 Stages", label: "Diligence Workflow", detail: "Borrower, legal, collateral, and financial verification" },
        { metric: "3 Portals", label: "Unified Role Workspaces", detail: "Investor, Borrower, and Admin CMS Operations" },
      ],
      leadership: [
        {
          name: "Aarav Mehta",
          role: "Chief Executive Officer",
          bio: "12+ years in structured real estate credit, capital markets, and fintech platform leadership.",
          initials: "AM",
        },
        {
          name: "Elena Vance",
          role: "Chief Credit Officer",
          bio: "Former VP of Commercial Underwriting overseeing $800M+ in bridge and construction facilities.",
          initials: "EV",
        },
        {
          name: "Rohan Kapoor",
          role: "VP of Engineering",
          bio: "Architects secure financial APIs, role-scoped data rooms, and real-time servicing infrastructure.",
          initials: "RK",
        },
        {
          name: "Maya Lin",
          role: "Head of Compliance & Operations",
          bio: "Leads KYC/AML governance, legal documentation standards, and audit-ready admin workflows.",
          initials: "ML",
        },
      ],
      journey: [
        {
          year: "2023",
          title: "Foundation & Credit Research",
          description: "Mapped friction points across 40+ commercial real estate bridge lending teams and drafted the unified credit lifecycle.",
        },
        {
          year: "2024",
          title: "Platform v1 & Role-Scoped Data Rooms",
          description: "Launched core borrower intake, admin approval queues, and secure document metadata vaults.",
        },
        {
          year: "2025",
          title: "Servicing, Distributions & Payments",
          description: "Added post-funding loan servicing, covenant monitoring, automated pro-rata distributions, and Razorpay checkout flows.",
        },
        {
          year: "2026",
          title: "Dynamic CMS & Institutional Expansion",
          description: "Introduced full dynamic website management, role-based Admin Department access controls, and expanded partner ecosystem.",
        },
      ],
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
      benefits: [
        { title: "Flexible Hybrid Work", description: "Work from our Austin hub or remotely with collaborative core hours." },
        { title: "Learning & Certification Budget", description: "Annual stipend for CFA, real estate modeling, engineering, and design courses." },
        { title: "Health & Wellness", description: "Comprehensive health coverage, mental wellness days, and paid parental leave." },
        { title: "High-Ownership Culture", description: "Work directly with founders and ship features that power real institutional workflows." },
      ],
    },
  },
  {
    key: "page_contact",
    title: "Contact Us",
    isPublished: true,
    content: {
      eyebrow: "Contact Us",
      headline: "Let’s start a conversation",
      subheadline:
        "Have questions about investing, submitting a commercial financing deal, strategic partnerships, or platform support? Our team responds within one business day.",
      heroBannerUrl: "",
      addressTitle: "Headquarters",
      addressLines: [
        "Accrelith Financial Technologies Inc.",
        "400 Congress Ave, Suite 1800",
        "Austin, TX 78701, United States",
      ],
      email: "support@accrelith.com",
      partnershipsEmail: "partnerships@accrelith.com",
      phone: "+1 (512) 555-0194",
      supportHours: "Monday – Friday: 9:00 AM – 6:00 PM CST",
      emergencySupport: "Existing clients receive priority portal support 24/7 via their dashboard.",
      mapEmbedNote: "Located in downtown Austin’s Congress Avenue financial corridor.",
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
You may request access, correction, or deletion of your personal contact or application data at any time by contacting privacy@accrelith.com.`,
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

const BLOG_POSTS = [
  {
    slug: "private-credit-cre-outlook-2026",
    title: "2026 Private Credit & Commercial Real Estate Outlook",
    excerpt:
      "Why disciplined senior-secured bridge lending with conservative LTV cushions continues to attract institutional and individual allocators in 2026.",
    content: `## Executive Summary
Commercial real estate debt markets have entered a more disciplined era. With traditional banks remaining selective on transitional assets, private credit platforms with transparent underwriting and robust loan servicing are filling the financing gap.

## Key Themes Shaping 2026
- Conservative Leverage: Senior-secured facilities averaging 55%–62% loan-to-value provide meaningful downside buffers against property valuation swings.
- Shorter Durations: 12 to 24-month bridge loans allow lenders to reprice risk faster as interest rate environments stabilize.
- Operational Transparency: Investors increasingly expect live data rooms, covenant tracking, and verifiable repayment schedules rather than quarterly static PDFs.

## How Accrelith Responds
Every facility entering the Accrelith marketplace progresses through a six-stage verification checklist covering borrower identity, collateral valuation, legal documentation, and repayment feasibility. Once funded, our servicing workspace maintains real-time visibility through payoff.`,
    category: "industry_update",
    authorName: "Elena Vance",
    authorRole: "Chief Credit Officer",
    tags: ["Private Credit", "CRE", "Market Outlook"],
    readTimeMinutes: 5,
    isFeatured: true,
    status: "published",
    publishedAt: new Date("2026-11-18T10:00:00Z"),
  },
  {
    slug: "introducing-dynamic-cms-and-admin-rbac",
    title: "Introducing Accrelith’s Dynamic CMS & Role-Based Admin Controls",
    excerpt:
      "Our operations, marketing, HR, and compliance teams can now independently update every website page, job opening, article, and policy without waiting for code deploys.",
    content: `## Built for Operational Independence
Modern financial platforms evolve daily. Product offerings expand, new roles open, market insights publish, and compliance policies update. Waiting on developer deployments for content edits creates unnecessary bottlenecks.

## What’s New
- Unified Management Across All 10 Pages: Home, About Us, Services, Blog, Careers, Contact, Clients & Partners, Testimonials, FAQs, and Legal policies.
- Granular Role-Based Access: Assign Super Admin, Content Editor, HR Manager, Marketing Manager, Compliance Editor, or read-only Viewer permissions.
- Safe Media Library & Audit Logs: Upload validated images and videos while tracking every edit with actor attribution and timestamps.

## Security First
Every public submission and admin update passes strict server-side schema validation, URL sanitization, rate limiting, and authorization checks before going live.`,
    category: "announcement",
    authorName: "Rohan Kapoor",
    authorRole: "VP of Engineering",
    tags: ["Product Update", "CMS", "Security"],
    readTimeMinutes: 4,
    isFeatured: true,
    status: "published",
    publishedAt: new Date("2026-12-10T09:00:00Z"),
  },
  {
    slug: "guide-to-evaluating-ltv-and-covenants",
    title: "A Practical Guide to Evaluating LTV, DSCR & Loan Covenants",
    excerpt:
      "Learn how institutional credit teams evaluate downside protection before committing capital to asset-backed real estate debt.",
    content: `## Understanding Loan-to-Value (LTV)
LTV measures the loan principal relative to the appraised value of the underlying real estate collateral. Lower LTV ratios give lenders a larger equity cushion if property values decline during a downturn.

## Why Covenants Matter
- Reporting Covenants: Require borrowers to submit periodic financials and occupancy updates.
- Reserve Requirements: Maintain interest or capital expenditure reserves inside controlled accounts.
- Insurance & Tax Monitoring: Ensure underlying collateral remains continuously protected from liens or casualty loss.

## Putting It Together
Before allocating capital, review the full Data Room metadata alongside the deal’s maturity schedule, borrower track record, and servicing history.`,
    category: "guide",
    authorName: "Aarav Mehta",
    authorRole: "Chief Executive Officer",
    tags: ["Underwriting", "Education", "Risk Management"],
    readTimeMinutes: 6,
    isFeatured: false,
    status: "published",
    publishedAt: new Date("2026-10-28T12:00:00Z"),
  },
  {
    slug: "modernizing-virtual-data-rooms-for-compliance",
    title: "Why Role-Scoped Data Rooms Are Replacing Email Threads",
    excerpt:
      "How structured document versioning and server-side visibility rules reduce compliance risk across lenders and sponsors.",
    content: `## The Hidden Risk of Ad-Hoc File Sharing
Circulating appraisals, operating statements, and legal drafts over email exposes teams to outdated versions, accidental leaks, and missing audit trails.

## The Role-Scoped Advantage
With a centralized VDR integrated directly into the lending platform, administrators decide exactly which records are visible to public visitors, verified investors, or internal diligence reviewers—and every status change is logged automatically.`,
    category: "article",
    authorName: "Maya Lin",
    authorRole: "Head of Compliance & Operations",
    tags: ["Compliance", "VDR", "Governance"],
    readTimeMinutes: 4,
    isFeatured: false,
    status: "published",
    publishedAt: new Date("2026-10-12T15:30:00Z"),
  },
];

const CAREERS = [
  {
    slug: "senior-full-stack-engineer-fintech",
    title: "Senior Full-Stack Engineer (Fintech & Security)",
    department: "Engineering",
    location: "Austin, TX / Remote",
    workMode: "hybrid",
    employmentType: "full_time",
    experienceLevel: "4+ years",
    compensation: "$145,000 – $175,000 + Equity",
    summary:
      "Build secure, resilient APIs and polished Next.js workflows that power Accrelith’s private credit marketplace, servicing dashboards, and CMS infrastructure.",
    responsibilities: [
      "Architect RESTful Express/MongoDB services with strict Zod validation and RBAC enforcement.",
      "Design accessible, high-performance React & Next.js interfaces for investors, borrowers, and admins.",
      "Expand automated integration test coverage for financial and security-critical flows.",
      "Partner with compliance and credit teams to translate operational requirements into clean software.",
    ],
    requirements: [
      "Strong production experience with Node.js, Express, React/Next.js, and MongoDB.",
      "Deep understanding of web security (auth cookies, CSRF, XSS prevention, input validation).",
      "Experience building accessible, responsive design systems with Tailwind CSS.",
      "Bonus: background in fintech, lending platforms, or payment integrations.",
    ],
    status: "open",
    isFeatured: true,
  },
  {
    slug: "commercial-real-estate-credit-analyst",
    title: "Commercial Real Estate Credit Analyst",
    department: "Credit & Underwriting",
    location: "Austin, TX",
    workMode: "hybrid",
    employmentType: "full_time",
    experienceLevel: "2–4 years",
    compensation: "$95,000 – $120,000",
    summary:
      "Evaluate incoming commercial bridge and development loan proposals, stress-test collateral valuations, and guide deals through our six-stage verification process.",
    responsibilities: [
      "Underwrite multifamily, mixed-use, and commercial real estate credit submissions.",
      "Prepare crisp credit memos highlighting LTV, DSCR, sponsor experience, and exit strategy.",
      "Verify data room documentation and coordinate diligence requests with borrowers.",
      "Monitor post-funding covenant compliance and quarterly asset performance.",
    ],
    requirements: [
      "2+ years in CRE underwriting, commercial banking, or private debt investing.",
      "Fluency in real estate financial modeling, rent rolls, and appraisal reviews.",
      "Sharp analytical communication and attention to legal/compliance detail.",
    ],
    status: "open",
    isFeatured: true,
  },
  {
    slug: "product-marketing-intern-2026",
    title: "Product Marketing & Content Intern",
    department: "Growth & Marketing",
    location: "Remote",
    workMode: "remote",
    employmentType: "internship",
    experienceLevel: "Internship / Graduate",
    compensation: "$28 / hr (Paid Internship)",
    summary:
      "Help shape Accrelith’s market voice across blog insights, partner showcases, case studies, and social storytelling using our dynamic CMS.",
    responsibilities: [
      "Research private credit trends and draft engaging industry articles and FAQs.",
      "Publish approved website updates, announcements, and partner spotlights via the Admin CMS.",
      "Support product launch communications and stakeholder newsletters.",
    ],
    requirements: [
      "Currently pursuing or recently completed a degree in Finance, Marketing, Communications, or related field.",
      "Strong writing clarity and curiosity about real estate or fintech.",
      "Comfort working with modern content management tools.",
    ],
    status: "open",
    isFeatured: false,
  },
  {
    slug: "compliance-operations-associate",
    title: "Compliance & Operations Associate",
    department: "Operations & Risk",
    location: "Austin, TX / Hybrid",
    workMode: "hybrid",
    employmentType: "full_time",
    experienceLevel: "1–3 years",
    compensation: "$72,000 – $90,000",
    summary:
      "Support investor onboarding, KYC/KYB verification workflows, policy governance, and audit-readiness across Accrelith’s admin department.",
    responsibilities: [
      "Review onboarding profiles, entity documents, and diligence checklists.",
      "Maintain up-to-date legal disclosures and FAQ documentation inside the CMS.",
      "Assist with internal audit trails and investor/borrower support escalations.",
    ],
    requirements: [
      "Experience in financial operations, compliance, paralegal, or risk review.",
      "High integrity and disciplined documentation habits.",
    ],
    status: "open",
    isFeatured: false,
  },
];

const PARTNERS = [
  {
    name: "Meridian Capital Group",
    partnerType: "strategic_alliance",
    industry: "Institutional Advisory",
    description: "Co-investment and commercial real estate debt advisory partner supporting mid-market bridge origination.",
    websiteUrl: "https://example.com",
    isFeatured: true,
    isPublished: true,
    sortOrder: 1,
  },
  {
    name: "Apex Property Holdings",
    partnerType: "client",
    industry: "Multifamily Real Estate",
    description: "Regional residential and multifamily sponsor utilizing Accrelith’s borrower portal for streamlined capital raises.",
    websiteUrl: "https://example.com",
    isFeatured: true,
    isPublished: true,
    sortOrder: 2,
  },
  {
    name: "Razorpay Enterprise",
    partnerType: "partner",
    industry: "Payments Infrastructure",
    description: "Integrated digital payment rails enabling verified checkout, ledger reconciliation, and payout workflows.",
    websiteUrl: "https://razorpay.com",
    isFeatured: true,
    isPublished: true,
    sortOrder: 3,
  },
  {
    name: "ClearTitle Legal Partners",
    partnerType: "strategic_alliance",
    industry: "Real Estate Legal & Diligence",
    description: "Specialized legal counsel supporting title verification, lien reviews, and closing documentation checks.",
    websiteUrl: "https://example.com",
    isFeatured: true,
    isPublished: true,
    sortOrder: 4,
  },
  {
    name: "Northstar Valuation Labs",
    partnerType: "collaboration",
    industry: "Collateral Analytics",
    description: "Independent appraisal and market-comparable data provider strengthening LTV verification rigor.",
    websiteUrl: "https://example.com",
    isFeatured: false,
    isPublished: true,
    sortOrder: 5,
  },
  {
    name: "Vanguardia Logistics REIT",
    partnerType: "client",
    industry: "Commercial & Industrial",
    description: "Industrial facility operator partnering with Accrelith for flexible short-term refinancing facilities.",
    websiteUrl: "https://example.com",
    isFeatured: false,
    isPublished: true,
    sortOrder: 6,
  },
];

const TESTIMONIALS = [
  {
    authorName: "David Thornton",
    authorRole: "Managing Director",
    companyName: "Thornton Family Office",
    category: "institutional",
    rating: 5,
    headline: "Finally, private credit clarity in one portal",
    quote:
      "Accrelith replaced a dozen monthly spreadsheet trackers with clear target APY, LTV cushions, and role-protected data rooms. Our committee reviews opportunities twice as fast.",
    isFeatured: true,
    isPublished: true,
    sortOrder: 1,
  },
  {
    authorName: "Priya Nair",
    authorRole: "Principal Developer",
    companyName: "Apex Property Holdings",
    category: "borrower",
    rating: 5,
    headline: "Frictionless commercial loan origination",
    quote:
      "Submitting our Austin multifamily bridge request and organizing supporting diligence metadata took minutes instead of weeks of fragmented emails.",
    isFeatured: true,
    isPublished: true,
    sortOrder: 2,
  },
  {
    authorName: "Marcus Sterling",
    authorRole: "Independent Investor",
    companyName: "Private Portfolio",
    category: "investor",
    rating: 5,
    headline: "Institutional-grade visibility for every ticket",
    quote:
      "Seeing real-time funding progress, transparent loan servicing updates, and structured document categories gives me far more confidence when allocating capital.",
    isFeatured: true,
    isPublished: true,
    sortOrder: 3,
  },
  {
    authorName: "Sofia Alvarez",
    authorRole: "Director of Credit Operations",
    companyName: "Meridian Capital Group",
    category: "partner",
    rating: 5,
    headline: "Built for real audit & compliance workflows",
    quote:
      "The combination of six-stage deal verification, granular Admin Department roles, and immutable audit logging makes governance effortless.",
    isFeatured: true,
    isPublished: true,
    sortOrder: 4,
  },
  {
    authorName: "Daniel Cho",
    authorRole: "VP of Finance",
    companyName: "Vanguardia Logistics REIT",
    category: "borrower",
    rating: 4,
    headline: "Responsive team and transparent milestones",
    quote:
      "From intake through servicing schedules, everyone sees the exact same status and expectations. That alignment saves real execution time.",
    isFeatured: false,
    isPublished: true,
    sortOrder: 5,
  },
];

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
