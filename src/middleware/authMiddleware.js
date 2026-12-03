import { User } from '../models/User.js';
import { getCookieName, verifyToken } from '../utils/token.js';

/**
 * Protect routes by verifying the JWT stored in the HttpOnly cookie
 * and identifying the logged-in user on req.user.
 */
async function protect(req, res, next) {
  try {
    const cookieName = getCookieName();
    const token = req.cookies?.[cookieName];

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. No token cookie found.',
      });
    }

    const decoded = verifyToken(token);
    const user = await User.findById(decoded.userId);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User belonging to this token no longer exists.',
      });
    }

    req.user = user;
    return next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired authentication token.',
    });
  }
}

export { protect };
