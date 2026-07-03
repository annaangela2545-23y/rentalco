# RentalCo – PHP Backend on XAMPP (Complete Setup Guide)

This replaces the Supabase Edge Function with a plain PHP REST API running on
your local XAMPP stack, talking to the MySQL database you already created.

---

## What you're getting

```
htdocs/rentalco/
├── index.php          ← front controller / router
├── db.php             ← MySQL connection (PDO)
├── helpers.php        ← CORS, JSON helpers, auth, field mapping
├── .htaccess           ← Apache rewrite rules
└── routes/
    ├── auth.php        ← login, signup, logout, demo-login, me
    ├── vehicles.php    ← vehicle CRUD
    ├── bookings.php    ← booking CRUD + addon join
    └── addons.php      ← addon list/update
```

Plus `rentalco_schema.sql` (run this first) and `api.ts` (frontend glue).

---

## Step 1 — Place the files

Copy the entire folder structure above into your XAMPP `htdocs` directory:

```
C:\xampp\htdocs\rentalco\          (Windows)
/Applications/XAMPP/htdocs/rentalco/   (macOS)
/opt/lampp/htdocs/rentalco/        (Linux)
```

Your final layout should look exactly like the tree shown above — `index.php`,
`db.php`, and `helpers.php` sit directly inside `rentalco/`, with a `routes/`
subfolder holding the four route files.

---

## Step 2 — Import the database

1. Start **Apache** and **MySQL** in the XAMPP control panel.
2. Open `http://localhost/phpmyadmin`.
3. Click **Import** → **Choose File** → select `rentalco_schema.sql` → **Go**.

This creates the `rentalco` database with all 5 tables (`users`, `vehicles`,
`addons`, `bookings`, `booking_addons`), validation triggers, and seed data.

> The two demo user rows in the SQL file use placeholder bcrypt hashes that
> won't actually verify. Don't worry about this — the `/auth/demo-login`
> endpoint creates working demo accounts automatically the first time someone
> clicks "Customer Demo" or "Admin Demo" in the app. You can ignore or delete
> those two seed rows.

---

## Step 3 — Check `db.php` matches your XAMPP setup

Default XAMPP MySQL has **no root password**, so the defaults in `db.php`
should work immediately:

```php
define('DB_HOST', 'localhost');
define('DB_PORT', 3306);
define('DB_NAME', 'rentalco');
define('DB_USER', 'root');
define('DB_PASS', '');
```

If you've set a MySQL root password, update `DB_PASS` accordingly.

---

## Step 4 — Test the API directly

With Apache running, open in your browser:

```
http://localhost/rentalco/health
```

Expected response:

```json
{"status":"ok","ts":"2026-06-18T10:00:00+00:00"}
```

If you get a 404 or blank page instead, see **Troubleshooting** below —
it's almost always the `.htaccess` rewrite module not being enabled.

Try a couple more:

```
http://localhost/rentalco/vehicles
http://localhost/rentalco/addons
```

Both should return JSON arrays with the 9 seeded vehicles / 4 addons.

---

## Step 5 — Point the frontend at PHP instead of Supabase

Your frontend currently builds the API URL from Supabase project info. Swap
in the `api.ts` file provided, then update your `.env.local`:

```bash
# .env.local
NEXT_PUBLIC_API_URL=http://localhost/rentalco
```

Then in `App.tsx` and `AuthScreen.tsx`, replace these lines:

