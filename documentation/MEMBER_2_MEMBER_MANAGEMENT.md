# Member 2 — Gym Member Management

## 1. Module Objective
Allow administrators to create, search, filter, sort, paginate, view, edit, deactivate, and reactivate gym members stored in MongoDB using Mongoose and MVC architecture.

## 2. Functionalities
- Admin member creation reusing password hashing and email/mobile validation.
- Paginated member directory with search (name, mobile, email), account status filter (`active`/`inactive`), and sorting (`name`, `createdAt`).
- Individual Member Details view showing profile, current membership, attendance, and payment details.
- Logical deletion (`isActive: false`) and reactivation (`isActive: true`).
- Native `MongoClient` connection demonstration script (`testMongoConnection.js`).

## 3. Source Files
- **Frontend:**
  - `frontend/src/pages/admin/Members.jsx`
  - `frontend/src/pages/admin/MemberDetails.jsx`
  - `frontend/src/components/SearchBar.jsx`
  - `frontend/src/components/Pagination.jsx`
- **Backend:**
  - `backend/controllers/memberController.js`
  - `backend/routes/memberRoutes.js`
  - `backend/config/mongodb.js`
  - `backend/models/User.js`
  - `backend/scripts/testMongoConnection.js`
  - `backend/utils/validators.js`

## 4. Database Operations
- `User.create()` to insert new member accounts.
- `User.find(filter).select("-password").sort().skip().limit()` and `User.countDocuments(filter)` for paginated search.
- `User.findOne()` for ID lookup and duplicate checking.
- `User.findByIdAndUpdate()` for updates and logical deactivation.
- Native `MongoClient` (`client.connect()`, `db.listCollections()`, `collection.find()`, `client.close()`) in `testMongoConnection.js`.

## 5. API Endpoints
- `POST /api/members` — Admin creates a member.
- `GET /api/members` — Admin lists members (`search`, `status`, `sortBy`, `order`, `page`, `limit`).
- `GET /api/members/:id` — Admin gets a single member.
- `PUT /api/members/:id` — Admin edits member details or reactivates account.
- `DELETE /api/members/:id` — Admin deactivates member (`isActive: false`).

## 6. Important Functions & Step-by-Step Explanation
1. **`createMember(req, res)`:** Validates fields, checks email/mobile uniqueness, hashes password with `bcrypt`, and saves with `role: "member"`.
2. **`getMembers(req, res)`:** Escapes `search` with `escapeRegex()`, builds a Mongoose filter (`role: "member"`, optional `isActive` and `$or` regex), whitelists `sortBy` (`name`, `createdAt`), and runs `.skip(offset).limit(limit)` plus `countDocuments(filter)`.
3. **`getMemberById(req, res)`:** Validates MongoDB ObjectId via `isValidObjectId()`, fetches member excluding password.
4. **`updateMember(req, res)`:** Validates changed fields, checks email/mobile collisions excluding `:id`, updates via `findByIdAndUpdate`.
5. **`deactivateMember(req, res)`:** Sets `isActive: false` instead of deleting the document.
6. **`testMongoConnection()` (`scripts/testMongoConnection.js`):** Connects via `MongoClient`, prints DB name, collections, and sample users, then closes in `finally`.

## 7. Syllabus Concepts Demonstrated
- Module 3: RESTful CRUD, query parameters, sorting, pagination.
- Module 7: MongoDB Atlas, `dotenv`, native `MongoClient` connect/read/close.
- Module 8: Mongoose Schema, Model, Controller, Express Router, MVC.
- Module 9: `create()`, `find()`, `findByIdAndUpdate()`, `countDocuments()`, regex search, `skip()`, `limit()`.

## 8. Practical Demonstration Steps
1. Run `npm run test:mongo` in `backend/` to show native `MongoClient` output.
2. Open `/admin/members`, click **Add Member**, and create a new member.
3. Search by name/mobile, change status filter (`Active`/`Inactive`), and toggle sorting.
4. Open a member's details page, edit their name, then deactivate and reactivate their account.

## 9. Ten Viva Questions & Answers
1. **Why do we share the `User` model for admins and members?** Both share `name`, `email`, `mobile`, and `password`; `role` cleanly distinguishes them without duplicate collections.
2. **What is the difference between `MongoClient` and `Mongoose`?** `MongoClient` is the raw MongoDB driver; Mongoose adds schemas, validation, and model methods on top.
3. **Why do we escape search input with `escapeRegex()`?** Special characters like `*` or `[` in user queries can throw regex syntax errors or cause unintended matching.
4. **How does pagination work in `getMembers()`?** `offset = (page - 1) * limit` is passed to `.skip(offset).limit(limit)`, and `countDocuments()` provides the total for `totalPages`.
5. **Why does `DELETE /api/members/:id` set `isActive: false` instead of `findByIdAndDelete`?** Removing the user document would break historical attendance, membership, and payment references.
6. **Why validate `id` with `mongoose.Types.ObjectId.isValid()`?** So malformed IDs return `400 Bad Request` instead of triggering an unhandled Mongoose `CastError`.
7. **Why whitelist `sortBy` fields?** To prevent clients from sorting on arbitrary internal fields.
8. **What does `{ new: true }` do in `findByIdAndUpdate()`?** It returns the updated document rather than the original document before modification.
9. **Where are DB credentials stored?** In `backend/.env` loaded by `dotenv`, never hardcoded in source files.
10. **How does `MemberDetails.jsx` show full member history?** It loads the member profile along with their memberships, attendance, and payments from the corresponding module APIs.
