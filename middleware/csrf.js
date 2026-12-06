const crypto = require('crypto');

/**
 * Ensures every session has a CSRF token and exposes it to EJS views.
 */
function attachCsrfToken(req, res, next) {
  if (!req.session) {
    res.locals.csrfToken = '';
    return next();
  }
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString('hex');
  }
  res.locals.csrfToken = req.session.csrfToken;
  next();
}

/**
 * Verifies CSRF token from body or X-CSRF-Token header using timing-safe comparison.
 */
function verifyCsrfToken(req, res, next) {
  const sessionToken = req.session && req.session.csrfToken;
  const submittedToken = (req.body && req.body._csrf) || req.get('x-csrf-token');

  if (!sessionToken || !submittedToken || typeof submittedToken !== 'string') {
    return rejectCsrf(req, res);
  }

  const a = Buffer.from(sessionToken, 'utf8');
  const b = Buffer.from(submittedToken, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return rejectCsrf(req, res);
  }

  return next();
}

function rejectCsrf(req, res) {
  if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
    return res.status(403).json({
      success: false,
      message: 'Security token expired or invalid. Please refresh the page and try again.'
    });
  }
  return res.status(403).render('pages/error', {
    title: 'Security Verification Failed | VENOX EXIM',
    metaDescription: 'Request verification error.',
    statusCode: 403,
    heading: 'Session Verification Expired',
    message: 'For your security, please go back, refresh the page, and submit the form again.',
    activePage: ''
  });
}

module.exports = {
  attachCsrfToken,
  verifyCsrfToken
};
