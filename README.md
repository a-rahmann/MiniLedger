# MiniLedger — Personal Lending Tracker

MiniLedger is a full-stack personal finance application designed to track loans given to friends, monitor upcoming and overdue repayment dates, record partial or full settlements, and maintain an organized financial ledger.

The project is built with a **Node.js, Express, and TypeScript** REST backend backed by a persistent **PostgreSQL** database, and a **React Native (Expo SDK 58) with TypeScript** mobile application for Android and iOS.

---

## 1. Project Introduction

MiniLedger replaces scattered chat reminders and paper notes with a structured, reliable lending tracker. It is designed specifically for local evaluation and developer assessment on Windows:
- **Zero Cloud or Paid Dependencies**: Runs entirely on a local Windows machine using local PostgreSQL.
- **Fail-Fast Database Integrity**: Strictly requires PostgreSQL; no silent in-memory fallbacks that lose data on restart.
- **Assessment-Friendly Auth**: Passwordless login with a mock OTP engine that prints verification codes directly to the backend terminal.
- **ACID Financial Transactions**: Repayments use PostgreSQL row-level locks and database transactions to prevent race conditions or balance corruption.

---

## Quick Start (Windows PowerShell)

For experienced reviewers who want to get up and running in under 3 minutes:

```powershell
# 1. Clone repository
git clone https://github.com/a-rahmann/MiniLedger.git
cd MiniLedger

# 2. Check and start PostgreSQL service (PowerShell as Administrator)
# List services: Get-Service *postgres*
# Start by name: Start-Service -Name postgresql-x64-16  (use your exact service name)
psql -U postgres -c "CREATE DATABASE miniledger;"

# ----------------------------------------------------
# Terminal 1 — Backend (open terminal, run from MiniLedger\backend):
# ----------------------------------------------------
cd MiniLedger\backend
npm install
Copy-Item .env.example .env
# Edit .env: Set your local PostgreSQL password in DATABASE_URL and generate JWT_SECRET
npm run db:migrate
npm run db:seed    # Optional: seeds sample loans for +919876543210
npm run dev

# ----------------------------------------------------
# Terminal 2 — Mobile (open a separate terminal, navigate from MiniLedger root):
# ----------------------------------------------------
cd MiniLedger\mobile
npm install
Copy-Item .env.example .env
# Edit .env: Set EXPO_PUBLIC_API_BASE_URL to http://<YOUR_PC_LAN_IP>:4000 (from ipconfig)
npx expo start --lan
# Scan the terminal QR code with Expo Go on your phone!
```

### Pre-built Android APK

You can download and install the standalone Android APK directly without running Expo or a backend server:

