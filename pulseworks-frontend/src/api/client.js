const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api';

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  });

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error('The server returned an invalid response.');
  }

  if (!response.ok) {
    const error = new Error(payload.message || `Request failed (${response.status}).`);
    error.status = response.status;
    throw error;
  }

  return payload;
}

export const authApi = {
  currentUser: () => request('/auth/me'),
  login: (credentials) =>
    request('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    }),
  register: (details) =>
    request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(details),
    }),
  logout: () => request('/auth/logout', { method: 'POST' }),
};

export const protectedApi = {
  dashboard: () => request('/protected/dashboard'),
  moderator: () => request('/protected/moderator'),
  admin: () => request('/protected/admin'),
};
