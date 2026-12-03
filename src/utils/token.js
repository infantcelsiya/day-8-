import jwt from 'jsonwebtoken';

const DEFAULT_COOKIE_NAME = 'token';
const DEFAULT_EXPIRES_IN = '1d';
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET environment variable is required.');
  }
  return secret;
}

function getCookieName() {
  return process.env.COOKIE_NAME || DEFAULT_COOKIE_NAME;
}

function getCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: ONE_DAY_MS,
    path: '/',
  };
}

/**
 * Generate a signed JWT for an authenticated user.
 * @param {{ userId: string, role: string }} payload
 * @returns {string}
 */
function generateToken(payload) {
  return jwt.sign(payload, getJwtSecret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || DEFAULT_EXPIRES_IN,
  });
}

/**
 * Verify and decode a JWT.
 * @param {string} token
 * @returns {object}
 */
function verifyToken(token) {
  return jwt.verify(token, getJwtSecret());
}

/**
 * Store the JWT inside an HttpOnly cookie on the response.
 * @param {import('express').Response} res
 * @param {string} token
 */
function attachAuthCookie(res, token) {
  res.cookie(getCookieName(), token, getCookieOptions());
}

/**
 * Clear the HttpOnly JWT cookie to log the user out.
 * @param {import('express').Response} res
 */
function clearAuthCookie(res) {
  const { maxAge: _maxAge, ...clearOptions } = getCookieOptions();
  res.clearCookie(getCookieName(), clearOptions);
}

export {
  getCookieName,
  getCookieOptions,
  generateToken,
  verifyToken,
  attachAuthCookie,
  clearAuthCookie,
};
