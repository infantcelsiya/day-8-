import { describe, it, afterEach, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { IncomingMessage, ServerResponse } from 'node:http';
import { PassThrough } from 'node:stream';
import bcrypt from 'bcrypt';
import { app } from '../src/app.js';
import { User } from '../src/models/User.js';

process.env.JWT_SECRET = 'test_jwt_secret_key_for_verification_12345';
process.env.JWT_EXPIRES_IN = '1h';
process.env.COOKIE_NAME = 'token';
process.env.NODE_ENV = 'test';

/**
 * Invoke the Express app in-process without binding a network socket.
 */
function request(targetApp, { method = 'GET', path = '/', headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const socket = new PassThrough();
    const req = new IncomingMessage(socket);
    req.method = method;
    req.url = path;
    req.headers = { ...headers };

    let payload = '';
    if (body !== undefined) {
      payload = JSON.stringify(body);
      req.headers['content-type'] = 'application/json';
      req.headers['content-length'] = Buffer.byteLength(payload).toString();
    }

    const res = new ServerResponse(req);
    const chunks = [];
    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);

    res.write = (chunk, encoding, cb) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
      return origWrite(chunk, encoding, cb);
    };

    res.end = (chunk, encoding, cb) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
      const rawBody = Buffer.concat(chunks).toString('utf8');
      let parsedBody = rawBody;
      try {
        parsedBody = rawBody ? JSON.parse(rawBody) : null;
      } catch {
        // Keep raw string if response is not JSON
      }

      const rawSetCookie = res.getHeader('set-cookie');
      const setCookie = Array.isArray(rawSetCookie)
        ? rawSetCookie
        : rawSetCookie
          ? [rawSetCookie]
          : [];

      resolve({
        status: res.statusCode,
        headers: res.getHeaders(),
        setCookie,
        body: parsedBody,
      });
      return origEnd(chunk, encoding, cb);
    };

    res.on('error', reject);
    targetApp(req, res);

    if (payload) {
      req.push(payload);
    }
    req.push(null);
  });
}

