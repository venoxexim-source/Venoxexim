# VENOX EXIM — MySQL Database & Hostinger Integration Guide

Domain: `https://venoxexim.com`  
Stack: Node.js + Express + `mysql2/promise` + `express-mysql-session` + EJS  
Database Management: Hostinger hPanel -> phpMyAdmin

---

## 1. Database Architecture & Relational Schema

All website product categories, products, buyer inquiries, admin users, sessions, and site settings are stored in **MySQL** using `InnoDB` tables with `utf8mb4_unicode_ci` encoding (`database.sql`):

| Table | Key Columns | Relationships & Constraints |
| --- | --- | --- |
| `categories` | `id`, `name`, `slug`, `description`, `image_path`, `display_order`, `is_active`, `created_at`, `updated_at` | `PRIMARY KEY (id)`, `UNIQUE KEY (slug)`, `INDEX (is_active, display_order)` |
| `products` | `id`, `category_id`, `name`, `slug`, `image_path`, `alt_text`, `display_order`, `is_active`, `created_at`, `updated_at` | `FOREIGN KEY (category_id) REFERENCES categories(id) ON UPDATE CASCADE ON DELETE RESTRICT`, `UNIQUE KEY (slug)` |
| `inquiries` | `id`, `inquiry_ref`, `category_id`, `product_id`, `full_name`, `phone_whatsapp`, `email`, `country`, `quantity`, `delivery_port`, `message`, `status`, `created_at` | `FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL`, `FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL` |
| `admin_users` | `id`, `name`, `email`, `password_hash`, `role`, `is_active`, `last_login_at`, `created_at`, `updated_at` | `UNIQUE KEY (email)`, bcryptjs hashed `password_hash` |
| `site_settings` | `id`, `setting_key`, `config_json`, `updated_at` | `UNIQUE KEY (setting_key)` |

> **Session Table:** `express-mysql-session` automatically creates the `sessions` table in your MySQL database on startup.

---

## 2. Step-by-Step Hostinger Database Setup & phpMyAdmin Import

### Step A — Create the MySQL Database in Hostinger hPanel
1. Log in to **Hostinger hPanel** -> open your hosting plan for `venoxexim.com`.
2. Navigate to **Databases -> Management**.
3. Under **Create a New MySQL Database And Database User**:
   - **MySQL Database Name:** e.g. `u123456789_venoxexim`
   - **MySQL Username:** e.g. `u123456789_venoxadmin`
   - **Password:** Generate a strong password and save it safely.
4. Click **Create**. Note the **MySQL Host** shown by Hostinger (typically `localhost` when Node.js runs on the same Hostinger server, or your Hostinger MySQL hostname such as `srvXXX.hstgr.io` / `sqlXXX.hostinger.com`).

### Step B — Import Tables & Initial 16 Categories via phpMyAdmin
1. In Hostinger hPanel under **Databases -> Management**, click **Enter phpMyAdmin** next to your newly created database.
2. In the left sidebar of phpMyAdmin, click your **database name** (for example `u123456789_venoxexim`).
3. Click the **Import** tab at the top.
4. Click **Choose File**, select **`database.sql`** from the project root, leave format as `SQL`, and click **Import** (or **Go**).
   - Verify that 5 tables appear: `categories`, `products`, `inquiries`, `admin_users`, `site_settings`.
5. Click the **Import** tab again.
6. Select **`seed.sql`** from the project root and click **Import**.
   - Click `categories` -> **Browse** to confirm all **16 categories** (`Spices` through `Processed Agricultural Products`, ordered `1` to `16`) exist with relative WebP image paths (`/images/categories/*.webp`).

---

## 3. Environment Configuration on Hostinger

Copy `.env.example` to `.env` (or add these values in Hostinger hPanel **Node.js -> Environment Variables**):

