require('dotenv').config();
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const morgan = require('morgan');

const { mongoInjectionGuard } = require('./middleware/validation');
const { attachCsrfToken } = require('./middleware/csrf');
const { notFoundHandler, globalErrorHandler } = require('./middleware/errorHandler');
const { getSiteSettings } = require('./utils/defaultSettings');

const webRoutes = require('./routes/web');
const productRoutes = require('./routes/products');
const inquiryRoutes = require('./routes/inquiries');
const adminRoutes = require('./routes/admin');

function createApp() {
  const app = express();
  const isProd = process.env.NODE_ENV === 'production';

  app.set('trust proxy', 1);
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, 'views'));

  // Security headers via Helmet
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          imgSrc: ["'self'", 'data:', 'blob:'],
          scriptSrc: ["'self'", "'unsafe-inline'"],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          frameAncestors: ["'self'"]
        }
      },
      crossOriginEmbedderPolicy: false
    })
  );

  // Gzip / Brotli compression
  app.use(compression());

  if (process.env.NODE_ENV !== 'test') {
    app.use(morgan(isProd ? 'combined' : 'dev'));
  }

  // Body & cookie parsing
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: true, limit: '200kb' }));
  app.use(cookieParser());

  // NoSQL injection & prototype pollution guard
  app.use(mongoInjectionGuard);

  // Static assets with sensible caching (images cached 7d; CSS/JS short TTL + ?v= cache-busting)
  const assetVersion = '20261207d';
  app.use(
    express.static(path.join(__dirname, 'public'), {
      maxAge: isProd ? '7d' : 0,
      etag: true,
      setHeaders: (res, filePath) => {
        if (isProd && /\.(css|js)$/i.test(filePath)) {
          res.setHeader('Cache-Control', 'public, max-age=3600');
        }
      }
    })
  );

  // Session configuration
  const sessionSecret = process.env.SESSION_SECRET || 'venox-exim-dev-session-change-in-production';
  const sessionConfig = {
    name: 'venox.sid',
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: isProd,
      maxAge: 1000 * 60 * 60 * 8 // 8 hours
    }
  };

  if (process.env.MONGODB_URI) {
    sessionConfig.store = MongoStore.create({
      mongoUrl: process.env.MONGODB_URI,
      ttl: 60 * 60 * 8,
      autoRemove: 'native'
    });
  }

  app.use(session(sessionConfig));
  app.use(attachCsrfToken);

  // Attach shared site settings and safe fallback locals for all views (including 403/404/500)
  app.use(async (req, res, next) => {
    try {
      const settings = await getSiteSettings();
      const baseUrl = (process.env.BASE_URL || settings.websiteUrl || 'https://venoxexim.com').replace(/\/$/, '');
      res.locals.settings = settings;
      res.locals.baseUrl = baseUrl;
      res.locals.canonicalUrl = `${baseUrl}${req.path}`;
      res.locals.ogImage = `${baseUrl}/images/home/hero-products.png`;
      res.locals.isHomepage = false;
      res.locals.activePage = '';
      res.locals.currentPath = req.path;
      res.locals.currentYear = new Date().getFullYear();
      res.locals.assetVersion = assetVersion;
      next();
    } catch (err) {
      next(err);
    }
  });

  // Routes
  app.use('/', webRoutes);
  app.use('/', productRoutes);
  app.use('/', inquiryRoutes);
  app.use('/', adminRoutes);

  // 404 & Error Handling
  app.use(notFoundHandler);
  app.use(globalErrorHandler);

  return app;
}

module.exports = { createApp };
