import { dashboardPageMethods } from "./modules/dashboard-page.js";
import { patientRegistrationMethods } from "./modules/patient-registration.js";
import { appointmentBookingMethods } from "./modules/appointment-booking.js";
import { patientHistoryMethods } from "./modules/patient-history.js";
import { followUpsMethods } from "./modules/follow-ups.js";
import { adminPanelMethods } from "./modules/admin-panel.js";
import { admissionMethods } from "./modules/admissions.js";

class Dashboard {
  constructor() {
    this.main = document.querySelector("#main-content");
    this.activePage = "dashboard";
    this.doctors = [];
    this.selectedPatient = null;
    this.patientSearchText = "";
    this.selectedSlot = null;
    this.lastAppointment = null;
    this.patientHistoryData = null;
    this.editingFollowUp = null;
    this.isReadOnly = false;
    this.role = "receptionist";
    this.toastTimer = null;
    this.connectNavigation();
  }

  async start() {
    try {
      const config = await this.getJson("/app-config");
      this.role = config.role || "receptionist";
      this.isReadOnly = this.role === "doctor";
    } catch (error) {
      // If the server cannot identify the role, keep writes hidden for safety.
      this.isReadOnly = true;
    }
    const roleLabels = { receptionist: "Receptionist", doctor: "Doctor", admin: "Administrator" };
    const workspaceLabels = { receptionist: "Reception Desk #3", doctor: "Doctor workspace", admin: "Administrator workspace" };
    document.querySelector(".user-role-label").textContent = roleLabels[this.role] || "Staff";
    document.querySelector(".workspace-label").textContent = workspaceLabels[this.role] || "Staff workspace";
    document.querySelector(".avatar").textContent = ({ receptionist: "R", doctor: "D", admin: "A" })[this.role] || "S";
    document.querySelectorAll(".nav-link").forEach((button) => {
      const page = button.dataset.page;
      button.hidden = this.role === "admin"
        ? page !== "admin"
        : page === "admin" || (page === "admissions" && this.role !== "doctor");
    });
    const adminSubnav = document.querySelector("#admin-subnav");
    if (adminSubnav) adminSubnav.hidden = this.role !== "admin";
    document.querySelector("#follow-up-shortcut").hidden = this.role === "admin";
    await this.showPage(this.role === "admin" ? "admin" : "dashboard");
  }

  connectNavigation() {
    document.querySelectorAll(".nav-link").forEach((button) => {
      button.addEventListener("click", () => this.showPage(button.dataset.page));
    });
    document.querySelectorAll("#admin-subnav [data-admin-nav]").forEach((button) => {
      button.addEventListener("click", () => {
        const view = button.dataset.adminNav;
        if (this.activePage !== "admin" || !this.adminWorkspaceData) {
          void this.showPage("admin", view);
        } else {
          this.renderAdminWorkspace(view);
          this.main.focus({ preventScroll: true });
        }
      });
    });
    document.querySelector("#follow-up-shortcut").addEventListener("click", () => {
      this.showPage("follow-ups");
    });
  }

