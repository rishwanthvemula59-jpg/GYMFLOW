# GymFlow — Six-Member Team Distribution

This document explains each team member's module, files, database operations, API endpoints, code logic, and live demonstration steps.

---

## Member 1 — Authentication and Authorization

- **Objective:** Securely register members, authenticate admins and members using bcrypt and JWT, and enforce role-based access control.
- **Frontend Files:**
  - `frontend/src/pages/Home.jsx`
  - `frontend/src/pages/Login.jsx`
  - `frontend/src/pages/Register.jsx`
  - `frontend/src/pages/member/Profile.jsx`
  - `frontend/src/pages/admin/Profile.jsx`
  - `frontend/src/components/ProtectedRoute.jsx`
  - `frontend/src/services/api.js`
- **Backend Files:**
  - `backend/controllers/authController.js`
  - `backend/routes/authRoutes.js`
  - `backend/middleware/authenticateToken.js`
  - `backend/middleware/authorizeRole.js`
  - `backend/models/User.js`
  - `backend/scripts/seedAdmin.js`
- **Database Operations:** `User.findOne()`, `User.create()`, `User.findById()`, `user.save()`.
- **API Endpoints:** `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/profile`, `PUT /api/auth/profile`.
- **Key Business Logic:**
  - Public registration hashes passwords with `bcrypt.hash(password, 10)` and forces `role: "member"`.
  - Login verifies `bcrypt.compare()`, checks `user.isActive`, signs a JWT with `{ userId, role }` and `JWT_EXPIRES_IN`.
  - `authenticateToken` extracts the Bearer token, verifies it, fetches the user without password, rejects deactivated accounts, and sets `req.user`.
- **Live Demo:** Register a member, test wrong-password rejection, log in cleanly, show hashed password in MongoDB, call `/api/auth/profile`, and show `403` when a member calls an admin route.

---

## Member 2 — Gym Member Management

- **Objective:** Enable administrators to add, search, filter, sort, paginate, edit, deactivate, and reactivate gym members.
- **Frontend Files:**
  - `frontend/src/pages/admin/Members.jsx`
  - `frontend/src/pages/admin/MemberDetails.jsx`
  - `frontend/src/components/SearchBar.jsx`
  - `frontend/src/components/Pagination.jsx`
- **Backend Files:**
  - `backend/controllers/memberController.js`
  - `backend/routes/memberRoutes.js`
  - `backend/config/mongodb.js`
  - `backend/scripts/testMongoConnection.js`
  - `backend/utils/validators.js`
- **Database Operations:** `User.create()`, `User.find().select("-password").sort().skip().limit()`, `User.findById()`, `User.findByIdAndUpdate()`, `User.countDocuments()`, plus native `MongoClient` in `testMongoConnection.js`.
- **API Endpoints:** `POST /api/members`, `GET /api/members`, `GET /api/members/:id`, `PUT /api/members/:id`, `DELETE /api/members/:id`.
- **Key Business Logic:**
  - Escapes search queries using `escapeRegex()` before constructing case-insensitive `RegExp`.
  - Whitelists sorting fields (`name`, `createdAt`) to prevent invalid field injection.
  - Uses logical deletion (`isActive: false` on `DELETE`) and supports reactivation via `PUT`.
- **Live Demo:** Run `npm run test:mongo`, add/search/edit a member in `/admin/members`, open Member Details, and demonstrate logical deactivation & reactivation.

---

## Member 3 — Membership Plan Management

- **Objective:** Manage gym plans in SQLite, assign plans to members in MongoDB, compute dynamic validity dates, and handle renewals.
- **Frontend Files:**
  - `frontend/src/pages/admin/Plans.jsx`
  - `frontend/src/pages/admin/Memberships.jsx`
  - `frontend/src/pages/member/Membership.jsx`
- **Backend Files:**
  - `backend/config/sqlite.js`
  - `backend/controllers/planController.js`
  - `backend/routes/planRoutes.js`
  - `backend/controllers/membershipController.js`
  - `backend/routes/membershipRoutes.js`
  - `backend/models/Membership.js`
  - `backend/utils/calculateExpiry.js`
  - `backend/scripts/seedPlans.js`
- **Database Operations:** SQLite `db.all()`, `db.get()`, `db.run()` with parameterized `?` queries and `LIMIT ? OFFSET ?`; MongoDB `Membership.create()`, `Membership.find()`, `Membership.findOne()`.
- **API Endpoints:** `/api/plans*`, `POST /api/memberships`, `GET /api/memberships`, `GET /api/memberships/me`, `GET /api/memberships/member/:id`, `POST /api/memberships/:id/renew`.
- **Key Business Logic:**
  - Snapshots `planName`, `durationDays`, and `price` into MongoDB so future SQLite plan edits do not affect past purchases.
  - Uses an exclusive expiry boundary: valid when `paymentStatus === "Paid"` and `now >= startDate && now < expiryDate`.
  - Renewals create a new record starting from `existing.expiryDate` (if active) or `now` (if expired).
