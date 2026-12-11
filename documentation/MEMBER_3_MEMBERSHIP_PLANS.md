# Member 3 — Membership Plan Management

## 1. Module Objective
Manage gym membership plans in SQLite (`gym.db`), assign plans to members in MongoDB, compute dynamic membership validity using JavaScript dates, and process membership renewals.

## 2. Functionalities
- SQLite `plans` table creation and seeding (`Monthly`, `Quarterly`, `Half-Yearly`, `Annual`).
- Plan CRUD (`GET`, `POST`, `PUT`, `DELETE` logical deactivation) with SQL search, price range filter, sorting, and `LIMIT`/`OFFSET` pagination.
- Assigning active plans to active members with optional initial payment (Pending, Partial/Half, or Full Paid).
- Dynamic validity evaluation (`Active`, `Pending payment`, `Partial payment`, `Not started`, `Expired`) and remaining days calculation.
- Renewing memberships without overwriting historical records and preventing overlapping confirmed periods.

## 3. Source Files
- **Frontend:**
  - `frontend/src/pages/admin/Plans.jsx`
  - `frontend/src/pages/admin/Memberships.jsx`
  - `frontend/src/pages/member/Membership.jsx`
- **Backend:**
  - `backend/config/sqlite.js`
  - `backend/controllers/planController.js`
  - `backend/routes/planRoutes.js`
  - `backend/controllers/membershipController.js`
  - `backend/routes/membershipRoutes.js`
  - `backend/models/Membership.js`
  - `backend/utils/calculateExpiry.js`
  - `backend/scripts/seedPlans.js`

## 4. Database Operations
- **SQLite:** `open()`, `db.exec()`, `db.get()`, `db.all()`, `db.run()` using `?` placeholders and `LIMIT ? OFFSET ?`.
- **MongoDB:** `Membership.create()`, `Membership.find()`, `Membership.findOne()`, `Membership.findById()`, `membership.save()`.

## 5. API Endpoints
- `GET /api/plans`, `GET /api/plans/:id`, `POST /api/plans`, `PUT /api/plans/:id`, `DELETE /api/plans/:id`.
- `POST /api/memberships`, `GET /api/memberships`, `GET /api/memberships/me`, `GET /api/memberships/member/:id`, `POST /api/memberships/:id/renew`, `PUT /api/memberships/:id/payment`.

## 6. Important Functions & Step-by-Step Explanation
1. **`initSqlite()` (`config/sqlite.js`):** Ensures `backend/database/` exists, opens `gym.db` using `sqlite` + `sqlite3`, and creates the `plans` table if needed.
2. **`getPlans()` & `createPlan()` (`planController.js`):** Builds parameterized SQL `WHERE` conditions (`LIKE`, `is_active`, `price >=`, `price <=`), whitelists `ORDER BY`, and fetches paginated rows with `LIMIT ? OFFSET ?`.
3. **`calculateExpiry()` & `evaluateMembership()` (`utils/calculateExpiry.js`):**
   - Computes `expiryDate = startDate + durationDays` using an exclusive upper bound.
   - Evaluates `Active` only when `memberIsActive`, `paymentStatus === "Paid"`, and `now >= startDate && now < expiryDate`.
4. **`assignMembership()` & `renewMembership()` (`membershipController.js`):**
   - Reads the plan from SQLite, checks overlapping confirmed memberships, snapshots `planName`, `durationDays`, and `price` into MongoDB, and creates the linked `Payment` record.
   - On renewal: uses `existing.expiryDate` if currently active, or today's date if expired.

## 7. Syllabus Concepts Demonstrated
- Module 2: SQLite database, `open()`, `db.all()`, `db.get()`, `db.run()`, parameterized SQL, Nodemon.
- Module 3: REST APIs, query params, searching, filtering, sorting, SQL `LIMIT`/`OFFSET`.
- Module 8 & 9: Mongoose schemas & CRUD for purchased memberships.

## 8. Practical Demonstration Steps
1. Inspect `backend/database/gym.db` via `sqlite3` CLI (`SELECT * FROM plans;`).
2. Create or update a plan on `/admin/plans` and filter by min/max price.
3. Assign a plan on `/admin/memberships` and show that updating the SQLite plan price later does not change the assigned membership's stored price.
4. Renew an active/expired membership and show the calculated start/expiry dates.

## 9. Ten Viva Questions & Answers
1. **Why are plans stored in SQLite while memberships are in MongoDB?** To demonstrate both SQLite (Module 2) and MongoDB/Mongoose (Modules 7–9) meaningfully in one system.
2. **Why use `?` placeholders in SQL queries?** To prevent SQL injection by binding values safely instead of concatenating strings.
3. **What is the difference between `db.get()`, `db.all()`, and `db.run()`?** `get()` returns one row, `all()` returns an array of rows, and `run()` executes write queries like `INSERT`/`UPDATE`.
4. **Why snapshot `planName`, `durationDays`, and `price` into MongoDB?** So future plan price updates do not retroactively alter past purchases.
5. **How is the expiry boundary evaluated?** Using an exclusive upper bound (`now >= startDate && now < expiryDate`), so a renewal starting at `expiryDate` never overlaps.
6. **Why compute membership status dynamically instead of storing `"Active"`?** Time passes continuously; dynamic evaluation from dates and `paymentStatus` is always current.
7. **How does renewal decide the new start date?** If the current membership is active, `newStartDate = existing.expiryDate`; if expired, `newStartDate = today`.
8. **Why prevent assigning inactive plans (`is_active = 0`)?** Deactivated plans are retired offerings preserved only for historical reference.
9. **What happens in `DELETE /api/plans/:id`?** It sets `is_active = 0` rather than deleting the row.
10. **Why can't SQLite enforce a foreign key to MongoDB?** They are separate database engines; the numeric `planId` is validated by Express at the application layer.
