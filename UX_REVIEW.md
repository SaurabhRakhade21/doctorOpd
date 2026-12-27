# UX, accessibility and rollout review

## Changes implemented

- Follow-up cancellation now gives the exact **“Action cancelled.”** message, without a page reload. The toast fades away after three seconds and respects reduced-motion settings.
- Reception, doctor and administrator sign-in pages share one small form and have separate URLs and visual themes. Client-side checks focus the missing field and announce the problem to assistive technology.
- Doctor sign-ins can manage admission and discharge for patients under their linked doctor profile; other doctor writes remain blocked at the API proxy. Administrator sign-ins can use **Remember Me**, which extends the HttpOnly session cookie and server-side idle limit to 30 days. Doctor and reception sessions remain limited to 30 minutes.
- The dashboard uses a skip link, exposes the current navigation item to assistive technology, and gives EHR tabs arrow-key, Home and End navigation. Forced-colors and reduced-motion settings are supported.
- Removed the remote Google Fonts request so page rendering does not wait on a third-party font service. Static assets use ETags and one-hour caching; HTML stays revalidated.
- Admin workflows use PostgreSQL staff accounts, linked doctor profiles, review history and creator attribution for new patient registrations and bookings. The schema initializer applies the additive columns and tables at API startup; browser sessions still remain in Node process memory.

## Review findings

- The app already has responsive breakpoints for phone and tablet layouts. Dense appointment and EHR tables use horizontal scrolling on narrow screens; keep that behavior and check that the first key patient/action columns remain discoverable.
- There are no image assets to compress. The largest removable front-end dependency was the remote font request. There is no asset bundler, compression middleware, browser performance baseline, analytics integration, or user-feedback collection in this project yet.
- Each page loads its own data when opened. Queue filtering is local after the dashboard response. Measure API latency before adding caching, since patient and availability data can change during a clinic day.
- Doctors can read shared patient and clinic data; current admissions are scoped to the doctor's linked profile. Other patient data is not record-scoped to a doctor profile.
- The server stores sessions and login rate limits in process memory. A restart clears sessions, and multiple Node instances would not share authentication state.

## Validation plan

1. Exercise the login pages at 320, 375, 768, 1024 and 1440 CSS pixels, then test the dashboard, registration, booking, EHR and follow-up flows on a phone and tablet. Include a slow 4G profile and a high-latency API.
2. Record Lighthouse or WebPageTest results for mobile and desktop before and after rollout. Track LCP, INP, CLS, transfer size, and API response time; keep a dated baseline so future changes can be compared.
3. Test keyboard-only navigation, 200% and 400% zoom, Windows High Contrast/forced colors, and at least one screen reader/browser combination on Windows and macOS. Check WCAG 2.1 AA contrast for every rendered state, including validation errors and disabled controls.
4. Run short task-based sessions with reception staff, doctors and administrators: find a patient, locate an EHR record, cancel a follow-up form, and sign in. Record completion, time, errors and a short satisfaction rating. Do not put patient names, diagnoses or other health information into analytics or feedback notes.

These measurements need real devices, a running deployment and staff participants; they have not been collected in this workspace. Do not describe the UI as WCAG-conformant or faster until those checks are complete.

## Staged rollout and monitoring

1. Deploy to a separate staging service with sample data and read-only mode. Complete the device, accessibility and task checks above.
2. Enable the pages for a small internal staff group first. Compare task completion, sign-in failures, page/API latency and errors with the baseline.
3. Expand in stages after staff confirm the core tasks work and no accessibility blocker or increase in failed actions appears. Keep the previous release available for rollback.
4. If analytics are added, collect aggregate counts only: sign-in success/failure, task completion, page/API latency, and navigation exits. Set retention and access controls before collecting anything, and never capture clinical form values.

The project does not currently ship analytics or a feature-flag system. A/B tests and KPI dashboards require those components and an approved privacy approach before use.

## Authentication boundary

Only the administrator login uses the shared demo credential `psskb` / `psskb`; doctor and receptionist access uses individual accounts created from the Admin workspace. The administrator default is not safe for a public or production deployment. Before using real patient data or running multiple server instances, replace the demo session store with a persistent identity/session service and add record-level authorization.
