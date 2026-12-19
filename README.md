# EWU Cafeteria

A campus food ordering and live queue management web app for East West University, built with React 19, Vite, Express, and MySQL.

## Quick start (4 steps)

Requirements: **Node.js 20.6+** and a running **MySQL 8** server (or Docker).

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment variables**

   Copy `.env.example` to `.env` and set your MySQL password:

   ```bash
   cp .env.example .env
   ```

   Optional — if you don't have MySQL installed locally, start MySQL 8 with Docker using the same `.env` values:

   ```bash
   docker compose up -d
   ```

3. **Seed the database**

   ```bash
   npm run setup
   ```

   This creates the schema and seeds 20 menu items, 30 student accounts, staff/vendor/admin demo accounts, 30 pre-orders, 20 assisted orders, and 20 walk-up orders.

4. **Start the API and frontend together**

   ```bash
   npm start
   ```

   Open `http://localhost:5173`. The public pickup display is available at `http://localhost:5173/display`.

## Demo accounts

Use the quick-login buttons on the sign-in page. All demo accounts use the password **`Demo@1234`**.

| Role | Email |
|---|---|
| Student | `student01@demo.test` |
| Staff | `staff1@demo.test` |
| Vendor | `vendor1@demo.test` |
| Admin | `admin@demo.test` |

Additional accounts: `student01@demo.test`–`student30@demo.test`, `staff1@demo.test`–`staff4@demo.test`, and `vendor1@demo.test`–`vendor4@demo.test`.

## Troubleshooting

- **MySQL not running (`ECONNREFUSED 127.0.0.1:3306`)**
  Start your local MySQL service (e.g., Windows Services → `MySQL80`, or `brew services start mysql` on macOS), or run `docker compose up -d` and wait a few seconds for the container to become healthy.
- **Wrong password or access denied (`ER_ACCESS_DENIED_ERROR`)**
  Verify `DB_USER` and `DB_PASSWORD` in `.env` match your MySQL instance. If using Docker, ensure `.env` was set before the first `docker compose up -d` (or run `docker compose down -v && docker compose up -d` to reinitialize).
- **Port 3001 already in use (`EADDRINUSE`)**
  Stop any previous API process running on port `3001`, or set `API_PORT` in `.env` and update the proxy target in `vite.config.js` to match.
- **Node version older than 20.6 (`node: --env-file is not allowed` / unknown flag)**
  This project uses Node's built-in `--env-file=.env` flag introduced in Node.js 20.6. Upgrade Node.js to v20.6+ (v22 LTS or v24 recommended).

## Security note

- Keep `.env` out of version control (it is listed in `.gitignore`).
- **Rotate any exposed keys or passwords** immediately if `.env` or any credentials were ever committed, shared, or pasted into logs.
- The API binds to `127.0.0.1` by default and restricts CORS to the local Vite dev origin (`http://localhost:5173`).
- Demo sessions are stored in server memory and reset when the API restarts. Production deployments require HTTPS, persistent session storage, and hardened account provisioning.
