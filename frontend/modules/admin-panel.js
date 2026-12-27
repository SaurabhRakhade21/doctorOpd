import { adminActivityMethods } from "./admin-activity.js";
import { adminDoctorMethods } from "./admin-doctors.js";
import { adminFacilityMethods } from "./admin-facilities.js";
import { adminReviewMethods } from "./admin-reviews.js";
import { adminStaffMethods } from "./admin-staff.js";

export const adminPanelMethods = {
  ...adminActivityMethods,
  ...adminDoctorMethods,
  ...adminFacilityMethods,
  ...adminReviewMethods,
  ...adminStaffMethods,

  async renderAdminPanel(view = "overview") {
    const [overview, doctorsResponse, staffResponse, activityResponse, performance, facilitiesResult] = await Promise.all([
      this.getJson("/api/admin/overview"),
      this.getJson("/api/admin/doctors"),
      this.getJson("/api/admin/staff"),
      this.getJson("/api/admin/activity"),
      this.getJson("/api/admin/performance"),
      this.getJson("/api/admin/facilities").then((facilities) => ({ facilities })).catch((error) => ({ error: error.message })),
    ]);
    this.adminWorkspaceData = {
      overview,
      doctors: doctorsResponse.doctors || [],
      staff: staffResponse.staff || [],
      activity: activityResponse.activity || [],
      performance,
      facilities: facilitiesResult.facilities || { rooms: [], care_staff: [], error: facilitiesResult.error },
    };
    this.renderAdminWorkspace(view);
  },

  renderAdminWorkspace(view = "overview") {
    const data = this.adminWorkspaceData;
    const activeView = ["overview", "doctors", "staff", "facilities", "reviews", "activity"].includes(view) ? view : "overview";
    this.adminActiveView = activeView;
    const headings = {
      overview: ["Administration", "Overview of clinic activity and management areas."],
      doctors: ["Doctors", "Manage doctor profiles, consultation rooms, booking availability, and sign-in access."],
      staff: ["Staff access", "Create receptionist or administrator accounts, change access, and reset passwords."],
      facilities: ["Rooms & care team", "Set room types and capacity, and manage nurses and compounders for admissions."],
      reviews: ["Reviews", "Record dated feedback and keep staff start and next review dates in one place. Reviews are submitted by the signed-in administrator and record who submitted them."],
      activity: ["Clinic activity", "See doctor patient totals, receptionist bookings, and recent administration changes."],
    };
    const [title, description] = headings[activeView];
    document.querySelector(".topbar-title").textContent = activeView === "overview"
      ? "Administration"
      : `Administration · ${title}`;
    this.setActiveAdminNavigation(activeView);

    const views = {
      overview: this.adminOverviewSection(data.overview),
      doctors: `${this.adminDoctorSection(data.doctors, data.facilities.rooms || [], data.staff)}${this.adminResetDialogMarkup()}`,
      staff: `${this.adminStaffSection(data.staff)}${this.adminResetDialogMarkup()}`,
      facilities: this.adminFacilitySection(data.facilities),
      reviews: this.adminReviewSection(data.doctors, data.staff),
      activity: this.adminActivitySection(data.performance, data.activity),
    };
    const viewContent = views[activeView];

    this.main.innerHTML = `
      ${this.pageHeading(title, description)}
      <section id="admin-view-content" class="admin-view-content" tabindex="-1">${viewContent}</section>`;

    this.main.querySelectorAll("[data-admin-view]").forEach((button) => {
      button.addEventListener("click", () => {
        this.renderAdminWorkspace(button.dataset.adminView);
        this.main.focus({ preventScroll: true });
      });
    });

    if (activeView === "doctors") {
      this.connectAdminDoctorPanel(data.doctors);
      this.connectStaffPasswordReset();
    } else if (activeView === "staff") {
      this.connectAdminStaffPanel(data.staff);
    } else if (activeView === "facilities") {
      if (!data.facilities.error) this.connectAdminFacilityPanel(data.facilities);
    } else if (activeView === "reviews") {
      this.connectAdminReviewPage(data.doctors, data.staff);
      this.connectAdminReviewDialog();
    }
  },

  setActiveAdminNavigation(view) {
    const adminNavButton = document.querySelector("#admin-navigation");
    if (adminNavButton) {
      adminNavButton.classList.add("active");
      adminNavButton.removeAttribute("aria-current");
    }
    document.querySelectorAll("#admin-subnav [data-admin-nav]").forEach((button) => {
      const active = button.dataset.adminNav === view;
      button.classList.toggle("active", active);
      if (active) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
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
        <article class="panel admin-quick-card"><h2>Rooms & care team</h2><p>Set room types and capacity, then manage the nurses and compounders available for admissions.</p><button class="button button-primary" type="button" data-admin-view="facilities">Open rooms &amp; care team</button></article>
        <article class="panel admin-quick-card"><h2>Reviews</h2><p>Track start dates, due reviews, ratings, notes, and who submitted each review.</p><button class="button button-primary" type="button" data-admin-view="reviews">Open reviews</button></article>
        <article class="panel admin-quick-card"><h2>Clinic activity</h2><p>See doctor patient totals, receptionist bookings, and recent admin changes.</p><button class="button button-primary" type="button" data-admin-view="activity">Open clinic activity</button></article>
      </section>`;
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
