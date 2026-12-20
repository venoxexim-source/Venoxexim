process.env.NODE_ENV = 'test';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const bcrypt = require('bcryptjs');

const { createApp } = require('../app');
const { setDatabaseAdapter } = require('../config/database');
const { slugify } = require('../utils/slugify');
const { sanitizeObject } = require('../middleware/validation');
const { INITIAL_16_CATEGORIES } = require('../utils/seed');

function createMockMySqlAdapter(adminPasswordHash) {
  let catAutoId = 1;
  let prodAutoId = 1;
  let inqAutoId = 1;

  const state = {
    categories: INITIAL_16_CATEGORIES.map((c) => ({
      id: catAutoId++,
      name: c.name,
      slug: c.slug,
      description: c.description,
      image_path: c.image_path,
      display_order: c.display_order,
      is_active: 1,
      created_at: new Date(),
      updated_at: new Date()
    })),
    products: [],
    inquiries: [],
    admin_users: [
      {
        id: 1,
        name: 'VENOX EXIM Admin',
        email: 'admin@venoxexim.com',
        password_hash: adminPasswordHash,
        role: 'superadmin',
        is_active: 1,
        last_login_at: null,
        created_at: new Date(),
        updated_at: new Date()
      }
    ],
    site_settings: []
  };

  return {
    state,
    async query(rawSql, params = []) {
      const sql = rawSql.replace(/\s+/g, ' ').trim();

      // site_settings
      if (sql.startsWith('SELECT id, setting_key, config_json')) {
        const row = state.site_settings.find((s) => s.setting_key === params[0]);
        return row ? [row] : [];
      }
      if (sql.startsWith('INSERT INTO site_settings')) {
        const existing = state.site_settings.find((s) => s.setting_key === params[0]);
        if (existing) {
          existing.config_json = params[1];
          existing.updated_at = new Date();
        } else {
          state.site_settings.push({ id: 1, setting_key: params[0], config_json: params[1], updated_at: new Date() });
        }
        return { affectedRows: 1 };
      }

      // admin_users
      if (sql.includes('FROM admin_users WHERE email = ?')) {
        return state.admin_users.filter((a) => a.email === params[0] && a.is_active === 1).slice(0, 1);
      }
      if (sql.startsWith('UPDATE admin_users SET last_login_at = ?')) {
        const u = state.admin_users.find((a) => a.id === params[1]);
        if (u) u.last_login_at = params[0];
        return { affectedRows: u ? 1 : 0 };
      }

      // categories
      if (sql.startsWith('SELECT id, name, slug, description, image_path, display_order, is_active, created_at, updated_at FROM categories WHERE is_active = 1')) {
        return state.categories
          .filter((c) => c.is_active === 1)
          .sort((a, b) => a.display_order - b.display_order || a.id - b.id);
      }
      if (sql.startsWith('SELECT id, name, slug, description, image_path, display_order, is_active, created_at, updated_at FROM categories ORDER BY')) {
        return [...state.categories].sort((a, b) => a.display_order - b.display_order || a.id - b.id);
      }
      if (sql.includes('FROM categories WHERE id = ?')) {
        return state.categories.filter((c) => c.id === params[0]).slice(0, 1);
      }
      if (sql.includes('FROM categories WHERE slug = ? AND is_active = 1')) {
        return state.categories.filter((c) => c.slug === params[0] && c.is_active === 1).slice(0, 1);
      }
      if (sql.includes('FROM categories WHERE slug = ? LIMIT 1')) {
        return state.categories.filter((c) => c.slug === params[0]).slice(0, 1);
      }
      if (sql.includes('FROM categories WHERE (slug = ? OR LOWER(name) = ?)')) {
        const onlyActive = sql.includes('AND is_active = 1');
        return state.categories
          .filter((c) => (!onlyActive || c.is_active === 1) && (c.slug === params[0] || c.name.toLowerCase() === params[1]))
          .slice(0, 1);
      }
      if (sql === 'SELECT COUNT(*) AS total FROM categories') {
        return [{ total: state.categories.length }];
      }
      if (sql.startsWith('SELECT COUNT(*) AS total FROM products WHERE category_id = ?')) {
        const onlyActive = sql.includes('AND is_active = 1');
        const total = state.products.filter((p) => p.category_id === params[0] && (!onlyActive || p.is_active === 1)).length;
        return [{ total }];
      }
      if (sql.startsWith('INSERT INTO categories')) {
        const row = {
          id: catAutoId++,
          name: params[0],
          slug: params[1],
          description: params[2],
          image_path: params[3],
          display_order: params[4],
          is_active: params[5],
          created_at: new Date(),
          updated_at: new Date()
        };
        state.categories.push(row);
        return { insertId: row.id };
      }
      if (sql.startsWith('UPDATE categories SET is_active = ? WHERE id = ?')) {
        const c = state.categories.find((x) => x.id === params[1]);
        if (c) c.is_active = params[0];
        return { affectedRows: c ? 1 : 0 };
      }
      if (sql.startsWith('UPDATE categories SET name = ?')) {
        const c = state.categories.find((x) => x.id === params[6]);
        if (c) {
          c.name = params[0];
          c.slug = params[1];
          c.description = params[2];
          c.image_path = params[3];
          c.display_order = params[4];
          c.is_active = params[5];
          c.updated_at = new Date();
        }
        return { affectedRows: c ? 1 : 0 };
      }
      if (sql.startsWith('DELETE FROM categories WHERE id = ?')) {
        const idx = state.categories.findIndex((x) => x.id === params[0]);
        if (idx >= 0) {
          state.categories.splice(idx, 1);
          return { affectedRows: 1 };
        }
        return { affectedRows: 0 };
      }

      // products
      if (sql === 'SELECT COUNT(*) AS total FROM products') {
        return [{ total: state.products.length }];
      }
      if (sql.includes('FROM products p INNER JOIN categories c ON c.id = p.category_id WHERE p.id = ?')) {
        return state.products
          .filter((p) => p.id === params[0])
          .map((p) => {
            const c = state.categories.find((cat) => cat.id === p.category_id) || {};
            return { ...p, category_name: c.name, category_slug: c.slug };
          });
      }
      if (sql.includes('FROM products p INNER JOIN categories c ON c.id = p.category_id WHERE p.slug = ?')) {
        const onlyActive = sql.includes('AND p.is_active = 1');
        return state.products
          .filter((p) => {
            const c = state.categories.find((cat) => cat.id === p.category_id);
            return p.slug === params[0] && (!onlyActive || (p.is_active === 1 && c && c.is_active === 1));
          })
          .map((p) => {
            const c = state.categories.find((cat) => cat.id === p.category_id) || {};
            return { ...p, category_name: c.name, category_slug: c.slug };
          });
      }
      if (sql.includes('WHERE (p.slug = ? OR LOWER(p.name) = ?)')) {
        return state.products
          .filter((p) => {
            const c = state.categories.find((cat) => cat.id === p.category_id);
            return p.is_active === 1 && c && c.is_active === 1 && (p.slug === params[0] || p.name.toLowerCase() === params[1]);
          })
          .map((p) => {
            const c = state.categories.find((cat) => cat.id === p.category_id) || {};
            return { ...p, category_name: c.name, category_slug: c.slug };
          })
          .slice(0, 1);
      }
      if (sql.includes('WHERE p.category_id = ?')) {
        const onlyActive = sql.includes('AND p.is_active = 1');
        const list = state.products
          .filter((p) => p.category_id === params[0] && (!onlyActive || p.is_active === 1))
          .sort((a, b) => a.display_order - b.display_order || a.id - b.id)
          .slice(params[2], params[2] + params[1]);
        const cat = state.categories.find((c) => c.id === params[0]) || {};
        return list.map((p) => ({ ...p, category_name: cat.name, category_slug: cat.slug }));
      }
      if (sql.includes('FROM products p INNER JOIN categories c ON c.id = p.category_id')) {
        const onlyActiveProd = sql.includes('p.is_active = 1');
        const onlyActiveCat = sql.includes('c.is_active = 1');
        return state.products
          .filter((p) => {
            const c = state.categories.find((cat) => cat.id === p.category_id);
            return (!onlyActiveProd || p.is_active === 1) && (!onlyActiveCat || (c && c.is_active === 1));
          })
          .sort((a, b) => a.display_order - b.display_order || a.id - b.id)
          .map((p) => {
            const c = state.categories.find((cat) => cat.id === p.category_id) || {};
            return { ...p, category_name: c.name, category_slug: c.slug };
          });
      }
      if (sql.startsWith('INSERT INTO products')) {
        const row = {
          id: prodAutoId++,
          category_id: params[0],
          name: params[1],
          slug: params[2],
          image_path: params[3],
          alt_text: params[4],
          display_order: params[5],
          is_active: params[6],
          created_at: new Date(),
          updated_at: new Date()
        };
        state.products.push(row);
        return { insertId: row.id };
      }
      if (sql.startsWith('UPDATE products SET is_active = ? WHERE id = ?')) {
        const p = state.products.find((x) => x.id === params[1]);
        if (p) p.is_active = params[0];
        return { affectedRows: p ? 1 : 0 };
      }
      if (sql.startsWith('UPDATE products SET category_id = ?')) {
        const p = state.products.find((x) => x.id === params[7]);
        if (p) {
          p.category_id = params[0];
          p.name = params[1];
          p.slug = params[2];
          p.image_path = params[3];
          p.alt_text = params[4];
          p.display_order = params[5];
          p.is_active = params[6];
          p.updated_at = new Date();
        }
        return { affectedRows: p ? 1 : 0 };
      }
      if (sql.startsWith('DELETE FROM products WHERE id = ?')) {
        const idx = state.products.findIndex((x) => x.id === params[0]);
        if (idx >= 0) {
          state.products.splice(idx, 1);
          return { affectedRows: 1 };
        }
        return { affectedRows: 0 };
      }

      // inquiries
      if (sql.startsWith('INSERT INTO inquiries')) {
        const row = {
          id: inqAutoId++,
          inquiry_ref: params[0],
          category_id: params[1],
          product_id: params[2],
          full_name: params[3],
          phone_whatsapp: params[4],
          email: params[5],
          country: params[6],
          company_name: params[7],
          quantity: params[8],
          delivery_port: params[9],
          message: params[10],
          inquiry_type: params[11],
          inquiry_source: params[12],
          status: params[13],
          email_sent: params[14],
          email_status: params[15],
          submission_hash: params[16],
          ip_hash: params[17],
          created_at: new Date()
        };
        state.inquiries.push(row);
        return { insertId: row.id };
      }
      if (sql.includes('FROM inquiries i') && sql.includes('WHERE i.id = ?')) {
        return state.inquiries.filter((i) => i.id === params[0]).map((i) => ({
          ...i,
          category_name: (state.categories.find((c) => c.id === i.category_id) || {}).name || '',
          product_name: (state.products.find((p) => p.id === i.product_id) || {}).name || ''
        }));
      }
      if (sql.includes('WHERE i.submission_hash = ?')) {
        return state.inquiries.filter((i) => i.submission_hash === params[0] && i.created_at >= params[1]);
      }
      if (sql.startsWith('UPDATE inquiries SET email_sent = ?')) {
        const inq = state.inquiries.find((x) => x.id === params[4]);
        if (inq) {
          inq.email_sent = params[0];
          inq.email_status = params[1];
          inq.email_error = params[2];
          inq.email_last_attempt_at = params[3];
        }
        return { affectedRows: inq ? 1 : 0 };
      }
      if (sql === 'SELECT COUNT(*) AS total FROM inquiries') {
        return [{ total: state.inquiries.length }];
      }
      if (sql === 'SELECT COUNT(*) AS total FROM inquiries WHERE status = ?') {
        return [{ total: state.inquiries.filter((i) => i.status === params[0]).length }];
      }
      if (sql.includes('FROM inquiries i LEFT JOIN categories')) {
        return state.inquiries.map((i) => ({
          ...i,
          category_name: (state.categories.find((c) => c.id === i.category_id) || {}).name || '',
          product_name: (state.products.find((p) => p.id === i.product_id) || {}).name || ''
        }));
      }

      throw new Error(`Unhandled mock SQL query: ${sql}`);
    }
  };
}

