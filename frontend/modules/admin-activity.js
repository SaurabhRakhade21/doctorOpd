export const adminActivityMethods = {
  adminActivitySection(performance, activity) {
    const doctors = performance.doctor_workload || [];
    const receptionists = performance.receptionist_activity || [];
    return `
      <section class="panel admin-section admin-performance-section">
        <div class="admin-section-heading"><div><h2>Clinic activity · last 30 days</h2><p>Doctor totals show unique patients with appointments and total appointments. Receptionist totals show patient registrations and bookings created under their account.</p></div></div>
        <div class="admin-performance-grid">
          <div class="table-wrap"><table>
            <caption>Doctor workload, last 30 days</caption>
            <thead><tr><th>Doctor</th><th>Patients with appointments</th><th>Appointments</th></tr></thead>
            <tbody>${this.adminDoctorPerformanceRows(doctors)}</tbody>
          </table></div>
          <div class="table-wrap"><table>
            <caption>Receptionist activity, last 30 days</caption>
            <thead><tr><th>Receptionist</th><th>Patients registered</th><th>Bookings created</th></tr></thead>
            <tbody>${this.adminReceptionistPerformanceRows(receptionists)}</tbody>
          </table></div>
        </div>
        <p class="admin-cell-subtext">Receptionist attribution starts after this version is deployed; older records may not have an assigned account.</p>
      </section>
      <article class="panel admin-section admin-activity-section">
        <div class="admin-section-heading"><div><h2>Recent administration activity</h2><p>Latest profile, access, and review changes.</p></div></div>
        <div class="table-wrap"><table>
          <caption class="visually-hidden">Recent administrator activity</caption>
          <thead><tr><th>When</th><th>Administrator</th><th>Activity</th></tr></thead>
          <tbody>${this.adminActivityRows(activity)}</tbody>
        </table></div>
      </article>`;
  },

  adminDoctorPerformanceRows(doctors) {
    if (!doctors.length) return '<tr><td colspan="3">No doctor activity recorded.</td></tr>';
    return doctors.map((doctor) => `
      <tr><td>${this.escapeHtml(doctor.name)}${doctor.is_deleted ? ' <span class="admin-state is-inactive">Deleted</span>' : ""}</td><td>${this.escapeHtml(doctor.patients_seen || 0)}</td><td>${this.escapeHtml(doctor.appointments || 0)}</td></tr>`).join("");
  },

  adminReceptionistPerformanceRows(staff) {
    if (!staff.length) return '<tr><td colspan="3">No receptionist activity recorded.</td></tr>';
    return staff.map((account) => `
      <tr><td>${this.escapeHtml(account.username)}${account.is_deleted ? ' <span class="admin-state is-inactive">Deleted</span>' : ""}</td><td>${this.escapeHtml(account.patients_registered || 0)}</td><td>${this.escapeHtml(account.bookings_created || 0)}</td></tr>`).join("");
  },

  adminActivityRows(activity) {
    if (!activity.length) return '<tr><td colspan="3"><div class="empty-state">Changes made here will appear in this activity list.</div></td></tr>';
    return activity.map((item) => `
      <tr><td>${this.adminDate(item.created_at, "")}</td><td>${this.escapeHtml(item.admin_username)}</td><td>${this.escapeHtml(item.summary)}</td></tr>`).join("");
  },
};
