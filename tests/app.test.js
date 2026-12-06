process.env.NODE_ENV = 'test';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const { createApp } = require('../app');
const { slugify } = require('../utils/slugify');
const { sanitizeObject } = require('../middleware/validation');

function requestUrl(server, path) {
  return new Promise((resolve, reject) => {
    const addr = server.address();
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: addr.port,
        path,
        method: 'GET'
      },
      (res) => {
        let body = '';
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
      }
    );
    req.on('error', reject);
    req.end();
  });
}

test('slugify converts category and product names cleanly', () => {
  assert.equal(slugify('Oilseeds & Seeds'), 'oilseeds-and-seeds');
  assert.equal(slugify('  Whole Dried Red Chillies! '), 'whole-dried-red-chillies');
});

test('sanitizeObject strips MongoDB operators and prototype keys', () => {
  const dirty = {
    email: 'buyer@example.com',
    $gt: '',
    nested: { $ne: null, ok: 'yes' },
    'a.b': 'dot'
  };
  const clean = sanitizeObject(dirty);
  assert.equal(clean.email, 'buyer@example.com');
  assert.equal('$gt' in clean, false);
  assert.equal('a.b' in clean, false);
  assert.equal('$ne' in clean.nested, false);
  assert.equal(clean.nested.ok, 'yes');
});

test('Express routes render approved Homepage, B2B catalogue, and SEO endpoints', async (t) => {
  const app = createApp();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  t.after(() => server.close());

  const home = await requestUrl(server, '/');
  assert.equal(home.status, 200);
  assert.match(home.body, /INDIAN AGRI EXPORTS/);
  assert.match(home.body, /From India’s/);
  assert.match(home.body, /World\./);
  assert.match(home.body, /Explore Products/);
  assert.match(home.body, /Premium Quality Spices/);
  assert.match(home.body, /Trusted Export Partner/);
  assert.equal(/type="search"/i.test(home.body), false);

  const products = await requestUrl(server, '/products');
  assert.equal(products.status, 200);
  assert.match(products.body, /Inquiry Now/);
  assert.equal(/Add to Cart/i.test(products.body), false);
  assert.equal(/Buy Now/i.test(products.body), false);
  assert.equal(/View Details/i.test(products.body), false);

  const spices = await requestUrl(server, '/products/spices');
  assert.equal(spices.status, 200);
  assert.match(spices.body, /Spices/);

  const contact = await requestUrl(server, '/contact-us');
  assert.equal(contact.status, 200);
  assert.match(contact.body, /Contact Us \| VENOX EXIM – Agricultural Export &amp; Global Business Inquiries/);
  assert.match(contact.body, /Connect With VENOX EXIM/);
  assert.match(contact.body, /tel:\+919664781530/);
  assert.match(contact.body, /https:\/\/wa\.me\/919664781530/);
  assert.match(contact.body, /mailto:info@venoxexim\.com/);
  assert.match(contact.body, /https:\/\/www\.google\.com\/maps\/search\/\?api=1/);
  assert.match(contact.body, /Jaydip Padashala/);
  assert.match(contact.body, /Founder &amp; CEO/);
  assert.match(contact.body, /\/css\/contact\.css/);
  assert.match(contact.body, /\/js\/contact\.js/);
  assert.equal(/twitter\.svg|x\.svg/i.test(contact.body), false);

  const contactProduct = await requestUrl(server, '/contact-us?product=whole-dried-red-chillies&inquiryType=product');
  assert.equal(contactProduct.status, 200);
  assert.match(contactProduct.body, /I am interested in importing Whole Dried Red Chillies\./);

  const contactPartner = await requestUrl(server, '/contact-us?inquiryType=global-partnership');
  assert.equal(contactPartner.status, 200);
  assert.match(contactPartner.body, /I am interested in becoming a global distribution partner of VENOX EXIM\./);

  const about = await requestUrl(server, '/about-us');
  assert.equal(about.status, 200);
  assert.match(about.body, /About Us \| VENOX EXIM – Indian Agricultural Export Company/);
  assert.match(about.body, /Rooted in India,/);
  assert.match(about.body, /A Vision Born/);
  assert.match(about.body, /From the Heart of/);
  assert.match(about.body, /Growing/);
  assert.match(about.body, /From Sourcing to Shipment\./);
  assert.match(about.body, /Documentation &amp; Compliance/);
  assert.match(about.body, /Building Our/);
  assert.match(about.body, /Let&#39;s start|Let's start/);
  assert.match(about.body, /Send Business Inquiry/);
  assert.match(about.body, /\/css\/about\.css/);
  assert.match(about.body, /about-footer/);

  // Why Choose Us (emblem hidden by default when SHOW_LEGACY_EMBLEM != 'true')
  const whyDefault = await requestUrl(server, '/why-choose-us');
  assert.equal(whyDefault.status, 200);
  assert.match(whyDefault.body, /Why Choose Us \| VENOX EXIM – Indian Agricultural Export Company/);
  assert.match(whyDefault.body, /Quality &amp; Reliability/);
  assert.match(whyDefault.body, /Built on Trust,/);
  assert.match(whyDefault.body, /Driven by Passion,/);
  assert.match(whyDefault.body, /Generations of Experience\./);
  assert.match(whyDefault.body, /Deep Agricultural Knowledge/);
  assert.match(whyDefault.body, /Informed Sourcing Decisions/);
  assert.match(whyDefault.body, /Send Business Inquiry/);
  assert.match(whyDefault.body, /\/css\/why-choose-us\.css/);
  assert.equal(/1,500\+/.test(whyDefault.body), false);

  // Why Choose Us with SHOW_LEGACY_EMBLEM=true shows achievement emblem
  process.env.SHOW_LEGACY_EMBLEM = 'true';
  const whyWithEmblem = await requestUrl(server, '/why-choose-us');
  assert.equal(whyWithEmblem.status, 200);
  assert.match(whyWithEmblem.body, /1,500\+/);
  assert.match(whyWithEmblem.body, /gold-laurel-left\.svg/);
  delete process.env.SHOW_LEGACY_EMBLEM;

  // Global Partnership
  const gp = await requestUrl(server, '/global-partnership');
  assert.equal(gp.status, 200);
  assert.match(gp.body, /Global Partnership \| VENOX EXIM – International Agricultural Trade Partnerships/);
  assert.match(gp.body, /Connecting Markets,/);
  assert.match(gp.body, /Connecting with/);
  assert.match(gp.body, /Built for Mutual/);
  assert.match(gp.body, /Become Our Global/);
  assert.match(gp.body, /\/contact-us\?inquiryType=global-partnership/);
  assert.match(gp.body, /Let&#39;s Grow|Let's Grow/);
  assert.match(gp.body, /Growing Beyond Borders\./);
  assert.match(gp.body, /\/css\/global-partnership\.css/);
  assert.match(gp.body, /global-connectivity-map\.png/);

  const sitemap = await requestUrl(server, '/sitemap.xml');
  assert.equal(sitemap.status, 200);
  assert.match(sitemap.body, /<urlset/);

  const robots = await requestUrl(server, '/robots.txt');
  assert.equal(robots.status, 200);
  assert.match(robots.body, /Disallow: \/admin/);

  const adminRedirect = await requestUrl(server, '/admin');
  assert.equal(adminRedirect.status, 302);
  assert.equal(adminRedirect.headers.location, '/admin/login');

  const notFound = await requestUrl(server, '/this-route-does-not-exist');
  assert.equal(notFound.status, 404);
  assert.match(notFound.body, /Page Not Found/);
});