function httpReq(server, { path: reqPath, method = 'GET', headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    const addr = server.address();
    const payload = body && typeof body === 'object' ? JSON.stringify(body) : body;
    const reqHeaders = { ...headers };
    if (payload && !reqHeaders['Content-Type']) {
      reqHeaders['Content-Type'] = 'application/json';
      reqHeaders['Content-Length'] = Buffer.byteLength(payload);
    }

    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: addr.port,
        path: reqPath,
        method,
        headers: reqHeaders
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => {
          raw += chunk;
        });
        res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: raw }));
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

test('slugify converts category and product names cleanly', () => {
  assert.equal(slugify('Seeds & Oilseeds'), 'seeds-and-oilseeds');
  assert.equal(slugify('  Whole Dried Red Chillies! '), 'whole-dried-red-chillies');
});

test('sanitizeObject strips prototype pollution keys cleanly', () => {
  const clean = JSON.parse('{"email":"buyer@example.com","__proto__":{"polluted":true},"nested":{"ok":"yes"}}');
  const sanitized = sanitizeObject(clean);
  assert.equal(sanitized.email, 'buyer@example.com');
  assert.equal(Object.prototype.hasOwnProperty.call(sanitized, '__proto__'), false);
  assert.equal(sanitized.nested.ok, 'yes');
});

