import { User, ROLES } from '../models/User.js';
import {
  generateToken,
  attachAuthCookie,
  clearAuthCookie,
} from '../utils/token.js';

/**
 * POST /api/auth/register
 * Register a new user, hash password via User pre-save bcrypt hook, and store in MongoDB.
 */
async function register(req, res, next) {
  try {
    const { name, email, password, role } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and password are required.',
      });
    }

    if (role !== undefined && !ROLES.includes(role)) {
      return res.status(400).json({
        success: false,
        message: `Invalid role. Allowed roles: ${ROLES.join(', ')}.`,
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'A user with this email already exists.',
      });
    }

    // Note: In production, restrict privileged role assignment to admin workflows.
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      role: role || 'user',
    });

    return res.status(201).json({
      success: true,
      message: 'User registered successfully.',
      user: user.toJSON(),
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/auth/login
 * Authenticate with email & password, compare using bcrypt, sign JWT, and store in HttpOnly cookie.
 */
async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.',
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail }).select('+password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const token = generateToken({
      userId: user._id.toString(),
      role: user.role,
    });

    attachAuthCookie(res, token);

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      user: user.toJSON(),
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/auth/me
 * Return the currently logged-in user identified by the protect middleware.
 */
function getCurrentUser(req, res) {
  return res.status(200).json({
    success: true,
    user: req.user,
  });
}

/**
 * POST /api/auth/logout
 * Log out the user by clearing the HttpOnly JWT cookie.
 */
function logout(_req, res) {
  clearAuthCookie(res);
  return res.status(200).json({
    success: true,
    message: 'Logged out successfully.',
  });
}

async function deleteCurrentUser(req, res, next) {
  try {
    const result = await User.deleteOne({ _id: req.user._id });

    if (result.deletedCount !== 1) {
      return res.status(404).json({
        success: false,
        message: 'Account not found.',
      });
    }

    clearAuthCookie(res);
    return res.status(200).json({
      success: true,
      message: 'Account deleted successfully.',
    });
  } catch (error) {
    return next(error);
  }
}

export {
  register,
  login,
  getCurrentUser,
  logout,
  deleteCurrentUser,
};
