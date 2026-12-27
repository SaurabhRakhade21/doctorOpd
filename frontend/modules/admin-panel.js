import { adminActivityMethods } from "./admin-activity.js";
import { adminDoctorMethods } from "./admin-doctors.js";
import { adminReviewMethods } from "./admin-reviews.js";
import { adminStaffMethods } from "./admin-staff.js";

export const adminPanelMethods = {
  ...adminActivityMethods,
  ...adminDoctorMethods,
  ...adminReviewMethods,
  ...adminStaffMethods,

  async renderAdminPanel(view = "overview") {
    const [overview, doctorsResponse, staffResponse, activityResponse, performance] = await Promise.all([
      this.getJson("/api/admin/overview"),
      this.getJson("/api/admin/doctors"),
      this.getJson("/api/admin/staff"),
      this.getJson("/api/admin/activity"),
      this.getJson("/api/admin/performance"),
    ]);
    this.adminWorkspaceData = {
      overview,
      doctors: doctorsResponse.doctors || [],
      staff: staffResponse.staff || [],
      activity: activityResponse.activity || [],
      performance,
    };
    this.renderAdminWorkspace(view);
  },

  renderAdminWorkspace(view = "overview") {
    const data = this.adminWorkspaceData;
    const activeView = ["overview", "doctors", "staff", "reviews", "activity"].includes(view) ? view : "overview";
    this.adminActiveView = activeView;
    const views = {
      overview: this.adminOverviewSection(data.overview),
      doctors: this.adminDoctorSection(data.doctors),
      staff: `${this.adminStaffSection(data.staff)}${this.adminResetDialogMarkup()}`,
      reviews: `${this.adminReviewSection(data.doctors, data.staff)}${this.adminReviewDialogMarkup()}`,
      activity: this.adminActivitySection(data.performance, data.activity),
    };
    const viewContent = views[activeView];

    this.main.innerHTML = `
      ${this.pageHeading("Administration", "Choose one area to manage at a time.")}
      <nav class="admin-view-nav" aria-label="Administration pages">
        ${this.adminViewButton("overview", "Overview", activeView)}
        ${this.adminViewButton("doctors", "Doctors", activeView)}
        ${this.adminViewButton("staff", "Staff access", activeView)}
        ${this.adminViewButton("reviews", "Reviews", activeView)}
        ${this.adminViewButton("activity", "Clinic activity", activeView)}
      </nav>
      <section id="admin-view-content" class="admin-view-content" tabindex="-1">${viewContent}</section>`;

    this.main.querySelectorAll("[data-admin-view]").forEach((button) => {
      button.addEventListener("click", () => this.renderAdminWorkspace(button.dataset.adminView));
    });

    if (activeView === "doctors") {
      this.connectAdminDoctorPanel(data.doctors);
    } else if (activeView === "staff") {
      this.connectAdminStaffPanel(data.staff);
    } else if (activeView === "reviews") {
      this.connectAdminReviewPage(data.doctors, data.staff);
      this.connectAdminReviewDialog();
    }
  },

  adminOverviewSection(overview) {
    return `
      <section class="stats-grid admin-stats" aria-label="Clinic overview">
        ${this.statCard("Doctors", overview.doctors_total, "✚", "Active doctor profiles")}
        ${this.statCard("Available now", overview.doctors_available, "✓", "Shown in appointment booking")}
        ${this.statCard("Active staff", overview.active_staff, "♙", "Accounts that can sign in")}
        ${this.statCard("Appointments today", overview.appointments_today, "▦", `${this.escapeHtml(overview.patients_total)} patients on record`)}
      </section>
      <section class="admin-quick-nav" aria-label="Administration areas">
        <article class="panel admin-quick-card"><h2>Doctors</h2><p>Manage profiles, qualifications, rooms, booking availability, and doctor sign-in.</p><button class="button button-primary" type="button" data-admin-view="doctors">Open doctors</button></article>
        <article class="panel admin-quick-card"><h2>Staff access</h2><p>Create receptionist or administrator accounts, change access, and reset passwords.</p><button class="button button-primary" type="button" data-admin-view="staff">Open staff access</button></article>
        <article class="panel admin-quick-card"><h2>Reviews</h2><p>Track start dates, due reviews, ratings, notes, and who submitted each review.</p><button class="button button-primary" type="button" data-admin-view="reviews">Open reviews</button></article>
        <article class="panel admin-quick-card"><h2>Clinic activity</h2><p>See doctor patient totals, receptionist bookings, and recent admin changes.</p><button class="button button-primary" type="button" data-admin-view="activity">Open clinic activity</button></article>
      </section>`;
  },

  adminViewButton(view, label, activeView) {
    const active = view === activeView;
    return `<button class="admin-view-tab${active ? " active" : ""}" type="button" data-admin-view="${view}"${active ? ' aria-current="page"' : ""}>${label}</button>`;
  },

  adminRoleLabel(role) {
    return ({ receptionist: "Receptionist", doctor: "Doctor", admin: "Administrator" })[role] || role;
  },

  adminDate(value, emptyLabel = "Not recorded") {
    if (!value) return emptyLabel;
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(value))
      ? new Date(`${value}T12:00:00`)
      : new Date(value);
    return Number.isNaN(date.getTime()) ? this.escapeHtml(value) : this.escapeHtml(date.toLocaleDateString());
  },
};
