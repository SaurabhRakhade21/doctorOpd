export const appointmentBookingMethods = {
  async openDoctorSelection() {
    try {
      await this.renderDoctorSelection();
    } catch (error) {
      this.main.innerHTML = `<div class="error-state">${this.escapeHtml(error.message)}<br><br>Check that the Java API and PostgreSQL are available.</div>`;
    }
  },

  async renderDoctorSelection() {
    await this.renderSlotBooking();
  },

  async renderSlotBooking(visitDate = this.today(), department = "All", mode = "In-Person OPD") {
    this.selectedSlot = null;
    this.availabilityDate = visitDate;
    this.availabilityDepartment = department;
    this.appointmentMode = mode;
    this.doctors = await this.getJson("/api/doctors");
    this.currentAvailability = await this.getJson(
      `/api/availability?department=${encodeURIComponent(department)}&visit_date=${encodeURIComponent(visitDate)}`,
    );
    document.querySelector(".topbar-title").textContent = "Doctor Availability & Slot Booking";
    this.setActiveNavigation("doctors");
    const departments = [...new Set(this.doctors.map((doctor) => doctor.specialty))].sort();
    const action = `<button class="button button-primary" id="confirm-slot-button">Select Slot &amp; Confirm Booking</button>`;
    this.main.innerHTML = `
      ${this.pageHeading("Doctor Availability & Slot Booking", "Real-time doctor calendar and time slot selection for OPD consultation.", action)}
      ${this.selectedPatient ? `<section class="panel patient-selected-banner"><div class="doctor-avatar">${this.initials(this.selectedPatient.name)}</div><div class="row-content"><strong>${this.escapeHtml(this.selectedPatient.name)}</strong><span>${this.escapeHtml(this.selectedPatient.uhid || "")} · ${this.escapeHtml(this.selectedPatient.phone)}</span></div><span class="selected-label">Patient selected</span></section>` : `<div class="notice patient-needed-notice">Choose a patient before confirming an appointment. <button class="text-link" data-action="choose-patient">Go to Patient Registration</button></div>`}
      <section class="panel availability-filters">
        <div class="field"><label for="availability-department">Select Department</label><select id="availability-department"><option value="All">All Departments</option>${departments.map((item) => `<option value="${this.escapeHtml(item)}" ${item === department ? "selected" : ""}>${this.escapeHtml(item)}</option>`).join("")}</select></div>
        <div class="field"><label for="availability-date">Consultation Date</label><input id="availability-date" type="date" min="${this.today()}" value="${this.escapeHtml(visitDate)}" /></div>
        <div class="field"><label for="availability-mode">Mode</label><select id="availability-mode"><option ${mode === "In-Person OPD" ? "selected" : ""}>In-Person OPD</option><option ${mode === "Teleconsultation" ? "selected" : ""}>Teleconsultation</option></select></div>
      </section>
      <section class="availability-list" id="availability-list">${this.availabilityCards(this.currentAvailability)}</section>`;

    this.main.querySelector("#availability-department").addEventListener("change", () => this.reloadAvailability());
    this.main.querySelector("#availability-date").addEventListener("change", () => this.reloadAvailability());
    this.main.querySelector("#availability-mode").addEventListener("change", () => this.reloadAvailability());
    this.main.querySelector("#confirm-slot-button").addEventListener("click", () => this.submitAppointment());
    this.main.querySelector('[data-action="choose-patient"]')?.addEventListener("click", () => this.showPage("registration"));
    this.connectSlotButtons();
    this.applyRolePermissions();
  },

  async reloadAvailability() {
    const department = this.main.querySelector("#availability-department").value;
    const date = this.main.querySelector("#availability-date").value || this.today();
    const mode = this.main.querySelector("#availability-mode").value;
    await this.renderSlotBooking(date, department, mode);
  },

  availabilityCards(doctors) {
    const slots = ["09:00", "09:15", "09:30", "09:45", "10:00", "10:15", "10:30", "10:45", "11:00", "11:30", "12:00"];
    const availabilityLabel = this.availabilityDate === this.today() ? "Available Today" : "Available";
    if (!doctors.length) return `<section class="panel empty-state">No doctors are available in this department on this date.</section>`;
    return doctors.map((doctor) => {
      const availableCount = slots.filter((time) => !doctor.booked_times.includes(time)).length;
      return `
        <article class="panel doctor-slot-card">
          <div class="doctor-avatar">${this.initials(doctor.name)}</div>
          <div class="doctor-slot-info"><h2>${this.escapeHtml(doctor.name)}${doctor.credentials ? `, ${this.escapeHtml(doctor.credentials)}` : ""}</h2>
            <p>${this.escapeHtml(doctor.specialty)}${doctor.experience_years ? ` · ${doctor.experience_years} yrs exp` : ""}${doctor.room_number ? ` · Room ${this.escapeHtml(doctor.room_number)}` : ""}</p>
            <span class="available-count">${availableCount ? availabilityLabel : "No slots available"} (${availableCount} slots left)</span>
          </div>
          <div class="slot-buttons">${slots.map((time) => {
            const booked = doctor.booked_times.includes(time);
            const selected = this.selectedSlot?.doctor_id === doctor.id && this.selectedSlot?.time === time;
            return `<button class="slot-button ${booked ? "slot-booked" : ""} ${selected ? "slot-selected" : ""}" data-doctor-id="${doctor.id}" data-doctor-name="${this.escapeHtml(doctor.name)}" data-specialty="${this.escapeHtml(doctor.specialty)}" data-slot-time="${time}" data-booked="${booked}" aria-disabled="${booked}" aria-label="${this.formatTime(time)}${booked ? ", already booked" : selected ? ", selected" : ""}">${this.formatTime(time)}${booked ? " (Booked)" : selected ? " (Selected)" : ""}</button>`;
          }).join("")}</div>
        </article>`;
    }).join("");
  },

  connectSlotButtons() {
    this.main.querySelectorAll("[data-slot-time]").forEach((button) => {
      button.addEventListener("click", () => {
        if (button.dataset.booked === "true") {
          this.showToast(`${this.formatTime(button.dataset.slotTime)} is already booked. Choose another time.`);
          return;
        }

        this.selectedSlot = {
          doctor_id: Number(button.dataset.doctorId),
          doctor_name: button.dataset.doctorName,
          specialty: button.dataset.specialty,
          time: button.dataset.slotTime,
        };
        this.main.querySelector("#availability-list").innerHTML = this.availabilityCards(this.currentAvailability);
        this.connectSlotButtons();
      });
    });
  },

  async renderDoctors() {
    await this.renderSlotBooking();
  },

  async submitAppointment() {
    if (!this.selectedPatient) {
      this.showToast("Select a patient before confirming the booking.");
      return;
    }
    if (!this.selectedSlot) {
      this.showToast("Select one available time slot first.");
      return;
    }
    const button = this.main.querySelector("#confirm-slot-button");
    const details = {
      patient_name: this.selectedPatient.name,
      phone: this.selectedPatient.phone,
      doctor_id: this.selectedSlot.doctor_id,
      appointment_date: this.availabilityDate,
      appointment_time: this.selectedSlot.time,
      mode: this.appointmentMode,
    };
    button.disabled = true;
    button.textContent = "Booking…";
    try {
      this.lastAppointment = await this.getJson("/api/appointments", {
        method: "POST",
        body: JSON.stringify(details),
      });
      this.selectedPatient = this.lastAppointment;
      this.showToast(`Appointment booked. Token #${this.lastAppointment.token_number}.`);
      await this.showPage("confirmation");
    } catch (error) {
      this.showToast(error.message);
      button.disabled = false;
      button.textContent = "Select Slot & Confirm Booking";
    }
  },

  async renderConfirmation() {
    if (!this.lastAppointment) {
      this.main.innerHTML = `<div class="error-state">There is no new appointment to show. <button class="text-link" data-action="dashboard">Return to Dashboard</button></div>`;
      this.main.querySelector('[data-action="dashboard"]').addEventListener("click", () => this.showPage("dashboard"));
      return;
    }
    const appointment = this.lastAppointment;
    this.setActiveNavigation("history");
    this.main.innerHTML = `
      ${this.pageHeading("Appointment Confirmation & OPD Ticket", "Appointment successfully booked and receipt generated.", `<button class="button button-primary" data-action="dashboard">Return to Dashboard →</button>`)}
      <section class="panel receipt-card" id="opd-ticket">
        <header class="receipt-heading"><h2>MEDI-OPD CARE HOSPITAL</h2><p>OPD Consultation Receipt &amp; Token</p></header>
        <div class="receipt-grid">
          <div><span>Token Number</span><strong>#${this.escapeHtml(appointment.token_number)}</strong></div>
          <div><span>Booking Reference</span><strong>${this.escapeHtml(appointment.booking_reference)}</strong></div>
          <div><span>Patient Name</span><strong>${this.escapeHtml(appointment.patient_name)} (UHID: ${this.escapeHtml(appointment.uhid)})</strong></div>
          <div><span>Assigned Doctor</span><strong>${this.escapeHtml(appointment.doctor_name)} (${this.escapeHtml(appointment.specialty)})</strong></div>
          <div><span>Date &amp; Time Slot</span><strong>${this.formatDate(appointment.visit_date)} | ${this.formatTime(appointment.appointment_time)}</strong></div>
          <div><span>Consultation Fee</span><strong>$${Number(appointment.fee_amount).toFixed(2)} (${this.escapeHtml(appointment.payment_status)})</strong></div>
        </div>
        <div class="receipt-note">Booking is saved. Email Receipt opens a draft in your email app; SMS delivery is not connected.</div>
        <div class="receipt-actions"><button class="button button-primary" data-action="print-ticket">Print Ticket</button><button class="button" data-action="email-ticket">Open Email Draft</button></div>
      </section>`;
    this.main.querySelector('[data-action="dashboard"]').addEventListener("click", () => this.showPage("dashboard"));
    this.main.querySelector('[data-action="print-ticket"]').addEventListener("click", () => window.print());
    this.main.querySelector('[data-action="email-ticket"]').addEventListener("click", () => this.openReceiptEmail(appointment));
  },

  openReceiptEmail(appointment) {
    const subject = `MediOPD Care appointment receipt ${appointment.booking_reference}`;
    const body = [
      "MediOPD Care — OPD appointment receipt",
      "",
      `Patient: ${appointment.patient_name}`,
      `UHID: ${appointment.uhid}`,
      `Doctor: ${appointment.doctor_name} (${appointment.specialty})`,
      `Date: ${this.formatDate(appointment.visit_date)}`,
      `Time: ${this.formatTime(appointment.appointment_time)}`,
      `Token: #${appointment.token_number}`,
      `Booking reference: ${appointment.booking_reference}`,
      `Consultation fee: $${Number(appointment.fee_amount).toFixed(2)} (${appointment.payment_status})`,
    ].join("\n");
    const recipient = appointment.email ? encodeURIComponent(appointment.email) : "";
    window.location.href = `mailto:${recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  },
};
