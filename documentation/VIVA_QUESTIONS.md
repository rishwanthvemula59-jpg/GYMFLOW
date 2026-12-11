# GymFlow — Technical Viva Questions & Answers

## Member 1 — Authentication & Authorization (10 Questions)

1. **Why do we hash passwords with `bcrypt` instead of encrypting them?**
   Hashing is one-way, so even if the database is exposed, original passwords cannot be decrypted; login verifies passwords using `bcrypt.compare()`.
2. **Why does `POST /api/auth/register` ignore any `role` sent from the client?**
   To prevent privilege escalation where a user tries to register themselves as an `admin`.
3. **How does `authenticateToken` extract the JWT?**
   It reads `req.headers.authorization`, checks that it starts with `"Bearer "`, splits on space, and passes the token to `jwt.verify()`.
4. **What happens if an admin deactivates a user who still holds a valid JWT?**
   `authenticateToken` fetches the user from MongoDB on each request and returns `403` if `user.isActive` is `false`.
5. **Why should `password` never be returned in API responses?**
   Returning even a password hash leaks sensitive credential material; we exclude it via `.select("-password")` or `sanitizeUser()`.
6. **What is the role of `next()` in Express middleware?**
   `next()` passes control to the next middleware or route handler in the request pipeline.
7. **How does `authorizeRole("admin")` work?**
   It returns a middleware function that checks whether `req.user.role` is included in the allowed roles array, otherwise returning HTTP `403`.
8. **Why is `localStorage` used for the JWT in this project, and what is its limitation?**
   It keeps the academic frontend simple to implement and inspect, though in production `HttpOnly` cookies are preferred to reduce XSS token-theft risk.
9. **What HTTP status codes distinguish missing auth (`401`) from insufficient role (`403`)?**
   `401 Unauthorized` means missing/invalid authentication; `403 Forbidden` means authenticated but lacking permission.