test('database.sql and seed.sql define relational MySQL schema and 16 categories with no fake products', () => {
  const schemaSql = fs.readFileSync(path.join(__dirname, '..', 'database.sql'), 'utf8');
  const seedSql = fs.readFileSync(path.join(__dirname, '..', 'seed.sql'), 'utf8');
  const envExample = fs.readFileSync(path.join(__dirname, '..', '.env.example'), 'utf8');

  assert.match(schemaSql, /CREATE TABLE IF NOT EXISTS `categories`/);
  assert.match(schemaSql, /CREATE TABLE IF NOT EXISTS `products`/);
  assert.match(schemaSql, /CREATE TABLE IF NOT EXISTS `inquiries`/);
  assert.match(schemaSql, /CREATE TABLE IF NOT EXISTS `admin_users`/);
  assert.match(schemaSql, /FOREIGN KEY \(`category_id`\) REFERENCES `categories`/);
  assert.match(schemaSql, /FOREIGN KEY \(`product_id`\) REFERENCES `products`/);

  // Zero fake product inserts in seed.sql
  assert.equal(/INSERT INTO `products`/i.test(seedSql), false);
  assert.match(seedSql, /'Spices'/);
  assert.match(seedSql, /'Processed Agricultural Products'/);

  // Hostinger env keys present
  ['DB_HOST=', 'DB_PORT=3306', 'DB_NAME=', 'DB_USER=', 'DB_PASSWORD='].forEach((k) => {
    assert.ok(envExample.includes(k), `.env.example missing ${k}`);
  });
});

