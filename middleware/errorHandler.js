/**
 * Handles 404 Not Found routes cleanly.
 */
function notFoundHandler(req, res) {
  if (req.originalUrl.startsWith('/api/')) {
    return res.status(404).json({
      success: false,
      message: 'Requested API endpoint not found.'
    });
  }

  return res.status(404).render('pages/error', {
    title: 'Page Not Found | VENOX EXIM',
    metaDescription: 'The requested page could not be found on VENOX EXIM.',
    statusCode: 404,
    heading: 'Page Not Found',
    message: 'The page you are looking for may have moved or does not exist.',
    activePage: ''
  });
}

/**
 * Global Express error handler. Never leaks stack traces in production.
 */
function globalErrorHandler(err, req, res, next) {
  const statusCode = err.statusCode || err.status || 500;
  const isProd = process.env.NODE_ENV === 'production';

  if (statusCode >= 500) {
    console.error('[ServerError]', err);
  }

  if (req.originalUrl.startsWith('/api/') || req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
    return res.status(statusCode).json({
      success: false,
      message: isProd && statusCode >= 500
        ? 'An unexpected server error occurred. Please try again shortly.'
        : (err.message || 'Request failed.')
    });
  }

  return res.status(statusCode).render('pages/error', {
    title: 'Error | VENOX EXIM',
    metaDescription: 'Application error page.',
    statusCode,
    heading: statusCode === 404 ? 'Page Not Found' : 'Something Went Wrong',
    message: isProd && statusCode >= 500
      ? 'We encountered an unexpected issue while processing your request. Please try again.'
      : (err.message || 'Unable to complete this request.'),
    activePage: ''
  });
}

module.exports = {
  notFoundHandler,
  globalErrorHandler
};
