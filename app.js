require('dotenv').config();
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const session = require('express-session');
const MySQLStoreFactory = require('express-mysql-session');
const morgan = require('morgan');

const { getPool, isDatabaseReady } = require('./config/database');
const { requestSanitizer } = require('./middleware/validation');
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

  // Request object sanitization guard
  app.use(requestSanitizer);

  // Static assets with sensible caching (images cached 7d; CSS/JS short TTL + ?v= cache-busting)
  const assetVersion = '20261220b';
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

  // Session configuration (backed by MySQL session store when pool is active)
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

  const mysqlPool = getPool();
  if (isDatabaseReady() && mysqlPool) {
    const MySQLStore = MySQLStoreFactory(session);
    sessionConfig.store = new MySQLStore(
      {
        expiration: 1000 * 60 * 60 * 8,
        createDatabaseTable: true,
        schema: {
          tableName: 'sessions',
          columnNames: {
            session_id: 'session_id',
            expires: 'expires',
            data: 'data'
          }
        }
      },
      mysqlPool
    );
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
      res.locals.currentYear = new Date().getFullYear();
      res.locals.activePage = '';
      res.locals.isHomepage = false;
      res.locals.assetVersion = assetVersion;
      next();
    } catch (err) {
      next(err);
    }
  });

  // Mount Routes
  app.use('/', webRoutes);
  app.use('/', productRoutes);
  app.use('/', inquiryRoutes);
  app.use('/', adminRoutes);

  // 404 & Global Error Handlers
  app.use(notFoundHandler);
  app.use(globalErrorHandler);

  return app;
}

module.exports = { createApp };
