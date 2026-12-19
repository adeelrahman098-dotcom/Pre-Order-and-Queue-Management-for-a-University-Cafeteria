# EWU Cafeteria — Pre-Order & Queue Management System

A campus food pre-ordering and live queue management web application for East West University (CSE 495). Students can browse 4 cafeteria counters, reserve 10-minute pickup slots, track real-time preparation progress, and receive notifications when food is ready. Staff, vendors, and admins can manage live order boards, menu availability, assisted/walk-up orders, pickup slot capacities, and daily CSV reports.

## Project structure

```text
├── backend/          # Express API & MySQL database/seed scripts
│   ├── server.js
│   └── scripts/
├── frontend/         # React 19 + Vite UI
│   ├── index.html
│   ├── vite.config.js
│   ├── public/
│   └── src/
├── DOCS/             # Project report & cost analysis files
├── docker-compose.yml
├── .env.example
└── package.json
```

## Run locally (4 steps)

**Requirements:** Node.js **20.6+** and a running **MySQL 8** server (or Docker).

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment variables**

   Copy `.env.example` to `.env` and set your MySQL connection values:

   ```bash
   cp .env.example .env
   ```

   *(Optional)* If you don't have MySQL installed locally, start MySQL 8 with Docker using your `.env` values:

   ```bash
   docker compose up -d
   ```

3. **Seed the database**

   ```bash
   npm run setup
   ```

   This creates the MySQL tables and seeds 20 menu items across 4 counters, 30 student accounts, staff/vendor/admin accounts, 30 pre-orders, 20 assisted orders, and 20 walk-up orders.

4. **Start the API and frontend together**

   ```bash
   npm start
   ```

   Open `http://localhost:5173` (or the port printed by Vite). The public pickup token display is available at `/display`.

## Demo accounts

Use the quick-login chips on the sign-in page. All demo accounts share the password **`Demo@1234`**.

| Role | Email |
|---|---|
| Student | `student01@demo.test` (through `student30@demo.test`) |
| Staff | `staff1@demo.test` (through `staff4@demo.test`) |
| Vendor | `vendor1@demo.test` (through `vendor4@demo.test`) |
| Admin | `admin@demo.test` |

## Troubleshooting

- **MySQL not running (`ECONNREFUSED 127.0.0.1:3306`)**
  Start your local MySQL service (e.g., Windows Services → `MySQL80`, or `brew services start mysql` on macOS), or run `docker compose up -d` and wait a few seconds for the container to become healthy.
- **Wrong password or access denied (`ER_ACCESS_DENIED_ERROR`)**
  Verify `DB_USER` and `DB_PASSWORD` in `.env` match your MySQL server. If using Docker, ensure `.env` was configured before the first `docker compose up -d` (or run `docker compose down -v && docker compose up -d` to reinitialize).
- **Port 3001 already in use (`EADDRINUSE`)**
  Stop any previous API process on port `3001`, or set `API_PORT` in `.env` and update the proxy target in `frontend/vite.config.js` to match.
- **Node version older than 20.6 (`--env-file` error)**
  This project uses Node's built-in `--env-file=.env` flag introduced in Node.js 20.6. Upgrade to Node.js 20.6+ (v22 LTS or v24 recommended).

## Security note

- Keep `.env` out of version control (it is listed in `.gitignore`).
- **Rotate any exposed keys or passwords** immediately if `.env` or credentials were ever committed or shared.
- The API binds to `127.0.0.1` by default and restricts CORS to local Vite dev origins.
