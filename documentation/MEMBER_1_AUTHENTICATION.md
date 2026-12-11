# Member 1 — Authentication and Authorization

## 1. Module Objective
Enable administrators and gym members to securely register, log in with hashed passwords and signed JWT tokens, manage their profile, and restrict API routes by role (`admin` and `member`).

## 2. Functionalities
- Public member registration (always assigns `role: "member"`).
- Duplicate email and 10-digit mobile number rejection.
- Secure login for both `admin` and `member` accounts.
- Password hashing and comparison using `bcrypt`.
- JWT generation (`jwt.sign`) and verification (`jwt.verify`).
- Protected profile view (`GET /api/auth/profile`) and update (`PUT /api/auth/profile`).
- Role-based route protection (`authenticateToken` and `authorizeRole`).

## 3. Source Files
- **Frontend:**
  - `frontend/src/pages/Home.jsx`
  - `frontend/src/pages/Login.jsx`
  - `frontend/src/pages/Register.jsx`
  - `frontend/src/pages/member/Profile.jsx`
  - `frontend/src/pages/admin/Profile.jsx`
  - `frontend/src/components/ProtectedRoute.jsx`
  - `frontend/src/services/api.js`
- **Backend:**
  - `backend/controllers/authController.js`
  - `backend/routes/authRoutes.js`
  - `backend/middleware/authenticateToken.js`
  - `backend/middleware/authorizeRole.js`
  - `backend/models/User.js`
  - `backend/scripts/seedAdmin.js`

## 4. Database Operations
- `User.findOne({ email })` and `User.findOne({ mobile })` for duplicate checks.
- `User.create(...)` with `bcrypt.hash(password, 10)` on registration.
- `User.findById(payload.userId).select("-password")` inside `authenticateToken`.
- `user.save()` in `updateProfile`.

## 5. API Endpoints
- `POST /api/auth/register` — Public member signup.
- `POST /api/auth/login` — Authenticate user and issue JWT.
- `GET /api/auth/profile` — Protected route returning `req.user`.
- `PUT /api/auth/profile` — Protected route to update name, mobile, or password.

## 6. Important Functions & Step-by-Step Explanation
1. **`register(req, res)` (`authController.js`):**
   - Validates name, email, 10-digit mobile, password length (`>= 6`), and optional `confirmPassword`.
   - Checks MongoDB for existing email or mobile (`409` if found).
   - Hashes the password with `bcrypt.hash(password, 10)` and creates the user with `role: "member"`.
   - Returns safe user fields via `sanitizeUser()` (never the password hash).
2. **`login(req, res)` (`authController.js`):**
   - Looks up user by lowercase email (`401` if not found).
   - Rejects deactivated accounts (`isActive === false`, `403`).
   - Compares password using `bcrypt.compare(password, user.password)`.
   - Signs a JWT `{ userId, role }` using `process.env.JWT_SECRET` and `JWT_EXPIRES_IN`.
3. **`authenticateToken(req, res, next)` (`middleware/authenticateToken.js`):**
   - Extracts `Bearer <token>` from `req.headers["authorization"]`.
   - Verifies the token with `jwt.verify(...)` callback.
   - Loads the current user from MongoDB, checks `user.isActive`, attaches `req.userId`, `req.role`, and `req.user`, and calls `next()`.
4. **`authorizeRole(requiredRole)` (`middleware/authorizeRole.js`):**
   - Checks `req.role !== requiredRole`; returns `403` if mismatched, otherwise calls `next()`.

## 7. Syllabus Concepts Demonstrated
- Module 1: Express server basics (`server.js`).
- Module 4: `bcrypt.hash()`, `bcrypt.compare()`, `jwt.sign()`, `Authorization: Bearer`.
- Module 5: Custom middleware, `next()`, attaching user info to `req`, protected profile routes.
- Module 10: JWT + role-based authorization (`admin` vs `member`).

## 8. Practical Demonstration Steps
1. Open `/register`, create a new member, and show duplicate email rejection (`409`).
2. Test login with an incorrect password (`401`), then log in with the correct password (`200`).
3. Inspect `/member/profile` (calls `GET /api/auth/profile` with Bearer token).
4. In `app.http`, send a member token to `GET /api/members` and show `403 Access forbidden`.

## 9. Ten Viva Questions & Answers
1. **Why do we hash passwords with `bcrypt`?** Hashing is one-way, so plaintext passwords are never recoverable from the database.
2. **How does `bcrypt.compare()` work without decrypting?** It hashes the submitted plaintext with the salt stored inside the hash and compares the result.
3. **Why is `role` forced to `"member"` during registration?** To prevent users from registering themselves as administrators via modified API payloads.
4. **What does `authenticateToken` attach to `req`?** `req.userId`, `req.role`, and the sanitized `req.user` document.
5. **Why does `authenticateToken` query MongoDB after verifying the JWT?** To ensure deleted or deactivated users (`isActive: false`) cannot continue using old tokens.
6. **What is the difference between HTTP `401` and `403`?** `401` means unauthenticated/invalid token; `403` means authenticated but lacking permission.
7. **What happens if `next()` is omitted in middleware?** The request hangs until it times out because Express never proceeds to the route handler.
8. **How is the initial admin account created?** Via `backend/scripts/seedAdmin.js` reading `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `.env`.
9. **Why is `localStorage` used for the token here, and what is its limitation?** It keeps academic frontend code simple, though production systems often prefer `HttpOnly` cookies to reduce XSS exposure.
10. **What does `sanitizeUser()` prevent?** It guarantees password hashes are never included in JSON responses.
