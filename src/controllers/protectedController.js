/**
 * GET /api/protected/dashboard
 * Accessible to any authenticated user.
 */
function getDashboard(req, res) {
  return res.status(200).json({
    success: true,
    message: `Welcome to your dashboard, ${req.user.name}.`,
    user: {
      id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      role: req.user.role,
    },
  });
}

/**
 * GET /api/protected/moderator
 * Accessible to moderator and admin roles.
 */
function getModeratorPanel(req, res) {
  return res.status(200).json({
    success: true,
    message: 'Moderator panel accessed successfully.',
    accessedBy: {
      id: req.user._id,
      email: req.user.email,
      role: req.user.role,
    },
  });
}

/**
 * GET /api/protected/admin
 * Accessible exclusively to admin role.
 */
function getAdminPanel(req, res) {
  return res.status(200).json({
    success: true,
    message: 'Admin panel accessed successfully.',
    accessedBy: {
      id: req.user._id,
      email: req.user.email,
      role: req.user.role,
    },
  });
}

export {
  getDashboard,
  getModeratorPanel,
  getAdminPanel,
};
