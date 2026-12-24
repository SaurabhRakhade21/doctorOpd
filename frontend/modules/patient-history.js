export const patientHistoryMethods = {
  async renderHistory(searchText = "", forceSearch = false) {
    if (!searchText && this.selectedPatient && !forceSearch) {
      await this.openPatientHistory(this.selectedPatient.id);
      return;
    }
    if (!searchText && !forceSearch) {
      const samplePatients = await this.getJson("/api/patients?search=Sarah%20Connor");
      if (samplePatients.length) {
        await this.openPatientHistory(samplePatients[0].id);
        return;
      }
    }
    const patients = await this.getJson(`/api/patients?search=${encodeURIComponent(searchText)}`);
    document.querySelector(".topbar-title").textContent = "Patient History & Medical Records";
    this.main.innerHTML = `
      ${this.pageHeading("Patient History & Electronic Health Records (EHR)", "Search for a patient to review visits, prescriptions, lab reports and follow-ups.")}
      <section class="panel queue-panel">
        <form class="patient-search" id="patient-search-form"><input id="patient-search" name="search" value="${this.escapeHtml(searchText)}" placeholder="Search by patient name or phone…" aria-label="Search patients" /><button class="button button-primary" type="submit">Search</button></form>
        <div class="table-wrap record-table-wrap"><table class="record-table"><thead><tr><th scope="col">UHID</th><th scope="col">Patient Name</th><th scope="col">Phone</th><th scope="col">Age</th><th scope="col">Gender</th><th scope="col">Action</th></tr></thead><tbody>${patients.length ? patients.map((patient) => `
          <tr><td class="token">${this.escapeHtml(patient.uhid)}</td><td>${this.escapeHtml(patient.name)}</td><td>${this.escapeHtml(patient.phone)}</td><td>${patient.age ?? "—"}</td><td>${this.escapeHtml(patient.gender || "—")}</td><td><button class="button button-small" data-patient-id="${patient.id}">Open EHR</button></td></tr>`).join("") : '<tr><td colspan="6"><div class="empty-state">No patients found. Try another name or phone number.</div></td></tr>'}</tbody></table></div>
      </section>`;
    this.main.querySelector("#patient-search-form").addEventListener("submit", (event) => {
      event.preventDefault();
      this.renderHistory(this.main.querySelector("#patient-search").value, true);
    });
    this.connectHistoryButtons();
  },

  renderPatientRecord(history) {
    this.patientHistoryData = history;
    this.selectedPatient = history.patient;
    const patient = history.patient;
    const visits = history.appointments;
    const lastVisit = visits[0]?.visit_date ? this.formatDate(visits[0].visit_date) : "No visits yet";
    const actions = `<button class="button" data-action="search-patient">Search Another Patient</button><button class="button button-primary" data-action="schedule-follow-up">Schedule Follow-up</button>`;
    document.querySelector(".topbar-title").textContent = "Patient History & Medical Records";
    this.setActiveNavigation("history");
    this.main.innerHTML = `
      ${this.pageHeading("Patient History & Electronic Health Records (EHR)", "Medical history, past diagnoses, prescriptions, lab reports and follow-ups.", actions)}
      <section class="panel patient-summary-bar">
        <div><h2>${this.escapeHtml(patient.name)} <span>(UHID: ${this.escapeHtml(patient.uhid)})</span></h2><p>${this.escapeHtml(patient.gender || "—")}, ${patient.age ?? "—"} years | Blood Group: ${this.escapeHtml(patient.blood_group || "Not recorded")} | Allergies: ${this.escapeHtml(patient.allergies || "None recorded")}</p></div>
        <div class="summary-visit-count"><span>Total Visits: ${visits.length}</span><strong>Last Visit: ${lastVisit}</strong></div>
      </section>
      <section class="panel ehr-panel">
        <nav class="ehr-tabs" role="tablist" aria-label="Patient record sections">
          <button class="ehr-tab active" id="ehr-tab-visits" role="tab" aria-selected="true" aria-controls="ehr-tab-content" tabindex="0" data-ehr-tab="visits">Past OPD Visits (${visits.length})</button>
          <button class="ehr-tab" id="ehr-tab-prescriptions" role="tab" aria-selected="false" aria-controls="ehr-tab-content" tabindex="-1" data-ehr-tab="prescriptions">Prescriptions</button>
          <button class="ehr-tab" id="ehr-tab-labs" role="tab" aria-selected="false" aria-controls="ehr-tab-content" tabindex="-1" data-ehr-tab="labs">Lab Reports</button>
          <button class="ehr-tab" id="ehr-tab-follow-ups" role="tab" aria-selected="false" aria-controls="ehr-tab-content" tabindex="-1" data-ehr-tab="follow-ups">Follow-up Schedule</button>
        </nav>
        <div id="ehr-tab-content" role="tabpanel" aria-labelledby="ehr-tab-visits" tabindex="0">${this.ehrTabContent("visits")}</div>
      </section>`;
    this.main.querySelector('[data-action="search-patient"]').addEventListener("click", () => {
      this.selectedPatient = null;
      this.renderHistory("", true);
    });
    this.main.querySelector('[data-action="schedule-follow-up"]').addEventListener("click", () => this.renderFollowUpForm(patient));
    const tabs = [...this.main.querySelectorAll('[role="tab"]')];
    const selectTab = (button) => {
      tabs.forEach((tab) => {
        const selected = tab === button;
        tab.classList.toggle("active", selected);
        tab.setAttribute("aria-selected", String(selected));
        tab.tabIndex = selected ? 0 : -1;
      });
      const panel = this.main.querySelector("#ehr-tab-content");
      panel.setAttribute("aria-labelledby", button.id);
      panel.innerHTML = this.ehrTabContent(button.dataset.ehrTab);
      this.connectEhrActions();
    };
    tabs.forEach((button, index) => {
      button.addEventListener("click", () => {
        selectTab(button);
      });
      button.addEventListener("keydown", (event) => {
        let nextIndex;
        if (event.key === "ArrowRight") nextIndex = (index + 1) % tabs.length;
        if (event.key === "ArrowLeft") nextIndex = (index - 1 + tabs.length) % tabs.length;
        if (event.key === "Home") nextIndex = 0;
        if (event.key === "End") nextIndex = tabs.length - 1;
        if (nextIndex === undefined) return;
        event.preventDefault();
        tabs[nextIndex].focus();
        selectTab(tabs[nextIndex]);
      });
    });
    this.connectEhrActions();
    this.applyRolePermissions();
  },

  ehrTabContent(tab) {
    const visits = this.patientHistoryData?.appointments || [];
    const followUps = this.patientHistoryData?.follow_ups || [];
    if (tab === "visits") {
      return `<div class="table-wrap ehr-table-wrap"><table class="record-table"><thead><tr><th scope="col">Visit</th><th scope="col">Date</th><th scope="col">Department / Visit</th><th scope="col">Doctor</th><th scope="col">Diagnosis</th><th scope="col">Status</th></tr></thead><tbody>${visits.length ? visits.map((visit, index) => `<tr><td>#${visits.length - index}</td><td>${this.formatDate(visit.visit_date)}</td><td>${this.escapeHtml(visit.specialty)} OPD</td><td>${this.escapeHtml(visit.doctor_name)}</td><td>${this.escapeHtml(visit.diagnosis || visit.reason || "Not recorded")}</td><td>${this.escapeHtml(visit.status)}</td></tr>`).join("") : '<tr><td colspan="6"><div class="empty-state">No OPD visits have been recorded.</div></td></tr>'}</tbody></table></div>`;
    }
    if (tab === "prescriptions") {
      const records = visits.filter((visit) => visit.prescription);
      return `<div class="table-wrap ehr-table-wrap"><table class="record-table"><thead><tr><th scope="col">Date</th><th scope="col">Doctor</th><th scope="col">Prescription</th></tr></thead><tbody>${records.length ? records.map((visit) => `<tr><td>${this.formatDate(visit.visit_date)}</td><td>${this.escapeHtml(visit.doctor_name)}</td><td>${this.escapeHtml(visit.prescription)}</td></tr>`).join("") : '<tr><td colspan="3"><div class="empty-state">No prescriptions are recorded.</div></td></tr>'}</tbody></table></div>`;
    }
    if (tab === "labs") {
      const records = visits.filter((visit) => visit.lab_report);
      return `<div class="table-wrap ehr-table-wrap"><table class="record-table"><thead><tr><th scope="col">Date</th><th scope="col">Doctor</th><th scope="col">Lab Report</th></tr></thead><tbody>${records.length ? records.map((visit) => `<tr><td>${this.formatDate(visit.visit_date)}</td><td>${this.escapeHtml(visit.doctor_name)}</td><td>${this.escapeHtml(visit.lab_report)}</td></tr>`).join("") : '<tr><td colspan="3"><div class="empty-state">No lab reports are recorded.</div></td></tr>'}</tbody></table></div>`;
    }
    return `<div class="table-wrap ehr-table-wrap"><table class="record-table"><thead><tr><th scope="col">Date</th><th scope="col">Time</th><th scope="col">Assigned Doctor</th><th scope="col">Clinical Notes</th><th scope="col">Action</th></tr></thead><tbody>${followUps.length ? followUps.map((item) => `<tr><td>${this.formatDate(item.due_date)}</td><td>${this.formatTime(item.due_time)}</td><td>${this.escapeHtml(item.doctor_name)} (${this.escapeHtml(item.specialty)})</td><td>${this.escapeHtml(item.note || "—")}</td><td><button class="button button-small" data-modify-follow-up="${item.id}">Modify Follow-up</button></td></tr>`).join("") : '<tr><td colspan="5"><div class="empty-state">No follow-ups are scheduled.</div></td></tr>'}</tbody></table></div>`;
  },

  connectEhrActions() {
    this.main.querySelectorAll("[data-modify-follow-up]").forEach((button) => {
      button.addEventListener("click", () => {
        const followUp = this.patientHistoryData.follow_ups.find((item) => item.id === Number(button.dataset.modifyFollowUp));
        this.renderFollowUpForm(this.patientHistoryData.patient, followUp, false);
      });
    });
  },

  async openPatientHistory(patientId) {
    try {
      const history = await this.getJson(`/api/patients/${patientId}/history`);
      this.renderPatientRecord(history);
    } catch (error) {
      this.showToast(error.message);
    }
  },
};