```env
NODE_ENV=production
PORT=3000

DB_HOST=localhost
DB_PORT=3306
DB_NAME=u123456789_venoxexim
DB_USER=u123456789_venoxadmin
DB_PASSWORD=YOUR_HOSTINGER_DB_PASSWORD
DB_CONNECTION_LIMIT=10

SESSION_SECRET=REPLACE_WITH_64_HEX_RANDOM_SECRET
ADMIN_DEFAULT_EMAIL=admin@venoxexim.com
ADMIN_DEFAULT_PASSWORD=REPLACE_WITH_STRONG_ADMIN_PASSWORD

SMTP_HOST=smtp.hostinger.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=info@venoxexim.com
SMTP_PASS=YOUR_MAILBOX_PASSWORD
INQUIRY_RECEIVER=info@venoxexim.com
BASE_URL=https://venoxexim.com
SHOW_LEGACY_EMBLEM=true
```

### Creating Your Initial Admin Login User
After configuring `.env` on Hostinger, run once via SSH or Hostinger terminal:

```bash
npm ci --omit=dev
npm run seed
```

`npm run seed` safely verifies the schema, ensures the 16 categories and default site settings exist, and hashes `ADMIN_DEFAULT_PASSWORD` using `bcryptjs` into `admin_users` without creating any fake product records.

---

## 4. Persistent Image Storage Rules (Hostinger)

- Category images reside in `public/images/categories/<slug>.webp`.
- Product images reside in `public/images/products/*.webp` or `public/uploads/*` (when uploaded from the Admin Panel).
- MySQL stores **only relative URL paths** (e.g., `/images/categories/spices.webp` or `/images/products/red-chillies.webp`) in `image_path` — never `BLOB` or Base64 strings.

---

## 5. Backend API Endpoints Reference

### Public Endpoints
- **`GET /api/categories`**  
  Returns all active categories ordered by `display_order ASC, id ASC`.
- **`GET /api/categories/:slug/products?page=1&sort=order`**  
  Returns active products for category `:slug` paginated at **10 products per page**. Supported `sort` values: `order`, `name_asc`, `name_desc`, `newest`.
- **`GET /api/products?category=:slug&page=1`**  
  Returns active categories and paginated products (`10` per page).
- **`POST /api/inquiries`** (and `POST /contact-us`)  
  Validates CSRF token, buyer details, category/product IDs or slugs against MySQL, stores inquiry row directly into `inquiries` (`category_id`, `product_id` FKs), and dispatches email notification.

### Authenticated Admin API Endpoints
*(Require active Admin session cookie from `POST /admin/login` + `X-CSRF-Token` header)*

- **`GET /api/admin/categories`** — List all categories (active and inactive).
- **`POST /api/admin/categories`** — Create category (`name`, `slug`, `description`, `image_path`, `display_order`, `is_active`).
- **`PUT /api/admin/categories/:id`** — Update category fields.
- **`PATCH /api/admin/categories/:id/toggle`** — Activate or deactivate category (`is_active: 1 | 0`).
- **`DELETE /api/admin/categories/:id`** — Delete category (blocked with `409` if products still reference it).
- **`GET /api/admin/products`** — List all products with category metadata.
- **`POST /api/admin/products`** — Create product (`category_id`, `name`, `slug`, `image_path` or `imageFile` upload, `alt_text`, `display_order`, `is_active`).
- **`PUT /api/admin/products/:id`** — Update product fields.
- **`PATCH /api/admin/products/:id/toggle`** — Activate or deactivate product.
- **`DELETE /api/admin/products/:id`** — Delete product.

---

## 6. Security Measures Implemented

1. **SQL Injection Prevention:** All queries run through `mysql2/promise` prepared statements (`pool.execute(sql, params)`) with strictly whitelisted sort keys.
2. **Environment Isolation:** All MySQL credentials live in `.env` (`process.env.DB_*`) and are never exposed to EJS templates or browser JS.
3. **Authentication & Passwords:** Admin passwords are hashed with `bcryptjs` (`cost = 12`), backed by `HttpOnly`, `SameSite=Lax` sessions persisted in MySQL `sessions`.
4. **Input Validation & CSRF:** All public inquiry and admin mutations enforce CSRF tokens (`csurf`-compatible timing-safe header/body check), `express-validator` sanitization, rate limiting, and honeypot protection.
