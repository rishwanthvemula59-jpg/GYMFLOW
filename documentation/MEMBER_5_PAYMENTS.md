# Member 5 — Payment Management

## 1. Module Objective
Manage manual membership fee records (`Cash`, `UPI`, `Card`), support editable full and partial/half payments directly inside Memberships, track pending balances, and activate memberships upon full payment.

## 2. Functionalities
- Integrated payment management inside **Memberships & Payments** (`/admin/memberships`) and **My Membership** (`/member/membership`) with no separate clutter page.
- Automatic payment record creation when a membership is assigned or renewed.
- Editable paid amount (`0` up to plan fee) with quick **Half Payment (50%)**, **Full Payment (100%)**, and **Pending (₹0)** options and live pending balance calculation.
- Support for `Pending`, `Partial`, and `Paid` statuses and `Cash`, `UPI`, `Card` methods.
- Filtering, sorting, amount range queries, and pagination on `/api/payments` and `/api/memberships`.
- Member-only payment visibility (`GET /api/payments/me`, `GET /api/memberships/me`).

## 3. Source Files
- **Frontend:**
  - `frontend/src/pages/admin/Memberships.jsx`
  - `frontend/src/pages/admin/MemberDetails.jsx`
  - `frontend/src/pages/member/Membership.jsx`
  - `frontend/src/pages/member/Dashboard.jsx`
- **Backend:**
  - `backend/controllers/membershipController.js` (`updateMembershipPayment`, `assignMembership`, `renewMembership`)
  - `backend/controllers/paymentController.js`
  - `backend/routes/paymentRoutes.js`
  - `backend/models/Payment.js`
  - `backend/models/Membership.js`

## 4. Database Operations
- `Payment.create()` with `membershipId` unique index to prevent duplicate records.
- `Payment.find(filter).populate().sort().skip().limit()` and `Payment.countDocuments(filter)`.
- `payment.save()` and `membership.save()` keeping `paidAmount` and `status`/`paymentStatus` synchronized.

## 5. API Endpoints
- `PUT /api/memberships/:id/payment` — Admin edits paid amount (half/partial/full/pending), method, and reference inside Memberships.
- `POST /api/payments` — Admin creates a payment record (reads fee from DB membership).
- `GET /api/payments` — Admin filters (`status`, `method`, `date`, `minAmount`, `maxAmount`), sorts (`amount`, `paymentDate`, `createdAt`), and paginates.
- `GET /api/payments/me` — Member views own payments (declared before `/:id`).
- `GET /api/payments/:id` — Admin or owning member views one payment.
- `PUT /api/payments/:id` — Admin updates/confirms payment.

## 6. Important Functions & Step-by-Step Explanation
1. **`updateMembershipPayment(req, res)` (`membershipController.js`):**
   - Validates membership ID and `0 <= paidAmount <= membership.price`.
   - Computes status (`0` -> `Pending`, `< price` -> `Partial`, `=== price` -> `Paid`).
   - Requires `Cash`/`UPI`/`Card` whenever `paidAmount > 0`.
   - Updates `Membership` and linked `Payment` consistently.
2. **`getPayments(req, res)` (`paymentController.js`):**
   - Builds MongoDB filter for `status`, `paymentMethod`, `$gte`/`$lte` `amount`, `date` range, and member regex search.
   - Applies `.sort()`, `.skip(offset).limit(limit)`, and computes `totalCollected` vs `totalPending`.

## 7. Syllabus Concepts Demonstrated
- Module 3: REST query parameters, filtering, sorting, pagination.
- Module 8 & 9: Mongoose schemas, `populate()`, `$gte`/`$lte`, `skip()`, `limit()`.
- Module 10: Static `/me` route before `/:id`, ownership check in `getPaymentById()`.

## 8. Practical Demonstration Steps
1. Open `/admin/memberships` and assign a plan with `₹0` (`Pending`) or **Half Payment (50%)** (`Partial`).
2. Click **Edit Payment**, change the paid amount (or choose **Half Payment**), observe the live **Pending Balance**, and save.
3. Show how `Total Collected` and `Pending Balance` cards update immediately.
4. Click **Edit Payment** -> **Full Payment (100%)** -> verify the membership becomes `Active` and `Pending` drops to `₹0`.

## 9. Ten Viva Questions & Answers
1. **Why does GymFlow not collect card numbers or UPI PINs?** It records offline/desk payment confirmations rather than processing online transactions.
2. **How are duplicate payment records for one membership prevented?** `membershipId` has `unique: true` in `Payment.js`, and `createPayment()` checks `Payment.findOne({ membershipId })`.
3. **Why read the fee from the database instead of trusting `req.body.amount`?** To prevent clients from altering membership prices in requests.
4. **How are half/partial payments tracked?** `paidAmount` stores the collected rupees, `status` becomes `"Partial"`, and pending balance is `price - paidAmount`.
5. **Can a member check in with a `Partial` payment?** No—attendance requires `Paid` status so pending balances are cleared first.
6. **Why is `GET /api/payments/me` placed before `GET /api/payments/:id`?** Otherwise Express treats `"me"` as `:id` and fails ObjectId validation.
7. **How does `getPaymentById()` protect member privacy?** Non-admin users can only access records where `payment.memberId._id` matches `req.user._id`.
8. **How does amount-range filtering work in Mongoose?** Using `{ amount: { $gte: minVal, $lte: maxVal } }`.
9. **How is consistency maintained between `Payment` and `Membership`?** Both documents are updated sequentially in application logic (`payment.save()` and `membership.save()`).
10. **Why were Payments integrated into Memberships in the UI?** To keep membership status, paid amounts, and pending balances in one unified workflow for admins and members.
