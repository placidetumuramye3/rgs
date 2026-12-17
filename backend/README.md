# School Management API — Node.js + Express + MySQL

This is the first backend foundation for the existing React/TanStack frontend. It adds a MySQL connection pool, API health check, JWT authentication, role lookup, login rate limiting, and a one-time super-admin bootstrap script.

## Requirements

- Node.js 20 or newer (LTS recommended)
- MySQL 8.0 or newer

## 1. Create the database

From the project root, import the schema:

```bash
mysql -u root -p < database/mysql-schema.sql
```

Alternatively, import `database/mysql-schema.sql` in MySQL Workbench. The schema creates the `school_management` database and its tables, including the initial roles.

## 2. Create a dedicated MySQL application user

Log in to MySQL as an administrator and run (replace the password):

```sql
CREATE USER 'school_app'@'localhost' IDENTIFIED BY 'REPLACE_WITH_A_LONG_UNIQUE_PASSWORD';
GRANT SELECT, INSERT, UPDATE, DELETE ON school_management.* TO 'school_app'@'localhost';
FLUSH PRIVILEGES;
```

Do not use the MySQL root account from the application.

## 3. Configure the backend

Open a terminal in the `backend` folder:

```bash
cd backend
npm install
```

Copy `.env.example` to `.env` and edit the values:

Windows Command Prompt:

```bat
copy .env.example .env
```

PowerShell:

```powershell
Copy-Item .env.example .env
```

Set your MySQL user/password, database name, frontend origin, and a random JWT secret of at least 32 characters. Keep `.env` private and never put database credentials or JWT secrets in `VITE_` variables.

## 4. Create the first administrator (one time)

Set `BOOTSTRAP_ADMIN_NAME`, `BOOTSTRAP_ADMIN_EMAIL`, and a strong `BOOTSTRAP_ADMIN_PASSWORD` in `backend/.env`, then run:

```bash
npm run create-admin
```

The script creates a `super_admin` account and hashes its password with bcrypt. It refuses to overwrite an existing account. After success, remove the three `BOOTSTRAP_ADMIN_*` variables from `.env`.

## 5. Start the API

```bash
npm run dev
```

Expected log:

```text
✅ MySQL connection established.
🚀 School API running at http://localhost:5000
```

Test `http://localhost:5000/api/health` in a browser or Postman.

## Authentication endpoints

### POST `/api/auth/login`

Request JSON:

```json
{
  "email": "admin@example.com",
  "password": "your-admin-password"
}
```

Success returns `{ token, user }`. Store the token in memory where practical; do not put it in a URL or log it. For production browser deployments, prefer secure, HttpOnly, SameSite cookies with CSRF protection instead of localStorage. This starter currently uses bearer JWTs so the API can be tested independently.

### GET `/api/auth/me`

Header: `Authorization: Bearer YOUR_TOKEN`

Returns the current user and their roles.

### POST `/api/auth/logout`

Header: `Authorization: Bearer YOUR_TOKEN`

Records a logout audit event. Because access tokens are stateless, the client must discard the token; this endpoint does not revoke a copied token before expiry. A production deployment should add refresh-token rotation and revocation.

## Important current limitation

The existing frontend still imports Supabase authentication in `src/routes/auth.tsx`, `src/hooks/use-session.ts`, and other files. This backend does not silently switch those pages over. The next step is to replace those Supabase calls with this API and adapt the frontend session state. Google OAuth and password-reset email flows are not implemented in this first backend stage.
"# rgs-1" 
