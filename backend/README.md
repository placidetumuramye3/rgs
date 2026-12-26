# School Management API — Node.js, Express, and MongoDB

The API uses MongoDB for authentication, users, school settings, dashboard data, teaching workflows, student results, and mark appeals. The backend connects through Mongoose and uses the native collection API so imported relational records can retain their numeric `id` fields.

## Setup

1. Install MongoDB locally or provision a MongoDB-compatible service.
2. Copy `.env.example` to `.env` and set `MONGODB_URI` plus a private `JWT_SECRET` of at least 32 characters.
3. Install and start the API:

```sh
npm install
npm start
```

The API creates the indexes it needs on startup. Check `GET /api/health` after startup.

## Admin bootstrap

Set `BOOTSTRAP_ADMIN_NAME`, `BOOTSTRAP_ADMIN_EMAIL`, and a password of at least 12 characters in `backend/.env`, then run `npm run create-admin` from the `backend/` directory. This standalone command loads `.env` and reports the target MongoDB database; starting the API server does not create an administrator. The `roles` collection must already contain a `super_admin` role.

By default, an existing account with that email is left unchanged and the command exits with an explanation. To intentionally update that account's name and password and ensure it has the `super_admin` role, run `npm run create-admin -- --sync-existing`.

If you cannot run the command locally, set `BOOTSTRAP_ADMIN_SYNC=true` in the backend service's Render environment and deploy/restart the service. On startup, it creates or updates the account using the configured `BOOTSTRAP_ADMIN_*` values. Remove `BOOTSTRAP_ADMIN_SYNC` (or set it to `false`) immediately after a successful sync; while enabled, every restart reapplies the configured password. Remove the bootstrap values after the one-time setup as well.

## Importing existing MySQL data

The runtime API does not connect to MySQL. For a one-time copy from the prior SQL database, set the optional `DB_*` source variables in `.env` and run `npm run migrate:mysql-to-mongodb`. This command copies records and leaves the source database unchanged. Review the resulting collections and indexes before switching production traffic.

## Environment variables

- `MONGODB_URI`: MongoDB connection string used by the API.
- `JWT_SECRET`: private signing key, at least 32 characters.
- `JWT_EXPIRES_IN`: access-token lifetime, default `8h`.
- `PORT`: HTTP port, default `5000`.
- `CLIENT_ORIGIN`: comma-separated allowed browser origins.
- `BOOTSTRAP_ADMIN_*`: one-time initial administrator settings.
- `DB_*`: optional legacy source credentials used only by the MySQL-to-MongoDB import script.

Keep `.env` private and never expose database credentials or JWT secrets through browser `VITE_` variables.
