# GymFlow — REST API Documentation

All responses follow a consistent JSON structure:

**Success:**
```json
{
  "success": true,
  "message": "Action completed",
  "data": {}
}
```

**Paginated:**
```json
{
  "success": true,
  "data": [],
  "total": 25,
  "page": 1,
  "limit": 10,
  "totalPages": 3
}
```

**Error:**
```json
{
  "success": false,
  "message": "Reason for failure"
}
```

Protected routes require header:
`Authorization: Bearer <JWT_TOKEN>`

---

## 1. Server Basics & Authentication (Module 1)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/health` | Public | Server health and configuration info |
| GET | `/api/date` | Public | Current date and timestamp (`Asia/Kolkata`) |
| GET | `/server-info` | Public | Static HTML page served via `res.sendFile()` |
| POST | `/api/auth/register` | Public | Register a new member account (`role` forced to `member`) |
| POST | `/api/auth/login` | Public | Authenticate user and return JWT + safe user info |
| GET | `/api/auth/profile` | Auth | Get current user's profile |
| PUT | `/api/auth/profile` | Auth | Update name, mobile, or password |

---

## 2. Gym Member Management (Module 2)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/api/members` | Admin | Create a new gym member |
| GET | `/api/members` | Admin | List members (`search`, `status`, `sortBy`, `order`, `page`, `limit`) |
| GET | `/api/members/:id` | Admin | Get single member details |
| PUT | `/api/members/:id` | Admin | Update member details or reactivate (`isActive: true`) |
| DELETE | `/api/members/:id` | Admin | Logical delete (`isActive: false`) |

---

## 3. Membership Plans & Validity (Module 3)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/plans` | Auth | List SQLite plans (`search`, `status`, `minPrice`, `maxPrice`, `sortBy`, `order`, `page`, `limit`) |
| GET | `/api/plans/:id` | Auth | Get single SQLite plan |
| POST | `/api/plans` | Admin | Create plan in SQLite |
| PUT | `/api/plans/:id` | Admin | Update plan in SQLite |
| DELETE | `/api/plans/:id` | Admin | Deactivate plan (`is_active = 0`) |
| POST | `/api/memberships` | Admin | Assign active plan to active member (supports Pending, Partial, or Full payment) |
| GET | `/api/memberships` | Admin | List all memberships with paid/pending totals and dynamic validity status |
| GET | `/api/memberships/me` | Member | Get own memberships with paid/pending details and dynamic validity |
| GET | `/api/memberships/member/:id` | Admin | Get membership history for a member |
| POST | `/api/memberships/:id/renew` | Admin | Renew membership without overwriting history |
| PUT | `/api/memberships/:id/payment` | Admin | Edit paid amount (`0` to plan fee), method, and reference; syncs Payment record |

---

## 4. Attendance Management (Module 4)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/api/attendance/check-in` | Member | Mark daily attendance (checks active account + valid paid membership + duplicate) |
| GET | `/api/attendance/me` | Member | Get own attendance history and streak summary |
| GET | `/api/attendance/streak` | Member | Get current streak, longest streak, total visits, monthly visits |
| GET | `/api/attendance/today` | Admin | Get today's attendance count and check-in list |
| GET | `/api/attendance` | Admin | List all attendance (`date`, `search`, `memberId`, `page`, `limit`) |

---

## 5. Payment Management (Module 5)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/api/payments` | Admin | Create payment record for a membership (prevents duplicates) |
| GET | `/api/payments` | Admin | List payments (`search`, `status`, `method`, `date`, `minAmount`, `maxAmount`, `sortBy`, `order`, `page`, `limit`) |
| GET | `/api/payments/me` | Member | Get own payment history |
| GET | `/api/payments/:id` | Auth | Get payment by ID (Admin or owning Member) |
| PUT | `/api/payments/:id` | Admin | Confirm pending payment (`Cash`, `UPI`, `Card`) and mark membership `Paid` |

---

## 6. Dashboard, Reports & Logs (Module 6)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/dashboard` | Admin | Real DB stats, weekly chart data, distribution, expiring memberships |
| GET | `/api/dashboard/me` | Member | Member summary, current membership, streak, recent payments |
| GET | `/api/dashboard/attendance` | Admin | Weekly attendance bar chart series |
| POST | `/api/reports` | Admin | Generate `.txt` or `.csv` report (`member`, `attendance`, `payment`, `membership`) |
| GET | `/api/reports` | Admin | List generated report files with size & modified date |
| GET | `/api/reports/:filename` | Admin | Read report content |
| GET | `/api/reports/:filename/download` | Admin | Download report file (`res.download()`) |
| PUT | `/api/reports/:filename` | Admin | Rename report file (`fs.rename()`) |
| DELETE | `/api/reports/:filename` | Admin | Delete report file (`fs.rm()`) |
| GET | `/api/logs` | Admin | Read activity log lines from `logs/activity.log` |