```ts
// OLD — remove these
const API = `https://${projectId}.supabase.co/functions/v1/server/make-server-ec8c9f11`;
const HEADERS = { 'Content-Type': 'application/json', Authorization: `Bearer ${publicAnonKey}` };
```

with:

```ts
// NEW
import { API_URL as API, API_HEADERS as HEADERS } from '../../utils/api';
```

### Replacing Supabase Auth calls

Your current code calls `supabase.auth.signInWithPassword()`,
`supabase.auth.signUp()`, and `supabase.auth.signOut()`. Since you're now
using PHP sessions instead of Supabase Auth, swap these for the helpers in
`api.ts`:

| Old (Supabase) | New (PHP) |
|---|---|
| `supabase.auth.signInWithPassword({ email, password })` | `phpLogin(email, password)` |
| `supabase.auth.signUp({ email, password, options: { data: { role } } })` | `phpSignup(email, password, role, adminCode)` |
| `supabase.auth.signOut()` | `phpLogout()` |
| `supabase.auth.getSession()` | `phpMe()` (wrap in try/catch — throws on 401) |

`phpSignup` returns the user immediately (no separate email-verification
step), since the PHP backend doesn't send confirmation emails out of the box.
You can simplify `AuthScreen.tsx`'s `mode === 'verify'` step away, or leave it
unused.

`phpDemoLogin(role)` replaces the three-step Supabase fallback chain in
`handleDemoLogin` — it's now a single call that creates-or-fetches the demo
account and starts a session.

---

## How auth works now (sessions, not JWTs)

The PHP backend uses **PHP sessions** with an HTTP-only cookie, not bearer
tokens. This is why every `fetch` call in `api.ts` includes:

```ts
credentials: 'include'
```

This tells the browser to send the session cookie on every request. Without
it, the backend will treat every request as logged-out.

### CORS note for cookies

Browsers only send cookies cross-origin if the server's CORS response is
specific (not `*`) and includes credentials support. `helpers.php` already
handles this — it echoes back your exact origin (`localhost:3000`) instead of
a wildcard when the request comes from an allowed origin. If you deploy the
frontend to a different host/port later, add it to the `$allowed` array in
`helpers.php`'s `cors()` function.

---

## API Reference

Base URL: `http://localhost/rentalco`

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/health` | none | Liveness check |
| `POST` | `/auth/login` | none | `{ email, password }` → sets session cookie |
| `POST` | `/auth/signup` | none | `{ email, password, role, adminCode? }` |
| `POST` | `/auth/demo-login` | none | `{ role }` → provisions + logs in demo account |
| `POST` | `/auth/logout` | session | Destroys session |
| `GET` | `/auth/me` | session | Current user `{ id, email, role }` |
| `GET` | `/vehicles` | none | List all vehicles |
| `POST` | `/vehicles` | admin | Create a vehicle |
| `GET` | `/vehicles/:id` | none | Single vehicle |
| `PUT` | `/vehicles/:id` | admin | Update (partial fields allowed) |
| `DELETE` | `/vehicles/:id` | admin | Delete (blocked if active bookings exist) |
| `GET` | `/bookings` | session | Admin sees all; customer sees own |
| `POST` | `/bookings` | session | Create booking + its addons |
| `PUT` | `/bookings/:id` | session | Update (own booking, or any if admin) |
| `GET` | `/addons` | none | List all addons |
| `PUT` | `/addons/:id` | admin | Update stock/pricing |

---

## Troubleshooting

**`/health` returns a 404**

Apache's `mod_rewrite` isn't enabled, or `.htaccess` isn't being read.

1. Open `C:\xampp\apache\conf\httpd.conf`
2. Find the line `#LoadModule rewrite_module modules/mod_rewrite.so`
3. Remove the `#` to uncomment it
4. Find the `<Directory "C:/xampp/htdocs">` block and make sure it has:
   ```apache
   AllowOverride All
   ```
5. Restart Apache from the XAMPP control panel

**"Database connection failed"**

- Confirm MySQL is running (green in XAMPP control panel)
- Confirm the `rentalco` database exists in phpMyAdmin
- Double check `DB_PASS` in `db.php` matches your MySQL root password

**CORS errors in the browser console**

- Confirm `http://localhost:3000` (your Next.js dev server) is in the
  `$allowed` array inside `helpers.php`
- Confirm your frontend `fetch` calls include `credentials: 'include'`
- Hard refresh — stale preflight responses can get cached

**Login succeeds but `/bookings` returns 401 right after**

The session cookie isn't being sent. Check that:
- `credentials: 'include'` is set on **every** `apiFetch` call, not just login
- You're not mixing `http://localhost:3000` and `http://127.0.0.1:3000` — pick
  one and use it consistently, since cookies are host-specific

**Demo login button doesn't create an account**

Check the PHP error log (XAMPP control panel → Apache → Logs → error log).
A common cause is the `users` table not existing yet — re-run
`rentalco_schema.sql`.

**"Cannot delete: vehicle has active or upcoming bookings"**

This is intentional — `vehicles.php` blocks deletion to avoid leaving
bookings pointing at a vehicle that no longer exists. Cancel or complete the
booking first.

---

## Production notes

This setup is intended for **local development**. Before deploying anywhere
public:

- [ ] Set `'secure' => true` in `helpers.php`'s `start_session()` (requires HTTPS)
- [ ] Replace the wildcard CORS fallback with a strict origin allowlist
- [ ] Move `DB_PASS` and `ADMIN_CODE` out of source code into environment
      variables (e.g. via `getenv()` and an `.env` loader, or Apache
      `SetEnv` directives)
- [ ] Add rate limiting to `/auth/login` and `/auth/signup` to prevent brute force
- [ ] Use a real mail step for signup confirmation if you need it
- [ ] Consider moving from PHP sessions to a stateless token (JWT) if you
      plan to scale beyond a single server, since file-based PHP sessions
      don't share across multiple app servers without extra configuration

---

*This guide assumes the MySQL schema from `rentalco_schema.sql` is already
imported. If you haven't done that yet, do Step 2 before testing any endpoint.*
