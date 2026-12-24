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
4. The Blueprint defaults all three roles to `psskb` / `psskb`. Before making the service public, replace each role's username and password with unique environment secrets.
5. Set the frontend `PYTHON_API_URL` to the Java API public base URL.
6. Set `ADMIN_SERVICE_TOKEN` to the same long random secret in both services. The frontend uses it when calling protected administrator routes; the API rejects those routes without it.
7. Set the Java service's `DATABASE_URL` to the clinic PostgreSQL database.
8. Open the deployed frontend URL and use the credentials configured for the selected role. With the unchanged demo defaults, all three roles use `psskb` / `psskb`.

The Render Blueprint enables writes for receptionist and administrator accounts so patient registration and appointment booking work. Doctor access remains read-only; doctor sessions cannot create patient records, bookings, or follow-ups.

## Environment variables

- `PORT`: Render sets this automatically.
- `PYTHON_API_URL`: external API base URL; defaults to `https://mediopdserver.onrender.com`.
- `LOGIN_USERNAME` and `LOGIN_PASSWORD`: receptionist credentials; default to `psskb` / `psskb`.
- `DOCTOR_LOGIN_USERNAME` and `DOCTOR_LOGIN_PASSWORD`: doctor credentials; default to `psskb` / `psskb`.
- `ADMIN_LOGIN_USERNAME` and `ADMIN_LOGIN_PASSWORD`: administrator credentials; default to `psskb` / `psskb`.
- `ADMIN_SERVICE_TOKEN`: shared secret that must match in the Node frontend and Java API Render services. Render prompts for it because the blueprint does not store the secret.

## Sessions and security

Sessions are stored in Node process memory. Restarting the service signs everyone out. `psskb` / `psskb` is a public shared demo credential; replace it with unique secrets before public deployment. Do not enter real patient information. The included login protection is suitable only for a demo, not a production healthcare deployment.

## If deployment fails

- If the service cannot start, check Render logs for Node.js startup errors.
- If API-backed screens fail, set `PYTHON_API_URL` and verify `<API_URL>/api/health`.
- If the Admin workspace reports that management is not configured, set the same `ADMIN_SERVICE_TOKEN` in both Render services and confirm the Java API has `DATABASE_URL`.
- If the health check fails, confirm that port 3000 is exposed and the `/login` route is reachable.
