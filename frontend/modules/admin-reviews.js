export const adminReviewMethods = {
  adminReviewSection(doctors, staff) {
    const reviewableDoctors = doctors.filter((doctor) => !doctor.is_deleted);
    const receptionists = staff.filter((account) => account.role === "receptionist");
    const allSubjects = [
      ...reviewableDoctors.map((item) => ({ ...item, review_type: "doctor", subject_name: item.name })),
      ...receptionists.map((item) => ({ ...item, review_type: "staff", subject_name: item.username })),
    ];
    const today = this.today();
    const dueCount = allSubjects.filter((item) => !item.is_deleted && item.next_review_date && item.next_review_date < today).length;
    const upcomingCount = allSubjects.filter((item) => !item.is_deleted && item.next_review_date && item.next_review_date >= today).length;
    const unscheduledCount = allSubjects.filter((item) => !item.is_deleted && !item.next_review_date).length;
    return `
      <section class="admin-review-page">
        <div class="page-heading admin-subpage-heading"><div class="heading-copy"><h1>Reviews</h1><p>Record dated feedback and keep staff start and next review dates in one place. Reviews are submitted by the signed-in administrator and record who submitted them.</p></div></div>
        <section class="stats-grid admin-stats admin-review-stats" aria-label="Review schedule">
          ${this.statCard("Due", dueCount, "!", "Past the next review date")}
          ${this.statCard("Scheduled", upcomingCount, "◷", "Next review date set")}
          ${this.statCard("No date", unscheduledCount, "—", "Next review not scheduled")}
        </section>
        <article class="panel admin-section admin-review-directory">
          <div class="admin-section-heading"><div><h2>Doctor reviews</h2><p>Review history, employment start date, and next review schedule.</p></div></div>
          <div class="table-wrap"><table>
            <caption class="visually-hidden">Doctor review schedule</caption>
            <thead><tr><th>Doctor</th><th>Start date</th><th>Next review</th><th>Last review</th><th>Actions</th></tr></thead>
            <tbody>${this.adminReviewRows(doctors, "doctor")}</tbody>
          </table></div>
        </article>
        <article class="panel admin-section admin-review-directory">
          <div class="admin-section-heading"><div><h2>Receptionist reviews</h2><p>Review history, employment start date, and next review schedule.</p></div></div>
          <div class="table-wrap"><table>
            <caption class="visually-hidden">Receptionist review schedule</caption>
            <thead><tr><th>Receptionist</th><th>Status</th><th>Start date</th><th>Next review</th><th>Last review</th><th>Actions</th></tr></thead>
            <tbody>${this.adminReviewRows(receptionists, "staff")}</tbody>
          </table></div>
        </article>
      </section>
      ${this.adminReviewDialogMarkup()}`;
  },

  adminReviewRows(subjects, type) {
    if (!subjects.length) return `<tr><td colspan="${type === "doctor" ? 5 : 6}"><div class="empty-state">No ${type === "doctor" ? "doctor profiles" : "receptionist accounts"} found.</div></td></tr>`;
    return subjects.map((subject) => {
      const id = subject.id;
      const name = type === "doctor" ? subject.name : subject.username;
      const deleted = Boolean(subject.is_deleted);
      const nextDate = subject.next_review_date;
      const scheduleLabel = deleted ? "Deleted" : !nextDate ? "Not scheduled" : nextDate < this.today() ? "Due" : "Scheduled";
      const scheduleClass = scheduleLabel === "Due" ? "is-due" : scheduleLabel === "Scheduled" ? "is-scheduled" : "";
      const lastReview = subject.last_review_date
        ? `${this.adminDate(subject.last_review_date)} · ${this.escapeHtml(subject.last_review_rating)}/5`
        : "No review yet";
      const status = type === "staff"
        ? `<td><span class="admin-state ${deleted || !subject.is_active ? "is-inactive" : "is-active"}">${deleted ? "Deleted" : subject.is_active ? "Active" : "Inactive"}</span></td>`
        : "";
      const actions = `
        <div class="admin-row-actions">
          ${deleted ? "" : `<button class="text-link" type="button" data-admin-review-record="${type}:${id}">Record review</button>`}
          <button class="text-link" type="button" data-admin-review-history="${type}:${id}">History</button>
        </div>`;
      return `
        <tr>
          <td><strong>${this.escapeHtml(name)}</strong>${type === "doctor" ? `<div class="admin-cell-subtext">${this.escapeHtml(subject.specialty)}</div>` : ""}</td>
          ${status}
          <td>${this.adminDate(subject.start_date)}</td>
          <td><span class="admin-review-status ${scheduleClass}">${this.adminDate(nextDate, scheduleLabel)}</span></td>
          <td>${lastReview}</td>
          <td>${actions}</td>
        </tr>`;
    }).join("");
  },

  adminReviewDialogMarkup() {
    return `
      <dialog class="admin-reset-dialog admin-review-dialog" id="admin-review-dialog" aria-labelledby="admin-review-title">
        <form id="admin-review-form">
          <h2 id="admin-review-title">Staff review</h2>
          <p id="admin-review-subtitle"></p>
          <div class="admin-review-entry-fields" id="admin-review-entry-fields">
            <div class="admin-form-grid">
              <label class="field"><span>Start date</span><input name="start_date" type="date" /></label>
              <label class="field"><span>Next review date</span><input name="next_review_date" type="date" /></label>
              <label class="field"><span>Review date</span><input name="review_date" type="date" required /></label>
              <label class="field"><span>Rating</span><select name="rating" required><option value="">Choose a rating</option><option value="5">5 · Excellent</option><option value="4">4 · Strong</option><option value="3">3 · Meets expectations</option><option value="2">2 · Needs improvement</option><option value="1">1 · Unsatisfactory</option></select></label>
              <label class="field admin-field-wide"><span>Review notes</span><textarea name="notes" rows="4" maxlength="2000" required placeholder="Record specific, work-related feedback."></textarea></label>
            </div>
          </div>
          <div class="admin-form-actions"><button class="button" id="admin-review-cancel" type="button">Close</button><button class="button button-primary" id="admin-review-save" type="submit">Save review</button></div>
        </form>
        <section class="admin-review-history" aria-live="polite"><h3>Review history</h3><div id="admin-review-history"></div></section>
      </dialog>`;
  },

  connectAdminReviewPage(doctors, staff) {
    const subjects = new Map();
    doctors.forEach((doctor) => subjects.set(`doctor:${doctor.id}`, {
      type: "doctor", id: doctor.id, name: doctor.name, startDate: doctor.start_date,
      nextReviewDate: doctor.next_review_date, canRecord: !doctor.is_deleted,
    }));
    staff.filter((account) => account.role === "receptionist").forEach((account) => subjects.set(`staff:${account.id}`, {
      type: "staff", id: account.id, name: account.username, startDate: account.start_date,
      nextReviewDate: account.next_review_date, canRecord: !account.is_deleted,
    }));
    this.main.querySelectorAll("[data-admin-review-record], [data-admin-review-history]").forEach((button) => {
      button.addEventListener("click", () => {
        const key = button.dataset.adminReviewRecord || button.dataset.adminReviewHistory;
        const subject = subjects.get(key);
        if (subject) this.openAdminReview(subject.type, subject.id, subject.name, subject.startDate, subject.nextReviewDate, Boolean(button.dataset.adminReviewRecord) && subject.canRecord);
      });
    });
  },

  connectAdminReviewDialog() {
    const dialog = this.main.querySelector("#admin-review-dialog");
    const form = this.main.querySelector("#admin-review-form");
    this.adminReviewHistory = this.main.querySelector("#admin-review-history");
    this.main.querySelector("#admin-review-cancel").addEventListener("click", () => dialog.close());
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!this.adminReviewTarget?.canRecord) return;
      const body = Object.fromEntries(new FormData(form).entries());
      const route = this.adminReviewTarget.type === "doctor" ? "doctors" : "staff";
      try {
        await this.getJson(`/api/admin/${route}/${this.adminReviewTarget.id}/reviews`, {
          method: "POST", body: JSON.stringify(body),
        });
        dialog.close();
        this.showToast(`Review saved for ${this.adminReviewTarget.name}.`);
        await this.renderAdminPanel("reviews");
      } catch (error) { this.showToast(error.message, 5000); }
    });
  },

  async openAdminReview(type, id, name, startDate, nextReviewDate, canRecord = true) {
    const dialog = this.main.querySelector("#admin-review-dialog");
    const form = this.main.querySelector("#admin-review-form");
    const route = type === "doctor" ? "doctors" : "staff";
    this.adminReviewTarget = { type, id, name, canRecord };
    form.reset();
    form.elements.namedItem("review_date").required = canRecord;
    form.elements.namedItem("rating").required = canRecord;
    form.elements.namedItem("notes").required = canRecord;
    form.elements.namedItem("start_date").value = startDate || "";
    form.elements.namedItem("next_review_date").value = nextReviewDate || "";
    form.elements.namedItem("review_date").value = this.today();
    this.main.querySelector("#admin-review-title").textContent = canRecord ? `Review ${name}` : `Review history: ${name}`;
    this.main.querySelector("#admin-review-subtitle").textContent = canRecord
      ? "Set staff dates and record a dated review under your administrator sign-in. Notes are visible to administrators."
      : "This profile is deleted. Its saved review history is retained for reference.";
    this.main.querySelector("#admin-review-entry-fields").hidden = !canRecord;
    this.main.querySelector("#admin-review-save").hidden = !canRecord;
    this.adminReviewHistory.innerHTML = '<p class="admin-cell-subtext">Loading review history…</p>';
    dialog.showModal();
    try {
      const result = await this.getJson(`/api/admin/${route}/${id}/reviews`);
      const reviews = result.reviews || [];
      this.adminReviewHistory.innerHTML = reviews.length
        ? reviews.map((review) => `<article class="admin-review-entry"><div><strong>${this.adminDate(review.review_date)} · ${this.escapeHtml(review.rating)}/5</strong><span>Reviewed by ${this.escapeHtml(review.reviewer_username)}</span></div><p>${this.escapeHtml(review.notes)}</p></article>`).join("")
        : '<p class="admin-cell-subtext">No reviews recorded yet.</p>';
    } catch (error) {
      this.adminReviewHistory.innerHTML = `<p class="error-state">${this.escapeHtml(error.message)}</p>`;
    }
  },
};