- **Live Demo:** Create/update a SQLite plan, assign a plan to a member, show `Pending payment` status, and explain expiry and renewal date math.

---

## Member 4 — Attendance Management

- **Objective:** Provide a common QR check-in flow with strict backend validation, duplicate prevention, attendance history, calendar view, and streak calculation.
- **Frontend Files:**
  - `frontend/src/pages/member/CheckIn.jsx`
  - `frontend/src/pages/member/Attendance.jsx`
  - `frontend/src/pages/admin/Attendance.jsx`
- **Backend Files:**
  - `backend/controllers/attendanceController.js`
  - `backend/routes/attendanceRoutes.js`
  - `backend/models/Attendance.js`
  - `backend/utils/calculateStreak.js`
- **Database Operations:** `Attendance.findOne()`, `Attendance.create()`, `Attendance.find()`, compound unique index `{ memberId: 1, attendanceDate: 1 }`.
- **API Endpoints:** `POST /api/attendance/check-in`, `GET /api/attendance/me`, `GET /api/attendance/streak`, `GET /api/attendance`, `GET /api/attendance/today`.
- **Key Business Logic:**
  - Uses JWT identity (`req.user._id`)—never trusts a plain name/mobile payload.
  - Blocks check-in when account is inactive, membership is pending/not started/expired, or today's `Asia/Kolkata` (`YYYY-MM-DD`) record already exists.
  - Calculates `currentStreak` backward from today/yesterday and `longestStreak` across sorted unique dates.
- **Live Demo:** Open `/check-in` via QR URL, mark attendance, attempt duplicate check-in (`409`), test expired/pending rejection (`403`), and view calendar + streak.

---

## Member 5 — Payment Management

- **Objective:** Maintain manual membership payment records (`Cash`, `UPI`, `Card`), confirm pending fees, and activate memberships.
- **Frontend Files:**
  - `frontend/src/pages/admin/Payments.jsx`
  - `frontend/src/pages/member/Payments.jsx`
- **Backend Files:**
  - `backend/controllers/paymentController.js`
  - `backend/routes/paymentRoutes.js`
  - `backend/models/Payment.js`
- **Database Operations:** `Payment.create()`, `Payment.find().populate().sort().skip().limit()`, `Payment.countDocuments()`, `payment.save()`, `membership.save()`.
- **API Endpoints:** `POST /api/payments`, `GET /api/payments`, `GET /api/payments/me`, `GET /api/payments/:id`, `PUT /api/payments/:id`.
- **Key Business Logic:**
  - Always reads `amount` from the `Membership` document in the database.
  - Prevents duplicate payment records (`membershipId` unique) and prevents confirming an already-paid payment.
  - Updates `Payment.status = "Paid"` and `Membership.paymentStatus = "Paid"` together at the application level.
  - Declares `/api/payments/me` before `/api/payments/:id` to avoid route shadowing.
- **Live Demo:** Filter pending payments, confirm a payment using `UPI`/`Cash`, verify membership switches to `Active`, and show member-only `/api/payments/me`.

---

## Member 6 — Dashboard and Report Management

- **Objective:** Render real-time admin/member dashboards and manage `.txt`/`.csv` reports and activity logs using Node.js File System APIs.
- **Frontend Files:**
  - `frontend/src/pages/admin/Dashboard.jsx`
  - `frontend/src/pages/admin/Reports.jsx`
  - `frontend/src/pages/admin/ActivityLogs.jsx`
  - `frontend/src/pages/member/Dashboard.jsx`
  - `frontend/src/components/StatCard.jsx`
- **Backend Files:**
  - `backend/controllers/dashboardController.js`
  - `backend/controllers/reportController.js`
  - `backend/routes/dashboardRoutes.js`
  - `backend/routes/reportRoutes.js`
  - `backend/middleware/logger.js`
  - `backend/config/appConfig.js`
  - `backend/utils/generateReport.js`
- **Database & FS Operations:** Live Mongoose queries for dashboard metrics; `fs.readFileSync`/`writeFileSync` at startup; `fs.promises.mkdir`, `writeFile`, `readFile`, `appendFile`, `readdir`, `stat`, `access`, `rename`, `rm` for reports and logs; `res.download()`.
- **API Endpoints:** `GET /api/dashboard`, `GET /api/dashboard/me`, `GET /api/dashboard/attendance`, `/api/reports*`, `GET /api/logs`.
- **Key Business Logic:**
  - `resolveSafeReportPath()` validates filenames (`^[a-zA-Z0-9_-]+\.(txt|csv)$`) and blocks path traversal outside `backend/reports/`.
  - Custom `activityLogger` records request method, path, timestamp, and status code on response `finish`.
- **Live Demo:** Show live dashboard stats and charts, generate an attendance `.txt` report, view it, rename it, download it, delete a test file, and open Activity Logs.
