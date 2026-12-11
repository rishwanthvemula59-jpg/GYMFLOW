# GymFlow — System Architecture

## 1. Client–Server Architecture

GymFlow follows a straightforward client–server MVC architecture with one React single-page frontend and one Express.js backend.

```text
                    USERS
                      |
          +-----------+-----------+
          |                       |
        Admin                   Member
          |                       |
          +-----------+-----------+
                      |
              React Frontend (Vite)
                      |
             HTTP / JSON (REST API)
         Vite /api proxy -> :3000
                      |
              Express.js Server
                      |
         +------------+------------+
         |                         |
   express.json()           activityLogger
         |                 (fs.appendFile)
         +------------+------------+
                      |
        authenticateToken / authorizeRole
                      |
              Routes & Controllers
                      |
    +-----------------+-----------------+
    |                 |                 |
 MongoDB           SQLite          File System
(Mongoose)     (sqlite/sqlite3)     (fs + path)
```

## 2. Frontend Layer (React + Vite)

- Built with React functional components, `useState`, `useEffect`, and `react-router-dom`.
- Uses the browser's built-in `fetch()` API via `frontend/src/services/api.js`.
- Vite dev server (`frontend/vite.config.js`) proxies all `/api/*` requests to `http://localhost:3000`.
- `ProtectedRoute.jsx` checks `localStorage` for a JWT token and user role for client-side navigation. Backend middleware independently enforces security on every protected route.

## 3. Backend Layer (Node.js + Express.js)

- **Entry point (`backend/server.js`)**:
  1. Loads environment variables with `dotenv`.
  2. Reads startup configuration synchronously with `loadStartupConfig()` (`fs.readFileSync` / `fs.writeFileSync`).
  3. Registers `express.json()` and `activityLogger`.
  4. Mounts `/api/*` route modules before the static React production fallback.
  5. Connects SQLite (`initSqlite()`) and MongoDB (`connectMongoDB()`) before calling `app.listen()`.
- **Middleware (`backend/middleware/`)**:
  - `logger.js`: Logs `[YYYY-MM-DD HH:mm:ss] METHOD PATH STATUS` to `backend/logs/activity.log` using `fs.promises.mkdir()` and `fs.promises.appendFile()`.
  - `authenticateToken.js`: Extracts `Authorization: Bearer <token>`, verifies JWT signature and expiry, loads user from MongoDB (excluding `password`), rejects inactive users, attaches `req.user`, and calls `next()`.
  - `authorizeRole.js`: Verifies `req.user.role` against allowed roles (`admin`, `member`).
- **MVC Separation**:
  - **Models (`backend/models/`)**: Mongoose schemas (`User`, `Membership`, `Attendance`, `Payment`) and SQLite table (`plans` in `backend/database/gym.db`).
  - **Controllers (`backend/controllers/`)**: Business logic, validation, pagination, date/streak helpers, and file operations.
  - **Routes (`backend/routes/`)**: Clean Express Router definitions mapping endpoints to middleware and controllers.

## 4. Storage Responsibilities

| Storage Engine | Stored Data | Reason Included |
|---|---|---|
| **MongoDB (Mongoose)** | Users, Memberships, Attendance, Payments | Demonstrates document modeling, schema validation, ObjectId references, regex search, and `skip()`/`limit()` pagination. |
| **SQLite (`gym.db`)** | Membership Plans (`plans` table) | Demonstrates relational table creation, parameterized SQL queries, `db.all()`, `db.get()`, `db.run()`, and `LIMIT`/`OFFSET`. |
| **Node.js File System** | `.txt`/`.csv` reports (`reports/`), `activity.log` (`logs/`), `gym-config.json` (`config/`) | Demonstrates sync and async `fs` APIs (`mkdir`, `writeFile`, `readFile`, `appendFile`, `readdir`, `stat`, `access`, `rename`, `rm`, `readFileSync`, `writeFileSync`). |

## 5. End-to-End Request Flow

1. User submits a form in React (e.g., Login, Assign Plan, Mark Attendance, Confirm Payment).
2. React sends `fetch("/api/...", { headers: { Authorization: "Bearer <token>" } })`.
3. Express parses JSON (`express.json()`), logs request completion (`activityLogger`), verifies token (`authenticateToken`), and checks role (`authorizeRole`).
4. Controller executes validation and reads/writes MongoDB, SQLite, or the File System.
5. Express returns a standardized JSON response (`{ success: true/false, message, data }`) or file download (`response.download()`).
6. React updates component state and refreshes displayed data.
