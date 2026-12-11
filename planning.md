# PLANNING.md: Cafeteria Pre-Order and Queue Management (Demo Web App)

> **Instructions for Codex:** Read this whole file first. Build the app in the 5 phases in Section 11, one phase per task. Keep code compact, do not over-engineer, and do not add libraries that are not listed. After each phase, run the app/tests and give a 5-line summary. If something is unclear, pick the simplest option and add one line to `DECISIONS.md`.

---

## 1. Goal

A **good-looking, working demo** of a university cafeteria pre-order and queue system (East West University, peak lunch hours). The person running the demo must be able to **see every main function working with realistic data**, with **no database download or local DB install**: data lives in an **online database (Supabase, free tier)**.

**Main functions to show:**
1. Student browses menu, picks a pickup slot, places an order, gets a **token**, sees **live status**.
2. Vendor/staff see orders **grouped by slot**, change status, mark items **sold out**, set **slot capacity**.
3. **Assisted desk** (order for a student without a phone) and **walk-up logging**.
4. **Public token display** screen.
5. **Reports:** peak times, queue length, waiting-time comparison.

Out of scope: online payment (pay at pickup), delivery, loyalty, forecasting, other campuses, native apps, email/SMS.

---

## 2. Tech Stack (use exactly this)

| Layer | Choice |
|---|---|
| Frontend | **React 18 + Vite + Tailwind CSS** (single-page app, mobile-first) |
| Routing | `react-router-dom` |
| Database + Auth + Realtime | **Supabase** (hosted Postgres, free tier) via `@supabase/supabase-js` |
| Charts | `recharts` |
| Icons | `lucide-react` |
| Dates | `date-fns` (display in Asia/Dhaka, UTC+6) |
| Seeding | One Node script `scripts/seed.mjs` using the Supabase **service role key** and `@faker-js/faker` |
| Hosting (optional) | Vercel or Netlify (static deploy) |

**No custom backend server.** The frontend talks to Supabase directly. Business rules that must be atomic (slot capacity, token numbers) live in **Postgres functions (RPC)**. Access control is enforced by **Row Level Security (RLS)**.

---

## 3. One-time Setup (the human does this, Codex documents it in README)

1. Create a free project at supabase.com.
2. Copy **Project URL**, **anon key**, and **service_role key**.
3. Create `.env` (copy from `.env.example`):
   ```
   VITE_SUPABASE_URL=...
   VITE_SUPABASE_ANON_KEY=...
   SUPABASE_URL=...                 # same URL, used by seed script
   SUPABASE_SERVICE_ROLE_KEY=...    # seed script only, never used in frontend code
   ```
4. In Supabase **SQL Editor**, paste and run `supabase/schema.sql` (tables, RLS, functions).
5. In Supabase **Authentication > Providers > Email**, turn **off** "Confirm email" (demo only).
6. Run `npm install`, `npm run seed`, `npm run dev`.

Never expose the service role key in frontend code or commit `.env`.

---

## 4. Roles and Demo Logins

| Role | Can do |
|---|---|
| `student` | Browse, order, cancel own order (while `received`), view own orders |
| `staff` | Vendor order board, status updates, sold-out toggle, assisted desk, walk-up log |
| `vendor` | Everything staff can, plus edit menu and slot capacity, own reports |
| `admin` | All vendors' reports, vendor/user overview |

The **Login page must show "Quick demo login" buttons** (Student, Staff, Vendor, Admin) that fill in the demo credentials, so the demo needs no typing. All demo passwords: `Demo@1234`.
Demo accounts: `student01@demo.test` ... `student30@demo.test`, `staff1@demo.test` ... `staff4@demo.test`, `vendor1@demo.test` ... `vendor4@demo.test`, `admin@demo.test`.

Privacy: vendors and staff must **never** see student names or emails, only tokens, items and slots. Public display shows tokens only.

---

## 5. Seed Data (each function gets 20 to 30 records so it looks alive)

`npm run seed` is **idempotent** (clears demo tables, then re-inserts). Dates are relative to "now" so the demo always has data for **today**.

