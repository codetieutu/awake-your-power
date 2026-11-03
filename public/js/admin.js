// Admin Dashboard Script
document.addEventListener("DOMContentLoaded", () => {
  const toastContainer = document.getElementById("toastContainer");

  // Helper hiển thị thông báo Toast
  const showToast = (message, type = "success") => {
    const toastEl = document.createElement("div");
    const bgClass = type === "success" ? "bg-success" : "bg-danger";
    const icon = type === "success" ? "bi-check-circle-fill" : "bi-exclamation-triangle-fill";

    toastEl.className = `toast align-items-center text-white ${bgClass} border-0 shadow-lg`;
    toastEl.setAttribute("role", "alert");
    toastEl.setAttribute("aria-live", "assertive");
    toastEl.setAttribute("aria-atomic", "true");

    toastEl.innerHTML = `
      <div class="d-flex">
        <div class="toast-body d-flex align-items-center gap-2">
          <i class="bi ${icon} fs-5"></i>
          <span>${message}</span>
        </div>
        <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>
      </div>
    `;

    toastContainer.appendChild(toastEl);
    const toast = new bootstrap.Toast(toastEl, { delay: 4000 });
    toast.show();
    toastEl.addEventListener("hidden.bs.toast", () => toastEl.remove());
  };

  // 1. Tìm kiếm Người dùng trong bảng
  const searchInput = document.getElementById("userSearchInput");
  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      const term = e.target.value.toLowerCase().trim();
      const rows = document.querySelectorAll("#usersTable tbody tr");

      rows.forEach((row) => {
        const name = row.getAttribute("data-user-name")?.toLowerCase() || "";
        const email = row.getAttribute("data-user-email")?.toLowerCase() || "";
        if (name.includes(term) || email.includes(term)) {
          row.style.display = "";
        } else {
          row.style.display = "none";
        }
      });
    });
  }

  // 2. Đổi Vai trò (Role) của người dùng
  document.querySelectorAll(".role-select").forEach((select) => {
    select.addEventListener("change", async (e) => {
      const userId = e.target.getAttribute("data-user-id");
      const newRole = e.target.value;

      try {
        const res = await fetch(`/admin/api/users/${userId}/role`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ role: newRole }),
        });

        const data = await res.json();
        if (res.ok && data.success) {
          showToast(`Đã đổi vai trò thành công: ${newRole}`);
        } else {
          showToast(data.message || "Lỗi khi đổi vai trò", "danger");
          // Revert nếu lỗi
          e.target.value = newRole === "admin" ? "user" : "admin";
        }
      } catch (err) {
        showToast("Không thể kết nối đến máy chủ", "danger");
      }
    });
  });

  // 3. Khóa / Mở khóa tài khoản (Ban / Unban)
  document.querySelectorAll(".btn-toggle-status").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      const target = e.currentTarget;
      const userId = target.getAttribute("data-user-id");
      const newStatus = target.getAttribute("data-new-status");
      const actionText = newStatus === "banned" ? "khóa (banned)" : "mở khóa (active)";

      if (!confirm(`Bạn có chắc muốn ${actionText} tài khoản này không?`)) {
        return;
      }

      try {
        const res = await fetch(`/admin/api/users/${userId}/status`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: newStatus }),
        });

        const data = await res.json();
        if (res.ok && data.success) {
          showToast(`Đã ${actionText} tài khoản thành công!`);
          setTimeout(() => window.location.reload(), 1000);
        } else {
          showToast(data.message || "Lỗi khi đổi trạng thái", "danger");
        }
      } catch (err) {
        showToast("Không thể kết nối đến máy chủ", "danger");
      }
    });
  });

  // 4. Modal Phân Quyền Chi Tiết (RBAC)
  const permModalEl = document.getElementById("permissionModal");
  const permModal = permModalEl ? new bootstrap.Modal(permModalEl) : null;
  const modalUserId = document.getElementById("modalUserId");
  const modalUserName = document.getElementById("modalUserName");
  const modalUserSub = document.getElementById("modalUserSub");
  const btnSelectAll = document.getElementById("btnSelectAllPerms");
  const btnUnselectAll = document.getElementById("btnUnselectAllPerms");
  const btnSavePermissions = document.getElementById("btnSavePermissions");

  document.querySelectorAll(".btn-manage-perms").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const target = e.currentTarget;
      const userId = target.getAttribute("data-user-id");
      const userName = target.getAttribute("data-user-name");
      const rawPerms = target.getAttribute("data-user-perms");
      const userPermIds = rawPerms ? JSON.parse(rawPerms) : [];

      modalUserId.value = userId;
      modalUserName.innerText = `Phân quyền: ${userName}`;
      modalUserSub.innerText = `ID: #${userId} | Đang quản lý danh sách quyền cấp phát`;

      // Đánh dấu checkbox tương ứng
      document.querySelectorAll(".perm-checkbox").forEach((cb) => {
        const permId = parseInt(cb.value, 10);
        cb.checked = userPermIds.includes(permId);
      });

      permModal.show();
    });
  });

  // Chọn / bỏ chọn tất cả
  if (btnSelectAll) {
    btnSelectAll.addEventListener("click", () => {
      document.querySelectorAll(".perm-checkbox").forEach((cb) => (cb.checked = true));
    });
  }

  if (btnUnselectAll) {
    btnUnselectAll.addEventListener("click", () => {
      document.querySelectorAll(".perm-checkbox").forEach((cb) => (cb.checked = false));
    });
  }

  // Lưu quyền
  if (btnSavePermissions) {
    btnSavePermissions.addEventListener("click", async () => {
      const userId = modalUserId.value;
      if (!userId) return;

      const selectedPermIds = [];
      document.querySelectorAll(".perm-checkbox:checked").forEach((cb) => {
        selectedPermIds.push(parseInt(cb.value, 10));
      });

      btnSavePermissions.disabled = true;
      btnSavePermissions.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Đang lưu...';

      try {
        const res = await fetch(`/admin/api/users/${userId}/permissions`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ permission_ids: selectedPermIds }),
        });

        const data = await res.json();
        if (res.ok && data.success) {
          showToast("Đã cập nhật danh sách quyền cho người dùng thành công!");
          permModal.hide();
          setTimeout(() => window.location.reload(), 1000);
        } else {
          showToast(data.message || "Lỗi khi lưu quyền", "danger");
        }
      } catch (err) {
        showToast("Không thể kết nối đến máy chủ", "danger");
      } finally {
        btnSavePermissions.disabled = false;
        btnSavePermissions.innerHTML = '<i class="bi bi-floppy2-fill me-1"></i> Lưu thay đổi quyền';
      }
    });
  }

  // 5. Thêm Allowed Email
  const addAllowedForm = document.getElementById("addAllowedEmailForm");
  if (addAllowedForm) {
    addAllowedForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const input = document.getElementById("newAllowedEmail");
      const email = input.value.trim();
      if (!email) return;

      try {
        const res = await fetch("/admin/api/allowed-emails", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        });

        const data = await res.json();
        if (res.ok && data.success) {
          showToast(data.message || "Đã thêm email thành công!");
          input.value = "";
          setTimeout(() => window.location.reload(), 1000);
        } else {
          showToast(data.message || "Lỗi khi thêm email", "danger");
        }
      } catch (err) {
        showToast("Không thể kết nối đến máy chủ", "danger");
      }
    });
  }

  // 6. Xóa Allowed Email
  document.querySelectorAll(".btn-delete-allowed-email").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      const email = e.currentTarget.getAttribute("data-email");
      if (!email) return;

      if (!confirm(`Bạn có chắc muốn xóa email ${email} khỏi danh sách được phép không?`)) {
        return;
      }

      try {
        const res = await fetch(`/admin/api/allowed-emails/${encodeURIComponent(email)}`, {
          method: "DELETE",
        });

        const data = await res.json();
        if (res.ok && data.success) {
          showToast(`Đã xóa email ${email} thành công!`);
          setTimeout(() => window.location.reload(), 1000);
        } else {
          showToast(data.message || "Lỗi khi xóa email", "danger");
        }
      } catch (err) {
        showToast("Không thể kết nối đến máy chủ", "danger");
      }
    });
  });
});

