export const followUpsMethods = {
  async renderFollowUpForm(patient = null, followUp = null, returnToList = false) {
    const doctors = await this.getJson("/api/doctors");
    const patients = patient ? [] : await this.getJson("/api/patients");
    this.editingFollowUp = followUp;
    this.followUpReturnToList = returnToList;
    document.querySelector(".topbar-title").textContent = "Follow-up Management & Notification";
    document.querySelectorAll(".nav-link").forEach((button) => button.classList.toggle("active", button.dataset.page === "follow-ups"));
    const dueAt = followUp
      ? `${followUp.due_date}T${String(followUp.due_time).slice(0, 5)}`
      : this.defaultFollowUpDateTime();
    const patientText = patient
      ? `${this.escapeHtml(patient.name)} (${this.escapeHtml(patient.uhid || "UHID pending")})`
      : "Choose a patient";
    const patientField = patient
      ? `<input type="hidden" name="patient_id" value="${patient.id}" /><div class="selected-follow-up-patient"><strong>${patientText}</strong><span>${this.escapeHtml(patient.phone)}</span></div>`
      : `<div class="field field-full"><label for="follow-up-patient">Patient *</label><select id="follow-up-patient" name="patient_id" required><option value="">Choose a patient</option>${patients.map((item) => `<option value="${item.id}" ${followUp?.patient_id === item.id ? "selected" : ""}>${this.escapeHtml(item.name)} (${this.escapeHtml(item.phone)})</option>`).join("")}</select></div>`;
    const actions = `<button class="button" type="button" data-action="show-follow-up-list">View Scheduled Follow-ups</button><button class="button button-primary" type="submit" form="follow-up-form">Save Follow-up &amp; Notify</button>`;

    this.main.innerHTML = `
      ${this.pageHeading("Follow-up Management & Notification", "Configure follow-up dates and reminder preferences for patients and reception.", actions)}
      <section class="panel follow-up-form-panel">
        <h2 class="panel-title" id="follow-up-form-title">Set Follow-up Details for ${patientText}</h2>
        <form id="follow-up-form">
          ${patientField}
          <div class="field"><label for="follow-up-date">Select Follow-up Date &amp; Time *</label><input id="follow-up-date" name="due_at" type="datetime-local" required min="${this.today()}T00:00" value="${this.escapeHtml(dueAt)}" /></div>
          <div class="field"><label for="follow-up-doctor">Assigned Doctor</label><select id="follow-up-doctor" name="doctor_id" required><option value="">Choose a doctor</option>${doctors.map((doctor) => `<option value="${doctor.id}" ${followUp?.doctor_id === doctor.id ? "selected" : ""}>${this.escapeHtml(doctor.name)} (${this.escapeHtml(doctor.specialty)})</option>`).join("")}</select></div>
          <div class="field"><label for="follow-up-note">Clinical Notes / Reason for Follow-up</label><textarea id="follow-up-note" name="note" maxlength="1000" placeholder="Short note for the next visit">${this.escapeHtml(followUp?.note || "")}</textarea></div>
          <fieldset class="notification-settings"><legend>Automated Notification Settings</legend>
            <label><input type="checkbox" name="send_sms" ${followUp?.send_sms !== false ? "checked" : ""} /> Send SMS reminder to patient${patient ? ` (${this.escapeHtml(patient.phone)})` : ""}</label>
            <label><input type="checkbox" name="send_email" ${followUp?.send_email !== false ? "checked" : ""} /> Send email reminder to patient</label>
            <label><input type="checkbox" name="add_alert" ${followUp?.add_alert !== false ? "checked" : ""} /> Add to receptionist follow-up alert queue</label>
            <p>Reminder choices are saved, but actual SMS/email delivery is not connected.</p>
          </fieldset>
          <div class="form-actions"><button class="button button-primary" type="submit">Save &amp; Send Notifications</button><button class="button" type="button" data-action="cancel-follow-up">Cancel</button></div>
        </form>
      </section>`;

    this.main.querySelector("#follow-up-form").addEventListener("submit", (event) => this.submitFollowUp(event));
    this.main.querySelector("#follow-up-patient")?.addEventListener("change", (event) => {
      const selected = patients.find((item) => item.id === Number(event.target.value));
      this.main.querySelector("#follow-up-form-title").textContent = selected
        ? `Set Follow-up Details for ${selected.name} (${selected.uhid})`
        : "Set Follow-up Details for Choose a patient";
    });
    this.main.querySelector('[data-action="show-follow-up-list"]').addEventListener("click", () => {
      this.selectedPatient = null;
      this.renderFollowUps();
    });
    this.main.querySelector('[data-action="cancel-follow-up"]').addEventListener("click", () => {
      if (this.followUpReturnToList) {
        this.selectedPatient = null;
        this.renderFollowUps();
      } else if (patient?.id) {
        this.openPatientHistory(patient.id);
      } else {
        this.renderFollowUps();
      }
    });
    this.applyReadOnlyDemo();
  },

  async submitFollowUp(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector('[type="submit"]');
    const values = Object.fromEntries(new FormData(form).entries());
    const [dueDate, dueTime] = values.due_at.split("T");
    const details = {
      patient_id: Number(values.patient_id || this.selectedPatient?.id),
      doctor_id: Number(values.doctor_id),
      due_date: dueDate,
      due_time: dueTime,
      note: values.note,
      send_sms: form.querySelector('[name="send_sms"]').checked,
      send_email: form.querySelector('[name="send_email"]').checked,
      add_alert: form.querySelector('[name="add_alert"]').checked,
    };
    button.disabled = true;
    button.textContent = "Saving…";
    try {
      await this.getJson(this.editingFollowUp ? `/api/follow-ups/${this.editingFollowUp.id}` : "/api/follow-ups", {
        method: this.editingFollowUp ? "PUT" : "POST",
        body: JSON.stringify(details),
      });
      const patientId = details.patient_id;
      const returnToList = this.followUpReturnToList;
      this.editingFollowUp = null;
      this.showToast("Follow-up saved. SMS/email delivery is not connected in this demo.");
      if (returnToList) {
        this.selectedPatient = null;
        await this.renderFollowUps();
      } else {
        await this.openPatientHistory(patientId);
      }
    } catch (error) {
      this.showToast(error.message);
      button.disabled = false;
      button.textContent = "Save & Send Notifications";
    }
  },

  defaultFollowUpDateTime() {
    const futureDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const year = futureDate.getFullYear();
    const month = String(futureDate.getMonth() + 1).padStart(2, "0");
    const day = String(futureDate.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}T10:00`;
  },

  async renderFollowUps() {
    const followUps = await this.getJson("/api/follow-ups");
    document.querySelector("#follow-up-count").textContent = followUps.filter((item) => item.due_date === this.today() && item.add_alert).length;
    if (this.selectedPatient) {
      await this.renderFollowUpForm(this.selectedPatient);
      return;
    }
    const actions = `<button class="button button-primary" data-action="new-follow-up">Schedule Follow-up</button>`;
    this.main.innerHTML = `
      ${this.pageHeading("Follow-up Management & Notification", "Review scheduled follow-ups or create a reminder for a patient.", actions)}
      <section class="panel follow-up-list-panel"><div class="record-heading"><div><h2>Scheduled follow-ups</h2><p>Reminder settings are saved. SMS and email delivery are not connected.</p></div></div>
        <div class="table-wrap"><table class="record-table"><thead><tr><th scope="col">Patient</th><th scope="col">Assigned Doctor</th><th scope="col">Date &amp; Time</th><th scope="col">Reminders</th><th scope="col">Actions</th></tr></thead><tbody>${followUps.length ? followUps.map((item) => `<tr><td>${this.escapeHtml(item.patient_name)}<br><span class="table-subtext">${this.escapeHtml(item.patient_phone)}</span></td><td>${this.escapeHtml(item.doctor_name)} (${this.escapeHtml(item.specialty)})</td><td>${this.formatDate(item.due_date)} · ${this.formatTime(item.due_time)}</td><td>${[item.send_sms && "SMS", item.send_email && "Email", item.add_alert && "Desk alert"].filter(Boolean).join(", ") || "None"}</td><td><button class="button button-small" data-edit-follow-up="${item.id}">Modify</button> <button class="text-link" data-patient-id="${item.patient_id}">View EHR</button></td></tr>`).join("") : '<tr><td colspan="5"><div class="empty-state">No follow-ups have been scheduled yet.</div></td></tr>'}</tbody></table></div>
      </section>`;
    this.main.querySelector('[data-action="new-follow-up"]').addEventListener("click", () => this.renderFollowUpForm(null, null, true));
    this.connectHistoryButtons();
    this.main.querySelectorAll("[data-edit-follow-up]").forEach((button) => {
      button.addEventListener("click", () => {
        const followUp = followUps.find((item) => item.id === Number(button.dataset.editFollowUp));
        this.renderFollowUpForm({ id: followUp.patient_id, name: followUp.patient_name, phone: followUp.patient_phone, uhid: "" }, followUp, true);
      });
    });
    this.applyReadOnlyDemo();
  },
};