| Function | Records | Details |
|---|---|---|
| Vendors | 4 | Codes A, B, C, D. Names like "Spice Corner", "Campus Grill", "Rice and Curry", "Snack Hub" |
| Menu items (menu + sold-out controls) | 28 (7 per vendor) | Realistic BDT prices 20 to 220. About 4 items start as sold out |
| Student accounts | 30 | Bangladeshi names, `student01` to `student30` |
| Staff and vendor accounts | 8 + 1 admin | 4 staff, 4 vendors, 1 admin |
| **Today's pre-orders** (student ordering, slots, tokens, status) | 30 | Spread across 10-minute slots 12:00 to 15:00 and across vendors. Mixed status: about 8 received, 6 preparing, 6 ready, 8 picked_up, 2 cancelled. Some slots intentionally **full** (capacity 3 on at least 3 slots) to show "Slot full" |
| **Assisted-desk orders** | 20 | Order type `assisted`, optional first-name label, today |
| **Walk-up logs** | 20 | Order type `walkup`, no slot, with `created_at` and `picked_up_at` |
| **Sold-out events** | 25 | Spread over the last 7 days, several per item (for the sold-out report) |
| **Report history** (peak times, queue length, waiting time) | 30 historical orders per day for each of the previous 7 days (about 210) | Peak around 12:30 to 13:30. Waiting time pre-order median about 6 to 8 min, walk-up median about 11 to 15 min, assisted about 9 to 12 min |
| Slot capacity overrides | 20 | A mix of capacities (3, 5, 8, 10) across vendors and slots today |

All order timestamps (`created_at`, `preparing_at`, `ready_at`, `picked_up_at`) must be consistent and in order. Tokens are unique per vendor per day, format `A-001`.

**Demo mode:** a setting `demo_mode = true` (default) lets students book **any slot today** even if its time has passed, so the demo works at any time of day. When false, only slots at least 10 minutes in the future can be booked.

---

## 6. Database Schema (Supabase Postgres) in `supabase/schema.sql`

Create all objects with `create table if not exists`. Money is integer BDT. Timestamps are `timestamptz`.

```sql
profiles(id uuid pk references auth.users on delete cascade, name text not null,
         role text not null check (role in ('student','staff','vendor','admin')),
         vendor_id int references vendors(id))

vendors(id serial pk, name text not null, code text unique not null,
        default_slot_capacity int not null default 10, is_active bool not null default true)

menu_items(id serial pk, vendor_id int not null references vendors(id), name text not null,
           price_bdt int not null check (price_bdt >= 0), category text,
           is_available bool not null default true, is_active bool not null default true)

slot_capacity_overrides(vendor_id int references vendors(id), slot_start timestamptz,
           capacity int not null, primary key (vendor_id, slot_start))

orders(id bigserial pk, vendor_id int not null references vendors(id),
       customer_id uuid references auth.users(id),            -- null for assisted/walkup
       order_type text not null check (order_type in ('preorder','assisted','walkup')),
       token text not null, token_date date not null, slot_start timestamptz,
       status text not null check (status in ('received','preparing','ready','picked_up','cancelled')),
       total_bdt int not null, customer_label text, idempotency_key text unique,
       created_at timestamptz not null default now(),
       preparing_at timestamptz, ready_at timestamptz, picked_up_at timestamptz, cancelled_at timestamptz,
       unique (vendor_id, token_date, token))

order_items(id bigserial pk, order_id bigint references orders(id) on delete cascade,
            menu_item_id int references menu_items(id), name_snapshot text not null,
            price_snapshot_bdt int not null, quantity int not null check (quantity > 0))

sold_out_events(id bigserial pk, menu_item_id int references menu_items(id), vendor_id int, marked_at timestamptz default now())

settings(key text pk, value text not null)   -- slot_minutes=10, service_start=12:00, service_end=15:00, demo_mode=true
```

Helper: `current_role()` and `current_vendor_id()` SQL functions reading from `profiles` for `auth.uid()`.

### RPC functions (security definer, all in schema.sql)

1. **`place_order(p_vendor int, p_slot timestamptz, p_items jsonb, p_key text, p_type text, p_label text)`**, returns the order row.
   - `p_items` is `[{menu_item_id, quantity}]`.
   - Take `pg_advisory_xact_lock(hashtext(p_vendor::text || p_slot::text))` so concurrent orders for one slot are serialised.
   - If `p_key` already exists, return that existing order (idempotent, no duplicate).
   - Reject (raise exception with a clear message) if: any item is sold out, inactive, or belongs to another vendor; the slot is full (count of non-cancelled orders in that vendor/slot is at least capacity, using the override else `default_slot_capacity`); the slot is in the past and `demo_mode` is false.
   - `student` role may only create `preorder` for themselves. `staff` and `vendor` roles may create `assisted` for their own vendor only. Check `current_role()`.
   - Compute the total from DB prices, generate the next token for that vendor and day (`max + 1`, zero-padded to 3 digits, prefixed by vendor code), insert the order and its items, and return the row.