  async getJson(url, options = {}) {
    const response = await fetch(url, {
      headers: { "Content-Type": "application/json" },
      ...options,
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "The request could not be completed.");
    return data;
  }

  async showPage(page, adminView = "overview") {
    if (this.role === "admin" && page !== "admin") {
      throw new Error("Administrator access is limited to the administration workspace.");
    }
    this.activePage = page;
    if (page === "registration") this.selectedPatient = null;
    const pageTitles = {
      dashboard: this.role === "doctor" ? "Doctor Dashboard" : this.role === "admin" ? "Administration Dashboard" : "Receptionist Dashboard",
      registration: "Patient Identification & Registration",
      doctors: "Doctor Availability & Slot Booking",
      history: "Patient History & Medical Records",
      "follow-ups": "Follow-up Management & Notification",
      admissions: "Patient admissions",
      confirmation: "Appointment Confirmation",
      admin: "Administration",
    };
    document.querySelector(".topbar-title").textContent = pageTitles[page] || "MediOPD Care";
    this.setActiveNavigation(page);
    this.main.innerHTML = '<div class="loading-state">Loading…</div>';

    try {
      if (page === "dashboard") await this.renderDashboard();
      if (page === "registration") await this.renderRegistration();
      if (page === "doctors") await this.renderDoctors();
      if (page === "history") await this.renderHistory();
      if (page === "follow-ups") await this.renderFollowUps();
      if (page === "admissions") {
        if (this.role !== "doctor") throw new Error("Admissions are available to doctor accounts.");
        await this.renderAdmissions();
      }
      if (page === "confirmation") await this.renderConfirmation();
      if (page === "admin") {
        if (this.role !== "admin") throw new Error("Administrator access is required.");
        await this.renderAdminPanel(adminView);
      }
      this.applyRolePermissions();
      this.main.focus({ preventScroll: true });
    } catch (error) {
      this.main.innerHTML = `<div class="error-state">${this.escapeHtml(error.message)}<br><br>Check that the Java API and PostgreSQL are available.</div>`;
    }
  }

  applyRolePermissions() {
    if (!this.isReadOnly) return;

    // Keep sample records browseable, but remove controls that suggest saving changes.
    this.main.querySelectorAll(
      ".new-patient-panel, .follow-up-form-panel, #new-patient-form, #follow-up-form, " +
      '[form="follow-up-form"], #confirm-slot-button, [data-action="register"], ' +
      '[data-action="schedule-follow-up"], [data-action="new-follow-up"], ' +
      "[data-edit-follow-up], [data-modify-follow-up]",
    ).forEach((element) => {
      element.hidden = true;
    });
  }

  setActiveNavigation(page) {
    document.querySelectorAll(".nav-link").forEach((button) => {
      const active = button.dataset.page === page;
      button.classList.toggle("active", active);
      if (active) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
  }

  pageHeading(title, description, actions = "") {
    return `
      <div class="page-heading">
        <div class="heading-copy"><h1>${title}</h1><p>${description}</p></div>
        ${actions ? `<div class="heading-actions">${actions}</div>` : ""}
      </div>`;
  }

  connectHistoryButtons() {
    this.main.querySelectorAll("[data-patient-id]").forEach((button) => {
      button.addEventListener("click", () => this.openPatientHistory(button.dataset.patientId));
    });
  }

  statusClass(status) {
    if (status === "Completed") return "status-completed";
    if (status === "In Consultation") return "status-consultation";
    return "status-waiting";
  }

  formatTime(value) {
    if (!value) return "—";
    const [hourText, minuteText] = String(value).slice(0, 5).split(":");
    const hour = Number(hourText);
    const suffix = hour >= 12 ? "PM" : "AM";
    return `${String(hour % 12 || 12).padStart(2, "0")}:${minuteText} ${suffix}`;
  }

  formatDate(value) {
    const date = new Date(`${value}T00:00:00`);
    if (Number.isNaN(date.getTime())) return value;
    return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(date);
  }

  today() {
    const localNow = new Date();
    const year = localNow.getFullYear();
    const month = String(localNow.getMonth() + 1).padStart(2, "0");
    const day = String(localNow.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  initials(name) {
    return String(name).replace(/^Dr\.\s*/i, "").split(/\s+/).slice(0, 2).map((part) => part[0] || "").join("").toUpperCase();
  }

  escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[character]);
  }

  showToast(message, duration = 3500) {
    const toast = document.querySelector("#toast");
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      toast.classList.remove("show");
      setTimeout(() => {
        if (!toast.classList.contains("show")) toast.textContent = "";
      }, 200);
    }, duration);
  }
}

Object.assign(
  Dashboard.prototype,
  dashboardPageMethods,
  patientRegistrationMethods,
  appointmentBookingMethods,
  patientHistoryMethods,
  followUpsMethods,
  admissionMethods,
  adminPanelMethods,
);

export { Dashboard };
