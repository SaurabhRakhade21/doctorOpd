export const adminPanelMethods = {
  async renderAdminPanel() {
    const [overview, doctorsResponse, staffResponse, activityResponse] = await Promise.all([
      this.getJson("/api/admin/overview"),
      this.getJson("/api/admin/doctors"),
      this.getJson("/api/admin/staff"),
      this.getJson("/api/admin/activity"),
    ]);
    const doctors = doctorsResponse.doctors || [];
    const staff = staffResponse.staff || [];
    const activity = activityResponse.activity || [];
    this.adminEditingDoctorId = null;

    this.main.innerHTML = `
      ${this.pageHeading("Administration", "Manage clinic staffing, doctor availability, and account access.")}
      <section class="stats-grid admin-stats" aria-label="Clinic administration overview">
        ${this.statCard("Doctors", overview.doctors_total, "✚", "Doctor profiles in the directory")}
        ${this.statCard("Available now", overview.doctors_available, "✓", "Shown for appointment booking")}
        ${this.statCard("Active staff", overview.active_staff, "♙", "Staff accounts that can sign in")}
        ${this.statCard("Appointments today", overview.appointments_today, "▦", `${this.escapeHtml(overview.patients_total)} patients on record`)}
      </section>

      <section class="admin-layout">
        <article class="panel admin-section">
          <div class="admin-section-heading"><div><h2>Doctor directory</h2><p>Add doctors and control who appears in appointment booking.</p></div></div>
          <form id="admin-doctor-form" class="admin-form-grid">
            <label class="field"><span>Doctor name</span><input name="name" maxlength="100" placeholder="Dr. Name" required /></label>
            <label class="field"><span>Specialty</span><input name="specialty" maxlength="100" placeholder="General Medicine" required /></label>
            <label class="field"><span>Credentials</span><input name="credentials" maxlength="60" placeholder="MBBS, MD" /></label>
            <label class="field"><span>Experience (years)</span><input name="experience_years" type="number" min="0" max="80" step="1" /></label>
            <label class="field"><span>Room</span><input name="room_number" maxlength="30" placeholder="e.g. 204" /></label>
            <label class="admin-checkbox"><input name="is_available" type="checkbox" checked /><span>Available for appointment booking</span></label>
            <div class="admin-form-actions">
              <button class="button button-primary" id="admin-doctor-save" type="submit">Add doctor</button>
              <button class="button" id="admin-doctor-cancel" type="button" hidden>Cancel edit</button>
            </div>
          </form>
          <div class="table-wrap admin-table-wrap"><table>
            <caption class="visually-hidden">Clinic doctor directory</caption>
            <thead><tr><th>Doctor</th><th>Specialty</th><th>Room</th><th>Booking</th><th>Actions</th></tr></thead>
            <tbody>${this.adminDoctorRows(doctors)}</tbody>
          </table></div>
        </article>

        <article class="panel admin-section">
          <div class="admin-section-heading"><div><h2>Staff accounts</h2><p>Create receptionist, doctor, and administrator sign-ins.</p></div></div>
          <form id="admin-staff-form" class="admin-form-grid">
            <label class="field"><span>Username</span><input name="username" autocomplete="off" minlength="3" maxlength="80" pattern="[A-Za-z0-9._-]+" required /></label>
            <label class="field"><span>Role</span><select name="role" required><option value="receptionist">Receptionist</option><option value="doctor">Doctor</option><option value="admin">Administrator</option></select></label>
            <label class="field admin-field-wide"><span>Temporary password</span><input name="password" type="password" autocomplete="new-password" minlength="8" maxlength="200" required /><small>At least 8 characters. Share it with the staff member securely.</small></label>
            <div class="admin-form-actions"><button class="button button-primary" type="submit">Create staff account</button></div>
          </form>
          <p class="notice admin-staff-note">Staff sign in at the page for their role: <strong>/login</strong>, <strong>/doctor/login</strong>, or <strong>/admin/login</strong>.</p>
          <div class="table-wrap admin-table-wrap"><table>
            <caption class="visually-hidden">Clinic staff accounts</caption>
            <thead><tr><th>Username</th><th>Role</th><th>Status</th><th>Last sign in</th><th>Actions</th></tr></thead>
            <tbody>${this.adminStaffRows(staff)}</tbody>
          </table></div>
        </article>
      </section>

      <article class="panel admin-section admin-activity-section">
        <div class="admin-section-heading"><div><h2>Recent administration activity</h2><p>Latest doctor and account changes made in this workspace.</p></div></div>
        <div class="table-wrap"><table>
          <caption class="visually-hidden">Recent administrator activity</caption>
          <thead><tr><th>When</th><th>Administrator</th><th>Activity</th></tr></thead>
          <tbody>${this.adminActivityRows(activity)}</tbody>
        </table></div>
      </article>

      <dialog class="admin-reset-dialog" id="admin-reset-dialog" aria-labelledby="admin-reset-title">
        <form id="admin-reset-form">
          <h2 id="admin-reset-title">Reset staff password</h2>
          <p>Choose a new sign-in password with at least 8 characters.</p>
          <label class="field"><span>New password</span><input name="password" type="password" autocomplete="new-password" minlength="8" maxlength="200" required /></label>
          <div class="admin-form-actions"><button class="button" id="admin-reset-cancel" type="button">Cancel</button><button class="button button-primary" type="submit">Save password</button></div>
        </form>
      </dialog>`;

    this.connectAdminPanel(doctors, staff);
  },

  adminDoctorRows(doctors) {
    if (!doctors.length) return '<tr><td colspan="5"><div class="empty-state">No doctor profiles yet. Add the first doctor above.</div></td></tr>';
    return doctors.map((doctor) => `
      <tr>
        <td><strong>${this.escapeHtml(doctor.name)}</strong><div class="admin-cell-subtext">${this.escapeHtml(doctor.credentials || "")}${doctor.experience_years == null ? "" : ` · ${this.escapeHtml(doctor.experience_years)} years`}</div></td>
        <td>${this.escapeHtml(doctor.specialty)}</td>
        <td>${this.escapeHtml(doctor.room_number || "—")}</td>
        <td><span class="admin-state ${doctor.is_available ? "is-active" : "is-inactive"}">${doctor.is_available ? "Available" : "Hidden"}</span></td>
        <td><div class="admin-row-actions"><button class="text-link" type="button" data-admin-doctor-edit="${doctor.id}">Edit</button><button class="text-link" type="button" data-admin-doctor-toggle="${doctor.id}">${doctor.is_available ? "Hide" : "Enable"}</button></div></td>
      </tr>`).join("");
  },

  adminStaffRows(staff) {
    if (!staff.length) return '<tr><td colspan="5"><div class="empty-state">No staff accounts yet. Create an account above.</div></td></tr>';
    return staff.map((account) => `
      <tr>
        <td><strong>${this.escapeHtml(account.username)}</strong><div class="admin-cell-subtext">Added by ${this.escapeHtml(account.created_by || "administrator")}</div></td>
        <td>${this.escapeHtml(this.adminRoleLabel(account.role))}</td>
        <td><span class="admin-state ${account.is_active ? "is-active" : "is-inactive"}">${account.is_active ? "Active" : "Inactive"}</span></td>
        <td>${this.adminDate(account.last_login_at)}</td>
        <td><div class="admin-row-actions"><button class="text-link" type="button" data-admin-staff-toggle="${account.id}" data-active="${account.is_active}">${account.is_active ? "Deactivate" : "Activate"}</button><button class="text-link" type="button" data-admin-staff-reset="${account.id}">Reset password</button></div></td>
      </tr>`).join("");
  },

  adminActivityRows(activity) {
    if (!activity.length) return '<tr><td colspan="3"><div class="empty-state">Changes made here will appear in this activity list.</div></td></tr>';
    return activity.map((item) => `
      <tr><td>${this.adminDate(item.created_at)}</td><td>${this.escapeHtml(item.admin_username)}</td><td>${this.escapeHtml(item.summary)}</td></tr>`).join("");
  },

  adminRoleLabel(role) {
    return ({ receptionist: "Receptionist", doctor: "Doctor", admin: "Administrator" })[role] || role;
  },

  adminDate(value) {
    if (!value) return "Never";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? this.escapeHtml(value) : this.escapeHtml(date.toLocaleString());
  },

  connectAdminPanel(doctors, staff) {
    const doctorForm = this.main.querySelector("#admin-doctor-form");
    const doctorCancel = this.main.querySelector("#admin-doctor-cancel");
    const setDoctorEdit = (doctor) => {
      const form = new FormData(doctorForm);
      form.set("name", doctor.name);
      form.set("specialty", doctor.specialty);
      form.set("credentials", doctor.credentials || "");
      form.set("experience_years", doctor.experience_years ?? "");
      form.set("room_number", doctor.room_number || "");
      for (const [key, value] of form.entries()) {
        const input = doctorForm.elements.namedItem(key);
        if (input && input.type !== "checkbox") input.value = value;
      }
      doctorForm.elements.namedItem("is_available").checked = doctor.is_available;
      this.adminEditingDoctorId = doctor.id;
      this.main.querySelector("#admin-doctor-save").textContent = "Save doctor changes";
      doctorCancel.hidden = false;
      doctorForm.scrollIntoView({ behavior: "smooth", block: "center" });
      doctorForm.elements.namedItem("name").focus();
    };
    doctorCancel.addEventListener("click", () => {
      this.adminEditingDoctorId = null;
      doctorForm.reset();
      this.main.querySelector("#admin-doctor-save").textContent = "Add doctor";
      doctorCancel.hidden = true;
    });
    doctorForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const values = Object.fromEntries(new FormData(doctorForm).entries());
      const body = {
        ...values,
        experience_years: values.experience_years || null,
        is_available: doctorForm.elements.namedItem("is_available").checked,
      };
      const editing = this.adminEditingDoctorId;
      try {
        await this.getJson(editing ? `/api/admin/doctors/${editing}` : "/api/admin/doctors", {
          method: editing ? "PATCH" : "POST", body: JSON.stringify(body),
        });
        this.showToast(editing ? "Doctor details updated." : "Doctor added to the directory.");
        await this.renderAdminPanel();
      } catch (error) { this.showToast(error.message, 5000); }
    });

    this.main.querySelectorAll("[data-admin-doctor-edit]").forEach((button) => {
      button.addEventListener("click", () => setDoctorEdit(doctors.find((doctor) => String(doctor.id) === button.dataset.adminDoctorEdit)));
    });
    this.main.querySelectorAll("[data-admin-doctor-toggle]").forEach((button) => {
      button.addEventListener("click", async () => {
        const doctor = doctors.find((item) => String(item.id) === button.dataset.adminDoctorToggle);
        if (!doctor) return;
        try {
          await this.getJson(`/api/admin/doctors/${doctor.id}`, {
            method: "PATCH",
            body: JSON.stringify({ ...doctor, is_available: !doctor.is_available }),
          });
          this.showToast(`${doctor.name} is ${doctor.is_available ? "hidden from" : "available in"} booking.`);
          await this.renderAdminPanel();
        } catch (error) { this.showToast(error.message, 5000); }
      });
    });

    const staffForm = this.main.querySelector("#admin-staff-form");
    staffForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const body = Object.fromEntries(new FormData(staffForm).entries());
      try {
        await this.getJson("/api/admin/staff", { method: "POST", body: JSON.stringify(body) });
        this.showToast(`${this.adminRoleLabel(body.role)} account created.`);
        await this.renderAdminPanel();
      } catch (error) { this.showToast(error.message, 5000); }
    });
    this.main.querySelectorAll("[data-admin-staff-toggle]").forEach((button) => {
      button.addEventListener("click", async () => {
        const account = staff.find((item) => String(item.id) === button.dataset.adminStaffToggle);
        if (!account) return;
        const active = button.dataset.active !== "true";
        try {
          await this.getJson(`/api/admin/staff/${account.id}`, {
            method: "PATCH", body: JSON.stringify({ is_active: active }),
          });
          this.showToast(`${account.username} is ${active ? "active" : "inactive"}.`);
          await this.renderAdminPanel();
        } catch (error) { this.showToast(error.message, 5000); }
      });
    });

    const dialog = this.main.querySelector("#admin-reset-dialog");
    const resetForm = this.main.querySelector("#admin-reset-form");
    let resettingStaffId = null;
    this.main.querySelectorAll("[data-admin-staff-reset]").forEach((button) => {
      button.addEventListener("click", () => {
        resettingStaffId = button.dataset.adminStaffReset;
        resetForm.reset();
        dialog.showModal();
        resetForm.elements.namedItem("password").focus();
      });
    });
    this.main.querySelector("#admin-reset-cancel").addEventListener("click", () => dialog.close());
    resetForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const password = new FormData(resetForm).get("password");
      try {
        await this.getJson(`/api/admin/staff/${resettingStaffId}/password`, {
          method: "PUT", body: JSON.stringify({ password }),
        });
        dialog.close();
        this.showToast("Staff password reset.");
        await this.renderAdminPanel();
      } catch (error) { this.showToast(error.message, 5000); }
    });
  },
};
