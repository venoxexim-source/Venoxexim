# VENOX EXIM — Hosting & Production Deployment Guide

Target Domain: `https://venoxexim.com`

---

## 1. Prerequisites

- **Node.js**: v18.18 LTS or v20 LTS
- **MongoDB**: MongoDB Atlas (M0/M10+) or self-hosted MongoDB 6/7
- **SMTP Mailbox**: Authenticated SMTP credentials for `info@venoxexim.com`
- **SSL Certificate**: HTTPS enabled (Let's Encrypt / AutoSSL / Cloudflare)

---

## 2. Production Environment Variables (`.env`)

Create `.env` on the server (never commit `.env` to Git):

```env
NODE_ENV=production
PORT=3000
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/venox_exim?retryWrites=true&w=majority
SESSION_SECRET=<generate-64-char-random-hex-secret>
ADMIN_DEFAULT_EMAIL=admin@venoxexim.com
ADMIN_DEFAULT_PASSWORD=<strong-unique-admin-password>
SMTP_HOST=mail.venoxexim.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=info@venoxexim.com
SMTP_PASS=<mailbox-password>
INQUIRY_RECEIVER=info@venoxexim.com
BASE_URL=https://venoxexim.com
```

Generate a strong `SESSION_SECRET`:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

---

## 3. Deploying on a VPS (Ubuntu + PM2 + Nginx)

1. **Upload / Clone Repository** to `/var/www/venox-exim`.
2. **Install production dependencies**:
   ```bash
   npm ci --omit=dev
   ```
3. **Seed initial data & admin account** (once):
   ```bash
   npm run seed
   ```
4. **Start & persist with PM2**:
   ```bash
   npm install -g pm2
   pm2 start server.js --name venox-exim
   pm2 save
   pm2 startup
   ```
5. **Restart after updates**:
   ```bash
   pm2 reload venox-exim
   ```
6. **Nginx Reverse Proxy & SSL**:
   Proxy `https://venoxexim.com` and `https://www.venoxexim.com` to `http://127.0.0.1:3000`, pass `X-Forwarded-Proto` and `X-Forwarded-For` headers (required because `app.set('trust proxy', 1)` is enabled for secure session cookies), and issue SSL with Certbot:
   ```bash
   sudo certbot --nginx -d venoxexim.com -d www.venoxexim.com
   ```

---

## 4. Deploying via cPanel Node.js Application Manager

1. Open **cPanel -> Setup Node.js App**.
2. Click **Create Application**:
   - **Node.js version**: `18.x` or `20.x`
   - **Application mode**: `Production`
   - **Application root**: `venox-exim`
   - **Application URL**: `venoxexim.com`
   - **Application startup file**: `server.js`
3. Add all variables from `.env.example` in the cPanel environment variables section.
4. Click **Run NPM Install** (or via SSH run `npm ci` and `npm run seed`).
5. Click **Restart** in Node.js App Manager.
6. Enable AutoSSL under **cPanel -> SSL/TLS Status** for HTTPS.

---

## 5. MongoDB Atlas Setup & Backup/Recovery

1. Create a Cluster in MongoDB Atlas and a dedicated database user with `readWrite` permissions on `venox_exim`.
2. Whitelist your hosting server's outbound IP address under **Network Access**.
3. **Backup & Recovery**:
   - Enable automated Cloud Backups / Continuous Snapshots in MongoDB Atlas.
   - For manual CLI backup/restore:
     ```bash
     mongodump --uri="$MONGODB_URI" --out=./backups/$(date +%F)
     mongorestore --uri="$MONGODB_URI" ./backups/<date-folder>
     ```

---

## 6. Post-Deployment Checklist

- Verify `https://venoxexim.com/` renders the approved Homepage and 5 highlights strip cleanly.
- Sign in at `https://venoxexim.com/admin/login`, verify product CRUD, and add verified LinkedIn/Instagram/Facebook/YouTube/Telegram URLs under **Content, Contact & SEO**.
- Submit a test buyer inquiry on `/contact-us` and confirm:
  1. It appears in `/admin/inquiries`.
  2. Email arrives at `info@venoxexim.com`.
  3. CSV export downloads cleanly.
- Verify `https://venoxexim.com/sitemap.xml` and `https://venoxexim.com/robots.txt`.
