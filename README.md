# MiniLedger — Personal Lending Tracker

MiniLedger is a full-stack mobile application that helps individuals track personal loans with friends, monitor repayment due dates, detect overdue balances, and mark debts as settled.

Designed with a modern fintech aesthetic, MiniLedger provides a streamlined end-to-end experience with an Express.js & TypeScript REST backend, persistent PostgreSQL storage, secure JWT authentication via mock OTP, and a React Native (Expo) mobile client.

---

## Architecture Overview

```mermaid
graph TD
    subgraph Mobile Client [React Native / Expo Client]
        UI[Screens: Login, OTP, Dashboard, Add Loan]
        CTX[AuthContext & SecureStore Token Cache]
        API_CLIENT[Centralized Fetch API Client]
        UI --> CTX
        UI --> API_CLIENT
    end

    subgraph Backend Server [Express.js + TypeScript REST API]
        ROUTER[Express Router & CORS Middleware]
        AUTH_MID[JWT Authentication Middleware]
        CTRL[Controllers: Auth, Loan, Summary]
        SRV[Services: Business Logic & OTP Store]
        PG_POOL[node-postgres Pool]
        
        ROUTER --> AUTH_MID
        AUTH_MID --> CTRL
        CTRL --> SRV
        SRV --> PG_POOL
    end

    subgraph Database [PostgreSQL Database]
        USERS[(users table)]
        LOANS[(loans table)]
        PG_POOL --> USERS
        PG_POOL --> LOANS
    end

    API_CLIENT -- "HTTP / JSON (Bearer JWT)" --> ROUTER
```

---

## Key Features

1. **Phone-Number Authentication via Mock OTP**:
   - Default Indian `+91` phone number normalization.
   - Cryptographically random 6-digit OTP generation (`crypto.randomInt`).
   - Secure server-side HMAC-SHA256 OTP hashing with constant-time verification.
   - Verification attempt limit (max 3) and a 30-second resend cooldown timer.
   - Mock OTP is printed in the server terminal for development/assessment purposes.
   - Issues a signed JWT stored securely via `expo-secure-store`.

2. **Real-Time Financial Dashboard**:
   - **Total Lent**: Sum of all original loan amounts recorded by the user.
   - **Total Repaid**: Sum of loans marked as repaid.
   - **Outstanding Balance**: Sum of currently pending loans.
   - **Overdue Amount**: Sum of pending loans whose due date is earlier than today's date.
   - Entry counts for each status.

3. **Loan Record Management**:
   - Create loans with friend's name, amount (strictly validated in INR), and due date.
   - Fast date presets (+7 Days, +15 Days, +30 Days, Past Due).
   - Dynamic overdue calculation: Overdue status is computed dynamically (`status === 'pending' && due_date < CURRENT_DATE`) rather than stored permanently.
   - Filter tabs: All, Pending, Overdue, Repaid.
   - Mark as repaid action with confirmation modal and timestamp recording.
   - Cross-user data isolation: Strict user ownership verification on all read/write endpoints.

4. **Bonus Feature: Receipt Photo Attachment**:
   - Pick receipt images from camera roll with `expo-image-picker`.
   - Multipart file upload processed via `multer` with file size (max 5MB) and MIME type checks (JPEG, PNG, WebP).
   - Safe receipt viewing modal for the loan owner.

5. **Defensive Error Handling & UX States**:
   - Loading skeletons and indicators.
   - Inline field-level validation errors.
   - Error banners with retry actions.
   - Pull-to-refresh on dashboard.
   - Empty state illustrations with quick action buttons.

---

## Technology Stack

| Layer | Technology |
|---|---|
| **Mobile App** | React Native, Expo (SDK 51), TypeScript |
| **Navigation** | React Navigation (`@react-navigation/native-stack`) |
| **Token Storage** | Expo SecureStore (`expo-secure-store`) |
| **Media** | Expo Image Picker (`expo-image-picker`) |
| **Backend Runtime** | Node.js (v18+) with Express.js & TypeScript |
| **Database** | PostgreSQL with `pg` (`node-postgres`), parameterized SQL |
| **Authentication** | `jsonwebtoken` (JWT), crypto HMAC-SHA256 |
| **File Uploads** | `multer` |
| **Automated Testing** | Jest, Supertest, `pg-mem` |

---

## Project Directory Structure

