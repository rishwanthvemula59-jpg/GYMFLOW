# GymFlow — Database Design

GymFlow uses two databases deliberately aligned with the backend syllabus:
- **MongoDB (via Mongoose)** for Users, Memberships, Attendance, and Payments.
- **SQLite (via `sqlite` and `sqlite3`)** for Membership Plans (`backend/database/gym.db`).

## 1. MongoDB Collections

### `users` (`backend/models/User.js`)

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `_id` | ObjectId | Primary Key | Auto-generated |
| `name` | String | Required, 2–100 chars | Trimmed |
| `email` | String | Required, Unique, Lowercase | Login identifier |
| `mobile` | String | Required, Unique | 10-digit mobile number |
| `password` | String | Required | Stored only as bcrypt hash |
| `role` | String | Enum: `admin`, `member` | Default: `member` |
| `isActive` | Boolean | Default: `true` | Logical deletion flag |
| `createdAt` | Date | Auto | Mongoose timestamps |
| `updatedAt` | Date | Auto | Mongoose timestamps |

### `memberships` (`backend/models/Membership.js`)

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `_id` | ObjectId | Primary Key | Auto-generated |
| `memberId` | ObjectId | Ref: `User`, Required | Member owning the plan |
| `planId` | Number | Required | Application-managed reference to SQLite `plans.plan_id` |
| `planName` | String | Required | Snapshot at purchase time |
| `durationDays` | Number | Required, min 1 | Snapshot at purchase time |
| `price` | Number | Required, min 1 | Snapshot at purchase time |
| `startDate` | Date | Required | Start of day in `Asia/Kolkata` |
| `expiryDate` | Date | Required | Exclusive upper bound (`startDate + durationDays`) |
| `paymentStatus` | String | Enum: `Pending`, `Paid` | Default: `Pending` |
| `createdAt` | Date | Auto | Mongoose timestamps |
| `updatedAt` | Date | Auto | Mongoose timestamps |

### `attendances` (`backend/models/Attendance.js`)

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `_id` | ObjectId | Primary Key | Auto-generated |
| `memberId` | ObjectId | Ref: `User`, Required | Member checking in |
| `attendanceDate` | String | Required, `YYYY-MM-DD` | `Asia/Kolkata` local date |
| `checkInTime` | Date | Required, Default: `Date.now` | Exact check-in timestamp |
| `createdAt` | Date | Default: `Date.now` | Record creation time |

**Compound Unique Index:** `{ memberId: 1, attendanceDate: 1 }` prevents duplicate daily check-ins.

### `payments` (`backend/models/Payment.js`)

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `_id` | ObjectId | Primary Key | Auto-generated |
| `memberId` | ObjectId | Ref: `User`, Required | Paying member |
| `membershipId` | ObjectId | Ref: `Membership`, Unique | One payment per membership |
| `amount` | Number | Required, min 1 | Derived from DB membership price |
| `paymentMethod` | String | Enum: `Cash`, `UPI`, `Card`, `null` | `null` while pending |
| `status` | String | Enum: `Pending`, `Paid` | Default: `Pending` |
| `paymentDate` | Date | Nullable | Set upon confirmation |
| `referenceNumber` | String | Default: `""` | Optional receipt/UPI ref |
| `createdAt` | Date | Auto | Mongoose timestamps |
| `updatedAt` | Date | Auto | Mongoose timestamps |

## 2. SQLite Table (`backend/database/gym.db`)

### `plans`

```sql
CREATE TABLE IF NOT EXISTS plans (
    plan_id INTEGER PRIMARY KEY AUTOINCREMENT,
    plan_name TEXT NOT NULL,
    duration_days INTEGER NOT NULL,
    price INTEGER NOT NULL,
    description TEXT,
    is_active INTEGER DEFAULT 1
);
```

### Default Seeded Plans

| `plan_id` | `plan_name` | `duration_days` | `price` | `is_active` |
|---|---|---|---|---|
| 1 | Monthly | 30 | 1000 | 1 |
| 2 | Quarterly | 90 | 2500 | 1 |
| 3 | Half-Yearly | 180 | 4500 | 1 |
| 4 | Annual | 365 | 8000 | 1 |

## 3. Entity Relationships & Consistency

```text
Users (MongoDB)
  ├── 1:N ── Memberships (MongoDB) ── planId ──> Plans (SQLite)
  ├── 1:N ── Attendance (MongoDB)
  └── 1:N ── Payments (MongoDB) ─── 1:1 ──> Memberships (MongoDB)
```

- **Cross-Database Snapshots**: When assigning a plan, `planName`, `durationDays`, and `price` are copied from SQLite into the MongoDB `Membership` document so later price edits do not alter historical purchases.
- **Application-Level Consistency**: Confirming a payment updates both `Payment.status = "Paid"` and `Membership.paymentStatus = "Paid"` in application code rather than using distributed transactions.

## 4. SQLite Command-Line Usage (Module 2 Reference)

```bash
sqlite3 backend/database/gym.db
.tables
.schema plans
SELECT * FROM plans;
.quit
```