2. **`set_order_status(p_order int, p_status text)`**: staff/vendor of that order's vendor only. Enforce transitions `received → preparing → ready → picked_up`; `cancelled` allowed from `received` (student for own order, or staff) and from `preparing` (staff only). Set the matching timestamp.
3. **`log_walkup(p_vendor int, p_items jsonb)`**: staff/vendor of that vendor. Creates an order with type `walkup`, no slot, status `received`, and a token.
4. **`get_slots(p_vendor int, p_date date)`**: returns every slot of the day with `slot_start, capacity, booked, remaining, is_full, is_past`.
5. **`set_item_availability(p_item int, p_available bool)`**: staff/vendor of that vendor; inserts a `sold_out_events` row when set to false.
6. **`public_display()`**: callable by `anon`. Returns only `vendor_name, token, status` for today's `preparing` and `ready` orders. No other columns.

### Row Level Security (enable RLS on every table)

- `profiles`: user reads own row; admin reads all.
- `vendors`, `menu_items`, `settings`: read for all authenticated users; menu edits only by `vendor` of that vendor.
- `orders` and `order_items`: student `select` only where `customer_id = auth.uid()`; staff/vendor `select` only where `vendor_id = current_vendor_id()`; admin all. **No direct insert/update from the client**, only via the RPCs above.
- `sold_out_events`, `slot_capacity_overrides`: vendor of that vendor (and admin read).
- Anonymous users can only call `public_display()`.

---

## 7. Pages and UI (this is what the demo audience sees, make it look polished)

**Design direction:** clean, modern, friendly. Mobile-first, works well on desktop too.
- Colours: primary deep green `#0F766E` (teal-700), accent amber `#F59E0B`, background `#F8FAFC`, cards white with `rounded-2xl`, soft shadow.
- Status colours **with text and icon, never colour alone**: received (grey), preparing (amber), ready (green), picked up (blue), cancelled (red).
- Big readable token number (for example `A-012`) on the student order card.
- Sticky top bar with the app name, user role chip, and logout. Bottom tab bar for students on mobile.
- Skeleton loaders, friendly empty states, toast messages for success and errors. Buttons at least 44 px high, high contrast, visible focus rings, `aria-live="polite"` on status areas.
- Slot picker as a grid of chips: free (white), few left (amber, shows "2 left"), full (grey, disabled, "Full").
- Keep the bundle small and avoid large images (use emoji or lucide icons for food categories).

| Route | Role | Content |
|---|---|---|
| `/login` | public | Form plus **Quick demo login** buttons, register link (students only) |
| `/` | student | Vendor cards, then menu with sold-out badges, cart drawer, slot grid, order summary, **Place order** |
| `/my-orders` | student | Live cards: token, items, slot, status stepper (received → preparing → ready → picked up), cancel button when allowed |
| `/vendor` | staff, vendor | **Order board grouped by slot**, order cards with one-tap next-status button, new-order highlight, counts per status, search by token |
| `/vendor/menu` | staff, vendor | Item list with **sold-out toggles** (staff), add/edit/price (vendor only) |
| `/vendor/slots` | vendor | Edit default capacity and per-slot capacity, with the slot grid showing booked/capacity |
| `/desk` | staff, vendor | **Assisted order** form (items, slot, optional first name) and **Walk-up log** button; list of today's desk orders |
| `/display` | public (no login) | Full-screen dark board, large tokens in "Preparing" and "Ready" columns per vendor, auto-refresh |
| `/reports` | vendor, admin | Tabs: **Peak times** (bar chart, orders per hour), **Queue length** (line chart over the day), **Waiting time** (grouped bars: median wait pre-order vs assisted vs walk-up), **Sold-out** (table + bar), plus a **CSV export** button on each tab. Date range filter (last 7 days default). Vendor sees own data, admin sees all with a vendor filter |
| `/admin` | admin | Overview cards (orders today, active queue, vendors, users) and vendor list |

**Live updates:** use **Supabase Realtime** subscriptions on `orders` (student's own rows; vendor's rows) and also **poll every 5 seconds** as a fallback, so status changes appear within 10 seconds. `/display` polls `public_display()` every 5 seconds.

**Flaky network handling:** keep the cart in `sessionStorage`; generate one `idempotency_key` (UUID) per order attempt and reuse it on retry; disable the button while the request is pending; show a clear retry message on failure.

---

## 8. Business Rules Summary (enforced in the database, UI only mirrors them)

1. A slot can **never** exceed its capacity, even with simultaneous orders.
2. Retrying the same order (same idempotency key) never creates a duplicate.
3. Sold-out items cannot be ordered, and the UI hides or disables them immediately.
4. One vendor per order.
5. Token numbers are unique per vendor per day.
6. Status transitions only in the allowed order. Cancelling frees slot capacity.
7. Only the minimum data is stored: name and email (student), orders, slot, token.
8. Fairness data: walk-up, assisted and pre-order waiting times are all recorded so the report can compare them.

