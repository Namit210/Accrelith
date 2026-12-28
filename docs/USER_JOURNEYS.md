# Accrelith — User Journeys & Transaction Architecture

This document explains how **Investors**, **Borrowers**, and **Administrators** move through the Accrelith platform end-to-end, including how **Razorpay transactions** work in both **Live/Test API mode** and **Sandbox mode**.

---

## High-Level Platform Flow

```mermaid
flowchart LR
    B["Borrower"] -->|"1. Submit deal + docs"| P["Pending Review"]
    P -->|"2. Verify & approve"| A["Admin"]
    A -->|"3. Publish (open)"| M["Public Marketplace"]
    M -->|"4. Discover & diligence"| I["Investor"]
    I -->|"5. Fund via Razorpay"| R["Razorpay Gateway / Sandbox"]
    R -->|"6. HMAC-SHA256 verified"| D["Deal Funded + Investment Confirmed"]
    D -->|"7. Enroll Loan Servicing"| S["Repayment Schedule"]
    B -->|"8. Pay installments via Razorpay"| R
    A -->|"9. Monitor, Payout & Refund"| L["Transaction Ledger & Audit Log"]
```

---

## 1. Investor Journey

**Primary Workspace:** `/investor/dashboard` (Sidebar Navigation)  
**Discovery & Checkout:** `/marketplace`, `/marketplace/[id]`, `/data-room`, `/marketplace/[id]/data-room`

### Step-by-Step Flow

1. **Account Creation & Onboarding (`/register` → `/login`)**
   - Registers as role `investor` via `POST /api/auth/register`.
   - Captures investor profile preferences (experience, asset interests, investment range, risk preference, objectives, consents).
   - Receives an `HttpOnly` JWT session cookie.

2. **Deal Discovery (`/marketplace`)**
   - Browses all publicly published (`status: "open"`) deals.
   - Filters by asset class, minimum target APY, search keyword, and sort order (`newest`, `apy-high`, `apy-low`, `funding`).

3. **Due Diligence (`/marketplace/[id]/data-room`)**
   - Inspects published document metadata scoped to the deal (loan summary, property, financial, legal, due diligence).
   - Server-side authorization ensures only authenticated investors, admins, or the owning borrower can view investor-scoped documents.

4. **Funding a Deal (`/marketplace/[id]`)**
   - Investors have two ways to allocate capital on an open deal:
     - **Pay with Razorpay (Primary):**
       1. Chooses allocation amount (USD basis) and checkout currency (`INR` or `USD`).
       2. Backend `POST /api/payments/razorpay/order` validates deal status (`open`), minimum ticket, and remaining funding capacity, converts currency using `RAZORPAY_USD_TO_INR`, and creates a `PaymentTransaction` (`status: "created"`) + Razorpay Order ID.
       3. Client opens **Live Razorpay Checkout** (if API keys are configured) or the **Razorpay Sandbox Checkout modal** (UPI / Card / Netbanking / Wallet).
       4. Backend `POST /api/payments/razorpay/verify` verifies the HMAC-SHA256 signature using `crypto.timingSafeEqual`, atomically increments `Deal.fundedAmount` (preventing race-condition overfunding), creates a `confirmed` `Investment`, computes token units if a confirmed `TokenSeries` is active, and logs an `AuditEvent`.
       5. If checkout is cancelled or declined, `POST /api/payments/razorpay/failure` records the failure cleanly.
     - **Simulate (No Checkout):** Instant demo allocation via `POST /api/investor/investments` without invoking Razorpay checkout.

5. **Portfolio Management (`/investor/dashboard` Sidebar Tabs)**
   - **Overview:** KPI strip (Allocated Capital, Weighted Target APY, Payouts Received, Token Units), recent allocations, asset class mix bar, and recent Razorpay transactions.
   - **Allocations:** Searchable and filterable ledger of all confirmed Razorpay and simulated investments with direct links to deal details and Data Room.
   - **Transactions:** Full Razorpay order/payment history with receipt numbers, gateway references, statuses (`captured`, `failed`, `refunded`, `created`), and one-click JSON receipt downloads.
   - **Token Series:** Illustrative unit balances and ownership percentages for deals with confirmed demo token series.
   - **Loan Updates:** Post-funding monitoring notices, repayment updates, and attention alerts published by admins.

---

## 2. Borrower Journey

**Primary Workspace:** `/borrower/dashboard` (Sidebar Navigation)

### Step-by-Step Flow

