# Authentication & RBAC System (MongoDB + bcrypt + JWT + HttpOnly Cookie)

## Authentication & Authorization Flowchart

```mermaid
flowchart TD
    Start([Client Request]) --> Action{Action?}

    %% Registration Flow
    Action -->|POST /api/auth/register| RegValidate[Validate name, email, password]
    RegValidate --> RegCheck{Email already exists?}
    RegCheck -->|Yes| Reg409[Return 409 Conflict]
    RegCheck -->|No| HashPwd[Hash password using bcrypt]
    HashPwd --> SaveDB[Store user details in MongoDB]
    SaveDB --> Reg201[Return 201 Created without password]

    %% Login Flow
    Action -->|POST /api/auth/login| LoginValidate[Validate email & password]
    LoginValidate --> FindUser[Find user in MongoDB by email]
    FindUser --> UserFound{User exists?}
    UserFound -->|No| Login401[Return 401 Invalid credentials]
    UserFound -->|Yes| ComparePwd[Compare password with hash using bcrypt]
    ComparePwd --> Match{Password matches?}
    Match -->|No| Login401
    Match -->|Yes| SignJWT[Generate JWT with userId & role]
    SignJWT --> SetCookie[Store JWT in HttpOnly cookie]
    SetCookie --> Login200[Return 200 OK with user profile]

    %% Protected Route & RBAC Flow
    Action -->|GET Protected Route| ReadCookie[Read JWT from HttpOnly cookie]
    ReadCookie --> HasToken{Cookie & JWT present?}
    HasToken -->|No| Auth401[Return 401 Unauthorized]
    HasToken -->|Yes| VerifyJWT[Verify JWT signature & expiration]
    VerifyJWT --> ValidJWT{Token valid?}
    ValidJWT -->|No| Auth401
    ValidJWT -->|Yes| IdentifyUser[Load user from MongoDB & attach req.user]
    IdentifyUser --> UserActive{User still exists?}
    UserActive -->|No| Auth401
    UserActive -->|Yes| NeedRBAC{Route requires specific role?}
    NeedRBAC -->|No| AllowAccess[Allow access to protected resource]
    NeedRBAC -->|Yes| CheckRole{req.user.role in allowedRoles?}
    CheckRole -->|No| RBAC403[Return 403 Forbidden]
    CheckRole -->|Yes| AllowAccess

    %% Logout Flow
    Action -->|POST /api/auth/logout| ClearCookie[Clear HttpOnly JWT cookie]
    ClearCookie --> Logout200[Return 200 Logged out]
```

## Folder Structure

```text
day(8)/
├── .env.example
├── .gitignore
├── package.json
├── README.md
├── pulseworks-frontend/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── api/
│       │   └── client.js
│       ├── App.css
│       ├── App.jsx
│       └── main.jsx
├── src/
│   ├── config/
│   │   └── db.js
│   ├── models/
│   │   └── User.js
│   ├── utils/
│   │   └── token.js
│   ├── middleware/
│   │   ├── authMiddleware.js
│   │   └── roleMiddleware.js
│   ├── controllers/
│   │   ├── authController.js
│   │   └── protectedController.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   └── protectedRoutes.js
│   ├── app.js
│   └── server.js
└── tests/
    └── auth.test.js
```

## React frontend

The Vite/React app in `pulseworks-frontend/` provides account registration and sign-in, a protected dashboard, and role-aware moderator/admin access cards. It uses the existing API and its HttpOnly authentication cookie; Vite proxies `/api` requests to the backend on port 5000 during development.

Start the backend from the project root after configuring `.env` and MongoDB:

```sh
npm install
npm run dev
```

In another terminal, start the frontend:

```sh
cd pulseworks-frontend
npm install
npm run dev
```

To point the frontend at a separately hosted API, set `VITE_API_BASE_URL` to its `/api` base URL. That deployment must allow credentialed requests from the frontend origin.

## Endpoints

- `POST /api/auth/register` — Register a new user (`name`, `email`, `password`, optional `role`)
- `POST /api/auth/login` — Login with `email` & `password`, sets HttpOnly JWT cookie
- `GET /api/auth/me` — Protected route returning the identified logged-in user
- `POST /api/auth/logout` — Clears the HttpOnly cookie
- `DELETE /api/auth/me` — Permanently deletes the authenticated user's account and clears the cookie
- `GET /api/protected/dashboard` — Any authenticated user (`user` or `admin`)
- `GET /api/protected/admin` — Role-based access control (`admin` only)
