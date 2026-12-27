export const admissionMethods = {
  async renderAdmissions() {
    const [options, response] = await Promise.all([
      this.getJson("/api/admission-options"),
      this.getJson("/api/admissions"),
    ]);
    const rooms = options.rooms || [];
    const careStaff = options.care_staff || [];
    const admissions = response.admissions || [];
    const roomOptions = rooms.map((room) => `<option value="${room.id}">${this.escapeHtml(room.room_code)} · ${this.escapeHtml(room.name)} — ${this.escapeHtml(room.available_beds)} bed${Number(room.available_beds) === 1 ? "" : "s"} open of ${this.escapeHtml(room.capacity)}</option>`).join("");
    const staffOptions = careStaff.map((person) => `<option value="${person.id}">${this.escapeHtml(person.name)} · ${this.escapeHtml(this.admissionCareRole(person.role))}</option>`).join("");

    this.main.innerHTML = `
      ${this.pageHeading("Patient admissions", "Admit a registered patient, choose an available room, and assign a nurse or compounder.")}
      <section class="stats-grid admission-stats" aria-label="Admission status">
        ${this.statCard("Your admitted patients", admissions.length, "▣", "Currently assigned to you")}
        ${this.statCard("Rooms with space", rooms.length, "⌂", "Admission rooms available")}
        ${this.statCard("Open beds", rooms.reduce((total, room) => total + Number(room.available_beds || 0), 0), "＋", "Across active admission rooms")}
      </section>
      <section class="admission-layout">
        <article class="panel admission-form-panel">
          <div class="section-heading"><div><h2>Admit patient</h2><p>Search by patient name or phone. Reception can register a new patient first.</p></div></div>
          <form id="admission-form" class="admission-form-grid">
            <label class="field"><span>Find patient</span><input id="admission-patient-search" type="search" autocomplete="off" placeholder="Type at least 2 characters" /></label>
            <label class="field"><span>Patient *</span><select name="patient_id" id="admission-patient-select" required><option value="">Search and select a patient</option></select><small id="admission-patient-hint">Search the registered patient list by name or phone.</small></label>
            <label class="field"><span>Admission room *</span><select name="room_id" required ${rooms.length ? "" : "disabled"}><option value="">${rooms.length ? "Select an available room" : "No admission beds currently available"}</option>${roomOptions}</select></label>
            <label class="field"><span>Assigned nurse / compounder *</span><select name="care_staff_id" required ${careStaff.length ? "" : "disabled"}><option value="">${careStaff.length ? "Select care team member" : "Ask Admin to add care staff"}</option>${staffOptions}</select></label>
            <label class="field admission-field-wide"><span>Admission notes</span><textarea name="admission_notes" rows="3" maxlength="2000" placeholder="Reason for admission or handover notes"></textarea></label>
            <div class="admission-form-actions admission-field-wide"><button class="button button-primary" type="submit" ${rooms.length && careStaff.length ? "" : "disabled"}>Admit patient</button><p>${rooms.length && careStaff.length ? "The system will assign the first open bed in the selected room." : "Admin must configure an available admission room and care team member before admission."}</p></div>
          </form>
        </article>
        <article class="panel admission-current-panel">
          <div class="section-heading"><div><h2>Current admissions</h2><p>Patients currently assigned to your doctor profile.</p></div></div>
          <div class="table-wrap"><table>
            <caption class="visually-hidden">Your current patient admissions</caption>
            <thead><tr><th>Patient</th><th>Room / bed</th><th>Assigned care team</th><th>Admitted</th><th>Action</th></tr></thead>
            <tbody>${this.admissionRows(admissions)}</tbody>
          </table></div>
        </article>
      </section>`;
    this.connectAdmissionPage();
  },

  admissionRows(admissions) {
    if (!admissions.length) return '<tr><td colspan="5"><div class="empty-state">No patients are currently admitted under your profile.</div></td></tr>';
    return admissions.map((admission) => `
      <tr>
        <td><strong>${this.escapeHtml(admission.patient_name)}</strong><div class="admin-cell-subtext">${this.escapeHtml(admission.uhid)} · ${this.escapeHtml(admission.phone)}</div>${admission.admission_notes ? `<div class="admin-cell-subtext">${this.escapeHtml(admission.admission_notes)}</div>` : ""}</td>
        <td><strong>${this.escapeHtml(admission.room_code)}</strong><div class="admin-cell-subtext">Bed ${this.escapeHtml(admission.bed_number)} · ${this.escapeHtml(admission.room_name)}</div></td>
        <td>${this.escapeHtml(admission.care_staff_name)}<div class="admin-cell-subtext">${this.escapeHtml(this.admissionCareRole(admission.care_staff_role))}</div></td>
        <td>${this.admissionDate(admission.admitted_at)}</td>
        <td><button class="text-link" type="button" data-discharge-admission="${admission.id}">Discharge</button></td>
      </tr>`).join("");
  },

  connectAdmissionPage() {
    const form = this.main.querySelector("#admission-form");
    const search = this.main.querySelector("#admission-patient-search");
    const patientSelect = this.main.querySelector("#admission-patient-select");
    const patientHint = this.main.querySelector("#admission-patient-hint");
    let searchTimer;
    search.addEventListener("input", () => {
      clearTimeout(searchTimer);
      const term = search.value.trim();
      if (term.length < 2) {
        patientSelect.innerHTML = '<option value="">Search and select a patient</option>';
        patientHint.textContent = "Search the registered patient list by name or phone.";
        return;
      }
      patientHint.textContent = "Searching patients…";
      searchTimer = setTimeout(async () => {
        try {
          const patients = await this.getJson(`/api/patients?${new URLSearchParams({ search: term })}`);
          patientSelect.innerHTML = patients.length
            ? `<option value="">Select a patient</option>${patients.map((patient) => `<option value="${patient.id}">${this.escapeHtml(patient.name)} · ${this.escapeHtml(patient.uhid)} · ${this.escapeHtml(patient.phone)}</option>`).join("")}`
            : '<option value="">No matching patient</option>';
          patientHint.textContent = patients.length ? `${patients.length} matching patients. Select the correct record.` : "No match. Ask reception to register the patient before admission.";
        } catch (error) {
          patientHint.textContent = error.message;
        }
      }, 250);
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const values = Object.fromEntries(new FormData(form).entries());
      try {
        const result = await this.getJson("/api/admissions", {
          method: "POST",
          body: JSON.stringify({
            patient_id: Number(values.patient_id),
            room_id: Number(values.room_id),
            care_staff_id: Number(values.care_staff_id),
            admission_notes: values.admission_notes,
          }),
        });
        this.showToast(`Admitted ${result.admission.patient_name} to ${result.admission.room_code}, bed ${result.admission.bed_number}.`);
        await this.renderAdmissions();
      } catch (error) { this.showToast(error.message, 5000); }
    });

    this.main.querySelectorAll("[data-discharge-admission]").forEach((button) => {
      button.addEventListener("click", async () => {
        if (!window.confirm("Discharge this patient and make the bed available?")) return;
        try {
          await this.getJson(`/api/admissions/${button.dataset.dischargeAdmission}/discharge`, { method: "POST", body: "{}" });
          this.showToast("Patient discharged and bed released.");
          await this.renderAdmissions();
        } catch (error) { this.showToast(error.message, 5000); }
      });
    });
  },

  admissionCareRole(role) {
    return ({ nurse: "Nurse / Sister", compounder: "Compounder" })[role] || role;
  },

  admissionDate(value) {
    if (!value) return "—";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? this.escapeHtml(value) : this.escapeHtml(date.toLocaleString());
  },
};
