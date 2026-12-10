# MY CONNECT — Enterprise Telecalling ERP & CRM Platform

> **One Platform. Every Connection. Total Control.**

MY CONNECT is a full-stack, multi-branch Enterprise Telecalling ERP & CRM platform built on the **MERN stack** (MongoDB, Express.js, React.js + Vite, Node.js) with **Tailwind CSS**, **Socket.IO**, and **JWT Role-Based Access Control (RBAC)**.

---

## Key Features

- **4-Role RBAC & Strict Branch Isolation**: `Super Admin`, `Branch Admin`, `Team Leader`, and `Employee` — enforced on both Express API middleware and React routes.
- **Central 2-Number Telephony Architecture**: Organization maintains **1 Central Incoming** (`+918045670001`) and **1 Central Outgoing** (`+918045670002`) virtual number configured only by Super Admin, with adapters for **Exotel**, **Plivo**, and a clearly labeled **DEMO CALL MODE**.
- **Real-Time Call Center Console**: Dial pad, lead quick-select, live call timer, incoming call simulation with Answer/Reject toast, and Socket.IO live agent availability updates.
- **Mandatory Automatic Call Disposition**: Automatically opens a non-skippable disposition modal after every call disconnects, updating the Lead status, Customer 360° notes, sentiment, and Follow-up scheduler.
- **CRM & Lead Kanban Board**: Create/edit/delete leads, search & filter, bulk assignment, CSV/Excel import & export, AI lead priority scoring, and drag-free stage switching across a Kanban pipeline.
- **Customer 360° Profile**: Unified chronological timeline of leads, calls, dispositions, follow-ups, sentiment, and duplicate-phone protection.
- **Restricted Call Recordings & Audit Logs**: Employees are blocked (`403 Forbidden`), Team Leaders require explicit Super Admin authorization, Branch Admins are isolated to their branch, and every access generates a 5-minute signed token logged in `AuditLog`.
- **Smart Insights (Rule-Based Demo Engine)**: Deterministic lead scoring, overdue follow-up recommendations, employee coaching insights, and sentiment distribution charts.
- **Reports & Multi-Format Exports**: Organization, branch, and employee reports exportable to **CSV**, **Excel (.xlsx)**, and **PDF**.

---

## Technology Stack

- **Frontend**: React 18, Vite, JavaScript, Tailwind CSS, React Router v6, Axios, Recharts, Lucide React, Socket.IO Client, SheetJS (`xlsx`), jsPDF + AutoTable, React Hot Toast
- **Backend**: Node.js, Express.js, MongoDB + Mongoose, JWT (`jsonwebtoken`), `bcryptjs`, Socket.IO, Multer, Helmet, Express Rate Limit, Morgan, SheetJS (`xlsx`)

---

## Folder Structure

```text
my-connect/
├── backend/
│   ├── src/
│   │   ├── config/          # DB connection & env configuration
│   │   ├── controllers/     # Route controllers for all 18 API groups
│   │   ├── middleware/      # JWT auth, role authorization, branch scope, error handler
│   │   ├── models/          # 12 Mongoose schemas (User, Branch, Team, Employee, Customer, Lead, Call, CallDisposition, FollowUp, Notification, TelephonyConfig, AuditLog)
│   │   ├── routes/          # Express route definitions
│   │   ├── seed/            # Comprehensive enterprise demo seeder
│   │   ├── services/        # Socket.IO, Notifications (+ FCM stub), Telephony adapters, Smart Insights
│   │   ├── utils/           # Audit logger
│   │   └── server.js        # Express + Socket.IO entry point
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── api/             # Axios client with JWT & 401 interceptor
│   │   ├── components/      # AppLayout, Call/Disposition modals, reusable UI components
│   │   ├── context/         # AuthContext (JWT + Socket.IO) & CallContext
│   │   ├── pages/           # All 18 functional enterprise pages
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   └── package.json
└── README.md
```

---

## Installation & Setup

### Prerequisites
- **Node.js** v18+ (tested on v24.19.0)
- **MongoDB Server** running locally on `mongodb://127.0.0.1:27017` (or a MongoDB Atlas URI)

### 1. Backend Setup
```bash
cd backend
npm install
cp .env.example .env
# Update MONGO_URI and JWT_SECRET in .env if needed (default port: 5050)
```

