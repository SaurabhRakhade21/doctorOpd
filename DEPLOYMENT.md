# Public demo deployment

This guide covers the Node.js frontend/login gateway and its Java API service.

## Services

- Render runs the Dockerized Node.js web service.
- `PYTHON_API_URL` points to the Java API service; the existing name is retained for compatibility.
- The Java API service connects to PostgreSQL through `DATABASE_URL`.

## Before you start

1. Create a GitHub repository and push this project.
2. Create a Render account.
3. Deploy the Java `MediOpdServer` service and the Node frontend as separate Render services.

## Deploy with the Render Blueprint

1. Sign in to Render and choose **New → Blueprint**.
2. Connect the GitHub repository.
3. Render finds `render.yaml` and builds with `Dockerfile`.
4. The Blueprint defaults the administrator login to `psskb` / `psskb`. Before making the service public, replace it with a unique administrator credential. Create doctor and receptionist accounts from the Admin workspace.
5. Set the frontend `PYTHON_API_URL` to the Java API public base URL.
6. The Java API verifies administrator sessions against the Node frontend using `ADMIN_SESSION_VERIFY_URL`. The current Render Blueprint sets it to the frontend's `/auth/verify-session` endpoint; it is a URL, not a secret.
7. Set the Java service's `DATABASE_URL` to the clinic PostgreSQL database.
8. Open the deployed frontend URL. Sign in as administrator with the configured administrator credential, then create doctor and receptionist accounts in the Admin workspace before those staff members sign in.

The Render Blueprint enables receptionist patient registration and appointment booking. Doctors can admit patients into available configured rooms, assign an active nurse or compounder, and discharge patients; other doctor writes remain blocked. Room inventory and care team members are configured from the Admin workspace.

## Environment variables

- `PORT`: Render sets this automatically.
- `PYTHON_API_URL`: external API base URL; defaults to `https://mediopdserver.onrender.com`.
- `ADMIN_LOGIN_USERNAME` and `ADMIN_LOGIN_PASSWORD`: administrator credentials; default to `psskb` / `psskb`.
- `ADMIN_SESSION_VERIFY_URL`: Node frontend session verification URL used by the Java API. The Java Render Blueprint provides the current frontend URL by default.

## Sessions and security

Sessions are stored in Node process memory. Restarting the service signs everyone out. The administrator `psskb` / `psskb` credential is public demo access; replace it with a unique credential before public deployment. Doctor and receptionist accounts have individual passwords set when an administrator creates them. Do not enter real patient information. The included login protection is suitable only for a demo, not a production healthcare deployment.

## If deployment fails

- If the service cannot start, check Render logs for Node.js startup errors.
- If API-backed screens fail, set `PYTHON_API_URL` and verify `<API_URL>/api/health`.
- If the Admin workspace cannot load, confirm the Java API has `DATABASE_URL` and `ADMIN_SESSION_VERIFY_URL` points to the deployed Node frontend's `/auth/verify-session` endpoint.
- If the health check fails, confirm that port 3000 is exposed and the `/login` route is reachable.