---

## 9. Reports: how to compute

- **Waiting time** = `ready_at - created_at` for pre-orders; for walk-up and assisted use `ready_at - created_at` too (and show `picked_up_at - created_at` as total time). Use only orders with the needed timestamps.
- **Peak times:** count of orders per hour of day (Asia/Dhaka) over the selected range.
- **Queue length:** for a chosen day, at each 10-minute point, count orders where `created_at <= t` and (`ready_at` is null or `ready_at > t`) and not cancelled.
- **Sold-out report:** count of `sold_out_events` per item over the range.
- Aggregate **in SQL views or RPCs** or client-side with `date-fns`, whichever is simpler. Reports contain no names.

---

## 10. Project Structure

```
cafeteria-preorder/
├── PLANNING.md  DECISIONS.md  README.md  .env.example
├── package.json  vite.config.js  tailwind.config.js
├── supabase/schema.sql
├── scripts/seed.mjs
└── src/
    ├── main.jsx  App.jsx  index.css
    ├── lib/ supabase.js  time.js  csv.js
    ├── context/ AuthContext.jsx
    ├── components/ Layout, StatusBadge, TokenCard, SlotGrid, CartDrawer, Toast, Skeleton, RoleRoute
    ├── pages/ Login, Home, MyOrders, VendorBoard, VendorMenu, VendorSlots, Desk, Display, Reports, Admin
    └── hooks/ useOrders.js, usePolling.js
```

---

## 11. Build Phases (one phase per Codex task, keep each small)

**Phase 1: Setup and database.**
Vite + React + Tailwind project, install the listed libraries, `.env.example`, Supabase client, **complete `supabase/schema.sql`** (tables, RLS, all 6 RPC functions), and `README.md` setup steps.
*Done when:* schema runs in the Supabase SQL editor with no errors.

**Phase 2: Seed data and auth.**
`scripts/seed.mjs` creating all data in Section 5 (including auth users with profiles), `AuthContext`, Login page with Quick demo login buttons, role-based routes, layout and top bar.
*Done when:* `npm run seed` completes and each demo role can log in and lands on its own page.

**Phase 3: Student flow.**
Home (vendors, menu, cart, slot grid, place order through `place_order`) and My Orders (live status, cancel).
*Done when:* a student can order, get a token, and see "Slot full" on full slots and "Sold out" on sold-out items.

**Phase 4: Vendor, staff, desk and display.**
Vendor board grouped by slot, status buttons, menu and sold-out toggles, slot capacity page, assisted desk and walk-up log, public display page.
*Done when:* a staff status change appears on the student's My Orders and on `/display` within 10 seconds.

**Phase 5: Reports, admin and polish.**
Reports with 4 tabs and CSV export, admin overview, loading and empty states, accessibility pass, final README with the demo script.
*Done when:* reports show data from the seeded history and today's orders, and the demo script in Section 12 runs end to end.

**Minimum tests (add if the free plan allows, otherwise test manually and list results in README):** concurrency test calling `place_order` about 10 times at once for a slot with capacity 3 (expect exactly 3 successes), and an idempotency test (same key twice gives one order).

---

## 12. Demo Script (2 to 3 minutes)

1. **Student:** click Quick demo login (Student). Open vendor "Spice Corner", add 2 items, notice a sold-out item is disabled, pick a slot (see an amber "1 left" and a grey "Full" slot), place the order, and show the token.
2. **Staff** (second window): see the order under its slot, tap **Start preparing**, then **Mark ready**.
3. Back to the student: **status updates automatically**.
4. **Vendor:** mark an item sold out, lower a slot capacity to 2, and show the student view reflect it.
5. **Desk:** place an assisted order for a student without a phone, and log a walk-up order.
6. Open **`/display`** on a big screen: tokens only, no names.
7. **Reports:** show peak hours, queue length, and the waiting-time comparison (pre-order is shorter than walk-up), then export CSV.

---

## 13. Rules for Codex (free plan friendly)

- Work on **one phase per task**; do not rewrite finished phases.
- Prefer short, readable code and small components. No unused dependencies, no dead code, no debug `console.log`.
- Never trust the client for price, availability, or capacity; the RPCs decide.
- Use parameterised access only (supabase-js calls and RPCs), never string-built SQL.
- Render user text safely (React escaping; no `dangerouslySetInnerHTML`).
- If a Supabase limit or error blocks something, choose the simplest workaround and record it in `DECISIONS.md`.
