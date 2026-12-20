# VENOX EXIM — Hosting & Production Deployment Guide (Hostinger + MySQL)

Target Domain: `https://venoxexim.com`

---

## 1. Prerequisites

- **Node.js**: v18.18 LTS or v20+ LTS
- **MySQL / MariaDB**: Hostinger MySQL database managed via phpMyAdmin
- **SMTP Mailbox**: Authenticated SMTP credentials for `info@venoxexim.com`
- **SSL Certificate**: HTTPS enabled via Hostinger SSL / Cloudflare

---

## 2. Production Environment Variables (`.env`)

Copy `.env.example` to `.env` on the server (never commit `.env` to Git):

```env
NODE_ENV=production
PORT=3000

DB_HOST=localhost
DB_PORT=3306
DB_NAME=<hostinger_db_name>
DB_USER=<hostinger_db_user>
DB_PASSWORD=<hostinger_db_password>
DB_CONNECTION_LIMIT=10

SESSION_SECRET=<generate-64-char-random-hex-secret>
ADMIN_DEFAULT_EMAIL=admin@venoxexim.com
ADMIN_DEFAULT_PASSWORD=<strong-unique-admin-password>

SMTP_HOST=smtp.hostinger.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=info@venoxexim.com
SMTP_PASS=<mailbox-password>
INQUIRY_RECEIVER=info@venoxexim.com
BASE_URL=https://venoxexim.com
SHOW_LEGACY_EMBLEM=true
```

Generate a strong `SESSION_SECRET`:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

---

## 3. Importing the MySQL Schema on Hostinger

See [MYSQL_HOSTINGER_SETUP.md](./MYSQL_HOSTINGER_SETUP.md) for the complete phpMyAdmin step-by-step walkthrough:

1. Create MySQL Database & User in Hostinger hPanel -> **Databases -> Management**.
2. Open **phpMyAdmin**, select your database, and import **`database.sql`**.
3. Import **`seed.sql`** to populate the **16 initial product categories**.

---

## 4. Deploying on Hostinger Node.js / VPS

1. Connect your Git repository (`main`) or upload project files.
2. Add environment variables from `.env.example` in Hostinger Node.js settings (or `.env`).
3. Install dependencies and initialize Admin user:
   ```bash
   npm ci --omit=dev
   npm run seed
   ```
4. Start the application (`server.js`) and restart after code pulls.

---

## 5. MySQL Backup & Recovery

From Hostinger hPanel (**Databases -> Management -> Backups**) or via `mysqldump`:

```bash
mysqldump -h "$DB_HOST" -P "$DB_PORT" -u "$DB_USER" -p "$DB_NAME" > venox_exim_backup.sql
```
