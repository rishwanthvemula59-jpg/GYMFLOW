# GymFlow — 20-Minute College Presentation Guide

## Presentation Timeline (20 Minutes)

1. **Introduction & Problem Statement (2 min — Presenter 1)**
   - Introduce GymFlow and the need to replace paper registers at a local gym.
   - Briefly highlight the tech stack: React + Vite, Express.js, MongoDB + Mongoose, SQLite, JWT, and Node.js `fs`.
2. **System Architecture Overview (2 min — Presenter 6)**
   - Explain client–server flow, MVC folders, why SQLite holds plans while MongoDB holds users/memberships/attendance/payments, and File System reports/logs.
3. **Continuous Live Workflow Demo (14 min — All 6 Presenters)**
   - **Presenter 1 (Auth):** Register a new member on `/register`, test wrong password, log in as the new member, inspect profile, log out.
   - **Presenter 2 (Members):** Log in as Admin, open `/admin/members`, search for the newly registered member, edit their name/mobile, open Member Details.
   - **Presenter 3 (Plans & Memberships):** Open `/admin/plans` (SQLite), create/verify a plan, assign the plan to the new member (notice status is `Pending payment`).
   - **Presenter 5 (Payments):** Open `/admin/payments`, filter `Pending`, confirm the new payment with `UPI` + reference number, and show that the member's membership is now `Active`.
   - **Presenter 4 (Attendance & QR):** Switch to mobile/second tab on `/check-in` (scanned from common QR code), log in as the new member, mark attendance, attempt duplicate check-in to show rejection, and open `/member/attendance` calendar & streak.
   - **Presenter 6 (Dashboard & Reports):** Return to `/admin/dashboard` to show updated counts (Total Members, Today's Attendance, Total Collected), then open `/admin/reports`, generate an attendance report, view, rename, download it, and show `/admin/logs`.
4. **Known Limitations & Conclusion (2 min — Presenter 4 / Team)**
   - Explain static QR check-in limitation, `localStorage` JWT trade-off, and manual payment confirmation scope.

---

## Speaking Scripts (Simple English)

### Presenter 1 (Authentication & Authorization)
> "Good morning everyone. I worked on Module 1, Authentication and Authorization. When a new member signs up on GymFlow, our Express backend validates their name, email, and 10-digit mobile number, hashes their password using bcrypt so plain passwords are never stored, and forces their role to `member`. During login, we verify the password with `bcrypt.compare` and generate a signed JWT token. Every protected API passes through `authenticateToken` and `authorizeRole` middleware before reaching the controller."

### Presenter 2 (Gym Member Management)
> "I handled Module 2, Gym Member Management. Using MongoDB and Mongoose, administrators can create, search, sort, paginate, and update member accounts through `/api/members`. Search uses escaped regular expressions so special characters don't break queries, and pagination uses Mongoose `skip()` and `limit()`. Instead of deleting historical gym data, our `DELETE` endpoint performs logical deactivation by setting `isActive` to `false`."

### Presenter 3 (Membership Plan Management)
> "I implemented Module 3, Membership Plan Management, which demonstrates SQLite and SQL operations. All available gym plans are stored in `gym.db` using `sqlite` and `sqlite3` with `db.all()`, `db.get()`, `db.run()`, and SQL `LIMIT`/`OFFSET`. When we assign a plan to a member, we copy the plan's name, duration, and price into MongoDB so changing a plan's price later never alters older memberships. Validity is calculated dynamically using an exclusive expiry date."

### Presenter 4 (Attendance Management)
> "I built Module 4, Attendance Management, featuring a common gym QR code workflow. All members scan one QR code pointing to `/check-in`, log in with their own account, and click Mark Attendance. Our backend uses their verified JWT identity—never just a typed phone number—checks that their account is active and membership is paid and unexpired, and uses a compound unique index on `memberId` and `attendanceDate` in `Asia/Kolkata` timezone to block duplicate daily check-ins. It also computes current and longest streaks."

### Presenter 5 (Payment Management)
> "I developed Module 5, Payment Management. GymFlow tracks manual gym payments made via Cash, UPI, or Card without storing sensitive card numbers. When a membership is assigned, a pending payment is created using the database plan price—never trusting an amount from the frontend. When the admin confirms the payment, we prevent duplicate confirmations and update both the payment record and the linked membership status to `Paid`, activating the membership."

### Presenter 6 (Dashboard & Report Management)
> "I worked on Module 6, Dashboard and File System Reports. All admin and member dashboard numbers and charts are calculated live from database records. To demonstrate Node.js File System operations, `appConfig.js` uses synchronous `readFileSync` and `writeFileSync` at startup, our logger middleware appends HTTP activity to `logs/activity.log` with `fs.appendFile`, and the Reports module uses async `mkdir`, `writeFile`, `readdir`, `stat`, `access`, `readFile`, `rename`, and `rm` with path-traversal protection."
