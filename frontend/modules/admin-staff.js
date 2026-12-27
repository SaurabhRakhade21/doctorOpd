export const adminStaffMethods = {
  adminStaffSection(staff) {
    const unlinkedAccounts = staff.filter((account) => !account.doctor_id);
    return `
      <article class="panel admin-section admin-staff-section">
        <div class="admin-section-heading"><div><h2>Receptionist and administrator access</h2><p>Doctor sign-ins are created and managed with their doctor profiles.</p></div></div>
        <form id="admin-staff-form" class="admin-form-grid">
          <label class="field"><span>Username</span><input name="username" autocomplete="off" minlength="3" maxlength="80" pattern="[A-Za-z0-9._-]+" required /></label>
          <label class="field"><span>Role</span><select name="role" required><option value="receptionist">Receptionist</option><option value="admin">Administrator</option></select></label>
          <label class="field"><span>Start date</span><input name="start_date" type="date" /></label>
          <label class="field"><span>Next review</span><input name="next_review_date" type="date" /></label>
          <label class="field admin-field-wide"><span>Temporary password</span><input name="password" type="password" autocomplete="new-password" minlength="8" maxlength="200" required /><small>At least 8 characters. Share it with the staff member securely.</small></label>
          <div class="admin-form-actions admin-field-wide"><button class="button button-primary" type="submit">Create account</button></div>
        </form>
        <div class="table-wrap admin-table-wrap"><table>
          <caption class="visually-hidden">Receptionist and administrator accounts</caption>
          <thead><tr><th>Username</th><th>Role</th><th>Status</th><th>Started</th><th>Actions</th></tr></thead>
          <tbody>${this.adminStaffRows(unlinkedAccounts)}</tbody>
        </table></div>
      </article>`;
  },

  adminStaffRows(staff) {
    if (!staff.length) return '<tr><td colspan="5"><div class="empty-state">No receptionist or administrator accounts yet.</div></td></tr>';
    return staff.map((account) => {
      const actions = account.is_deleted ? "" : `<div class="admin-row-actions"><button class="text-link" type="button" data-admin-staff-toggle="${account.id}" data-active="${account.is_active}">${account.is_active ? "Deactivate" : "Activate"}</button><button class="text-link" type="button" data-admin-staff-reset="${account.id}" data-username="${this.escapeHtml(account.username)}">Reset password</button>${account.role === "admin" ? "" : `<button class="text-link" type="button" data-admin-staff-delete="${account.id}">Delete</button>`}</div>`;
      return `
        <tr>
          <td><strong>${this.escapeHtml(account.username)}</strong><div class="admin-cell-subtext">Added by ${this.escapeHtml(account.created_by || "administrator")}</div></td>
          <td>${this.escapeHtml(this.adminRoleLabel(account.role))}${account.role === "doctor" ? '<div class="admin-cell-subtext">Unlinked legacy login</div>' : ""}</td>
          <td><span class="admin-state ${account.is_deleted || !account.is_active ? "is-inactive" : "is-active"}">${account.is_deleted ? "Deleted" : account.is_active ? "Active" : "Inactive"}</span></td>
          <td>${this.adminDate(account.start_date)}</td>
          <td>${actions}</td>
        </tr>`;
    }).join("");
  },

  adminResetDialogMarkup() {
    return `
      <dialog class="admin-reset-dialog" id="admin-reset-dialog" aria-labelledby="admin-reset-title">
        <form id="admin-reset-form">
          <h2 id="admin-reset-title">Reset staff password</h2>
          <p>Choose a new sign-in password with at least 8 characters.</p>
          <label class="field"><span>New password</span><input name="password" type="password" autocomplete="new-password" minlength="8" maxlength="200" required /></label>
          <div class="admin-form-actions"><button class="button" id="admin-reset-cancel" type="button">Cancel</button><button class="button button-primary" type="submit">Save password</button></div>
        </form>
      </dialog>`;
  },

  connectAdminStaffPanel(staff) {
    const form = this.main.querySelector("#admin-staff-form");
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const body = Object.fromEntries(new FormData(form).entries());
      try {
        await this.getJson("/api/admin/staff", { method: "POST", body: JSON.stringify(body) });
        this.showToast(`${this.adminRoleLabel(body.role)} account created.`);
        await this.renderAdminPanel("staff");
      } catch (error) { this.showToast(error.message, 5000); }
    });
    this.main.querySelectorAll("[data-admin-staff-toggle]").forEach((button) => {
      button.addEventListener("click", async () => {
        const active = button.dataset.active !== "true";
        try {
          await this.getJson(`/api/admin/staff/${button.dataset.adminStaffToggle}`, {
            method: "PATCH", body: JSON.stringify({ is_active: active }),
          });
          this.showToast(`Account ${active ? "activated" : "deactivated"}.`);
          await this.renderAdminPanel("staff");
        } catch (error) { this.showToast(error.message, 5000); }
      });
    });
    this.main.querySelectorAll("[data-admin-staff-delete]").forEach((button) => {
      button.addEventListener("click", async () => {
        const account = staff.find((item) => String(item.id) === button.dataset.adminStaffDelete);
        if (!account || !window.confirm(`Mark ${account.username} as deleted? They will no longer be able to sign in; their account and reviews will be kept.`)) return;
        try {
          await this.getJson(`/api/admin/staff/${account.id}`, { method: "DELETE" });
          this.showToast(`${account.username} marked as deleted.`);
          await this.renderAdminPanel("staff");
        } catch (error) { this.showToast(error.message, 5000); }
      });
    });
    this.main.querySelectorAll("[data-admin-staff-reset]").forEach((button) => {
      button.addEventListener("click", () => this.openStaffPasswordReset(button.dataset.adminStaffReset, button.dataset.username));
    });
    this.connectStaffPasswordReset();
  },

  openStaffPasswordReset(staffId, username) {
    this.adminResetTarget = { staffId, username };
    const dialog = this.main.querySelector("#admin-reset-dialog");
    const form = this.main.querySelector("#admin-reset-form");
    form.reset();
    this.main.querySelector("#admin-reset-title").textContent = `Reset password for ${username}`;
    dialog.showModal();
    form.elements.namedItem("password").focus();
  },

  connectStaffPasswordReset() {
    const dialog = this.main.querySelector("#admin-reset-dialog");
    const form = this.main.querySelector("#admin-reset-form");
    this.main.querySelector("#admin-reset-cancel").addEventListener("click", () => dialog.close());
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!this.adminResetTarget) return;
      const password = new FormData(form).get("password");
      try {
        await this.getJson(`/api/admin/staff/${this.adminResetTarget.staffId}/password`, {
          method: "PUT", body: JSON.stringify({ password }),
        });
        dialog.close();
        this.showToast(`Password reset for ${this.adminResetTarget.username}.`);
        await this.renderAdminPanel(this.adminActiveView || "staff");
      } catch (error) { this.showToast(error.message, 5000); }
    });
  },
};
