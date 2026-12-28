# Accrelith — Web2 MVP & 45% Demonstration Milestone

Accrelith (formerly CrediFi Protocol) is a prototype digital platform for presenting and managing fractional Real-World Asset (RWA) private debt and commercial real estate (CRE) lending opportunities.

> **Important Prototype Notice:** This repository implements the **Web2 Foundation, Public Marketplace, and Data Room Metadata MVP** (the proposed 45% Demonstration Milestone in the PRD). All deal metrics, target APY figures, and data room records are synthetic demonstration data. No real investment solicitation, payment processing, KYC/AML decisioning, token issuance, or live document file downloads are enabled.

## Tech Stack

- **Frontend:** Next.js 16 (App Router), React 19, Tailwind CSS v4 (`frontend/`)
- **Backend:** Node.js, Express 5, Mongoose 9, Zod 4, JSON Web Tokens (HTTP-only cookie sessions), bcryptjs (`backend/`)
- **Database:** MongoDB Atlas (`CrediFi` for demo data; `CrediFi_test` for automated integration tests)

## Repository Structure

```text
CrediFi/
├── backend/
│   ├── config/db.js              # MongoDB connection helper
│   ├── controllers/              # auth, deals, documents, role portal overviews
│   ├── middleware/               # JWT auth, role authorization, rate limiting, error handling
│   ├── models/                   # User, Deal, DealDocument Mongoose schemas
│   ├── routes/                   # /api/auth, /api/deals, /api/documents, role portals
│   ├── tests/                    # Node unit & HTTP integration test suite
│   ├── utils/validation.js       # Zod boundary validation & financial progress helpers
│   ├── app.js                    # Express app configuration
│   ├── server.js                 # Process entrypoint
│   ├── seedDeals.js              # Idempotent sample deal seeder (CRD-0042..0044)
│   └── seedDocuments.js          # Idempotent sample data-room metadata seeder
├── frontend/
│   └── src/
│       ├── app/                  # App Router pages (/, /marketplace, /data-room, /login, /register, dashboards)
│       ├── components/           # Navbar, ProtectedRoute
│       ├── context/              # AuthContext session provider
│       └── lib/                  # Centralized apiFetch & formatters
├── docs/
│   ├── ARCHITECTURE.md           # System architecture & API contract summary
│   ├── TRACEABILITY.md           # PRD Requirement-to-Test traceability matrix
│   └── USER_JOURNEYS.md          # Investor, Borrower, Admin journeys & Razorpay guide
└── README.md
```

## Getting Started

### Prerequisites

- Node.js 20+ (tested on Node v22.22.1)
- npm 10+
- A MongoDB / MongoDB Atlas connection string

### 1. Configure Environment Variables

Copy the example environment files and fill in your values (never commit `.env` or `.env.local`):

```bash
cp backend/.env.example backend/.env
cp frontend/.env.local.example frontend/.env.local
```

**`backend/.env`:**
- `PORT=5000`
- `MONGODB_URI=<your-mongodb-connection-string>`
- `JWT_SECRET=<long-random-secret>`
- `CLIENT_URL=http://localhost:3000`
- `NODE_ENV=development`

**`frontend/.env.local`:**
- `NEXT_PUBLIC_API_URL=http://localhost:5000/api`

### 2. Install Dependencies

```bash
cd backend && npm install
cd ../frontend && npm install
```

### 3. Seed Sample Data (Idempotent)

Seed the three illustrative marketplace deals (`CRD-0042`, `CRD-0043`, `CRD-0044`), sample data-room metadata records, and demo role accounts (`investor@credifi.demo`, `borrower@credifi.demo`, `admin@credifi.demo` with password `DemoPassword123!`):

```bash
cd backend
npm run seed:all
```

> Note: Seed scripts refuse to run when `NODE_ENV=production` unless `--force` is explicitly passed.

### 4. Run the Application

In separate terminals:

