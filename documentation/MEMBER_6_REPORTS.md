# Member 6 — Dashboard and Report Management

## 1. Module Objective
Compute real-time gym statistics for Admin and Member dashboards and demonstrate synchronous and callback-based asynchronous Node.js File System (`fs`) operations through report management, startup configuration, and activity logging.

## 2. Functionalities
- Admin Dashboard with live metrics (Total Members, Active/Expired/Pending Memberships, Today's Attendance, Collected & Pending Fees), CSS weekly attendance bar chart, membership distribution, expiring memberships, and recent activity tables.
- Member Dashboard summarizing current plan, remaining days, streak, monthly visits, and payment summary.
- Generate `.txt` or `.csv` reports (`member`, `attendance`, `payment`, `membership`) from real database records.
- List, view, download (`res.download()`), rename (`fs.rename()`), and delete (`fs.rm()`) report files safely inside `backend/reports/`.
- Custom Express activity logger appending `[timestamp] METHOD PATH STATUS` to `backend/logs/activity.log`.
- Synchronous startup configuration initialization/loading (`config/appConfig.js`).

## 3. Source Files
- **Frontend:**
  - `frontend/src/pages/admin/Dashboard.jsx`
  - `frontend/src/pages/admin/Reports.jsx`
  - `frontend/src/pages/admin/ActivityLogs.jsx`
  - `frontend/src/pages/member/Dashboard.jsx`
  - `frontend/src/components/StatCard.jsx`
- **Backend:**
  - `backend/controllers/dashboardController.js`
  - `backend/controllers/reportController.js`
  - `backend/routes/dashboardRoutes.js`
  - `backend/routes/reportRoutes.js`
  - `backend/middleware/logger.js`
  - `backend/config/appConfig.js`
  - `backend/utils/generateReport.js`

## 4. File System & Database Operations
- **Sync FS (startup only):** `fs.existsSync()`, `fs.writeFileSync()`, `fs.readFileSync()` in `appConfig.js` (`fs.mkdirSync()` in `sqlite.js`).
- **Callback Async FS (runtime requests):** `fs.mkdir()`, `fs.writeFile()`, `fs.readFile()`, `fs.appendFile()`, `fs.readdir()`, `fs.stat()`, `fs.access()`, `fs.rename()`, `fs.rm()` in `logger.js` and `reportController.js`.
- **Database:** `User.find()`, `Membership.find()`, `Attendance.find()`, `Payment.find()` using sequential `await` queries and simple loops.

## 5. API Endpoints
- `GET /api/dashboard` (Admin), `GET /api/dashboard/me` (Member), `GET /api/dashboard/attendance` (Admin).
- `POST /api/reports`, `GET /api/reports`, `GET /api/reports/:filename`, `GET /api/reports/:filename/download`, `PUT /api/reports/:filename`, `DELETE /api/reports/:filename`.
- `GET /api/logs` (Admin).

## 6. Important Functions & Step-by-Step Explanation
1. **`getAdminDashboard(req, res)` (`dashboardController.js`):** Queries MongoDB collections sequentially, evaluates membership statuses dynamically, sums collected vs. pending amounts, and builds the 7-day attendance bar series.
2. **`activityLogger(req, res, next)` (`middleware/logger.js`):** Attaches a `res.on("finish")` listener and appends `[YYYY-MM-DD HH:mm:ss] METHOD PATH STATUS` via `fs.mkdir` + `fs.appendFile`.
3. **`generateReport()`, `listReports()`, `viewReport()`, `downloadReport()`, `renameReport()`, `deleteReport()`, `getActivityLogs()` (`reportController.js`):**
   - Validate filenames through `resolveSafeReportPath()` (`^[a-zA-Z0-9_-]+\.(txt|csv)$` + `path.resolve` prefix check).
   - Execute syllabus callback-based `fs` operations and return clean JSON or `res.download()`.

## 7. Syllabus Concepts Demonstrated
- Module 1: `res.sendFile()` (`server-info.html` and SPA fallback) and `res.download()`.
- Module 5: Custom Express logger middleware with `next()`.
- Module 6: All 11 required `fs` methods (9 async callback methods + 2 sync startup methods) and `path.join()` / `path.resolve()`.

## 8. Practical Demonstration Steps
1. Open `/admin/dashboard` and confirm numbers match database records.
2. Open `/admin/reports`, generate an Attendance `.txt` report, click **View**, **Rename**, **Download**, and **Delete**.
3. Open `/admin/logs` (or `backend/logs/activity.log`) to show recorded API requests.
4. Test `GET /api/reports/..%2F.env` in `app.http` to verify path-traversal rejection (`400`).

## 9. Ten Viva Questions & Answers
1. **Why use synchronous `fs.readFileSync()` only in `appConfig.js` and callbacks in `reportController.js`?** Synchronous calls block the Node.js event loop, which is acceptable once at startup before serving users, but unsafe during live HTTP requests.
2. **How does `activityLogger` capture the HTTP response status code?** By listening to Express's `res.on("finish", ...)` event after the response is sent.
3. **Why does `activityLogger` strip query strings and skip `req.body`?** To avoid writing passwords, tokens, or sensitive inputs into log files.
4. **How does `resolveSafeReportPath()` prevent path traversal (`../.env`)?** It restricts filenames to `[a-zA-Z0-9_-]+.(txt|csv)` and verifies `path.resolve(REPORTS_DIR, filename)` stays inside `REPORTS_DIR`.
5. **What is the difference between `fs.access()` and `fs.stat()`?** `fs.access()` checks existence/readability permissions, whereas `fs.stat()` returns metadata like file size and modified timestamp.
6. **What is the difference between `res.sendFile()` and `res.download()`?** `sendFile()` sends a file for inline viewing; `download()` sets `Content-Disposition: attachment` to prompt a browser download.
7. **Why do we list reports sequentially with a callback helper in `listReports()`?** It reads `fs.stat()` for each file using plain callbacks taught in Module 6 without introducing Promise wrappers.
8. **Why are dashboard statistics computed from live DB queries instead of stored counters?** Live queries never drift out of sync when members, payments, or check-ins change.
9. **How is the Weekly Attendance bar chart built without Chart.js?** Using React JSX divs whose heights are calculated proportionally (`count / maxAttendance * 100%`) in CSS.
10. **Why are `.txt` and `.csv` used instead of PDF/Excel?** Plain text and CSV demonstrate standard Node.js `fs` string file handling directly within the syllabus.