```text
mini ledger/
├── backend/
│   ├── src/
│   │   ├── config/         # Environment variables & runtime validation
│   │   ├── controllers/    # Express controllers (auth, loan, summary)
│   │   ├── db/             # pg Pool initialization & query helpers
│   │   ├── middleware/     # JWT authentication, error handling, multer upload
│   │   ├── routes/         # Express API routes
│   │   ├── services/       # Core business logic (auth, loan, summary)
│   │   ├── types/          # TypeScript interfaces & DTOs
│   │   ├── utils/          # Phone normalization, OTP hashing, input validation
│   │   ├── app.ts          # Express app factory (isolated for testing)
│   │   └── server.ts       # Server startup and host binding
│   ├── db/
│   │   └── migrations/     # Versioned SQL migrations (001_initial_schema.sql)
│   ├── scripts/
│   │   ├── migrate.ts      # Migration execution script
│   │   └── seed.ts         # Development seed script
│   ├── tests/
│   │   ├── unit/           # Unit tests for validation & cryptography
│   │   ├── integration/    # Integration tests (auth, loans, summary, receipts)
│   │   └── testDb.ts       # Isolated in-memory database helper for tests
│   ├── uploads/            # Local receipt image storage
│   ├── package.json
│   ├── tsconfig.json
│   ├── jest.config.ts
│   ├── .env.example
│   └── .env
│
├── mobile/
│   ├── src/
│   │   ├── components/     # Reusable UI (SummaryCard, LoanCard, Badge, Button, Input, etc.)
│   │   ├── constants/      # Design system color tokens & typography
│   │   ├── context/        # AuthContext & session restoration
│   │   ├── navigation/     # RootNavigator (AuthStack & AppStack)
│   │   ├── screens/        # LoginScreen, OtpScreen, DashboardScreen, AddLoanScreen
│   │   ├── services/       # Centralized API client & SecureStore helpers
│   │   ├── types/          # TypeScript models & navigation types
│   │   └── utils/          # INR currency & date formatting
│   ├── assets/             # Icons & splash screens
│   ├── app.json            # Expo configuration
│   ├── package.json
│   ├── tsconfig.json
│   ├── .env.example
│   └── .env
│
├── .gitignore
├── package.json            # Monorepo root scripts
└── README.md
```

---

## Prerequisites

- **Node.js**: v18.0.0 or later (v22.x recommended)
- **npm**: v9.0.0 or later
- **PostgreSQL**: v14 or later (running locally on port 5432)
- **Expo Go App** (optional, for physical device testing) or **Android Studio Emulator**

---

## Step-by-Step Setup Guide

### 1. Database Creation (PostgreSQL)

Create a dedicated PostgreSQL database named `miniledger`:

Using `psql`:
```sql
CREATE DATABASE miniledger;
```

Or using PowerShell / Bash:
```bash
createdb -U postgres miniledger
```

### 2. Backend Setup & Configuration

Navigate into the `backend/` directory:
```bash
cd backend
npm install
```

Configure the environment file:
```bash
# Copy example environment configuration
cp .env.example .env
```

Review or edit `backend/.env`:
```env
PORT=4000
NODE_ENV=development
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/miniledger
JWT_SECRET=super_secret_jwt_key_miniledger_change_in_production_99887766
JWT_EXPIRES_IN=7d
MOCK_OTP_EXPIRY_MINUTES=5
MOCK_OTP_RESEND_COOLDOWN_SECONDS=30
MOCK_OTP_MAX_ATTEMPTS=3
```

Run database migrations to initialize tables and indexes:
```bash
npm run db:migrate
```

*(Optional) Seed sample entries for development:*
```bash
npm run db:seed
```

Start the backend server:
```bash
npm run dev
```

The server binds to `0.0.0.0:4000`, allowing access from local host, Android emulator (`10.0.2.2`), and LAN devices.

---

### 3. Mobile App Setup & Configuration

Open a separate terminal window and navigate into the `mobile/` directory:
```bash
cd mobile
npm install
```

Configure the mobile environment:
```bash
cp .env.example .env
```

Edit `mobile/.env` depending on your testing target:

