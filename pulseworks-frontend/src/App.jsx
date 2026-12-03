import { useCallback, useEffect, useState } from 'react';
import { authApi, protectedApi } from './api/client.js';

function getTodayLabel() {
  return new Intl.DateTimeFormat('en', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(new Date()).toUpperCase();
}

function Brand({ compact = false }) {
  return (
    <a className={`brand${compact ? ' brand--compact' : ''}`} href="/" aria-label="Pulseworks home">
      <span className="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 32 32" fill="none">
          <path d="M5 17h5l3-8 5 15 3-7h6" />
        </svg>
      </span>
      <span>pulseworks</span>
    </a>
  );
}

function Icon({ name, size = 20 }) {
  const paths = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
    shield: <><path d="M12 3 19 6v5c0 4.5-2.9 7.6-7 10-4.1-2.4-7-5.5-7-10V6l7-3Z" /><path d="m9 12 2 2 4-4" /></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" /></>,
    arrow: <><path d="M7 17 17 7M7 7h10v10" /></>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3" /><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    lock: <><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 1 1 8 0v3" /></>,
  };

  return (
    <svg
      aria-hidden="true"
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}

function AuthScreen({ onAuthenticated }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const isRegistering = mode === 'register';

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  function switchMode(nextMode) {
    setMode(nextMode);
    setError('');
    setNotice('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    setSubmitting(true);

    try {
      if (isRegistering) {
        await authApi.register({
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
        });
        setForm((current) => ({ ...current, password: '' }));
        setMode('login');
        setNotice('Your account is ready. Sign in to open your workspace.');
      } else {
        const result = await authApi.login({
          email: form.email.trim(),
          password: form.password,
        });
        onAuthenticated(result.user);
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-layout">
      <section className="auth-panel">
        <Brand />
        <div className="auth-content">
          <div className="eyebrow"><span className="eyebrow-dot" /> YOUR WORKSPACE, IN SYNC</div>
          <h1>{isRegistering ? 'Make room for\nyour best work.' : 'Good work starts\nwith a clear view.'}</h1>
          <p className="auth-description">
            {isRegistering
              ? 'Create your account and bring everything you need into one focused space.'
              : 'Sign in to pick up where you left off and see what your team is working on.'}
          </p>

          <div className="auth-card">
            <div className="auth-card-heading">
              <div>
                <h2>{isRegistering ? 'Create your account' : 'Welcome back'}</h2>
                <p>{isRegistering ? 'It takes less than a minute.' : 'Enter your details to sign in.'}</p>
              </div>
              <span className="auth-card-icon"><Icon name="lock" size={19} /></span>
            </div>

            {notice && <p className="notice-message" role="status">{notice}</p>}
            {error && <p className="error-message" role="alert">{error}</p>}

            <form className="auth-form" onSubmit={handleSubmit}>
              {isRegistering && (
                <label className="field">
                  <span>Your name</span>
                  <input
                    autoComplete="name"
                    name="name"
                    onChange={updateField}
                    placeholder="e.g. Alex Morgan"
                    required
                    minLength={2}
                    maxLength={80}
                    value={form.name}
                  />
                </label>
              )}
              <label className="field">
                <span>Email address</span>
                <input
                  autoComplete="email"
                  name="email"
                  type="email"
                  onChange={updateField}
                  placeholder="you@company.com"
                  required
                  value={form.email}
                />
              </label>
              <label className="field">
                <span>Password</span>
                <input
                  autoComplete={isRegistering ? 'new-password' : 'current-password'}
                  name="password"
                  type="password"
                  onChange={updateField}
                  placeholder="At least 6 characters"
                  required
                  minLength={6}
                  value={form.password}
                />
              </label>
              <button className="button button--primary button--full" disabled={submitting} type="submit">
                {submitting
                  ? 'Please wait…'
                  : isRegistering
                    ? 'Create account'
                    : 'Sign in to your workspace'}
                {!submitting && <span aria-hidden="true">→</span>}
              </button>
            </form>

            <p className="auth-switch">
              {isRegistering ? 'Already have an account?' : 'New to Pulseworks?'}{' '}
              <button
                className="text-button"
                onClick={() => switchMode(isRegistering ? 'login' : 'register')}
                type="button"
              >
                {isRegistering ? 'Sign in' : 'Create an account'}
              </button>
            </p>
          </div>
          <p className="auth-footnote"><Icon name="shield" size={16} /> Your account is protected with secure, HttpOnly sessions.</p>
        </div>
        <footer className="auth-footer"><span>© 2025 Pulseworks</span><span>Less noise. More momentum.</span></footer>
      </section>

      <aside className="auth-visual" aria-label="A preview of the Pulseworks workspace">
        <div className="visual-orbit visual-orbit--one" />
        <div className="visual-orbit visual-orbit--two" />
        <div className="visual-topline"><span>{getTodayLabel()}</span><span className="live-status"><i /> YOUR WORKSPACE</span></div>
        <div className="visual-center">
          <div className="visual-kicker">A LITTLE MORE CLARITY</div>
          <div className="visual-title">Good things<br />are in motion<span>.</span></div>
          <p>Your people, projects, and progress —<br />all moving in the same direction.</p>
          <div className="preview-card">
            <div className="preview-card-top"><span className="preview-icon"><Icon name="grid" size={18} /></span><span className="preview-menu">···</span></div>
            <div className="preview-label">ACCOUNT SECURITY</div>
            <div className="preview-value">Session protected <span>✓</span></div>
            <div className="preview-bars" aria-hidden="true">
              <i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i />
            </div>
            <div className="preview-meta"><span>Team progress</span><span>Updated just now</span></div>
          </div>
        </div>
        <div className="visual-bottom"><span>MADE FOR THE WAY YOU WORK</span><span>01 — 03</span></div>
      </aside>
    </main>
  );
}

function Dashboard({ user, onLogout }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const canModerate = ['moderator', 'admin'].includes(user.role);

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      setLoading(true);
      setError('');
      try {
        const [dashboard, moderator, admin] = await Promise.all([
          protectedApi.dashboard(),
          canModerate ? protectedApi.moderator() : Promise.resolve(null),
          user.role === 'admin' ? protectedApi.admin() : Promise.resolve(null),
        ]);
        if (active) setData({ dashboard, moderator, admin });
      } catch (requestError) {
        if (active) setError(requestError.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDashboard();
    return () => { active = false; };
  }, [canModerate, refresh, user.role]);

  const initials = user.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <Brand compact />
        <div className="sidebar-label">WORKSPACE</div>
        <nav className="sidebar-nav" aria-label="Main navigation">
          <a className="nav-item nav-item--active" href="#overview"><Icon name="grid" /><span>Overview</span></a>
          <a className="nav-item" href="#access"><Icon name="shield" /><span>Access & roles</span></a>
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-note"><span className="sidebar-note-icon"><Icon name="check" size={17} /></span><div><strong>Session active</strong><span>Your account is protected.</span></div></div>
          <button className="nav-item logout-button" onClick={onLogout} type="button"><Icon name="logout" /><span>Sign out</span></button>
        </div>
      </aside>

      <section className="dashboard-main" id="overview">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><b>/</b><strong>Overview</strong></div>
          <div className="profile"><div className="profile-copy"><strong>{user.name}</strong><span>{user.role}</span></div><div className="avatar" aria-label={`Signed in as ${user.name}`}>{initials}</div></div>
        </header>

        <div className="dashboard-content">
          <div className="dashboard-heading">
            <div><div className="eyebrow"><span className="eyebrow-dot" /> YOUR PULSEWORKS</div><h1>Your workspace<span>.</span></h1><p>A clear view of your account and access.</p></div>
            <button className="button button--quiet" onClick={() => setRefresh((value) => value + 1)} disabled={loading} type="button">
              <span className={loading ? 'refresh-icon refresh-icon--spinning' : 'refresh-icon'}>↻</span> Refresh
            </button>
          </div>

          {error && <div className="error-message dashboard-error" role="alert">{error}</div>}
          {loading && <div className="loading-card" role="status">Loading your workspace…</div>}

          {!loading && data && (
            <>
              <section className="welcome-card">
                <div className="welcome-copy"><span className="welcome-label">{getTodayLabel()}</span><h2>{data.dashboard.message}</h2><p>You're signed in and your workspace is ready when you are.</p></div>
                <div className="welcome-art" aria-hidden="true"><div className="welcome-art-circle"><span>✳</span></div></div>
              </section>

              <div className="section-heading" id="access"><div><h2>Your access</h2><p>Permissions are managed securely for your account.</p></div><span className="secure-tag"><Icon name="lock" size={14} /> SESSION SECURE</span></div>
              <div className="access-grid">
                <article className="access-card">
                  <div className="access-card-top"><span className="access-icon access-icon--lavender"><Icon name="users" /></span><span className="access-status"><i /> ACTIVE</span></div>
                  <h3>Workspace member</h3><p>Access your personal dashboard and account.</p>
                  <div className="access-card-footer"><span>GENERAL ACCESS</span><span className="role-pill">{user.role}</span></div>
                </article>
                <article className="access-card">
                  <div className="access-card-top"><span className="access-icon access-icon--mint"><Icon name="shield" /></span><span className="access-status"><i /> {canModerate ? 'ACTIVE' : 'RESTRICTED'}</span></div>
                  <h3>Moderator tools</h3><p>{canModerate ? data.moderator.message : 'Moderator permissions are not assigned to this account.'}</p>
                  <div className="access-card-footer"><span>MODERATOR ACCESS</span><span className={`role-pill${canModerate ? ' role-pill--active' : ''}`}>{canModerate ? 'Enabled' : 'Not assigned'}</span></div>
                </article>
                <article className="access-card">
                  <div className="access-card-top"><span className="access-icon access-icon--peach"><Icon name="shield" /></span><span className="access-status"><i className={user.role === 'admin' ? '' : 'status-dot--muted'} /> {user.role === 'admin' ? 'ACTIVE' : 'RESTRICTED'}</span></div>
                  <h3>Admin controls</h3><p>{data.admin ? data.admin.message : 'Admin permissions are limited to workspace administrators.'}</p>
                  <div className="access-card-footer"><span>ADMIN ACCESS</span><span className={`role-pill${user.role === 'admin' ? ' role-pill--active' : ''}`}>{user.role === 'admin' ? 'Enabled' : 'Not assigned'}</span></div>
                </article>
              </div>

              <section className="account-card">
                <div className="account-card-heading"><div><h2>Account details</h2><p>Your profile and active role.</p></div><span className="account-id">PROFILE</span></div>
                <div className="account-details">
                  <div><span>FULL NAME</span><strong>{user.name}</strong></div>
                  <div><span>EMAIL ADDRESS</span><strong>{user.email}</strong></div>
                  <div><span>ACCOUNT ROLE</span><strong className="role-pill role-pill--active">{user.role}</strong></div>
                </div>
              </section>
            </>
          )}
          <footer className="dashboard-footer"><span>© 2025 Pulseworks</span><span>Built for better workdays.</span></footer>
        </div>
      </section>
    </main>
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  const [sessionState, setSessionState] = useState('loading');
  const [sessionError, setSessionError] = useState('');
  const [logoutError, setLogoutError] = useState('');

  const checkSession = useCallback(async () => {
    try {
      const result = await authApi.currentUser();
      setUser(result.user);
      setSessionError('');
    } catch (requestError) {
      if (requestError.status === 401) {
        setUser(null);
        setSessionError('');
      } else {
        setSessionError(requestError.message);
      }
    } finally {
      setSessionState('ready');
    }
  }, []);

  useEffect(() => { checkSession(); }, [checkSession]);

  async function handleLogout() {
    setLogoutError('');
    try {
      await authApi.logout();
      setUser(null);
    } catch (requestError) {
      setLogoutError(requestError.message);
    }
  }

  if (sessionState === 'loading') {
    return <main className="app-loading" role="status"><span className="brand-mark"><svg viewBox="0 0 32 32" fill="none"><path d="M5 17h5l3-8 5 15 3-7h6" /></svg></span><span>Getting your workspace ready…</span></main>;
  }

  if (sessionError) {
    return <main className="session-error"><Brand /><div className="error-message" role="alert">{sessionError}</div><button className="button button--primary" onClick={checkSession} type="button">Try again</button></main>;
  }

  return user
    ? <><Dashboard user={user} onLogout={handleLogout} />{logoutError && <div className="toast-error" role="alert">{logoutError}</div>}</>
    : <AuthScreen onAuthenticated={setUser} />;
}
