# Northstar ATM

A responsive ATM simulation with a React/Vite client and an Express/Mongoose API. Users sign in, register an ATM card, verify its registered Indian mobile number with an OTP, and authenticate the card before accessing balance inquiries, cash withdrawals and deposits, and paginated transaction history. It is a local demonstration only: it does not connect to a real bank or move real money.

## Requirements

- Node.js 20 or newer and npm
- MongoDB Community Server and `mongosh`
- MongoDB must run as a **replica set** because transaction processing updates the account, cash inventory, and transaction record atomically.

## Run locally (Windows PowerShell)

1. Start a single-node MongoDB replica set in a PowerShell window:

   ```powershell
   New-Item -ItemType Directory -Force C:\data\atm-mongo
   mongod --replSet rs0 --dbpath C:\data\atm-mongo --bind_ip localhost --port 27017
   ```

2. In a second PowerShell window, initialize the replica set once:

   ```powershell
   mongosh --host localhost:27017 --eval "rs.initiate()"
   ```

   Wait until the MongoDB prompt reports the node as primary.

3. From the project root, configure the API:

   ```powershell
   Copy-Item backend\.env.example backend\.env
   ```

   Edit `backend\.env` and replace `JWT_SECRET` with a private random value of at least 24 characters. Keep `.env` local; it is ignored by git.

4. Before seeding, set `DEMO_USERNAME`, `DEMO_PASSWORD`, and `DEMO_PIN` in `backend\.env` to fictional local values. The seed script has no default account password or ATM PIN. Keep these values private and do not commit `.env`. With SMS credentials unset in development, mobile verification uses an explicitly labelled mock OTP on the OTP screen.

5. Install dependencies, seed local demo data, and start both applications:

   ```powershell
   npm install
   npm install --prefix backend
   npm install --prefix frontend
   npm run seed
   npm run dev
   ```