- **Standard Android Emulator**:
  ```env
  EXPO_PUBLIC_API_BASE_URL=http://10.0.2.2:4000
  ```
  *(Android emulators map `10.0.2.2` to the development machine's `localhost`)*

- **Physical Android Device (via Expo Go on same Wi-Fi)**:
  ```env
  EXPO_PUBLIC_API_BASE_URL=http://192.168.1.XX:4000
  ```
  *(Replace `192.168.1.XX` with your computer's local Wi-Fi IP address. Ensure your OS firewall allows inbound traffic on port 4000).*

- **Web Browser or iOS Simulator**:
  ```env
  EXPO_PUBLIC_API_BASE_URL=http://localhost:4000
  ```

Start the Expo development server:
```bash
npm start
# or npm run android
# or npm run web
```

---

## Mock OTP Authentication Walkthrough

1. Open the MiniLedger mobile application.
2. Enter any 10-digit Indian phone number (e.g. `9876543210` or `+919876543210`).
3. Tap **"Send OTP"**.
4. Check the terminal where `npm run dev` is running. You will see a banner like:
   ```text
   ======================================================
   [AUTH] 📱 Mock OTP for +919876543210: 682145
   [AUTH] ⏳ Valid for 5 minutes. Assessment development mode.
   ======================================================
   ```
5. Enter the 6-digit OTP into the mobile app and tap **"Verify & Log In"**.
6. The app verifies the OTP hash against the backend, creates or logs in the user, persists the signed JWT securely, and opens the Dashboard.

---

## REST API Documentation

### Base URL: `http://localhost:4000/api`

### Health Check
- **`GET /api/health`**
  - Response: `{"status": "ok", "service": "MiniLedger Backend API", "timestamp": "..."}`

### Authentication
- **`POST /api/auth/request-otp`**
  - Body: `{"phoneNumber": "+919876543210"}`
  - Response (200): `{"success": true, "message": "OTP sent successfully...", "data": {"phoneNumber": "+919876543210"}}`
  - *(Enforces 30s resend cooldown with HTTP 429)*

- **`POST /api/auth/verify-otp`**
  - Body: `{"phoneNumber": "+919876543210", "otp": "682145"}`
  - Response (200): `{"success": true, "token": "<JWT_TOKEN>", "user": {"id": 1, "phoneNumber": "+919876543210"}}`

- **`GET /api/auth/me`**
  - Header: `Authorization: Bearer <JWT_TOKEN>`
  - Response (200): `{"success": true, "user": {"id": 1, "phoneNumber": "+919876543210"}}`

### Loans Management (All require `Authorization: Bearer <JWT_TOKEN>`)
- **`GET /api/loans`**
  - Returns authenticated user's loans ordered newest first (`created_at DESC`).
  - Response (200):
    ```json
    {
      "success": true,
      "loans": [
        {
          "id": 1,
          "userId": 1,
          "friendName": "Amit Sharma",
          "amount": 3500,
          "dueDate": "2026-11-01",
          "status": "pending",
          "createdAt": "2026-10-22T09:30:00.000Z",
          "repaidAt": null,
          "receiptPath": null,
          "isOverdue": false
        }
      ]
    }
    ```

- **`POST /api/loans`**
  - Body: `{"friendName": "Priya Patel", "amount": 1500, "dueDate": "2026-10-15"}` (supports `multipart/form-data` with optional `receipt` image)
  - Response (201): `{"success": true, "loan": { ... }}`

- **`GET /api/loans/:id`**
  - Returns loan details strictly if owned by the authenticated user.
  - Returns 404 if not found or belongs to another user.

- **`PATCH /api/loans/:id/repay`**
  - Marks pending loan as repaid, records `repaid_at = NOW()`.
  - Rejects already-repaid loans with HTTP 400.

- **`POST /api/loans/:id/receipt`**
  - Multipart upload (`receipt` field, max 5MB).
  - Validates MIME types (JPEG, PNG, WebP).

- **`GET /api/loans/:id/receipt`**
  - Serves attached receipt image exclusively to the loan owner.

### Financial Summary
- **`GET /api/summary`**
  - Header: `Authorization: Bearer <JWT_TOKEN>`
  - Response (200):
    ```json
    {
      "totalLent": 5000,
      "totalRepaid": 2000,
      "outstandingBalance": 3000,
      "overdueAmount": 1000,
      "loanCount": 3,
      "pendingCount": 2,
      "repaidCount": 1
    }
    ```

---

## Automated Testing

The backend includes comprehensive automated unit and integration tests using **Jest**, **Supertest**, and an isolated in-memory PostgreSQL instance (`pg-mem`).

### Run Test Suite
```bash
cd backend
npm test
```

### Verified Test Coverage (43 Tests Passed)
1. **Phone Number Validation**: Normalization of standard 10-digit Indian numbers, `+91` formats, spaces, dashes, leading zeroes, rejection of invalid lengths and invalid carrier prefixes.
2. **Amount Validation**: Acceptance of positive amounts, up to 2 decimal places, rejection of zero, negative numbers, >2 decimals, non-numeric values, and infinities.
3. **Due Date Validation**: Valid ISO `YYYY-MM-DD` formatting, calendar leap year checks, rejection of impossible dates (e.g. Feb 31).
4. **Friend Name Validation**: Trimming, non-empty validation, length bounds.
5. **Cryptographic OTP Generation & Hash Verification**: Secure constant-time hash comparison, random generation.
6. **OTP Request & Verification Flow**:
   - Rejection of invalid phone numbers.
   - Prevention of OTP exposure in API response payloads.
   - 30-second resend cooldown enforcement (HTTP 429).
   - Invalidation after expiration and consumption (no replay attacks).
   - Decrementing attempt counter and locking after 3 failed attempts.
7. **JWT Authentication & Protection**:
   - Rejection of unauthenticated requests on protected routes (HTTP 401).
   - Safe `/api/auth/me` profile retrieval.
8. **Loan CRUD & Business Logic**:
   - Rejection of invalid friend names, non-positive amounts, invalid dates.
   - Dynamic `isOverdue` calculation for past vs future due dates.
   - User ownership enforcement (User B cannot access or modify User A's loans).
9. **Repayment Transition**:
   - Status updates from pending to repaid with `repaid_at` timestamp.
   - Idempotence / rejection of repeated repayment attempts.
10. **Financial Summary Aggregation**:
    - Correct calculation of Total Lent, Total Repaid, Outstanding Balance, and Overdue Amount.
    - Verified that repaid loans NEVER count towards Outstanding or Overdue amounts.
    - Verified cross-user isolation (User B's transactions never leak into User A's summary).
11. **Receipt Photo Attachment & Security**:
    - Multipart file upload, filename hashing, and attachment persistence.
    - Verification that only the loan owner can download or view receipt attachments.

---

## Demo Recording Instructions (2–3 Minutes)

When recording a video walkthrough for submission:

1. **Terminal Setup (15s)**:
   - Show the terminal with the backend running (`npm run dev`).
   - Mention the server is listening on port 4000 with PostgreSQL connectivity.
2. **Login & Mock OTP (30s)**:
   - In the mobile app, enter an Indian mobile number (e.g., `+91 98765 43210`).
   - Tap "Send OTP".
   - Switch briefly to the terminal to show the printed mock OTP.
   - Enter the OTP in the mobile app and verify login.
3. **Dashboard & Summary Metrics (30s)**:
   - Show the initial financial summary cards (Total Lent, Outstanding, Repaid, Overdue).
4. **Create a Loan (30s)**:
   - Tap "+ Add Loan".
   - Enter a friend's name (e.g. "Rahul"), amount (e.g. "₹2500"), and choose a due date.
   - Optional: Attach a receipt photo.
   - Save and observe the new card appear on the dashboard with updated financial totals.
5. **Overdue & Repayment Demonstration (30s)**:
   - Add a second loan with a past due date (e.g. using the "Past Due" preset).
   - Show that it is immediately highlighted with a red badge and border, and the "Overdue" summary metric increases.
   - Tap "Mark Repaid" on the overdue loan.
   - Confirm in the modal dialog.
   - Demonstrate that the loan is marked as "Settled", overdue amount drops to zero, and total repaid updates.
6. **Logout (15s)**:
   - Tap "Logout" to demonstrate token removal and safe return to the login screen.

---

## Known Limitations & Design Decisions

1. **Mock OTP**: Designed specifically for development and technical assessment without requiring third-party SMS vendor credentials (e.g. Twilio). The OTP is intentionally printed to the server terminal. In production, this would integrate with an SMS gateway (AWS SNS, Twilio, Fast2SMS) and in-memory OTP challenges would reside in Redis.
2. **Full Repayment Scope**: As specified in requirements, full repayment is implemented; partial payment installments are left for future iterations.
3. **Local File Storage**: Receipt uploads are stored locally in `backend/uploads/` with UUID-based unique filenames and served with authorization checks. In cloud production, this would be backed by Amazon S3 or Google Cloud Storage with presigned URLs.