1. **Account Creation & Onboarding (`/register`)**
   - Registers as role `borrower` with company/property details, financing purpose, funding timeline, estimated property value, and consents.

2. **Submitting a Financing Deal (`New Deal` Modal)**
   - Submits deal parameters via `POST /api/borrower/deals`: title, entity name, asset class, location, target raise, minimum allocation, target APY, loan term, LTV, and collateral summary.
   - The deal starts in `status: "pending_review"` and is **hidden from the public Marketplace** until reviewed and approved by an admin.

3. **Uploading Data Room Metadata (`My Deals` → `+ Document`)**
   - Attaches document metadata (`POST /api/borrower/deals/:dealId/documents`) such as appraisals, financials, bank statements, insurance, and compliance certificates.
   - Ownership is strictly enforced: borrowers can only attach metadata to deals they own.
   - Servicing-stage documents automatically emit a `SERVICING_DOCUMENT_UPLOADED` audit event.

4. **Fundraising & Tracking (`Overview` & `My Deals` Sidebar Tabs)**
   - Monitors approval status (`Pending Review` → `Open` → `Funded`).
   - Tracks real-time funding progress bars as investors fund the deal through Razorpay or simulated allocations.

5. **Repaying Loan Installments (`Overview` Quick Action & `Repayments` Tab)**
   - Once a deal is funded and enrolled in Loan Servicing, its installment schedule appears under **Repayments**.
   - Clicking **Pay** on any upcoming, due, partially paid, or overdue installment runs the Razorpay flow:
     1. `POST /api/payments/razorpay/order` (`type: "repayment"`) verifies borrower ownership and computes the authoritative remaining balance due from MongoDB `LoanServicing` (never trusting client amounts).
     2. Completes checkout via live Razorpay popup or Sandbox modal.
     3. `POST /api/payments/razorpay/verify` updates the installment's `actualReceived`, `status` (`paid` / `partially_paid`), `paymentDate`, and `referenceCode`, calls `recomputeLoanMetrics()` and `evaluateAndSyncAlerts()`, and writes a `BORROWER_REPAYMENT_RECORDED` audit event.

6. **Payment History & Servicing (`Transactions` & `Covenants` Tabs)**
   - **Transactions:** Lists every repayment order/payment with downloadable JSON receipts.
   - **Covenants:** Shows open/pending/violated covenants and operations messages sent by admins (`visibleToBorrower: true`).

---

## 3. Admin Journey

**Primary Workspace:** `/admin/dashboard` (Grouped Sidebar Navigation)

The admin sidebar is organized into three operational groups:

### Group A: Operations
1. **Overview** — Top-line KPIs (`Razorpay Volume`, `Pending Review`, `Open Deals`, `Registered Users`) and the live **Approval Queue** with one-click **Verify**, **Approve & Publish**, and **Decline** actions.
2. **Verification (`AdminDealVerificationPanel`)** — Multi-section underwriting checklist (borrower, property, financials, documents, version history, issues, risk assessment, and formal decision/authorization flow).
3. **Deals Pipeline** — Full deal table with search/status filter, **Publish**, **Tokens** (`AdminTokenSeriesPanel` to create/confirm/pause/resume/cancel illustrative demo token series), **Docs** (toggle document `isPublished`), status dropdown, and delete (cascades related records including transactions).
4. **Create Deal** — Direct admin deal origination (`open` or `draft`).
5. **Loan Servicing (`AdminLoanServicingPanel`)** — Post-funding monitoring for funded deals: initialize servicing profile, generate repayment schedule, verify manual repayments, log borrower performance reports, track collateral & covenants, manage risk alerts, log communications (private internal notes vs borrower-visible), publish investor updates, and record optional audit hashes.