10. **How is the initial admin account created without hardcoding passwords in source code?**
    Via `backend/scripts/seedAdmin.js`, which reads `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `.env`.

---

## Member 2 — Gym Member Management (10 Questions)

11. **Why do both admins and members use the same `User` Mongoose collection?**
    To avoid duplicating user identity fields (`name`, `email`, `mobile`, `password`) across two collections; `role` separates `"admin"` and `"member"`.
12. **What is the difference between native `MongoClient` and `Mongoose`?**
    `MongoClient` is the low-level official MongoDB driver (`testMongoConnection.js`), while `Mongoose` adds schemas, validation, refs, and model methods (`User.find()`).
13. **Why do we escape search strings before creating a `RegExp`?**
    Characters like `.` or `*` or `[` in user input can cause invalid regex errors or unexpected pattern matching (`escapeRegex()` prevents this).
14. **How is pagination implemented in `GET /api/members`?**
    Using `offset = (page - 1) * limit`, `.skip(offset).limit(limit)`, and `User.countDocuments(filter)` to compute `totalPages`.
15. **Why do we whitelist `sortBy` values (`name`, `createdAt`)?**
    So untrusted query parameters cannot sort by arbitrary or sensitive internal fields.
16. **What does `DELETE /api/members/:id` do and why?**
    It performs logical deletion (`isActive: false`) so historical memberships, attendance, and payment records remain intact for auditing and reports.
17. **How can an admin reactivate a deactivated member?**
    By sending `PUT /api/members/:id` with `{ isActive: true }`.
18. **Why do we validate `req.params.id` with `mongoose.Types.ObjectId.isValid()`?**
    To return a clean `400 Invalid member ID` instead of letting Mongoose throw a `CastError` (`500`).
19. **What does `.select("-password")` do in Mongoose?**
    It excludes the `password` field from the returned MongoDB documents.
20. **How is MVC organized for Member Management?**
    Model: `User.js`, Controller: `memberController.js`, Route: `memberRoutes.js`, View: `Members.jsx` and `MemberDetails.jsx`.

---

## Member 3 — Membership Plan Management (10 Questions)

21. **Why are membership plans stored in SQLite instead of MongoDB?**
    To demonstrate Module 2 & Module 3 SQLite connectivity, table creation, `db.all()`, `db.get()`, `db.run()`, and SQL `LIMIT`/`OFFSET` alongside MongoDB.
22. **Why do we use `?` placeholders in SQLite queries?**
    Parameterized queries prevent SQL injection by separating SQL syntax from user values.
23. **What is the difference between `db.get()`, `db.all()`, and `db.run()`?**
    `db.get()` returns one row, `db.all()` returns an array of rows, and `db.run()` executes `INSERT`/`UPDATE`/`DELETE` and returns metadata like `lastID`.
24. **Why do we copy `planName`, `durationDays`, and `price` into the MongoDB `Membership` document?**
    So updating a plan's price in SQLite later does not retroactively change what past members paid.
25. **Why can't SQLite enforce a foreign key directly to MongoDB?**
    They are separate database engines; GymFlow manages the `planId` link at the application level.
26. **What does "exclusive expiry boundary" mean in `evaluateMembership()`?**
    A membership is valid when `now >= startDate && now < expiryDate`, so at the exact `expiryDate` timestamp it is expired and a renewal starting at `expiryDate` does not overlap.
27. **Why is membership status computed dynamically instead of stored as a static string?**
    A stored `"Active"` string becomes stale once time passes; computing from `paymentStatus`, `startDate`, `expiryDate`, and `now` guarantees accuracy.
28. **How does renewal calculate the new start date?**
    If the existing membership is currently `Active`, `newStartDate = existing.expiryDate`; if expired, `newStartDate = current date`.
29. **Why does `renewMembership` create a new `Membership` document instead of updating the old one?**
    Creating a new document preserves complete membership and payment history.
30. **Why is `GET /api/memberships/me` defined before `GET /api/memberships/member/:id` or `/:id`?**
    So Express matches `/me` literally instead of treating `"me"` as a dynamic parameter.

---

## Member 4 — Attendance Management (10 Questions)

31. **Why do we use one common gym QR code instead of per-member QR codes?**
    One printed QR code pointing to `/check-in` is easy to maintain; identity comes from each member's authenticated JWT login on their own phone.
32. **Why shouldn't attendance accept just a name and mobile number without JWT?**
    Anyone knowing another member's phone number could impersonate them and mark fake attendance.
33. **Why should a local demo QR code use the machine's LAN IP instead of `localhost`?**
    On a student's phone, `localhost` refers to the phone itself, not the laptop running the server.
34. **Why is `attendanceDate` stored as a `YYYY-MM-DD` string in `Asia/Kolkata`?**
    Storing the local calendar day string makes daily duplicate checks and streak arithmetic unambiguous across UTC offsets.
35. **How does MongoDB enforce one check-in per member per day?**
    Through the compound unique index `attendanceSchema.index({ memberId: 1, attendanceDate: 1 }, { unique: true })` plus a pre-check in `checkIn()`.
36. **What four conditions must pass before attendance is marked?**
    Valid JWT & active user account, valid `Paid` membership within `[startDate, expiryDate)`, and no existing attendance record for today.
37. **How is the current attendance streak calculated?**
    Starting from today if checked in today (otherwise yesterday), we count consecutive backward calendar days present in the member's unique attendance dates set.
38. **How is the longest attendance streak calculated?**
    By sorting unique `YYYY-MM-DD` dates ascending and counting consecutive runs where `dates[i] === addDays(dates[i - 1], 1)`.
39. **Why does the monthly calendar leave future dates neutral instead of marking them absent?**
    Future days haven't occurred yet, so marking them absent would mislead the member.
40. **What is the known academic limitation of a static QR code?**
    A static QR code proves the member opened the URL while logged in, not physical GPS presence inside the gym.

---

## Member 5 — Payment Management (10 Questions)

41. **Why doesn't GymFlow collect card numbers or UPI PINs?**
    It is an academic payment *record* management system for offline/desk payments (`Cash`, `UPI`, `Card`), avoiding PCI/banking compliance complexity.
42. **Why does `POST /api/payments` read `amount` from the `Membership` document instead of `req.body`?**
    Never trusting client-submitted prices prevents tampering with fees.
43. **How are duplicate payments for the same membership prevented?**
    `membershipId` has `unique: true` in `Payment.js`, and `createPayment` checks `Payment.findOne({ membershipId })`.
44. **What happens when an admin confirms a pending payment via `PUT /api/payments/:id`?**
    `Payment.status` becomes `"Paid"`, `paymentMethod` and `paymentDate` are saved, and the linked `Membership.paymentStatus` becomes `"Paid"`.
45. **What happens if someone tries to confirm an already `Paid` payment?**
    The controller returns `409 Conflict` (`"This payment has already been confirmed."`), preventing duplicate confirmations.
46. **How is application-level consistency different from database transactions?**
    Both `payment.save()` and `membership.save()` run sequentially in Node.js application code rather than using a multi-document MongoDB replica-set transaction.
47. **How can `GET /api/payments` filter by amount range?**
    Using `minAmount` and `maxAmount` query params to build `filter.amount = { $gte: minVal, $lte: maxVal }`.
48. **Why must `GET /api/payments/me` appear before `GET /api/payments/:id` in `paymentRoutes.js`?**
    Otherwise `"me"` would match `:id` and fail ObjectId validation.
49. **How does `GET /api/payments/:id` protect member privacy?**
    If `req.user.role !== "admin"`, it verifies `payment.memberId._id.toString() === req.user._id.toString()` or returns `403`.
50. **How are Total Collected and Pending Fees computed?**
    By summing `amount` across `Paid` vs `Pending` payment records retrieved from MongoDB.

---

## Member 6 — Dashboard & Report Management (10 Questions)

51. **Why does `appConfig.js` use `fs.readFileSync()` and `fs.writeFileSync()` while `reportController.js` uses `fs.promises`?**
    Synchronous `fs` is fine once during server startup before traffic arrives, whereas asynchronous `fs` keeps Express non-blocking during HTTP requests.
52. **Which `fs` methods are demonstrated in GymFlow?**
    `mkdir`, `writeFile`, `readFile`, `appendFile`, `rename`, `rm`, `readdir`, `stat`, `access`, `readFileSync`, and `writeFileSync`.
53. **How does `activityLogger` know the final HTTP status code of a request?**
    It listens to `res.on("finish", ...)` and reads `res.statusCode` after the route handler completes.
54. **Why does `activityLogger` strip query parameters and avoid logging `req.body` or headers?**
    To ensure passwords, JWT tokens, and sensitive payloads are never written to `logs/activity.log`.
55. **How does `resolveSafeReportPath()` prevent path traversal attacks?**
    It enforces regex `^[a-zA-Z0-9_-]+\.(txt|csv)$` and verifies `path.resolve(REPORTS_DIR, filename)` starts with `REPORTS_DIR + path.sep`.
56. **What is the difference between `res.sendFile()` and `res.download()`?**
    `res.sendFile()` displays a file inline (e.g., `server-info.html` or React `index.html`), while `res.download()` sets `Content-Disposition: attachment` to trigger a file download.
57. **Why do we check `fs.promises.access()` before reading or downloading a report?**
    To confirm the file exists and is readable, returning a clean `404` if missing.
58. **How are dashboard statistics calculated?**
    Directly from live MongoDB queries (`User`, `Membership`, `Attendance`, `Payment`) on each `GET /api/dashboard` request—never hardcoded.
59. **How is the Weekly Attendance chart rendered without a third-party charting library?**
    Using React JSX and CSS flexbox bar heights scaled proportionally to the 7-day maximum count.
60. **Why must `/api` routes and the `/api` 404 handler be mounted before the React `app.get("*")` fallback in `server.js`?**
    Otherwise missing `/api/*` requests would return `index.html` instead of a JSON `404` error.