test('MySQL relational catalog, pagination, inquiry submission, and authenticated admin APIs work end-to-end', async (t) => {
  const adminPassHash = await bcrypt.hash('StrongTestPass#2026', 10);
  const mockDb = createMockMySqlAdapter(adminPassHash);
  setDatabaseAdapter(mockDb);

  const app = createApp();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  t.after(() => {
    setDatabaseAdapter(null);
    server.close();
  });

  // 1. Verify /products displays all 16 categories from MySQL in exact order
  const productsPage = await httpReq(server, { path: '/products' });
  assert.equal(productsPage.status, 200);
  assert.match(productsPage.body, /Our <em class="products-italic">Products<\/em>/);
  assert.match(productsPage.body, /From India&rsquo;s Farms to Global Markets/);

  let prevIdx = -1;
  for (const cat of INITIAL_16_CATEGORIES) {
    const escapedName = cat.name.replace(/&/g, '&amp;');
    const idx = productsPage.body.indexOf(escapedName);
    assert.ok(idx > prevIdx, `Expected category ${cat.name} in exact display order`);
    prevIdx = idx;
  }

  // 2. GET /api/categories returns 16 active categories directly from MySQL
  const apiCats = await httpReq(server, { path: '/api/categories' });
  assert.equal(apiCats.status, 200);
  const catsJson = JSON.parse(apiCats.body);
  assert.equal(catsJson.success, true);
  assert.equal(catsJson.categories.length, 16);
  assert.equal(catsJson.categories[0].slug, 'spices');
  assert.equal(catsJson.categories[15].slug, 'processed-agricultural-products');

  // 3. Get CSRF + authenticate Admin via MySQL admin_users (bcrypt verified)
  const loginPage = await httpReq(server, { path: '/admin/login' });
  assert.equal(loginPage.status, 200);
  const loginCsrf = loginPage.body.match(/name="_csrf" value="([^"]+)"/)[1];
  const initialCookie = (loginPage.headers['set-cookie'] || [''])[0].split(';')[0];

  const loginRes = await httpReq(server, {
    path: '/admin/login',
    method: 'POST',
    headers: { Cookie: initialCookie, Accept: 'application/json', 'X-CSRF-Token': loginCsrf },
    body: { _csrf: loginCsrf, email: 'admin@venoxexim.com', password: 'StrongTestPass#2026' }
  });
  assert.equal(loginRes.status, 200);
  const adminCookie = (loginRes.headers['set-cookie'] || [initialCookie])[0].split(';')[0];

  // Refresh CSRF after session regeneration
  const adminDash = await httpReq(server, { path: '/admin/categories', headers: { Cookie: adminCookie } });
  const adminCsrf = adminDash.body.match(/name="_csrf" value="([^"]+)"/)[1];

  // 4. Add 12 real products into Spices via authenticated POST /api/admin/products
  for (let i = 1; i <= 12; i++) {
    const createProd = await httpReq(server, {
      path: '/api/admin/products',
      method: 'POST',
      headers: { Cookie: adminCookie, Accept: 'application/json', 'X-CSRF-Token': adminCsrf },
      body: {
        category_id: 1,
        name: `Export Spice Lot ${i}`,
        image_path: '/images/products/red-chillies.webp',
        display_order: i
      }
    });
    assert.equal(createProd.status, 201);
  }

  // 5. Verify 10 products per page pagination on both /products/spices & /api/categories/spices/products
  const spicesP1 = await httpReq(server, { path: '/products/spices' });
  assert.equal(spicesP1.status, 200);
  assert.equal((spicesP1.body.match(/class="b2b-product-card"/g) || []).length, 10);
  assert.match(spicesP1.body, /\?page=2/);

  const spicesP2 = await httpReq(server, { path: '/products/spices?page=2' });
  assert.equal(spicesP2.status, 200);
  assert.equal((spicesP2.body.match(/class="b2b-product-card"/g) || []).length, 2);

  const apiSpicesP1 = await httpReq(server, { path: '/api/categories/spices/products?page=1' });
  assert.equal(apiSpicesP1.status, 200);
  const apiSpicesJson = JSON.parse(apiSpicesP1.body);
  assert.equal(apiSpicesJson.products.length, 10);
  assert.equal(apiSpicesJson.pagination.totalProducts, 12);
  assert.equal(apiSpicesJson.pagination.totalPages, 2);

  // 6. Verify Admin toggle deactivates a product & hides it from public category endpoint
  const toggleProd = await httpReq(server, {
    path: '/api/admin/products/1/toggle',
    method: 'PATCH',
    headers: { Cookie: adminCookie, Accept: 'application/json', 'X-CSRF-Token': adminCsrf },
    body: { is_active: false }
  });
  assert.equal(toggleProd.status, 200);
  const afterToggleApi = JSON.parse((await httpReq(server, { path: '/api/categories/spices/products?page=1' })).body);
  assert.equal(afterToggleApi.pagination.totalProducts, 11);

  // Deleting non-empty category must return 409 Conflict (FK integrity)
  const delNonEmptyCat = await httpReq(server, {
    path: '/api/admin/categories/1',
    method: 'DELETE',
    headers: { Cookie: adminCookie, Accept: 'application/json', 'X-CSRF-Token': adminCsrf }
  });
  assert.equal(delNonEmptyCat.status, 409);

  // 7. Buyer Inquiry submission inserts relational row (category_id + product_id) into MySQL
  const contactPage = await httpReq(server, { path: '/contact-us?category=spices&product=export-spice-lot-2&inquiryType=product' });
  assert.equal(contactPage.status, 200);
  assert.match(contactPage.body, /<option value="spices" selected>/);
  assert.match(contactPage.body, /<option value="export-spice-lot-2" selected>/);

  const buyerCsrf = contactPage.body.match(/name="_csrf" value="([^"]+)"/)[1];
  const buyerCookie = (contactPage.headers['set-cookie'] || [''])[0].split(';')[0];

  const inquiryPost = await httpReq(server, {
    path: '/api/inquiries',
    method: 'POST',
    headers: { Cookie: buyerCookie, Accept: 'application/json', 'X-CSRF-Token': buyerCsrf },
    body: {
      full_name: 'Global Spice Importer LLC',
      email: 'procurement@globalspice.example',
      country: 'United Arab Emirates',
      category_id: 'spices',
      product_id: 'export-spice-lot-2',
      quantity: '25 MT (1x40ft Container)',
      delivery_port: 'Jebel Ali Port',
      message: 'Please share CIF Jebel Ali quotation for Export Spice Lot 2 in 25kg PP bags.',
      _renderedAt: Date.now() - 5000
    }
  });
  assert.equal(inquiryPost.status, 201);
  const inqJson = JSON.parse(inquiryPost.body);
  assert.equal(inqJson.success, true);
  assert.match(inqJson.inquiryRef, /^VX-\d{8}-[A-F0-9]{4}$/);
  assert.equal(mockDb.state.inquiries.length, 1);
  assert.equal(mockDb.state.inquiries[0].category_id, 1);
  assert.equal(mockDb.state.inquiries[0].product_id, 2);
  assert.equal(mockDb.state.inquiries[0].delivery_port, 'Jebel Ali Port');

  // 8. Core pages remain healthy
  for (const r of ['/', '/about-us', '/why-choose-us', '/global-partnership', '/privacy-policy', '/sitemap.xml', '/robots.txt']) {
    const res = await httpReq(server, { path: r });
    assert.equal(res.status, 200, `Expected 200 OK for ${r}`);
  }
});