```bash
# Terminal 1 — Backend API (http://localhost:5000)
cd backend && npm run dev

# Terminal 2 — Frontend Web App (http://localhost:3000)
cd frontend && npm run dev
```

## Verification & Testing

### Backend Unit & Integration Tests

Uses Node's built-in test runner (`node --test`) against an isolated `CrediFi_test` database (leaving demo `CrediFi` data untouched):

```bash
cd backend && npm test
```

### Frontend Lint & Production Build

```bash
cd frontend
npm run lint
npm run build
```

## Razorpay Payments & Documentation

Accrelith now includes **Razorpay Checkout integration** for investor deal allocations, borrower loan repayments, admin refunds, and investor payouts (with automatic Sandbox fallback when API keys are omitted in development), plus a unified Material UI–inspired sidebar across all three portals.

See **[docs/USER_JOURNEYS.md](docs/USER_JOURNEYS.md)** for full step-by-step walkthroughs of the **Investor**, **Borrower**, and **Admin** journeys and Razorpay setup instructions.

## Key API Endpoints

| Method | Path | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | API & database connectivity check |
| `POST` | `/api/auth/register` | Public (rate-limited) | Register `investor` or `borrower` account |
| `POST` | `/api/auth/login` | Public (rate-limited) | Authenticate and issue HTTP-only JWT cookie |
| `POST` | `/api/auth/logout` | Public | Clear session cookie |
| `GET` | `/api/auth/me` | Authenticated | Restore current user safe profile |
| `GET` | `/api/deals` | Public (rate-limited) | List open deals with `q`, `assetType`, `minAPY`, `sort`, `page`, `limit` |
| `GET` | `/api/deals/stats` | Public (rate-limited) | Aggregate metrics across open deals |
| `GET` | `/api/deals/:id` | Public (rate-limited) | Retrieve one open deal by ObjectId |
| `GET` | `/api/documents/:dealId` | Authenticated (`investor`, `admin`, or linked `borrower`) | List published placeholder document metadata (excludes storage URLs) |
| `GET` | `/api/investor/overview` | `investor` | Investor simulated positions & summary |
| `POST` | `/api/investor/investments` | `investor` | Record a simulated (fake) demo allocation on an open deal |
| `GET` | `/api/borrower/overview` | `borrower` | Borrower submitted deals & summary |
| `POST` | `/api/borrower/deals` | `borrower` | Submit a new deal (`pending_review`) |
| `POST` | `/api/borrower/deals/:dealId/documents` | `borrower` | Attach placeholder document metadata to own deal |
| `GET` | `/api/admin/overview` | `admin` | Admin deal pipeline, users & simulated volume overview |
| `POST` | `/api/admin/deals` | `admin` | Create deal directly |
| `PATCH` | `/api/admin/deals/:id/status` | `admin` | Approve/publish (`open`), close, decline, or mark funded |
| `DELETE` | `/api/admin/deals/:id` | `admin` | Delete deal and associated demo records |
| `GET` / `POST` | `/api/admin/deals/:dealId/documents` | `admin` | List or add placeholder document metadata |
| `PATCH` | `/api/admin/documents/:docId` | `admin` | Toggle document `isPublished` or `visibility` |

## Known Limitations (MVP Scope Boundary)

- **Placeholder Data Room:** `DealDocument` records store demo filenames and metadata only; no file binaries, malware scanning, or signed object-storage URLs are attached yet.
- **No Financial Transactions:** No investment commitment, payment collection, custody, or yield payout functionality is implemented.
- **Portal Previews:** Investor Portfolio, Borrower Portal, and Admin Pipeline screens are preview shells showing honest empty/summary states ahead of Phases 4–5.
- **Single-Instance Rate Limiting:** API rate limits use in-memory fixed windows; distributed deployments should replace this with Redis-backed rate limiting.
- **No Blockchain Coupling:** ERC-3643 smart contracts and wallet integrations remain out of scope for the Web2 milestone (Phase 6).
