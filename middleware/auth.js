/**
 * Protects admin routes by verifying authenticated session state.
 */
function requireAdmin(req, res, next) {
  if (req.session && req.session.adminId) {
    res.locals.adminUser = {
      id: req.session.adminId,
      username: req.session.adminUsername,
      email: req.session.adminEmail,
      role: req.session.adminRole
    };
    return next();
  }

  if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
    return res.status(401).json({ success: false, message: 'Authentication required.' });
  }

  return res.redirect('/admin/login');
}

function redirectIfAuthenticated(req, res, next) {
  if (req.session && req.session.adminId) {
    return res.redirect('/admin');
  }
  return next();
}

module.exports = {
  requireAdmin,
  redirectIfAuthenticated
};
