export const dashboardPageMethods = {
  async renderDashboard() {
    const data = await this.getJson("/api/dashboard");
    const stats = data.stats;
    const followUpCount = Number(stats.follow_ups_due || 0);
    document.querySelector("#follow-up-count").textContent = followUpCount;
    const dashboardTitle = this.role === "doctor"
      ? "Doctor Dashboard"
      : this.role === "admin" ? "Administration Dashboard" : "Receptionist Dashboard";
    const dashboardDescription = this.role === "doctor"
      ? "Review today's clinic activity and patient records. Doctor access is read-only."
      : this.role === "admin"
        ? "Manage patient registration, appointment scheduling and follow-ups."
        : "Overview of today's OPD queue, doctor availability & follow-ups.";

    const actions = `
      <button class="button button-primary" data-action="register"><span>＋</span> Register Patient / Book OPD</button>
      <button class="button" data-action="history">View Patient History</button>`;
    this.main.innerHTML = `
      ${this.pageHeading(dashboardTitle, dashboardDescription, actions)}
      <section class="stats-grid" aria-label="Today's clinic summary">
        ${this.statCard("Today's OPD Count", stats.opd_count, "▦", "Appointments booked today")}
        ${this.statCard("Queue Waiting", stats.waiting_count, "◷", "Patients waiting to be seen")}
        ${this.statCard("Follow-ups Due Today", followUpCount, "↻", "Patients to contact or review", true)}
        ${this.statCard("Doctors On Duty", `${stats.doctors_available} / ${stats.doctors_total}`, "✚", "Available right now")}
      </section>
      ${this.renderAlert(data.follow_up)}
      <section class="panel queue-panel">
        <div class="panel-heading">
          <div><h2 class="panel-title">Today's OPD Queue</h2><p class="panel-subtitle">Live appointments for today's clinic</p></div>
          <label class="search-box"><input id="queue-search" type="search" placeholder="Search queue…" aria-label="Search queue" /></label>
        </div>
        <div class="table-wrap"><table>
          <caption class="visually-hidden">Today's outpatient appointment queue</caption>
          <thead><tr><th scope="col">Token #</th><th scope="col">Patient Name</th><th scope="col">Doctor</th><th scope="col">Time Slot</th><th scope="col">Status</th><th scope="col">Actions</th></tr></thead>
          <tbody id="queue-rows">${this.queueRows(data.queue)}</tbody>
        </table></div>
      </section>`;

    this.main.querySelector('[data-action="register"]').addEventListener("click", () => this.showPage("registration"));
    this.main.querySelector('[data-action="history"]').addEventListener("click", () => this.showPage("history"));
    this.main.querySelector("#queue-search").addEventListener("input", (event) => {
      const search = event.target.value.toLowerCase();
      const filtered = data.queue.filter((row) =>
        `${row.token_number} ${row.patient_name} ${row.doctor_name} ${row.specialty} ${row.status}`.toLowerCase().includes(search),
      );
      this.main.querySelector("#queue-rows").innerHTML = this.queueRows(filtered);
      this.connectHistoryButtons();
    });
    this.connectHistoryButtons();
    this.main.querySelector('[data-action="follow-ups"]')?.addEventListener("click", () => this.showPage("follow-ups"));
  },

  statCard(label, value, icon, footnote, isAlert = false) {
    return `<article class="stat-card"><div class="stat-label"><span class="stat-icon" aria-hidden="true">${icon}</span>${label}</div><div class="stat-value ${isAlert && Number(value) > 0 ? "alert" : ""}">${this.escapeHtml(value)}</div><div class="stat-footnote">${footnote}</div></article>`;
  },

  renderAlert(followUp) {
    if (!followUp) {
      return `<section class="alert-banner"><div class="alert-icon">✓</div><div class="alert-copy"><h2 class="alert-title">Follow-up reminders</h2><p class="alert-message">There are no follow-ups due today.</p></div></section>`;
    }
    const patient = this.escapeHtml(followUp.patient_name);
    const doctor = this.escapeHtml(followUp.doctor_name);
    const time = this.formatTime(followUp.due_time);
    return `
      <section class="alert-banner">
        <div class="alert-icon">♧</div>
        <div class="alert-copy">
          <h2 class="alert-title">Follow-up reminder <span class="demo-label">DEMO</span></h2>
          <p class="alert-message">${patient} is scheduled for a follow-up with ${doctor} today at ${time}. SMS/email delivery is not connected.</p>
        </div>
        <button class="button button-small alert-action" data-action="follow-ups">View Details</button>
      </section>`;
  },

  queueRows(queue) {
    if (!queue.length) return '<tr><td colspan="6"><div class="empty-state">No appointments match your search.</div></td></tr>';
    return queue.map((row) => `
      <tr>
        <td class="token">#${this.escapeHtml(row.token_number)}</td>
        <td>${this.escapeHtml(row.patient_name)}</td>
        <td class="doctor-cell">${this.escapeHtml(row.doctor_name)} <span class="text-muted">(${this.escapeHtml(row.specialty)})</span></td>
        <td>${this.formatTime(row.appointment_time)}</td>
        <td><span class="status ${this.statusClass(row.status)}">${this.escapeHtml(row.status)}</span></td>
        <td><button class="text-link" data-patient-id="${row.patient_id}">View EHR</button></td>
      </tr>`).join("");
  },
};
