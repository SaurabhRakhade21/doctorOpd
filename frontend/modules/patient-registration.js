export const patientRegistrationMethods = {
  async renderRegistration() {
    await this.renderPatientIdentification();
  },

  async renderPatientIdentification(searchText = "") {
    this.patientSearchText = searchText;
    document.querySelector(".topbar-title").textContent = "Patient Identification & Registration";
    const patients = searchText.trim()
      ? await this.getJson(`/api/patients?search=${encodeURIComponent(searchText.trim())}`)
      : [];
    const actions = `<button class="button button-primary" data-action="proceed-doctor">Proceed to Doctor Selection <span>→</span></button>`;

    this.main.innerHTML = `
      ${this.pageHeading("Patient Identification & Registration", "Search existing patient records or register a new patient for OPD booking.", actions)}
      <section class="panel patient-search-panel">
        <h2 class="panel-title">Search Existing Patient</h2>
        <form class="patient-search-form" id="existing-patient-search">
          <input id="existing-patient-phone" name="search" value="${this.escapeHtml(searchText)}" placeholder="Enter patient phone number…" aria-label="Search existing patient by phone number" />
          <button class="button" type="submit">Search</button>
        </form>
      </section>
      <div class="patient-registration-grid">
        <section class="panel patient-results-panel">
          <div class="section-heading"><div><h2 class="panel-title">Search Results (${patients.length} ${patients.length === 1 ? "Match" : "Matches"} Found)</h2><p class="panel-subtitle">Select a patient to continue booking.</p></div></div>
          ${patients.length ? `
            <div class="table-wrap patient-table-wrap"><table class="patient-results-table">
              <caption class="visually-hidden">Matching patient records</caption>
              <thead><tr><th scope="col">UHID</th><th scope="col">Patient</th><th scope="col">Phone</th><th scope="col">Age</th><th scope="col">Gender</th><th scope="col">Action</th></tr></thead>
              <tbody>${patients.map((patient) => `
                <tr class="${this.selectedPatient?.id === patient.id ? "selected-row" : ""}">
                  <td class="token">${this.escapeHtml(patient.uhid)}</td>
                  <td>${this.escapeHtml(patient.name)}</td>
                  <td>${this.escapeHtml(patient.phone)}</td>
                  <td>${patient.age ?? "—"}</td>
                  <td>${this.escapeHtml(patient.gender || "—")}</td>
                  <td><button class="button button-small ${this.selectedPatient?.id === patient.id ? "button-selected" : "button-primary"}" data-select-patient="${patient.id}">${this.selectedPatient?.id === patient.id ? "Selected ✓" : "Select Patient"}</button></td>
                </tr>`).join("")}</tbody>
            </table></div>` : `<div class="patient-search-empty">${searchText.trim() ? (this.readOnlyDemo ? "No matching sample records." : this.isReadOnly ? "No matching records." : "No matching patients. You can register this person using the form.") : "Search by phone number to find an existing patient."}</div>`}
        </section>
        <section class="panel new-patient-panel">
          <div class="section-heading"><div><h2 class="panel-title">Or Register New Patient</h2><p class="panel-subtitle">Enter the patient's basic details to continue.</p></div></div>
          <form id="new-patient-form">
            <div class="patient-form-grid">
              <div class="field field-full"><label for="new-patient-name">Full Name *</label><input id="new-patient-name" name="name" required maxlength="120" placeholder="e.g. David Miller" /></div>
              <div class="field"><label for="new-patient-phone">Phone Number *</label><input id="new-patient-phone" name="phone" required maxlength="30" type="tel" placeholder="e.g. +1 555-0199" /></div>
              <div class="field"><label for="new-patient-age">Age / Gender *</label><div class="age-gender-inputs"><input id="new-patient-age" name="age" required min="0" max="130" type="number" placeholder="Age" /><select id="new-patient-gender" name="gender" required aria-label="Gender"><option value="">Gender</option><option>Female</option><option>Male</option><option>Other</option><option>Prefer not to say</option></select></div></div>
            </div>
            <button class="button button-primary register-proceed-button" type="submit">Register &amp; Proceed</button>
          </form>
        </section>
      </div>`;

    this.main.querySelector("#existing-patient-search").addEventListener("submit", (event) => {
      event.preventDefault();
      this.renderPatientIdentification(this.main.querySelector("#existing-patient-phone").value);
    });
    this.main.querySelectorAll("[data-select-patient]").forEach((button) => {
      button.addEventListener("click", () => {
        this.selectedPatient = patients.find((patient) => patient.id === Number(button.dataset.selectPatient));
        this.renderPatientIdentification(searchText);
      });
    });
    this.main.querySelector('[data-action="proceed-doctor"]').addEventListener("click", () => {
      if (!this.selectedPatient) {
        this.showToast("Select an existing patient or register a new patient first.");
        return;
      }
      this.openDoctorSelection();
    });
    this.main.querySelector("#new-patient-form").addEventListener("submit", (event) => this.submitNewPatient(event));
    this.applyReadOnlyDemo();
  },

  async submitNewPatient(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector('[type="submit"]');
    const details = Object.fromEntries(new FormData(form).entries());
    details.age = Number(details.age);
    button.disabled = true;
    button.textContent = "Registering…";
    try {
      this.selectedPatient = await this.getJson("/api/patients", {
        method: "POST",
        body: JSON.stringify(details),
      });
      this.patientSearchText = this.selectedPatient.phone;
    } catch (error) {
      this.showToast(error.message);
      button.disabled = false;
      button.innerHTML = "Register &amp; Proceed";
      return;
    }
    this.showToast("Patient registered. Now choose a doctor and time.");
    await this.openDoctorSelection();
  },
};
