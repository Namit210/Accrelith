# Accrelith — Architecture Overview

## 1. High-Level System Architecture

```text
+---------------------------+        HTTPS / CORS + Cookies        +----------------------------+
|   Next.js 16 App Router   |  <-------------------------------->  |     Express 5 REST API     |
|   (React 19, Tailwind)    |       credentials: "include"         |   (Node.js, Zod, JWT)      |
+---------------------------+                                      +-------------+--------------+
                                                                                 |
                                                                                 | Mongoose ODM
                                                                                 v
                                                                   +-------------+--------------+
                                                                   |       MongoDB Atlas        |
                                                                   | (User, Deal, DealDocument) |
                                                                   +----------------------------+
```

## 2. Trust Boundaries & Security Design

1. **Authentication & Sessions:**
   - Passwords are hashed with `bcryptjs` (cost factor `12`) and marked `select: false` on the `User` schema.
   - `POST /api/auth/login` and `POST /api/auth/register` issue signed JWTs inside an `HttpOnly`, `SameSite=lax`, `Path=/` cookie (`Secure` enabled in production).
   - `POST /api/auth/register` strictly validates input with `zod` and allows only `investor` or `borrower` self-registration (`admin` self-registration is rejected with `400`).
2. **Server-Side Authorization:**
   - Client-side `ProtectedRoute` guards prevent premature rendering of protected UI while `AuthContext` resolves `/api/auth/me`, but all security boundaries are enforced on the Express backend via `protect` and `authorize(...roles)`.
   - `GET /api/documents/:dealId` requires an authenticated session (`401` otherwise), validates ObjectId syntax (`400` if malformed), checks deal availability (`404` if missing/not open for non-admins), and enforces role/relationship rules (`403` for unrelated borrowers).
   - `DealDocument` queries project only safe metadata and explicitly exclude `fileUrl` / internal storage references.
3. **Input Safety & Error Handling:**
   - Request bodies are capped at `100kb`.
   - Query parameters (`q`, `assetType`, `minAPY`, `sort`, `page`, `limit`) and request bodies are parsed with `zod` schemas, blocking NoSQL operator objects and capping pagination (`limit <= 50`).
   - Regex searches escape special characters (`escapeRegex`) before constructing `RegExp` filters.
   - A central error handler (`backend/middleware/errorHandler.js`) assigns a `X-Correlation-Id` header and never returns stack traces or database internals to clients.

## 3. Core Data Entities (MVP)

- **User:** `name`, `email` (unique normalized index), `password` (hash, hidden), `role` (`investor | borrower | admin`), `isEmailVerified`, timestamps.
- **Deal:** `dealCode` (unique), `title`, `borrowerName`, `assetType`, `location`, `description`, `targetAPY`, `durationMonths`, `minimumInvestment`, `targetAmount`, `fundedAmount`, `LTV`, `status` (`draft | open | funded | closed`), optional `borrowerUser` ref, compound indexes for open deal queries.
- **DealDocument:** `deal` (ObjectId ref to `Deal`), `title`, `category`, `description`, `fileName`, `fileType`, `fileSize`, `visibility` (`public | investors | admin`), `isPublished`, `uploadedBy` ref, compound listing index.

## 4. Planned Evolution (Post-MVP)

- **Phase 4:** Admin deal pipeline, `LoanApplication`, `UnderwritingReview`, `AuditEvent`, and borrower document intake.
- **Phase 5:** Investor `Position`, `LedgerEntry`, repayment schedules, and notifications.
- **Phase 6:** Permissioned ERC-3643 testnet proof-of-concept isolated behind formal legal, compliance, and security review gates.
