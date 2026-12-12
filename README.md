# EWU Cafeteria — Pre-Order & Queue Management (Prototype)

> **Course:** CSE 495 — IT Project Management and Entrepreneurship  
> **Status:** Functional Web App Prototype

A university cafeteria pre-order and queue management web application prototype designed for peak lunch-hour congestion at **East West University (EWU)**. Students can browse vendor menus, reserve 10-minute pickup slots, track live order progress, and receive ready-for-pickup notifications, while cafeteria staff, vendors, and admins manage queues, slot capacities, walk-up/assisted orders, and daily reports.

---

## Key Features

- **Student Pre-Ordering:** Browse 20 photo-backed dishes across 4 campus vendors (*Spice Corner*, *Campus Grill*, *Rice & Curry*, and *Snack Hub*), add multiple items to cart, view real-time slot capacity and queue estimates (`12:00`–`14:50`), place orders, and cancel orders before preparation starts.
- **Live Status & Notifications:** Student order status refreshes every 5 seconds. In-app alerts and optional browser notifications (**Enable alerts**) trigger when preparation starts, shortly before the estimated ready time, and when the order is ready for pickup.
- **Staff & Vendor Order Board:** View active orders grouped by pickup slot, advance order stages (`Order received` → `Preparing` → `Ready for pickup` → `Picked up`), and toggle menu item availability (`Available` / `Sold out`).
- **Assisted Desk & Walk-Up Logging:** Staff can place assisted pre-orders on behalf of students without phones and log walk-up counter orders directly into the queue.
- **Capacity Management & Reports:** Vendors and admins can adjust per-slot order capacity and view/export daily order reports (including seeded and live orders) as CSV.
- **Public Pickup Display (`/display`):** A privacy-safe counter screen showing only vendor names, order tokens, and preparation/ready status.

---

## Tech Stack

- **Frontend:** React, Vite, CSS (`frontend/src/main.jsx`, `frontend/src/mysql-live.jsx`, `frontend/src/style.css`)
- **Backend:** Node.js, Express (`backend/server.js`)
- **Database:** MySQL (`mysql2/promise`)
- **Authentication:** `bcryptjs` password hashing with server-issued in-memory bearer session tokens and role-based access control

---

## Run Locally

### Requirements
- **Node.js** 20.6 or newer (uses `--env-file=.env`)
- A running **MySQL** server

### Setup Steps

1. **Install dependencies:**

   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env` and set your MySQL connection values (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`). Do not commit `.env`.

3. **Create the demo database and seed sample data:**

   ```bash
   npm run seed
   ```

   This creates the required tables and seeds 20 illustrated menu items, 30 student accounts, staff/vendor/admin demo accounts, 30 student pre-orders, 20 assisted orders, and 20 walk-up orders. Re-running `npm run seed` replaces the existing demo users, menu items, and orders in the configured database.

4. **Start the API server and frontend in separate terminals:**

   ```bash
   npm run api
   npm run dev
   ```

5. **Open the app:**
   Visit the Vite URL (typically `http://localhost:5173`). The public pickup display is available at `/display` (`http://localhost:5173/display`).

---

## Demo Sign-In

Use the quick-login buttons on the sign-in page. All seeded demo accounts use the password **`Demo@1234`**.

| Role | Email |
|---|---|
| Student | `student01@demo.test` |
| Staff | `staff1@demo.test` |
| Vendor | `vendor1@demo.test` |
| Admin | `admin@demo.test` |

Seeded accounts `student01@demo.test`–`student30@demo.test`, `staff1@demo.test`–`staff4@demo.test`, and `vendor1@demo.test`–`vendor4@demo.test` can also sign in.

---

## Project Structure

```text
├── backend/
│   ├── server.js            # Express API server, MySQL schema setup, auth & order endpoints
│   ├── scripts/seed.mjs     # Demo seeder helper
│   └── supabase/schema.sql  # Reference SQL schema
├── frontend/
│   ├── index.html           # Frontend HTML entry
│   ├── vite.config.js       # Vite config with /api proxy to port 3001
│   └── src/
│       ├── main.jsx         # App entry point
│       ├── mysql-live.jsx   # Main React UI (Student, Staff, Vendor, Admin, Public Display)
│       └── style.css        # Application styles
├── .env.example             # Sample MySQL environment configuration
└── package.json             # Scripts and dependencies
```

---

## Prototype Security Note

Passwords are hashed in MySQL with `bcryptjs`, and API routes require a server-issued session token with role checks. Because this is a course prototype/demonstration setup, sessions are stored in server memory and reset when the API restarts. Production deployment would require HTTPS, persistent session storage, account provisioning, and hardened server configuration.