describe('Auth, JWT HttpOnly Cookie & RBAC End-to-End Flow', () => {
  const usersById = new Map();
  const usersByEmail = new Map();

  afterEach(() => {
    mock.restoreAll();
  });

  beforeEach(() => {
    mock.restoreAll();
    usersById.clear();
    usersByEmail.clear();

    mock.method(User, 'findOne', (query) => {
      const found = usersByEmail.get(query.email) || null;
      const makeResult = (includePassword) => {
        if (!found) return null;
        const doc = new User(found);
        doc._id = found._id;
        doc.isNew = false;
        if (!includePassword) {
          doc.password = undefined;
        }
        return doc;
      };

      return {
        select(fields) {
          const includePassword = typeof fields === 'string' && fields.includes('+password');
          return Promise.resolve(makeResult(includePassword));
        },
        then(resolve, reject) {
          return Promise.resolve(makeResult(false)).then(resolve, reject);
        },
      };
    });

    mock.method(User, 'create', async (data) => {
      const doc = new User(data);
      await doc.validate();
      const hashedPassword = await bcrypt.hash(data.password, 10);
      const stored = {
        _id: doc._id,
        name: doc.name,
        email: doc.email,
        password: hashedPassword,
        role: doc.role,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      usersById.set(stored._id.toString(), stored);
      usersByEmail.set(stored.email, stored);

      const resultDoc = new User(stored);
      resultDoc._id = stored._id;
      resultDoc.isNew = false;
      return resultDoc;
    });

    mock.method(User, 'findById', async (id) => {
      const stored = usersById.get(String(id));
      if (!stored) return null;
      const doc = new User(stored);
      doc._id = stored._id;
      doc.isNew = false;
      doc.password = undefined;
      return doc;
    });

    mock.method(User, 'deleteOne', async ({ _id }) => {
      const stored = usersById.get(String(_id));
      if (!stored) return { deletedCount: 0 };
      usersById.delete(String(_id));
      usersByEmail.delete(stored.email);
      return { deletedCount: 1 };
    });
  });

  it('registers a user with bcrypt-hashed password and stores them without leaking password', async () => {
    const res = await request(app, {
      method: 'POST',
      path: '/api/auth/register',
      body: {
        name: 'Alice',
        email: 'Alice@Example.com',
        password: 'SecretPassword123',
      },
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.user.email, 'alice@example.com');
    assert.equal(res.body.user.role, 'user');
    assert.equal(res.body.user.password, undefined);

    const stored = usersByEmail.get('alice@example.com');
    assert.ok(stored);
    assert.notEqual(stored.password, 'SecretPassword123');
    assert.equal(await bcrypt.compare('SecretPassword123', stored.password), true);
  });

  it('prevents duplicate registration for the same email', async () => {
    await request(app, {
      method: 'POST',
      path: '/api/auth/register',
      body: {
        name: 'Alice',
        email: 'alice@example.com',
        password: 'SecretPassword123',
      },
    });

    const dupRes = await request(app, {
      method: 'POST',
      path: '/api/auth/register',
      body: {
        name: 'Alice 2',
        email: 'alice@example.com',
        password: 'SecretPassword123',
      },
    });

    assert.equal(dupRes.status, 409);
  });

  it('logs in with bcrypt comparison, issues JWT in HttpOnly cookie, identifies user, enforces RBAC, and logs out', async () => {
    // 1. Register regular user and admin user
    await request(app, {
      method: 'POST',
      path: '/api/auth/register',
      body: {
        name: 'Regular User',
        email: 'user@example.com',
        password: 'UserPass123!',
        role: 'user',
      },
    });

    await request(app, {
      method: 'POST',
      path: '/api/auth/register',
      body: {
        name: 'Admin User',
        email: 'admin@example.com',
        password: 'AdminPass123!',
        role: 'admin',
      },
    });

    // 2. Reject invalid password
    const badLogin = await request(app, {
      method: 'POST',
      path: '/api/auth/login',
      body: {
        email: 'user@example.com',
        password: 'WrongPassword',
      },
    });
    assert.equal(badLogin.status, 401);

    // 3. Reject protected route without cookie
    const unauthRes = await request(app, {
      method: 'GET',
      path: '/api/auth/me',
    });
    assert.equal(unauthRes.status, 401);

    // 4. Login as regular user & verify HttpOnly cookie
    const userLogin = await request(app, {
      method: 'POST',
      path: '/api/auth/login',
      body: {
        email: 'user@example.com',
        password: 'UserPass123!',
      },
    });
    assert.equal(userLogin.status, 200);
    assert.equal(userLogin.setCookie.length, 1);
    assert.match(userLogin.setCookie[0], /token=/);
    assert.match(userLogin.setCookie[0], /HttpOnly/i);
    const userCookieHeader = userLogin.setCookie[0].split(';')[0];

    // 5. Identify logged-in user (/api/auth/me)
    const meRes = await request(app, {
      method: 'GET',
      path: '/api/auth/me',
      headers: { cookie: userCookieHeader },
    });
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.user.email, 'user@example.com');
    assert.equal(meRes.body.user.role, 'user');

    // 6. Access general protected route as regular user
    const dashRes = await request(app, {
      method: 'GET',
      path: '/api/protected/dashboard',
      headers: { cookie: userCookieHeader },
    });
    assert.equal(dashRes.status, 200);

    // 7. RBAC denies regular user from moderator & admin routes (403 Forbidden)
    const forbiddenMod = await request(app, {
      method: 'GET',
      path: '/api/protected/moderator',
      headers: { cookie: userCookieHeader },
    });
    assert.equal(forbiddenMod.status, 403);

    const forbiddenAdmin = await request(app, {
      method: 'GET',
      path: '/api/protected/admin',
      headers: { cookie: userCookieHeader },
    });
    assert.equal(forbiddenAdmin.status, 403);

    // 7b. Reject tampered JWT cookie
    const tamperedRes = await request(app, {
      method: 'GET',
      path: '/api/auth/me',
      headers: { cookie: 'token=invalid.jwt.value' },
    });
    assert.equal(tamperedRes.status, 401);

    // 8. Login as admin and verify RBAC allows both moderator & admin routes
    const adminLogin = await request(app, {
      method: 'POST',
      path: '/api/auth/login',
      body: {
        email: 'admin@example.com',
        password: 'AdminPass123!',
      },
    });
    assert.equal(adminLogin.status, 200);
    const adminCookieHeader = adminLogin.setCookie[0].split(';')[0];

    const allowedMod = await request(app, {
      method: 'GET',
      path: '/api/protected/moderator',
      headers: { cookie: adminCookieHeader },
    });
    assert.equal(allowedMod.status, 200);

    const allowedAdmin = await request(app, {
      method: 'GET',
      path: '/api/protected/admin',
      headers: { cookie: adminCookieHeader },
    });
    assert.equal(allowedAdmin.status, 200);
    assert.equal(allowedAdmin.body.accessedBy.role, 'admin');

    // 9. Logout clears the HttpOnly cookie
    const logoutRes = await request(app, {
      method: 'POST',
      path: '/api/auth/logout',
      headers: { cookie: userCookieHeader },
    });
    assert.equal(logoutRes.status, 200);
    assert.equal(logoutRes.setCookie.length, 1);
    assert.match(logoutRes.setCookie[0], /token=;/);
  });

  it('deletes only the authenticated user account and clears the auth cookie', async () => {
    await request(app, {
      method: 'POST',
      path: '/api/auth/register',
      body: {
        name: 'Delete Me',
        email: 'delete@example.com',
        password: 'SecretPassword123',
      },
    });

    const loginRes = await request(app, {
      method: 'POST',
      path: '/api/auth/login',
      body: {
        email: 'delete@example.com',
        password: 'SecretPassword123',
      },
    });
    const cookie = loginRes.setCookie[0].split(';')[0];

    const deleteRes = await request(app, {
      method: 'DELETE',
      path: '/api/auth/me',
      headers: { cookie },
    });

    assert.equal(deleteRes.status, 200);
    assert.equal(deleteRes.body.success, true);
    assert.equal(usersByEmail.has('delete@example.com'), false);
    assert.match(deleteRes.setCookie[0], /token=;/);

    const meRes = await request(app, {
      method: 'GET',
      path: '/api/auth/me',
      headers: { cookie },
    });
    assert.equal(meRes.status, 401);
  });
});