### 2. Seed Demonstration Database
```bash
cd backend
npm run seed
```
This seeds **1 Organization**, **3 Branches**, **3 Teams**, **16 Accounts** (1 Super Admin, 3 Branch Admins, 3 Team Leaders, 9 Employees), **36 Customers**, **48 Leads**, **38 Call Records + Dispositions**, **18 Follow-ups**, **Notifications**, and **Audit Logs** (all tagged `isDemoData: true`).

### 3. Run Backend
```bash
cd backend
npm run dev
# Runs on http://localhost:5050
```

### 4. Frontend Setup & Run
```bash
cd frontend
npm install
cp .env.example .env
npm run dev
# Runs on http://localhost:5175
```

---

## Demo Login Credentials

All demo accounts use password: **`Connect@123`** (also available as one-click cards on the Login page).

| Role | Email | Password | Access Scope |
| :--- | :--- | :--- | :--- |
| **Super Admin** | `superadmin@myconnect.io` | `Connect@123` | Organization-wide, Branches, Central Telephony, Roles, All Recordings, Consolidated Analytics |
| **Branch Admin (Mumbai)** | `branch.mumbai@myconnect.io` | `Connect@123` | Mumbai HQ isolated data, Employees, Lead Imports, Branch Recordings |
| **Branch Admin (Bengaluru)** | `branch.bengaluru@myconnect.io` | `Connect@123` | Bengaluru Tech Hub isolated data |
| **Team Leader (Mumbai)** | `tl.mumbai@myconnect.io` | `Connect@123` | West Enterprise Desk team, Follow-ups, Reassign leads (Recording access denied by default) |
| **Team Leader (Bengaluru)** | `tl.bengaluru@myconnect.io` | `Connect@123` | South SaaS Growth team (Explicitly authorized for recordings demo) |
| **Employee (Mumbai)** | `emp.mumbai1@myconnect.io` | `Connect@123` | Assigned leads, Dialer, Mandatory Call Disposition, Follow-ups (Recordings blocked `403`) |

---

## Live Hackathon Demo Workflow (15-Step Verification)

1. Log in as **Super Admin** (`superadmin@myconnect.io`) → inspect organization dashboard & branch comparison charts.
2. Navigate to **Branches** → create a new branch (e.g., `Hyderabad Hub` / `HYD-HUB`).
3. Log in as **Branch Admin** (`branch.mumbai@myconnect.io`) → verify only Mumbai HQ data is visible.
4. Go to **Employees** → create a new employee (unique Employee ID & Extension auto-generated).
5. Go to **Leads & CRM** → create a lead or import leads via CSV/Excel.
6. Select leads → use **Bulk Assign** to assign them to `Priya Sharma` (`emp.mumbai1@myconnect.io`).
7. Log in as **Employee** (`emp.mumbai1@myconnect.io`).
8. Open an assigned lead → click **Call via Central Line**.
9. In **Call Center**, observe `DEMO CALL MODE` using the central outgoing number `+918045670002`.
10. Click **Simulate Call Connected** → wait a few seconds → click **End Call & Open Disposition**.
11. The **Mandatory Call Disposition** modal opens automatically and cannot be skipped.
12. Enter customer response, select **Sentiment**, update Lead Status, and enable **Schedule Follow-up** → Save.
13. Verify the follow-up appears in **Follow-ups** (List & Calendar views).
14. Log in as **Team Leader** (`tl.mumbai@myconnect.io`) → monitor team activity and follow-ups.
15. Log in as **Super Admin** → inspect consolidated KPIs, Audit Logs, and export PDF/Excel reports.

---

## Demo Calling Limitations & Future Enhancements

- **Demo Call Mode**: Without live Exotel or Plivo API credentials in `.env`, the telephony adapter runs in **DEMO CALL MODE**. It simulates call state transitions (`ringing` → `connected` → `completed/missed`), stores authentic call records in MongoDB, and attaches simulated `DEMO` recording metadata without fabricating audio files.
- **Smart Insights**: When `OPENAI_API_KEY` is blank, lead scoring and coaching suggestions use a deterministic **Rule-Based Demo Engine** clearly labeled in the UI.
- **Future Enhancements**: Live Exotel/Plivo webhook callbacks for real PSTN media streams, AWS S3 / Cloudinary signed audio storage, Firebase Cloud Messaging (FCM) mobile push notifications (hook ready in `notificationService.js`), and LLM-powered call transcript summarization.
