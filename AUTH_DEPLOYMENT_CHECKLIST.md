# SENTINEL-X Auth Rollout Checklist

Date: April 18, 2026

This guide walks you through setting secrets, rebuilding services, logging in, and verifying auth + refresh behavior.

## 1. Set real secrets in environment file

Open file:
- .env.compose

Replace these values with strong secrets:
- POSTGRES_PASSWORD
- MINIO_ROOT_PASSWORD
- JWT_SECRET
- TRACKING_INGEST_API_KEY

Recommended PowerShell secret generation examples:
- [Convert]::ToBase64String((1..48 | ForEach-Object { Get-Random -Maximum 256 }))
- [guid]::NewGuid().ToString() + [guid]::NewGuid().ToString()

Use one generated value per secret field.

## 2. Verify required auth values exist

In .env.compose, ensure these keys are present:
- JWT_SECRET
- JWT_ALGORITHM=HS256
- ACCESS_TOKEN_EXPIRE_MINUTES=15
- REFRESH_TOKEN_EXPIRE_DAYS=7
- TRACKING_INGEST_API_KEY

## 3. Rebuild and restart backend stack

From project root:
- docker compose --env-file .env.compose up -d --build

If you see an error like "failed to connect to the docker API at npipe:////./pipe/dockerDesktopLinuxEngine", Docker Desktop is not running yet.

Fix on Windows:
1. Open Docker Desktop from the Start menu.
2. Wait until it says Docker Desktop is running.
3. If needed, start the service manually in an elevated PowerShell window:
	- Start-Service com.docker.service
4. Re-run the compose command.

Optional check that services are healthy:
- docker compose --env-file .env.compose ps

Optional logs if something fails:
- docker compose --env-file .env.compose logs api --tail 200

## 4. Start frontend if not running

From client folder:
- npm run dev

Open the app URL shown by Vite (usually http://localhost:5173).

## 5. Open admin login page

In browser:
- /admin/login

Example full URL:
- http://localhost:5173/admin/login

## 6. Login with seeded account

Use either:
- Admin account: ADM-0001 and PIN 0001
- Supervisor account: SUP-1001 and PIN 1001

Expected result:
- You are redirected to an admin page such as /admin/overview.

## 7. Verify route protection

Test while logged out:
1. Click Logout in header.
2. Try to open /admin/overview directly.

Expected result:
- You are redirected to /admin/login.

## 8. Verify protected API access after login

After login:
1. Open an admin module page (Compartment, NFC, Assignments, CCTV).
2. Confirm data loads.

Expected result:
- No 401 errors in browser console for normal requests.

## 9. Verify token refresh flow

Method A (quick simulation):
1. Login normally.
2. Open DevTools Application tab.
3. Delete localStorage item sentinelx_access_token only.
4. Navigate to another admin page.

Expected result:
- Frontend uses refresh token automatically, gets a new access token, and request succeeds.

Method B (natural expiry):
1. Keep session open for at least ACCESS_TOKEN_EXPIRE_MINUTES.
2. Trigger another admin API call by changing page.

Expected result:
- First call may get 401, interceptor refreshes token, request retries successfully.

## 10. Validate logout behavior

1. Click Logout.
2. Refresh browser and open an admin route.

Expected result:
- Redirected to /admin/login.

## 11. Common troubleshooting

If Docker compose cannot connect to the engine:
- Confirm Docker Desktop is open and finished starting.
- Confirm the service `com.docker.service` is running.
- If the Linux engine pipe is missing, restart Docker Desktop.
- Re-run `docker compose --env-file .env.compose up -d --build` after the service is running.

If login fails with 401:
- Confirm backend restarted after auth changes.
- Confirm seeded accounts exist in running database.
- Confirm JWT_SECRET is set and stable between restarts.

If refresh does not work:
- Confirm sentinelx_refresh_token exists in localStorage.
- Confirm /auth/refresh returns 200.
- Confirm refresh token is not revoked by logout.

If API requests fail from frontend:
- Confirm VITE_API_BASE_URL if backend is not localhost:8000.
- Confirm CORS and backend URL are correct.

## 12. Security follow-up for non-dev use

Before staging/production:
- Change seeded PINs and account IDs.
- Disable or remove default seeded credentials from startup logic.
- Rotate all secrets and store them securely.
- Restrict CORS origins.
- Enforce HTTPS.
