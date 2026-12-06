# VENOX EXIM — Official B2B Agricultural Export Platform

Production-ready Node.js, Express.js, EJS, and MongoDB web application for **VENOX EXIM** (`https://venoxexim.com`), connecting Indian agriculture with global B2B markets.

## Technology Stack

- **Frontend**: HTML5, CSS3 (Grid & Flexbox), Vanilla JavaScript, EJS Templates, SVG Icons
- **Backend**: Node.js (LTS 18+), Express.js, REST API, Nodemailer
- **Database**: MongoDB with Mongoose ODM
- **Security**: Helmet.js, Express Rate Limit, Express Session (`connect-mongo`), bcryptjs, CSRF Protection, Honeypot & Duplicate Inquiry Guard, Input Validation (`express-validator`)

## Project Structure

```text
venox-exim/
├── app.js
├── server.js
├── package.json
├── .env.example
├── .gitignore
├── README.md
├── DEPLOYMENT.md
├── config/
│   ├── database.js
│   └── mail.js
├── controllers/
│   ├── pageController.js
│   ├── productController.js
│   ├── inquiryController.js
│   └── adminController.js
├── models/
│   ├── Admin.js
│   ├── Category.js
│   ├── Inquiry.js
│   ├── Product.js
│   └── SiteSetting.js
├── routes/
│   ├── web.js
│   ├── products.js
│   ├── inquiries.js
│   └── admin.js
├── middleware/
│   ├── auth.js
│   ├── csrf.js
│   ├── errorHandler.js
│   └── validation.js
├── views/
│   ├── partials/ (head.ejs, header.ejs, footer.ejs)
│   ├── pages/ (home.ejs, about.ejs, products.ejs, category.ejs, why-choose-us.ejs, global-partnership.ejs, contact.ejs, privacy-policy.ejs, error.ejs)
│   └── admin/ (login.ejs, dashboard.ejs, products.ejs, categories.ejs, inquiries.ejs, settings.ejs)
├── public/
│   ├── css/ (styles.css, admin.css)
│   ├── js/ (main.js)
│   ├── images/ (venox-exim-logo.png, hero-spices.jpg, products/*)
│   └── uploads/
├── tests/
│   └── app.test.js
└── utils/
    ├── defaultSettings.js
    ├── seed.js
    ├── slugify.js
    └── upload.js
```

## Quick Start

1. **Install dependencies**:
   ```bash
   npm ci
   ```
   *(If `package-lock.json` has not been generated yet, run `npm install` once to create it, then use `npm ci` in CI/production.)*

2. **Configure environment variables**:
   Copy `.env.example` to `.env` and fill in `MONGODB_URI`, `SESSION_SECRET`, `ADMIN_DEFAULT_PASSWORD`, and SMTP credentials.

3. **Seed initial categories, products, site settings, and admin user**:
   ```bash
   npm run seed
   ```

4. **Run locally**:
   ```bash
   npm run dev
   ```

5. **Run tests**:
   ```bash
   npm test
   ```

6. **Start in production**:
   ```bash
   npm start
   ```