- **Direct APK Download**: [Download MiniLedger-v1.0.0.apk](https://github.com/a-rahmann/MiniLedger/releases/download/v1.0.0/MiniLedger-v1.0.0.apk) (`77.88 MB`, package `com.miniledger.app`, version `1.0.0`)
- **GitHub Release Page**: [MiniLedger v1.0.0 Release](https://github.com/a-rahmann/MiniLedger/releases/tag/v1.0.0)
- **Repository Path**: [releases/MiniLedger-v1.0.0.apk](releases/MiniLedger-v1.0.0.apk)

**How the Standalone APK Works (Offline Mode)**:
- **What is NOT in this APK**: There is **no login/OTP page** and **no backend server / PostgreSQL requirement** (no network calls).
- **What IS in this APK**: Opening the app takes you **directly to the Home / Dashboard**, and all loans, repayments, analytics, profile details, and receipt images are stored locally on your device using **internal storage** (`AsyncStorage`).

**Install on a Physical Android Device**:
1. Download `MiniLedger-v1.0.0.apk` from the direct link above on your phone.
2. Open the file and allow **Install from Unknown Sources** if prompted.

**Install on Android Emulator** (optional):
```powershell
adb install releases/MiniLedger-v1.0.0.apk
```

---

## 2. Features

- **Passwordless Phone Authentication**: Login with a 10-digit mobile number. Generates secure, rate-limited 6-digit mock OTPs printed to the terminal, verified with HMAC-SHA256, and authenticated via JSON Web Tokens (JWT).
- **Loan Lifecycle Management**: Create loans with friend's name, loan amount, due date, description, and optional receipt attachment. Edit details or delete records anytime.
- **Partial & Full Repayments**: Record repayments incrementally or settle in full. Each payment creates an immutable repayment record in `loan_repayments` and automatically updates the loan status (`pending` $\to$ `repaid`).
- **Dynamic Overdue Detection**: Loans past their due date are automatically flagged as overdue in real time without manual intervention.
- **Real-Time Financial Dashboard**: Instant calculation of **Total Lent**, **Total Recovered**, **Pending Balance**, and **Overdue Amount**, along with active loan cards and status filters (All, Pending, Overdue, Repaid).
- **Monthly Insights & Analytics**: Visual bar charts comparing lending vs. recovery per month, along with borrower-specific aggregations.
- **Receipt Attachments**: Attach loan receipts using the device camera roll. Files are uploaded via multipart form data, stored securely, and served exclusively to the authenticated loan owner.
- **Built-in Financial Calculator**: In-app keypad calculator supporting arithmetic operations, bill splitting chips (`÷2`, `÷3`, `÷4`), percentage tips (`+10%`, `+15%`, `+20%`), and direct "Create Loan with Amount" transfer.
- **Personalization**: Toggle between Dark and Light mode themes, and format amounts dynamically across global currencies (₹ INR, $ USD, € EUR, £ GBP, ¥ JPY, $ CAD, $ AUD).
- **Smart Mascot Companion**: Dynamic speech bubbles alert you to urgent overdue loans, upcoming repayment dates, and immediate transaction confirmations.

---

## 3. Technology Stack

### Mobile Client
| Technology | Verified Version | Purpose |
| :--- | :--- | :--- |
| **Expo** | `^58.0.0` (SDK 58) | Universal mobile application framework |
| **React** | `19.3.0` | UI component library |
| **React Native** | `0.88.0` | Cross-platform native mobile runtime |
| **React Navigation** | `^6.1.18` / Stack `^6.10.1` | Native stack navigation and route transitions |
| **Expo SecureStore** | `~58.0.2` | Encrypted on-device keychain storage for JWT auth tokens |
| **Expo ImagePicker**| `~58.0.10` | Media library picker for receipt attachments |
| **TypeScript** | `~6.0.3` | Static type safety across mobile screens and components |

### Backend REST API
| Technology | Verified Version | Purpose |
| :--- | :--- | :--- |
| **Node.js** | `>= 18.0.0` (LTS v20+ recommended) | JavaScript runtime environment |
| **Express** | `^4.21.2` | Web server framework and routing engine |
| **TypeScript** | `^5.7.2` | Strong static typing for controllers, services, and models |
| **node-postgres (`pg`)** | `^8.13.1` | Connection pooling and parameterized SQL queries |
| **jsonwebtoken** | `^9.0.2` | Signed JWT token creation and verification |
| **Multer** | `^1.4.5-lts.1` | Multipart form-data parser for image receipt uploads |
| **Jest & Supertest**| `^29.7.0` / `^7.0.0` | Automated test runner and HTTP integration test suite |

### Database
| Technology | Tested Versions | Purpose |
| :--- | :--- | :--- |
| **PostgreSQL** | `15.x`, `16.x`, `17.x` | Relational database with ACID transactions and foreign keys |

---

## 4. Architecture

MiniLedger follows a standard **3-Tier Client-Server Architecture**:

```mermaid
graph TD
    subgraph Client [Mobile Client - Expo SDK 58 / React Native]
        UI[Screens & Modals]
        HOOKS[useCalculator Hook]
        CTX[Auth / Theme / Currency Contexts]
        STORAGE[Expo SecureStore - JWT]
        API_CLIENT[api.ts - Axios HTTP Client]

        UI --> HOOKS
        UI --> CTX
        CTX --> STORAGE
        UI --> API_CLIENT
    end

    subgraph Server [Backend REST API - Node.js / Express / TypeScript]
        ROUTER[Express Router - /api/auth, /api/loans, /api/summary]
        AUTH_MW[auth.ts - JWT Verification Middleware]
        UPLOAD_MW[upload.ts - Multer File Parser]
        CTRL[Controllers - Input Validation & HTTP Responses]
        SVC[Services - Business Rules & Transaction Coordination]
        DB_POOL[db/index.ts - pg.Pool Connection Manager]

        ROUTER --> AUTH_MW
        ROUTER --> UPLOAD_MW
        AUTH_MW --> CTRL
        UPLOAD_MW --> CTRL
        CTRL --> SVC
        SVC --> DB_POOL
    end

    subgraph Data [PostgreSQL Database]
        USERS[(users table)]
        LOANS[(loans table)]
        REPAYMENTS[(loan_repayments table)]
        MIGRATIONS[(schema_migrations table)]

        DB_POOL --> USERS
        DB_POOL --> LOANS
        DB_POOL --> REPAYMENTS
        DB_POOL --> MIGRATIONS
    end

    API_CLIENT -- "HTTP / REST (Bearer JWT)" --> ROUTER
```

### Data Flow Overview
1. **Authentication**: The mobile client calls `POST /api/auth/request-otp`. The server generates a 6-digit OTP, stores a hash in memory, and prints the code to the backend console. The user enters the code at `POST /api/auth/verify-otp`, receiving a JWT stored in device `SecureStore`.
2. **API Requests**: The client's `api.ts` interceptor automatically attaches `Authorization: Bearer <token>` to all subsequent requests.
3. **Database Transactions**: When recording a repayment, `loanService.ts` executes within `withTransaction()`, locking the loan row with `SELECT ... FOR UPDATE`, recording the payment in `loan_repayments`, updating `loans.paid_amount`, and auto-updating `status = 'repaid'` when fully settled.

---

## 5. Prerequisites

Before setting up the project on Windows, install the following tools:

1. **Git for Windows**: [Download Git](https://git-scm.com/downloads) (Use default installation options).
2. **Node.js**: [Download Node.js LTS](https://nodejs.org/) (Version 18.x, 20.x, or 22.x; npm is included).
3. **PostgreSQL for Windows**: [Download PostgreSQL](https://www.enterprisedb.com/downloads/postgres-postgresql-downloads).
   - During installation, select PostgreSQL Server and Command Line Tools.
   - **Remember the master password** you assign to the `postgres` superuser.
   - Keep default port `5432`.
4. **Expo Go Mobile App**:
   - Android: Install [Expo Go from Google Play](https://play.google.com/store/apps/details?id=host.exp.exponent).
   - iOS: Install [Expo Go from Apple App Store](https://apps.apple.com/app/expo-go/id982107779).
   - *Alternative*: An Android Studio Emulator with Google Play services can be used if you prefer not to use a physical phone.

> **Note**: Docker, Kubernetes, and cloud databases are **not required**. Everything is configured to run natively on Windows.

---

## 6. Download the Project

Open **PowerShell** or **Command Prompt** and clone the repository:

```powershell
# Clone the repository
git clone https://github.com/a-rahmann/MiniLedger.git

# Enter the project directory
cd MiniLedger

# Install backend dependencies
cd backend
npm install

# Install mobile dependencies
cd ../mobile
npm install

# Return to root directory
cd ..
```

---

## 7. Configure PostgreSQL

### Step 1: Ensure the PostgreSQL Service is Running
Open PowerShell and list all installed PostgreSQL services:
```powershell
Get-Service *postgres*
```
This displays your exact service name and its current status:
```text
Status   Name               DisplayName
------   ----               -----------
Stopped  postgresql-x64-16  postgresql-x64-16
```
If the status is `Stopped`, start it using the exact service name shown (e.g. `postgresql-x64-16` or `postgresql-x64-17`):
```powershell
Start-Service -Name postgresql-x64-16
```

### Step 2: Create the `miniledger` Database

#### Option A: Using `psql` Command Line
If PostgreSQL tools are in your PATH, run:
```powershell
psql -U postgres -c "CREATE DATABASE miniledger;"
```
*(Enter the password you chose during PostgreSQL installation when prompted).*

If `psql` is not recognized, run it directly from the installation path (adjust version number if needed):
```powershell
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -U postgres -c "CREATE DATABASE miniledger;"
```

#### Option B: Using pgAdmin (GUI)
1. Open **pgAdmin** from the Windows Start menu.
2. Enter your master password to connect to the local server.
3. In the left browser tree, right-click **Databases** $\to$ **Create** $\to$ **Database...**
4. Set **Database** name to `miniledger` and click **Save**.

---

## 8. Configure and Run the Backend

### Step 1: Create the Environment File
Navigate to the `backend/` directory in PowerShell:
```powershell
cd backend
Copy-Item .env.example .env
```

### Step 2: Configure `.env`
Open `backend/.env` in your text editor (such as VS Code or Notepad):
1. **Database URL**: Replace `YOUR_POSTGRES_PASSWORD` with your real PostgreSQL password:
   ```env
   DATABASE_URL=postgresql://postgres:YOUR_ACTUAL_PASSWORD@localhost:5432/miniledger
   ```
2. **JWT Secret**: Generate a strong random 32-character secret by running this command in PowerShell:
   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
   Paste the output into your `.env`:
   ```env
   JWT_SECRET=your_generated_random_secret_string_here
   ```
3. Keep default port `PORT=4000`.

### Step 3: Run Database Migrations
Run the migration script to execute [backend/db/migrations/001_initial_schema.sql](file:///c:/Users/abdul/Downloads/mini%20ledger/backend/db/migrations/001_initial_schema.sql), which creates all tables (`users`, `loans`, `loan_repayments`, `schema_migrations`) and performance indexes:
```powershell
npm run db:migrate
```
**Expected Output:**
```text
========================================================
[Migration] MiniLedger Database Migrator
[Migration] Target Database: postgresql://postgres:***@localhost:5432/miniledger
========================================================
[Migration] ✅ Connected to PostgreSQL database: miniledger
[Migration] 🚀 Applying 001_initial_schema.sql...
[Migration] ✅ Successfully applied 001_initial_schema.sql
========================================================
[Migration] Done! 1 migration(s) applied successfully.
========================================================
```

*(Optional Seed Data)*: To preload realistic sample loans and test records for phone `+919876543210`, run:
```powershell
npm run db:seed
```
This inserts an upcoming pending loan (`Amit Sharma`), an overdue pending loan (`Priya Patel`), and a settled loan (`Rohan Verma`).

### Step 4: Start the Backend Server
Start the development server:
```powershell
npm run dev
```
**Expected Terminal Output:**
```text
========================================================
MiniLedger Backend — Connecting to Database...
Target: postgresql://postgres:***@localhost:5432/miniledger
========================================================
✅ Connected to PostgreSQL database successfully!
   Database:    miniledger
   Server Time: 2026-10-24T...
========================================================
🚀 MiniLedger Backend Server is running!
📡 Local URL:             http://localhost:4000
📱 Android Emulator URL:  http://10.0.2.2:4000
🌐 Bound Host:            0.0.0.0 (Accepts LAN / Emulator)
⚙️  Environment:           development
========================================================
```

### Step 5: Test the Health Check Endpoint
Open a web browser or a second PowerShell window and test using `Invoke-RestMethod` (PowerShell native) or `curl.exe`:
```powershell
Invoke-RestMethod http://localhost:4000/api/health | ConvertTo-Json
```
*(Or in classic curl syntax: `curl.exe http://localhost:4000/api/health`)*
**Expected Healthy Response (`200 OK`):**
```json
{
  "status": "ok",
  "service": "MiniLedger Backend API",
  "database": {
    "status": "connected",
    "latencyMs": 4
  },
  "timestamp": "2026-10-24T..."
}
```

> **IMPORTANT**: Leave this terminal window open. The backend must stay running while you use the mobile application.

---

## 9. Configure and Run the Mobile App

Open a **new, separate PowerShell window** and navigate to `mobile/`.

### Step 1: Create the Mobile Environment File
```powershell
cd mobile
Copy-Item .env.example .env
```

### Step 2: Configure the API Base URL

Open `mobile/.env` in your text editor. Choose the option corresponding to your test device:

#### Option A: Physical Phone with Expo Go (Recommended)
Your phone and your Windows PC must be connected to the **same Wi-Fi network**.
1. Find your PC's local Wi-Fi IP address by running in PowerShell:
   ```powershell
   ipconfig
   ```
2. Look for **IPv4 Address** under your active Wi-Fi adapter (e.g. `192.168.1.45` or `192.168.31.44`).
3. Set `EXPO_PUBLIC_API_BASE_URL` in `mobile/.env`:
   ```env
   EXPO_PUBLIC_API_BASE_URL=http://192.168.1.45:4000
   ```

> **Why can't a physical phone use `localhost`?**
> On a physical phone, `localhost` points to the phone's internal operating system, not your PC. You must specify your PC's LAN IP address so your phone can reach the backend over your local Wi-Fi router.

#### Option B: Android Studio Emulator
The standard Android emulator uses a virtual router alias `10.0.2.2` to access host loopback:
```env
EXPO_PUBLIC_API_BASE_URL=http://10.0.2.2:4000
```

### Step 3: Windows Firewall Check (If using physical phone)
If your phone cannot reach your PC over Wi-Fi, Windows Defender Firewall may be blocking incoming connections on port 4000. You can allow it by running this command in an **Administrator PowerShell**:
```powershell
New-NetFirewallRule -DisplayName "MiniLedger Backend 4000" -Direction Inbound -LocalPort 4000 -Protocol TCP -Action Allow
```

### Step 4: Start the Expo Development Server
In the `mobile/` directory, start Expo with LAN mode:
```powershell
npx expo start --lan
```
A large QR code will appear in your terminal.

### Step 5: Open the App
- **Android**: Open the **Expo Go** app and tap **"Scan QR code"**, then point your camera at the terminal.
- **iOS**: Open the native **Camera** app, point at the terminal QR code, and tap the notification banner to open Expo Go.
- **Android Emulator**: Press `a` in the terminal to automatically launch on the running emulator.

*(Note: If you ever change `mobile/.env`, press `r` in the terminal to reload, or restart with `npx expo start --lan -c` to clear the cache).*

### Building a Standalone Android APK (EAS Build)
To generate a new standalone `.apk` using `mobile/eas.json` (`preview` profile):
```powershell
cd mobile
npx eas-cli build --platform android --profile preview
```

---

## 10. First Login & Testing the App

### The Mock OTP Login Flow
1. Open the MiniLedger app on your phone.
2. Enter any 10-digit Indian phone number (e.g. `9876543210`).
3. Tap **"Get OTP"**.
4. Switch to your **backend terminal window** (`npm run dev`). You will see the generated mock OTP printed:
   ```text
   ======================================================
   [AUTH] 📱 Mock OTP for +919876543210: 481902
   [AUTH] ⏳ Valid for 5 minutes. Assessment development mode.
   ======================================================
   ```
5. Enter this 6-digit number in the mobile app and tap **"Verify & Continue"**.
6. The app stores the signed JWT token in device `SecureStore` and navigates to the Dashboard.

### Testing Checklist for Reviewers

- [ ] **Create a Pending Loan**: Tap the **`+`** button in the bottom navigation. Enter a friend's name (e.g. `"Rahul"`), an amount (e.g. `1500`), pick a due date in the future, and tap **"Save Loan"**. Confirm that the loan appears on the Dashboard and the mascot displays a confirmation bubble.
- [ ] **Create an Overdue Loan**: Create another loan with a due date set in the past. Confirm that an orange **OVERDUE** badge appears on the card and the dashboard's "Overdue" count increments.
- [ ] **Record a Partial Repayment**: Tap on Rahul's `1500` loan to open **Loan Details**. Tap **"Record Payment"**, enter `500`, and confirm. Notice that the remaining balance updates to `1000` and the loan remains pending.
- [ ] **Record Full Settlement**: Tap **"Record Payment"** again, enter `1000` (or leave the full settlement default), and tap confirm. The loan status updates to **REPAID** and moves to the **History** tab.
- [ ] **Test the In-App Calculator**: Switch to the **Calculator** tab. Type `1200 ÷ 3 =` (evaluates to `400`). Tap **"Create Loan with Amount"**; the Add Loan screen opens with `400` pre-filled.
- [ ] **Test Currency & Theme Switching**: Open your profile by tapping your avatar at the top right of Dashboard. Change the currency from `INR (₹)` to `USD ($)` or toggle Dark Mode; all financial values throughout the app update dynamically.

---

## 11. Data Persistence & Local Ownership

- **100% Local Data Ownership**: Every user or evaluator maintains their own independent PostgreSQL database instance (`miniledger`). Records created on your PC are stored only on your machine and never synced to external third-party servers.
- **Persistence Across Restarts**: Because records are stored in PostgreSQL on disk (not in volatile memory or temporary mocks), you can shut down the backend, restart your PC, or close the mobile app, and all loans, repayments, and profiles will remain intact.
- **Local Receipt Files**: Uploaded loan receipts are stored in `backend/uploads/` with cryptographic UUID filenames. If you move or back up the database, ensure you also retain the `backend/uploads/` folder.

---

## 12. Troubleshooting

### 1. PostgreSQL Connection Refused (`ECONNREFUSED 127.0.0.1:5432`)
- **Cause**: The PostgreSQL Windows service is not running.
- **Fix**: Open PowerShell as Administrator, check your exact service name, and start it:
  ```powershell
  Get-Service *postgres*
  Start-Service -Name postgresql-x64-16   # Replace with your exact service name from output
  ```

### 2. Password Authentication Failed for User `postgres` (`28P01`)
- **Cause**: The password in `backend/.env` does not match the password set during PostgreSQL installation.
- **Fix**: Open `backend/.env` and update `DATABASE_URL` with your actual password:
  ```env
  DATABASE_URL=postgresql://postgres:YOUR_CORRECT_PASSWORD@localhost:5432/miniledger
  ```

### 3. Database `miniledger` Does Not Exist (`3D000`)
- **Cause**: The database was not created before running migrations.
- **Fix**: Run:
  ```powershell
  & "C:\Program Files\PostgreSQL\17\bin\psql.exe" -U postgres -c "CREATE DATABASE miniledger;"
  ```
  Then re-run `npm run db:migrate`.

### 4. Backend Health Check Returns `503 Service Unavailable`
- **Cause**: The Express server is running, but cannot connect to PostgreSQL.
- **Fix**: Check `backend/.env` credentials and ensure PostgreSQL is active. Run `Invoke-RestMethod http://localhost:4000/api/health | ConvertTo-Json` to inspect the response.

### 5. Phone Shows "Network Error" or Cannot Reach the API
- **Cause 1**: The phone and PC are on different Wi-Fi networks (e.g. phone is on 5G/LTE cellular, PC is on home Wi-Fi).
  - *Fix*: Connect both to the exact same Wi-Fi SSID.
- **Cause 2**: The IP in `mobile/.env` is incorrect or set to `localhost`.
  - *Fix*: Run `ipconfig` on your PC, copy your actual IPv4 address, update `mobile/.env`, and restart Expo with `npx expo start --lan -c`.
- **Cause 3**: Windows Firewall is blocking incoming connections on port 4000.
  - *Fix*: Allow port 4000 using the firewall command provided in Section 9.

### 6. Mock OTP Does Not Appear
- **Cause**: The OTP request failed or you are looking at the mobile terminal instead of the backend terminal.
- **Fix**: Check the terminal running `npm run dev` in the `backend/` directory. The OTP prints there in a highlighted ASCII box as soon as you tap "Get OTP".

---

## 13. API Overview

All routes are prefixed with `/api` and return standardized JSON responses.

### Authentication (`/api/auth`)
| Method | Endpoint | Auth Required | Description |
| :--- | :--- | :---: | :--- |
| `POST` | `/api/auth/request-otp` | No | Request a 6-digit mock OTP (rate-limited, 60s cooldown) |
| `POST` | `/api/auth/verify-otp` | No | Verify OTP and receive JWT access token |
| `GET` | `/api/auth/me` | Yes | Get authenticated user profile |
| `PUT` | `/api/auth/profile` | Yes | Update profile name, UPI ID, or notes |
| `GET` | `/api/auth/profile-photo/:filename` | No | View user profile photo |

### Loans & Repayments (`/api/loans`)
| Method | Endpoint | Auth Required | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/loans` | Yes | List loans for authenticated user (supports search, status filter) |
| `POST` | `/api/loans` | Yes | Create a new loan (supports JSON and multipart with receipt) |
| `GET` | `/api/loans/:id` | Yes | Get loan details with complete repayment history |
| `PUT` | `/api/loans/:id` | Yes | Update loan friend name, amount, or due date |
| `DELETE` | `/api/loans/:id` | Yes | Delete a loan record and associated repayments |
| `PATCH` | `/api/loans/:id/repay` | Yes | Record a partial or full repayment atomically |
| `POST` | `/api/loans/:id/receipt` | Yes | Upload receipt image for an existing loan |
| `GET` | `/api/loans/:id/receipt` | Yes | Securely view/download receipt image (owner only) |

### Financial Analytics (`/api/summary`)
| Method | Endpoint | Auth Required | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/summary` | Yes | Aggregated metrics: total lent, recovered, pending, overdue |
| `GET` | `/api/summary/monthly` | Yes | Monthly lending vs. recovery breakdown for charts |

### System Health (`/api/health`)
| Method | Endpoint | Auth Required | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/health` | No | Verifies live PostgreSQL database connectivity and response latency |

---

## 14. Automated Tests

The backend includes a comprehensive automated test suite with unit tests for input validation and integration tests verifying real API route contracts, database connectivity, and cross-user tenant isolation.

### Running the Test Suite
Open a PowerShell window in the `backend/` directory:
```powershell
cd backend
npm test
```

### Verified Test Results
```text
Test Suites: 6 passed, 6 total
Tests:       46 passed, 46 total
Snapshots:   0 total
Time:        ~7.2 s
Ran all test suites.
```

### Test Suites Included
1. **Database Health (`dbConnection.test.ts`)**: Verifies 200/503 health check behavior and fail-fast database connection logic.
2. **Authentication (`auth.test.ts`)**: Tests OTP generation, rate limiting, expiry, verification attempt limits, and JWT generation.
3. **Loans CRUD (`loans.test.ts`)**: Tests loan creation, dynamic overdue calculations, partial/full settlements, and multi-tenant security isolation.
4. **Receipt Uploads (`receipt.test.ts`)**: Verifies file uploads, disk persistence, and ensures User 2 cannot access User 1's receipts.
5. **Financial Summaries (`summary.test.ts`)**: Verifies accurate financial aggregation mathematics and cross-user data isolation.
6. **Validation Logic (`validation.test.ts`)**: Unit tests for Indian phone number normalization, positive currency amount rules, and ISO calendar dates.

---

## 15. Limitations & Development Notes

- **Mock OTP Engine**: For local assessment purposes, SMS gateway integration (e.g. Twilio, AWS SNS) is simulated. OTPs are securely hashed in memory and displayed directly in the server console.
- **Local Receipt Storage**: Receipt images are stored on the local filesystem under `backend/uploads/`. In a cloud deployment, this layer would be configured with an Amazon S3 or Google Cloud Storage adapter using pre-signed upload URLs.
- **Local Server Requirement**: Because the backend runs locally on your PC, your computer must stay powered on with `npm run dev` running while using the mobile app.

---

## Assessment Note

This project was developed for educational and technical assessment purposes.