6. Open [http://localhost:5173](http://localhost:5173). The API health check is [http://localhost:4000/api/health](http://localhost:4000/api/health).

In development, Vite forwards `/api` requests to the Express server on port 4000, so registration, login, and other API calls use the same origin as the frontend. For a separately hosted frontend, set `VITE_API_URL` to the backend origin (for example, `https://api.example.com` or `https://api.example.com/api`); the API client adds `/api` when it is omitted. Set `FRONTEND_ORIGINS` in `backend/.env` to the comma-separated list of frontend origins allowed by CORS.

The seed script requires the local username, password, and four-digit PIN to be set explicitly in `backend\.env`. Use fictional credentials only. For an existing demo database, rerun `npm run seed` to update the seeded card's bcrypt PIN hash to the configured PIN.

The application password and ATM PIN are bcrypt-hashed in MongoDB. Card numbers are stored as keyed HMAC digests, with only the last four digits retained for display. On API startup, any legacy full card numbers are converted to keyed digests before the API begins listening. Existing cardholders whose card has no registered mobile number should use **Add ATM card** and submit their existing card details to complete the upgrade; their account balance and card association are preserved. Set `DEMO_USERNAME`, `DEMO_PASSWORD`, and `DEMO_PIN` in `backend\.env` before running `npm run seed`. Re-running the seed updates the demo user's credentials and card links; existing account balances and ATM note counts are preserved.

To send OTPs through Twilio, set `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_PHONE_NUMBER` in `backend\.env`. Without those settings, mock OTP mode is available only outside production and is explicitly labelled in the UI. Set `OTP_MOCK_MODE=false` to disable mock mode locally. Set `CARD_NUMBER_PEPPER` to a stable private secret before handling real card data; if omitted, the API derives card-number digests from `JWT_SECRET`. Do not rotate either secret without a planned card-digest migration.

To build the frontend production bundle, run `npm run build`. To run only the API, use `npm start`.

## Production HTTPS

The Vite development server is for local development only. Deploy the production frontend (`frontend/dist`) behind a host or reverse proxy that serves it with a valid, domain-matched TLS certificate and redirects HTTP to HTTPS. Production frontend startup rejects an HTTP page origin or an HTTP `VITE_API_URL`; leave `VITE_API_URL` unset for a same-origin API or configure it with an `https://` API origin.

The API must either terminate TLS itself or run behind a trusted TLS-terminating reverse proxy:

- **Direct API TLS:** set `TLS_CERT_PATH` and `TLS_KEY_PATH` in `backend/.env` to the certificate chain and matching private key. The API starts an HTTPS server on `PORT`.
- **TLS-terminating proxy:** set `TRUST_PROXY_HOPS` to the exact number of trusted proxies in front of the API. Configure the edge proxy to redirect HTTP to HTTPS and set `X-Forwarded-Proto` correctly; restrict direct public access to the API process. The API rejects requests it does not identify as secure.

In production, set `FRONTEND_ORIGINS` to the HTTPS frontend origin(s). Session cookies are `Secure`, and the API sends HSTS. Obtain the certificate from your hosting provider or a certificate authority for the deployment domain; never commit the private key. The repository does not contain a production hostname or certificate. Local development continues to use HTTP on localhost and does not require TLS setup.

## Render and Vercel deployment

The root `render.yaml` defines the Render Node web service: root directory `backend`, build command `npm ci`, start command `npm start`, and health check `/api/health`. Create it as a Blueprint from the `main` branch. Enter `MONGODB_URI` and the existing `JWT_SECRET` in Render's environment settings; do not put their values in Git. Keep the existing `JWT_SECRET` and, if configured, `CARD_NUMBER_PEPPER` unchanged when reusing a database, because they are used for JWT signing and card-number digests. Render supplies `PORT`; `NODE_ENV`, `TRUST_PROXY_HOPS`, and production OTP behavior are declared in the Blueprint.

The Vercel project should use repository root directory `frontend`, the Vite preset, build command `npm run build`, and output directory `dist`. Because the application uses `SameSite=Strict` HTTP-only cookies, route API calls through a same-origin Vercel rewrite to the Render service rather than making browser requests directly to a different site. Set `VITE_API_URL=/api` in Vercel and add a `frontend/vercel.json` rewrite from `/api/:path*` to `https://<your-render-service>.onrender.com/api/:path*`, followed by the Vite SPA fallback rewrite to `/index.html`. After Vercel creates its production URL, set Render's `FRONTEND_ORIGINS` to that exact HTTPS origin.

The Blueprint intentionally does not seed or modify the existing database. Ensure the MongoDB deployment supports replica-set transactions and permits connections from Render. Production OTP delivery requires all three Twilio variables (`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_PHONE_NUMBER`) to be configured privately in Render; without them, mobile verification and dependent ATM flows remain unavailable.

## How it works

The React app calls the Express API with Axios and credentialed requests. Application login returns a short-lived JWT in an HTTP-only, same-site cookie; the JWT is not exposed to JavaScript. In production these cookies are also marked `Secure` and API requests require HTTPS. Users add a card with a four-digit ATM PIN, then verify the registered mobile number with a six-digit OTP (five-minute expiry, five attempts, and a 60-second resend cooldown) before entering their card number and PIN to start an ATM session. The API verifies the bcrypt PIN hash, card expiry and status, mobile-verification state, and associated account status, then issues a separate random ATM-session token in another HTTP-only cookie. Only a hash of this token is stored in MongoDB. Banking endpoints require both the valid application JWT and active ATM session, which is tied to the successful mobile verification. Application logout and ATM-session end both revoke the relevant session state and clear their cookies.

ATM authentication also offers camera capture and gallery selection for an optional card image. Cover card numbers, expiry, and CVV/security codes before capture. The browser re-encodes the preview to remove metadata; the authenticated image endpoint validates the type and size in memory, checks that the signed-in user has a registered card, then discards the bytes without storing a file or image reference. An image is never proof of ownership: card number and PIN verification remain required. Images are limited to 5 MB and JPG/JPEG, PNG, or WebP.

The **Add ATM card** page also has an optional on-device scanner for fictional demo cards. It reads a front-side image in the browser, but only fills details matching an allowlisted card (`5412751234123452` / DEMO USER / 12/29, `4000000000000002` / ALEX MORGAN / 12/35, or `9999990000000006` / JANE DOE / 11/34). OCR normalizes common character confusions and compares prominent, line-level card-number candidates rather than concatenating digits across the whole image. Other OCR text is discarded locally; the image and OCR text are not uploaded or logged. Mobile number and PIN must be entered manually, and the user must review and confirm the extracted fields before the existing authenticated card-registration request is made. Do not scan real cards or images containing PINs or security codes. Tesseract.js may download its OCR worker, engine, and English language data from its configured CDN; these are static OCR assets and the selected image remains in the browser.

Withdrawal and deposit requests require an `Idempotency-Key`. The transaction service uses a MongoDB session transaction to update the account, adjust ATM note counts for withdrawals, and write the transaction history record as one unit. If any part fails, the database rolls back the full operation. A unique index on the customer and idempotency key prevents duplicate requests. ATM withdrawals dispense available ₹500, ₹200, and ₹100 notes; failed business transactions are retained in history without changing the balance or cash inventory.

## Important files

- `backend/src/server.js` — API setup, middleware, routes, and startup.
- `backend/src/models/` — Mongoose models and indexes for customers, cards, accounts, ATM sessions, OTP verifications, ATMs, and transactions.
- `backend/src/models/MobileVerification.js` — expiring, attempt-limited OTP verification state.
- `backend/src/services/cardManagementService.js` — card registration, OTP delivery and verification, card masking, and PIN changes.
- `backend/src/routes/cardRoutes.js` — authenticated card-management endpoints.
- `backend/src/models/AtmSession.js` — ATM-session ownership, status, token hash, and expiry.
- `backend/src/middleware/auth.js` — separate application JWT and active ATM-session middleware.
- `backend/src/services/authService.js` — registration validation, password hashing/verification, and JWT issuance.
- `backend/src/routes/authRoutes.js` — public registration and login endpoints plus authenticated session routes.
- `backend/src/services/atmSessionService.js` — ATM card/PIN and mobile verification, attempt limits, expiry validation, and session lifecycle.
- `backend/src/services/cashDispenser.js` — bounded denomination selection for ATM cash.
- `backend/src/services/transactionService.js` — atomic, idempotent deposits and withdrawals.
- `backend/src/seed.js` — creates or resets the local customer, demo card, account, and ATM.
- `frontend/src/App.jsx` — client routes and session-gated application shell.
- `frontend/src/pages/` — login, account overview, card management, mobile/OTP verification, ATM services, deposits/withdrawals, and history screens.
- `frontend/src/pages/RegistrationPage.jsx` — account registration form with client-side validation.
- `frontend/src/context/AuthContext.jsx` — client-side application/ATM session bootstrap and state.
- `frontend/src/services/api.js` — Axios client and API error presentation.

## API

| Method | Endpoint | Access |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Public |
| `POST` | `/api/auth/login` | Public |
| `GET` | `/api/auth/me` | Application session |
| `POST` | `/api/auth/logout` | Application session |
| `POST` | `/api/cards/add` | Application session |
| `GET` | `/api/cards/my-card` | Application session; masked card and mobile numbers |
| `POST` | `/api/cards/verify-image` | Application session; transient validation only, image is discarded |
| `POST` | `/api/cards/verify-mobile` | Application session |
| `POST` | `/api/cards/verify-otp` | Application session |
| `POST` | `/api/cards/resend-otp` | Application session; cooldown enforced |
| `PUT` | `/api/cards/change-pin` | Application + verified ATM session |
| `POST` | `/api/atm/verify-card` | Application session; verifies card, PIN, and starts ATM session |
| `POST` | `/api/atm/authenticate` | Application session |
| `POST` | `/api/atm/end-session` | Application session |
| `GET` | `/api/account/balance` | Application + ATM session |
| `POST` | `/api/transactions/withdraw` | Application + ATM session + `Idempotency-Key` |
| `POST` | `/api/transactions/deposit` | Application + ATM session + `Idempotency-Key` |
| `GET` | `/api/transactions/history` | Application + ATM session |
| `GET` | `/api/atm/cash-inventory` | Application + ATM session |

`/api/atm/authenticate` remains available as a backward-compatible alias for `/api/atm/verify-card`.

Amounts are whole-number Indian rupees. Withdrawals must be multiples of ₹100. The demo ATM inventory is seeded with 100 notes of each supported denomination. Its ID is configured by `ATM_ID` in `backend/.env`.

Registration creates an application account; the user can then sign in with their username and password. Passwords must be at least eight characters and include uppercase and lowercase letters, a number, and a symbol. Passwords are bcrypt-hashed before storage, and duplicate usernames or email addresses are rejected. Login continues to issue the JWT in an HTTP-only cookie; it is not exposed to frontend JavaScript.
