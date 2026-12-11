# Member 4 — Attendance Management

## 1. Module Objective
Record daily gym attendance through a common QR check-in page (`/check-in`), enforce membership and duplicate-prevention rules, display a monthly attendance calendar, and compute attendance streaks.

## 2. Functionalities
- Single common gym QR check-in URL (`/check-in`) with JWT login redirect for unauthenticated users.
- Strict server-side check-in validation (active account, valid paid membership within start/expiry dates, no duplicate check-in for today in `Asia/Kolkata`).
- Compound unique MongoDB index `{ memberId: 1, attendanceDate: 1 }`.
- Member attendance history page with monthly calendar (green attended days, neutral non-attended/future days).
- Current streak and longest streak calculation using simple JavaScript arrays and loops.
- Admin attendance view with today's count, date filter, and member search.

## 3. Source Files
- **Frontend:**
  - `frontend/src/pages/member/CheckIn.jsx`
  - `frontend/src/pages/member/Attendance.jsx`
  - `frontend/src/pages/admin/Attendance.jsx`
- **Backend:**
  - `backend/controllers/attendanceController.js`
  - `backend/routes/attendanceRoutes.js`
  - `backend/models/Attendance.js`
  - `backend/utils/calculateStreak.js`

## 4. Database Operations
- `Attendance.findOne({ memberId, attendanceDate })` for duplicate detection.
- `Attendance.create({ memberId, attendanceDate, checkInTime })` on valid check-in.
- `Attendance.find()`, `Attendance.countDocuments()` for member history and admin pagination.
- Compound unique index in `Attendance.js`.

## 5. API Endpoints
- `POST /api/attendance/check-in` — Member marks daily attendance.
- `GET /api/attendance/me` — Member views attendance log & streak stats.
- `GET /api/attendance/streak` — Member views streak summary.
- `GET /api/attendance/today` — Admin views today's check-in count and list.
- `GET /api/attendance` — Admin searches/filters attendance history.

## 6. Important Functions & Step-by-Step Explanation
1. **`checkIn(req, res)` (`attendanceController.js`):**
   - Verifies `req.user.isActive`.
   - Evaluates all member memberships via `evaluateMembership()` to check if any is valid (`Active`).
   - Rejects with clear `403` messages if payment is partial, pending, not started, or expired.
   - Computes `todayStr` in `Asia/Kolkata` (`YYYY-MM-DD`), checks `Attendance.findOne()`, rejects `409` if already marked, and inserts a new document.
2. **`calculateStreakStats(attendanceDates)` (`utils/calculateStreak.js`):**
   - Deduplicates and sorts `YYYY-MM-DD` strings.
   - **Current streak:** starts from today if present, else yesterday, and steps backward day-by-day while present in the `Set`.
   - **Longest streak:** loops over sorted dates comparing consecutive calendar days (`addDaysToDateString(prev, 1)`).
   - Counts `visitsThisMonth` and `todayMarked`.

## 7. Syllabus Concepts Demonstrated
- Module 5 & 10: Protected routes (`authenticateToken`, `authorizeRole`), JWT-based member identity.
- Module 8 & 9: Mongoose schema, unique compound index, `findOne()`, `create()`, `find()`, pagination.

## 8. Practical Demonstration Steps
1. Open `/check-in` while logged out -> verify redirect to `/login?redirect=/check-in`.
2. Log in as an active member (`arjun.demo@gymflow.local`), click **Mark Attendance** (`201`).
3. Click **Mark Attendance** again or test in `app.http` (`409 Attendance already marked today`).
4. Test check-in with an expired or pending/partial member (`403`).
5. Open `/member/attendance` to show the green calendar indicators and streak counters.

## 9. Ten Viva Questions & Answers
1. **Why use one common gym QR code instead of per-member QR codes?** One static QR pointing to `/check-in` is easy to print, and identity comes securely from the member's JWT login.
2. **Why not accept just name and mobile number for attendance?** Anyone knowing another member's phone number could impersonate them.
3. **Why should the QR URL use the LAN IP instead of `localhost` for mobile demos?** On a phone, `localhost` resolves to the phone itself rather than the laptop server.
4. **Why store `attendanceDate` as `YYYY-MM-DD` in `Asia/Kolkata`?** Local calendar day strings avoid midnight UTC-offset mismatches when checking daily duplicates and streaks.
5. **How are simultaneous duplicate check-in requests prevented?** Both an application check (`findOne`) and a MongoDB compound unique index (`{ memberId: 1, attendanceDate: 1 }`, catching error code `11000`).
6. **What checks must pass before `Attendance.create()` runs?** Active user account, Paid & unexpired membership (`now >= startDate && now < expiryDate`), and no check-in today.
7. **How does `calculateStreakStats()` compute the current streak?** It checks today (or yesterday if not yet checked in today) and counts consecutive previous days found in the `Set`.
8. **How does it compute the longest streak?** It sorts unique attendance dates ascending and increments a counter whenever `dates[i] === addDaysToDateString(dates[i - 1], 1)`.
9. **Why are future dates neutral on the calendar?** Future dates have not occurred yet and cannot be marked absent.
10. **What is the known academic limitation of static QR attendance?** It proves the authenticated user opened the URL, not physical GPS presence inside the gym.
