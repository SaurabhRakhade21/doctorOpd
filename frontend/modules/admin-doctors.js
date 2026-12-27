export const adminDoctorMethods = {
  adminDoctorSection(doctors, rooms = [], staff = []) {
    const consultationRooms = rooms.filter((room) => room.room_type === "consultation" && room.is_active && !room.is_deleted);
    const roomOptions = consultationRooms.map((room) => `<option value="${room.id}">${this.escapeHtml(room.room_code)} · ${this.escapeHtml(room.name)}</option>`).join("");
    const legacyDoctorAccounts = staff.filter((account) => account.role === "doctor" && !account.doctor_id && !account.is_deleted);
    const legacyLoginOptions = legacyDoctorAccounts.map((account) => `<option value="${account.id}">${this.escapeHtml(account.username)}${account.is_active ? "" : " (inactive)"}</option>`).join("");
    return `
      <article class="panel admin-section admin-doctor-section">
        <div class="admin-section-heading"><div><h2>Doctors</h2><p>Maintain one doctor profile for booking, room details, qualifications, and optional sign-in access.</p></div></div>
        <form id="admin-doctor-form" class="admin-form-grid">
          <label class="field"><span>Doctor name</span><input name="name" maxlength="100" placeholder="Dr. Name" required /></label>
          <label class="field"><span>Specialty</span><input name="specialty" maxlength="100" placeholder="General Medicine" required /></label>
          <label class="field"><span>Qualifications</span><input name="credentials" maxlength="60" placeholder="MBBS, MD" /></label>
          <label class="field"><span>Experience (years)</span><input name="experience_years" type="number" min="0" max="80" step="1" /></label>
          <label class="field"><span>Consultation room</span><select name="room_id"><option value="">No room assigned</option>${roomOptions}</select>${consultationRooms.length ? "" : '<small>Add a consultation room in Rooms &amp; care team first.</small>'}</label>
          <label class="field"><span>Start date</span><input name="start_date" type="date" /></label>
          <label class="field"><span>Next review</span><input name="next_review_date" type="date" /></label>
          <label class="admin-checkbox"><input name="is_available" type="checkbox" checked /><span>Available for appointment booking</span></label>
          <section class="admin-field-wide" id="admin-doctor-login-setup">
            <label class="field"><span>Link an existing doctor sign-in</span><select name="link_login_staff_id" ${legacyDoctorAccounts.length ? "" : "disabled"}><option value="">${legacyDoctorAccounts.length ? "No existing login selected" : "No unlinked doctor sign-ins"}</option>${legacyLoginOptions}</select><small>Use this to connect a legacy doctor account without changing its password.</small></label>
            <label class="admin-checkbox"><input name="create_login" type="checkbox" /><span>Create a doctor sign-in account</span></label>
            <div id="admin-doctor-login-fields" class="admin-form-grid" hidden>
              <label class="field"><span>Doctor username</span><input name="login_username" autocomplete="off" minlength="3" maxlength="80" pattern="[A-Za-z0-9._-]+" /></label>
              <label class="field"><span>Temporary password</span><input name="login_password" type="password" autocomplete="new-password" minlength="8" maxlength="200" /><small>At least 8 characters.</small></label>
            </div>
          </section>
          <div class="admin-form-actions admin-field-wide">
            <button class="button button-primary" id="admin-doctor-save" type="submit">Add doctor</button>
            <button class="button" id="admin-doctor-cancel" type="button" hidden>Cancel edit</button>
          </div>
        </form>
        <div class="table-wrap admin-table-wrap"><table>
          <caption class="visually-hidden">Doctor profiles and sign-in access</caption>
          <thead><tr><th>Doctor</th><th>Specialty</th><th>Room</th><th>Booking</th><th>Sign-in</th><th>Actions</th></tr></thead>
          <tbody>${this.adminDoctorRows(doctors)}</tbody>
        </table></div>
      </article>`;
  },

  adminDoctorRows(doctors) {
    if (!doctors.length) return '<tr><td colspan="6"><div class="empty-state">No doctor profiles yet. Add the first doctor above.</div></td></tr>';
    return doctors.map((doctor) => {
      const signIn = doctor.is_deleted
        ? '<span class="admin-state is-inactive">Deleted</span>'
        : doctor.login_staff_id
          ? `<strong>${this.escapeHtml(doctor.login_username)}</strong><div class="admin-cell-subtext">${doctor.login_is_deleted ? "Deleted" : doctor.login_is_active ? "Enabled" : "Disabled"}</div>${doctor.login_is_deleted ? "" : `<div class="admin-row-actions"><button class="text-link" type="button" data-doctor-login-toggle="${doctor.login_staff_id}" data-active="${doctor.login_is_active}">${doctor.login_is_active ? "Disable login" : "Enable login"}</button><button class="text-link" type="button" data-doctor-login-reset="${doctor.login_staff_id}" data-username="${this.escapeHtml(doctor.login_username)}">Reset password</button></div>`}`
          : `<span class="admin-cell-subtext">No login account</span><button class="text-link" type="button" data-doctor-login-create="${doctor.id}">Create sign-in</button>`;
      return `
        <tr>
          <td><strong>${this.escapeHtml(doctor.name)}</strong><div class="admin-cell-subtext">${this.escapeHtml(doctor.credentials || "")}${doctor.experience_years == null ? "" : ` · ${this.escapeHtml(doctor.experience_years)} years`}</div><div class="admin-cell-subtext">Started ${this.adminDate(doctor.start_date)}</div></td>
          <td>${this.escapeHtml(doctor.specialty)}</td>
          <td>${this.escapeHtml(doctor.room_number || "—")}</td>
          <td><span class="admin-state ${doctor.is_deleted || !doctor.is_available ? "is-inactive" : "is-active"}">${doctor.is_deleted ? "Deleted" : doctor.is_available ? "Available" : "Hidden"}</span></td>
          <td>${signIn}</td>
          <td>${doctor.is_deleted ? "" : `<div class="admin-row-actions"><button class="text-link" type="button" data-admin-doctor-edit="${doctor.id}">Edit profile</button><button class="text-link" type="button" data-admin-doctor-toggle="${doctor.id}">${doctor.is_available ? "Hide from booking" : "Enable booking"}</button><button class="text-link" type="button" data-admin-doctor-delete="${doctor.id}">Delete</button></div>`}</td>
        </tr>`;
    }).join("");
  },

  connectAdminDoctorPanel(doctors) {
    const form = this.main.querySelector("#admin-doctor-form");
    const cancel = this.main.querySelector("#admin-doctor-cancel");
    const loginSetup = this.main.querySelector("#admin-doctor-login-setup");
    const loginFields = this.main.querySelector("#admin-doctor-login-fields");
    const createLogin = form.elements.namedItem("create_login");
    const linkLogin = form.elements.namedItem("link_login_staff_id");
    const loginUsername = form.elements.namedItem("login_username");
    const loginPassword = form.elements.namedItem("login_password");
    const setLoginVisibility = () => {
      loginFields.hidden = !createLogin.checked;
      loginUsername.required = createLogin.checked;
      loginPassword.required = createLogin.checked;
    };
    createLogin.addEventListener("change", () => {
      if (createLogin.checked) linkLogin.value = "";
      setLoginVisibility();
    });
    linkLogin.addEventListener("change", () => {
      if (linkLogin.value) createLogin.checked = false;
      setLoginVisibility();
    });

    const setEdit = (doctor, createAccess = false) => {
      this.adminEditingDoctorId = doctor.id;
      for (const field of ["name", "specialty", "credentials", "experience_years", "start_date", "next_review_date"]) {
        form.elements.namedItem(field).value = doctor[field] ?? "";
      }
      form.elements.namedItem("room_id").value = doctor.room_id ?? "";
      form.elements.namedItem("is_available").checked = doctor.is_available;
      createLogin.checked = createAccess;
      linkLogin.value = "";
      loginUsername.value = "";
      loginPassword.value = "";
      loginSetup.hidden = Boolean(doctor.login_staff_id);
      setLoginVisibility();
      this.main.querySelector("#admin-doctor-save").textContent = "Save doctor changes";
      cancel.hidden = false;
      form.scrollIntoView({ behavior: "smooth", block: "center" });
      form.elements.namedItem("name").focus();
    };
    const resetForm = () => {
      this.adminEditingDoctorId = null;
      form.reset();
      form.elements.namedItem("is_available").checked = true;
      loginSetup.hidden = false;
      loginFields.hidden = true;
      loginUsername.required = false;
      loginPassword.required = false;
      this.main.querySelector("#admin-doctor-save").textContent = "Add doctor";
      cancel.hidden = true;
    };
    cancel.addEventListener("click", resetForm);
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const values = Object.fromEntries(new FormData(form).entries());
      const body = {
        ...values,
        experience_years: values.experience_years || null,
        is_available: form.elements.namedItem("is_available").checked,
        create_login: createLogin.checked,
        link_login_staff_id: values.link_login_staff_id || null,
      };
      const editing = this.adminEditingDoctorId;
      try {
        await this.getJson(editing ? `/api/admin/doctors/${editing}` : "/api/admin/doctors", {
          method: editing ? "PATCH" : "POST", body: JSON.stringify(body),
        });
        this.showToast(editing ? "Doctor profile updated." : "Doctor profile created.");
        await this.renderAdminPanel("doctors");
      } catch (error) { this.showToast(error.message, 5000); }
    });

    this.main.querySelectorAll("[data-admin-doctor-edit]").forEach((button) => {
      button.addEventListener("click", () => {
        const doctor = doctors.find((item) => String(item.id) === button.dataset.adminDoctorEdit);
        if (doctor) setEdit(doctor);
      });
    });
    this.main.querySelectorAll("[data-doctor-login-create]").forEach((button) => {
      button.addEventListener("click", () => {
        const doctor = doctors.find((item) => String(item.id) === button.dataset.doctorLoginCreate);
        if (doctor) setEdit(doctor, true);
      });
    });
    this.main.querySelectorAll("[data-admin-doctor-toggle]").forEach((button) => {
      button.addEventListener("click", async () => {
        const doctor = doctors.find((item) => String(item.id) === button.dataset.adminDoctorToggle);
        if (!doctor) return;
        try {
          await this.getJson(`/api/admin/doctors/${doctor.id}`, {
            method: "PATCH", body: JSON.stringify({ ...doctor, is_available: !doctor.is_available }),
          });
          this.showToast(`${doctor.name} is ${doctor.is_available ? "hidden from" : "available in"} booking.`);
          await this.renderAdminPanel("doctors");
        } catch (error) { this.showToast(error.message, 5000); }
      });
    });
    this.main.querySelectorAll("[data-doctor-login-toggle]").forEach((button) => {
      button.addEventListener("click", async () => {
        const active = button.dataset.active !== "true";
        try {
          await this.getJson(`/api/admin/staff/${button.dataset.doctorLoginToggle}`, {
            method: "PATCH", body: JSON.stringify({ is_active: active }),
          });
          this.showToast(`Doctor sign-in ${active ? "enabled" : "disabled"}.`);
          await this.renderAdminPanel("doctors");
        } catch (error) { this.showToast(error.message, 5000); }
      });
    });
    this.main.querySelectorAll("[data-doctor-login-reset]").forEach((button) => {
      button.addEventListener("click", () => this.openStaffPasswordReset(button.dataset.doctorLoginReset, button.dataset.username));
    });
    this.main.querySelectorAll("[data-admin-doctor-delete]").forEach((button) => {
      button.addEventListener("click", async () => {
        const doctor = doctors.find((item) => String(item.id) === button.dataset.adminDoctorDelete);
        if (!doctor || !window.confirm(`Mark ${doctor.name} as deleted? Their account will be disabled and their appointment history will be kept.`)) return;
        try {
          await this.getJson(`/api/admin/doctors/${doctor.id}`, { method: "DELETE" });
          this.showToast(`${doctor.name} marked as deleted.`);
          await this.renderAdminPanel("doctors");
        } catch (error) { this.showToast(error.message, 5000); }
      });
    });
  },
};