### Group B: Finance & Recovery
6. **Distributions (`AdminDistributionPanel` — Auto-Calculated Pro-Rata Splits)** — When a deal reaches 100% funded, it **auto-enrolls** into `LoanServicing`. Admins can select any collected installments (e.g., `#1, #2, #3`), automatically calculate every investor's exact pro-rata share (both `confirmed` Razorpay and `simulated` demo investments, excluding refunded/failed), deduct the fixed platform servicing fee (default `1.5%`, configurable via `PLATFORM_SERVICING_FEE_PERCENT` or per-loan), assign sub-cent rounding remainders to the largest investor, and click **Approve & Distribute** — or toggle **Auto-Distribute: ON** per loan so payouts trigger automatically the moment a borrower's Razorpay repayment verifies.
7. **Transactions (`AdminTransactionsPanel` — Live MongoDB Razorpay Ledger)** — Real-time ledger across all users and deals with:
   - Gateway status indicator (`Live Mode` vs `Sandbox Mode`)
   - KPIs: Captured Volume, Investor Inflows, Borrower Repayments, Investor Payouts
   - Search & filters by type (`investment`, `repayment`, `payout`) and status (`captured`, `created`, `failed`, `refunded`)
   - **Record Payout** (`POST /api/admin/payouts`) to record yield/principal distributions to investors
   - **Refund** (`POST /api/admin/transactions/:id/refund`) to refund captured investments (calls Razorpay refund API in live mode, marks investment `refunded`, decrements `Deal.fundedAmount`, and logs `PAYMENT_REFUNDED`)
   - Downloadable JSON receipts for every transaction
7. **Repayments (`AdminRepaymentManagementPanel`)** — Repayment overview, waterfall allocation, verification queue, partial repayments, and payout views. *(Note: UI workflow module backed by structured demonstration fixtures.)*
8. **Default & Recovery (`AdminDefaultRecoveryPanel`)** — Track defaulted deals, recovery cases, strategies, collateral & legal proceedings, recovered funds, and investor updates. *(Note: UI workflow module backed by structured demonstration fixtures.)*

### Group C: Governance
9. **Investors (`AdminInvestorManagementPanel`)** — Investor directory, KYC review drawers, document requests, and audit log view. *(Note: UI workflow module backed by structured demonstration fixtures.)*
10. **Users** — Live directory of registered MongoDB accounts (`investor`, `borrower`, `admin`) with role filters and search.
11. **Reports & Audit (`AdminReportsAuditPanel`)** — Operational summaries and audit reporting workspace.

---

## 4. Razorpay Integration & Configuration

### Environment Variables (`backend/.env`)

```env
# Leave blank in development to use clearly-labeled Sandbox mode
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=
RAZORPAY_CURRENCY=INR
RAZORPAY_USD_TO_INR=84
ALLOW_PAYMENT_SANDBOX=true
```

### Live Mode vs Sandbox Mode
- **When `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` are set:**
  - Orders are created via the official `razorpay` Node SDK.
  - The frontend dynamically loads `https://checkout.razorpay.com/v1/checkout.js`.
  - Signatures are verified with your real `RAZORPAY_KEY_SECRET` using HMAC-SHA256 + `crypto.timingSafeEqual`.
  - Webhooks at `POST /api/payments/razorpay/webhook` verify `x-razorpay-signature` against raw JSON body bytes using `RAZORPAY_WEBHOOK_SECRET` and settle `payment.captured`, `payment.failed`, and `refund.processed` idempotently.
- **When keys are omitted (default in dev):**
  - The platform runs in **Razorpay Sandbox Mode** (`provider: "razorpay_sandbox"`).
  - No real money moves, and every screen clearly labels sandbox transactions.
  - HMAC-SHA256 verification and idempotent settlement still execute end-to-end on the server so the full workflow is testable out of the box.

### Payment API Endpoints

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/payments/config` | Public | Safe gateway mode, currency, and public `keyId` |
| `POST` | `/api/payments/razorpay/order` | `investor` / `borrower` | Create Razorpay order for investment or repayment |
| `POST` | `/api/payments/razorpay/verify` | Authenticated owner / `admin` | Verify HMAC-SHA256 signature & settle idempotently |
| `POST` | `/api/payments/razorpay/failure` | Authenticated owner / `admin` | Record cancelled or declined checkout |
| `POST` | `/api/payments/razorpay/webhook` | Public (HMAC verified) | Handle Razorpay server-to-server events |
| `GET` | `/api/payments/my` | Authenticated | Current user's transaction history & summary |
| `GET` | `/api/admin/transactions` | `admin` | Full platform ledger, KPIs, and filters |
| `POST` | `/api/admin/transactions/:id/refund` | `admin` | Refund a captured investment and revert funding |
| `POST` | `/api/admin/payouts` | `admin` | Record an investor yield/principal payout |

---

## 5. Demo Accounts (After `npm run seed:all`)

| Role | Email | Password |
| :--- | :--- | :--- |
| Investor | `investor@credifi.demo` | `DemoPassword123!` |
| Borrower | `borrower@credifi.demo` | `DemoPassword123!` |
| Admin | `admin@credifi.demo` | `DemoPassword123!` |
