export const adminFacilityMethods = {
  adminFacilitySection(facilities) {
    if (facilities.error) {
      return `
        <article class="panel admin-section">
          <div class="admin-section-heading"><div><h2>Rooms & care team</h2><p>The facility setup page is available, but its Java API endpoint is not responding.</p></div></div>
          <div class="error-state">${this.escapeHtml(facilities.error)}<br><br>Rebuild or restart the Java API so it loads the latest rooms and admissions schema.</div>
        </article>`;
    }
    const rooms = facilities.rooms || [];
    const careStaff = facilities.care_staff || [];
    return `
      <section class="admin-facilities-layout">
        <article class="panel admin-section">
          <div class="admin-section-heading"><div><h2>Room inventory</h2><p>Configure consultation rooms and inpatient capacity. Occupied beds cannot be removed or reduced.</p></div></div>
          <form id="admin-room-form" class="admin-form-grid">
            <label class="field"><span>Room code</span><input name="room_code" maxlength="30" pattern="[A-Za-z0-9-]+" placeholder="GEN-01" required /></label>
            <label class="field"><span>Display name</span><input name="name" maxlength="100" placeholder="General Ward 1" required /></label>
            <label class="field"><span>Room type</span><select name="room_type" required><option value="consultation">Doctor consultation</option><option value="general">General ward</option><option value="private">Private room</option></select></label>
            <label class="field"><span>Patient capacity</span><input name="capacity" type="number" min="1" max="100" value="1" required /></label>
            <label class="admin-checkbox"><input name="is_ac" type="checkbox" /><span>Air-conditioned</span></label>
            <div class="admin-form-actions admin-field-wide"><button class="button button-primary" id="admin-room-save" type="submit">Add room</button><button class="button" id="admin-room-cancel" type="button" hidden>Cancel edit</button></div>
          </form>
          <div class="table-wrap admin-table-wrap"><table>
            <caption class="visually-hidden">Configurable consultation and admission rooms</caption>
            <thead><tr><th>Room</th><th>Type</th><th>AC</th><th>Occupied / capacity</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>${this.adminRoomRows(rooms)}</tbody>
          </table></div>
        </article>
        <article class="panel admin-section">
          <div class="admin-section-heading"><div><h2>Admission care team</h2><p>Active nurses and compounders can be assigned by doctors when admitting a patient.</p></div></div>
          <form id="admin-care-staff-form" class="admin-form-grid">
            <label class="field"><span>Name</span><input name="name" maxlength="100" required /></label>
            <label class="field"><span>Role</span><select name="role" required><option value="nurse">Nurse / Sister</option><option value="compounder">Compounder</option></select></label>
            <label class="field admin-field-wide"><span>Phone (optional)</span><input name="phone" maxlength="30" inputmode="tel" /></label>
            <div class="admin-form-actions admin-field-wide"><button class="button button-primary" id="admin-care-staff-save" type="submit">Add care team member</button><button class="button" id="admin-care-staff-cancel" type="button" hidden>Cancel edit</button></div>
          </form>
          <div class="table-wrap admin-table-wrap"><table>
            <caption class="visually-hidden">Nurses and compounders available for admissions</caption>
            <thead><tr><th>Name</th><th>Role</th><th>Phone</th><th>Current assignments</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>${this.adminCareStaffRows(careStaff)}</tbody>
          </table></div>
        </article>
      </section>`;
  },

  adminRoomRows(rooms) {
    if (!rooms.length) return '<tr><td colspan="6"><div class="empty-state">No rooms configured yet.</div></td></tr>';
    return rooms.map((room) => `
      <tr>
        <td><strong>${this.escapeHtml(room.room_code)}</strong><div class="admin-cell-subtext">${this.escapeHtml(room.name)}</div></td>
        <td>${this.escapeHtml(this.adminRoomTypeLabel(room.room_type))}</td>
        <td>${room.is_ac ? "Yes" : "No"}</td>
        <td>${this.escapeHtml(room.occupied || 0)} / ${this.escapeHtml(room.capacity)}</td>
        <td><span class="admin-state ${room.is_deleted || !room.is_active ? "is-inactive" : "is-active"}">${room.is_deleted ? "Archived" : room.is_active ? "Active" : "Inactive"}</span></td>
        <td>${room.is_deleted ? "" : `<div class="admin-row-actions"><button class="text-link" type="button" data-admin-room-edit="${room.id}">Edit</button><button class="text-link" type="button" data-admin-room-toggle="${room.id}">${room.is_active ? "Deactivate" : "Activate"}</button></div>`}</td>
      </tr>`).join("");
  },

  adminCareStaffRows(staff) {
    if (!staff.length) return '<tr><td colspan="6"><div class="empty-state">Add a nurse or compounder for doctors to assign during admission.</div></td></tr>';
    return staff.map((member) => `
      <tr>
        <td><strong>${this.escapeHtml(member.name)}</strong></td>
        <td>${this.escapeHtml(this.adminCareRoleLabel(member.role))}</td>
        <td>${this.escapeHtml(member.phone || "—")}</td>
        <td>${this.escapeHtml(member.active_assignments || 0)}</td>
        <td><span class="admin-state ${member.is_deleted || !member.is_active ? "is-inactive" : "is-active"}">${member.is_deleted ? "Archived" : member.is_active ? "Active" : "Inactive"}</span></td>
        <td>${member.is_deleted ? "" : `<div class="admin-row-actions"><button class="text-link" type="button" data-admin-care-staff-edit="${member.id}">Edit</button><button class="text-link" type="button" data-admin-care-staff-toggle="${member.id}">${member.is_active ? "Deactivate" : "Activate"}</button></div>`}</td>
      </tr>`).join("");
  },

  adminRoomTypeLabel(type) {
    return ({ consultation: "Consultation", general: "General ward", private: "Private" })[type] || type;
  },

  adminCareRoleLabel(role) {
    return ({ nurse: "Nurse / Sister", compounder: "Compounder" })[role] || role;
  },

  connectAdminFacilityPanel(facilities) {
    const rooms = facilities.rooms || [];
    const careStaff = facilities.care_staff || [];
    const roomForm = this.main.querySelector("#admin-room-form");
    const roomCancel = this.main.querySelector("#admin-room-cancel");
    const resetRoom = () => {
      this.adminEditingRoomId = null;
      roomForm.reset();
      roomForm.elements.namedItem("capacity").value = "1";
      this.main.querySelector("#admin-room-save").textContent = "Add room";
      roomCancel.hidden = true;
    };
    roomCancel.addEventListener("click", resetRoom);
    roomForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const values = Object.fromEntries(new FormData(roomForm).entries());
      const existing = rooms.find((room) => String(room.id) === String(this.adminEditingRoomId));
      const body = { ...values, capacity: Number(values.capacity), is_ac: roomForm.elements.namedItem("is_ac").checked, is_active: existing?.is_active ?? true };
      try {
        await this.getJson(this.adminEditingRoomId ? `/api/admin/rooms/${this.adminEditingRoomId}` : "/api/admin/rooms", {
          method: this.adminEditingRoomId ? "PATCH" : "POST", body: JSON.stringify(body),
        });
        this.showToast(this.adminEditingRoomId ? "Room updated." : "Room added.");
        await this.renderAdminPanel("facilities");
      } catch (error) { this.showToast(error.message, 5000); }
    });
    this.main.querySelectorAll("[data-admin-room-edit]").forEach((button) => {
      button.addEventListener("click", () => {
        const room = rooms.find((item) => String(item.id) === button.dataset.adminRoomEdit);
        if (!room) return;
        this.adminEditingRoomId = room.id;
        for (const field of ["room_code", "name", "room_type", "capacity"]) roomForm.elements.namedItem(field).value = room[field];
        roomForm.elements.namedItem("is_ac").checked = room.is_ac;
        this.main.querySelector("#admin-room-save").textContent = "Save room";
        roomCancel.hidden = false;
        roomForm.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    });
    this.main.querySelectorAll("[data-admin-room-toggle]").forEach((button) => {
      button.addEventListener("click", async () => {
        const room = rooms.find((item) => String(item.id) === button.dataset.adminRoomToggle);
        if (!room) return;
        try {
          await this.getJson(`/api/admin/rooms/${room.id}`, {
            method: "PATCH",
            body: JSON.stringify({ room_code: room.room_code, name: room.name, room_type: room.room_type, capacity: room.capacity, is_ac: room.is_ac, is_active: !room.is_active }),
          });
          this.showToast(`Room ${room.is_active ? "deactivated" : "activated"}.`);
          await this.renderAdminPanel("facilities");
        } catch (error) { this.showToast(error.message, 5000); }
      });
    });

    const staffForm = this.main.querySelector("#admin-care-staff-form");
    const staffCancel = this.main.querySelector("#admin-care-staff-cancel");
    const resetStaff = () => {
      this.adminEditingCareStaffId = null;
      staffForm.reset();
      this.main.querySelector("#admin-care-staff-save").textContent = "Add care team member";
      staffCancel.hidden = true;
    };
    staffCancel.addEventListener("click", resetStaff);
    staffForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const values = Object.fromEntries(new FormData(staffForm).entries());
      const existing = careStaff.find((member) => String(member.id) === String(this.adminEditingCareStaffId));
      const body = { ...values, is_active: existing?.is_active ?? true };
      try {
        await this.getJson(this.adminEditingCareStaffId ? `/api/admin/care-staff/${this.adminEditingCareStaffId}` : "/api/admin/care-staff", {
          method: this.adminEditingCareStaffId ? "PATCH" : "POST", body: JSON.stringify(body),
        });
        this.showToast(this.adminEditingCareStaffId ? "Care team member updated." : "Care team member added.");
        await this.renderAdminPanel("facilities");
      } catch (error) { this.showToast(error.message, 5000); }
    });
    this.main.querySelectorAll("[data-admin-care-staff-edit]").forEach((button) => {
      button.addEventListener("click", () => {
        const member = careStaff.find((item) => String(item.id) === button.dataset.adminCareStaffEdit);
        if (!member) return;
        this.adminEditingCareStaffId = member.id;
        for (const field of ["name", "role", "phone"]) staffForm.elements.namedItem(field).value = member[field] || "";
        this.main.querySelector("#admin-care-staff-save").textContent = "Save care team member";
        staffCancel.hidden = false;
        staffForm.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    });
    this.main.querySelectorAll("[data-admin-care-staff-toggle]").forEach((button) => {
      button.addEventListener("click", async () => {
        const member = careStaff.find((item) => String(item.id) === button.dataset.adminCareStaffToggle);
        if (!member) return;
        try {
          await this.getJson(`/api/admin/care-staff/${member.id}`, {
            method: "PATCH",
            body: JSON.stringify({ name: member.name, role: member.role, phone: member.phone || "", is_active: !member.is_active }),
          });
          this.showToast(`Care team member ${member.is_active ? "deactivated" : "activated"}.`);
          await this.renderAdminPanel("facilities");
        } catch (error) { this.showToast(error.message, 5000); }
      });
    });
  },
};
