/**
 * Logic xử lý cho trang Hồ sơ cá nhân (Profile)
 */

document.addEventListener('DOMContentLoaded', () => {
  // Elements
  const sidebar = document.getElementById('appSidebar');
  const sidebarBackdrop = document.getElementById('sidebarBackdrop');
  const sidebarToggleBtn = document.getElementById('sidebarToggleBtn');
  const btnMobileMenu = document.getElementById('btnMobileMenu');

  const profileForm = document.getElementById('profileForm');
  const inputName = document.getElementById('profileNameInput');
  const inputAvatarUrl = document.getElementById('profileAvatarInput');
  const avatarPreviewImg = document.getElementById('avatarPreviewImg');
  const avatarPreviewFallback = document.getElementById('avatarPreviewFallback');
  const btnResetAvatar = document.getElementById('btnResetAvatar');
  const btnClearAvatar = document.getElementById('btnClearAvatar');
  const btnSaveProfile = document.getElementById('btnSaveProfile');

  const inputTelegramId = document.getElementById('telegramChatIdInput');
  const btnSaveTelegram = document.getElementById('btnSaveTelegram');
  const btnTestTelegram = document.getElementById('btnTestTelegram');
  const telegramStatusBadge = document.getElementById('telegramStatusBadge');
  const telegramMetaVal = document.getElementById('telegramMetaVal');

  const feedbackAlert = document.getElementById('profileFeedbackAlert');

  // Lưu trữ giá trị ban đầu để có thể khôi phục
  const originalData = {
    name: inputName ? inputName.value : '',
    avatar_url: inputAvatarUrl ? inputAvatarUrl.value : '',
    telegram_chat_id: inputTelegramId ? inputTelegramId.value : '',
  };

  // ==================== 1. SIDEBAR TOGGLE ====================
  if (sidebarToggleBtn && sidebar) {
    sidebarToggleBtn.addEventListener('click', () => {
      sidebar.classList.toggle('collapsed');
    });
  }

  if (btnMobileMenu && sidebar && sidebarBackdrop) {
    btnMobileMenu.addEventListener('click', () => {
      sidebar.classList.add('show-mobile');
      sidebarBackdrop.classList.add('active');
    });

    sidebarBackdrop.addEventListener('click', () => {
      sidebar.classList.remove('show-mobile');
      sidebarBackdrop.classList.remove('active');
    });
  }

  // ==================== 2. THÔNG BÁO PHẢN HỒI (ALERT FEEDBACK) ====================
  function showFeedback(type, message) {
    if (!feedbackAlert) return;

    feedbackAlert.className = `alert alert-${type} profile-feedback-alert d-flex align-items-center justify-content-between shadow-sm`;
    feedbackAlert.innerHTML = `
      <div class="d-flex align-items-center gap-2">
        <i class="bi ${type === 'success' ? 'bi-check-circle-fill fs-5 text-success' : 'bi-exclamation-triangle-fill fs-5 text-danger'}"></i>
        <span>${message}</span>
      </div>
      <button type="button" class="btn-close" onclick="this.parentElement.style.display='none'"></button>
    `;
    feedbackAlert.style.display = 'flex';

    // Tự động cuộn đến thông báo nếu đang ở xa
    feedbackAlert.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

    // Tự động ẩn sau 5 giây nếu là thông báo thành công
    if (type === 'success') {
      setTimeout(() => {
        if (feedbackAlert) feedbackAlert.style.display = 'none';
      }, 5000);
    }
  }

  // ==================== 3. LIVE PREVIEW AVATAR ====================
  function updateAvatarPreview(url) {
    const trimmed = (url || '').trim();
    if (!trimmed) {
      if (avatarPreviewImg) avatarPreviewImg.style.display = 'none';
      if (avatarPreviewFallback) avatarPreviewFallback.style.display = 'flex';
      return;
    }

    if (avatarPreviewImg && avatarPreviewFallback) {
      const testImg = new Image();
      testImg.onload = () => {
        avatarPreviewImg.src = trimmed;
        avatarPreviewImg.style.display = 'block';
        avatarPreviewFallback.style.display = 'none';
      };
      testImg.onerror = () => {
        avatarPreviewImg.style.display = 'none';
        avatarPreviewFallback.style.display = 'flex';
      };
      testImg.src = trimmed;
    }
  }

  if (inputAvatarUrl) {
    inputAvatarUrl.addEventListener('input', (e) => {
      updateAvatarPreview(e.target.value);
    });
  }

  // Chọn Preset Avatar gợi ý
  document.querySelectorAll('.preset-avatar-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const url = btn.getAttribute('data-url');
      if (url && inputAvatarUrl) {
        inputAvatarUrl.value = url;
        updateAvatarPreview(url);
      }
    });
  });

  // Nút khôi phục ảnh ban đầu
  if (btnResetAvatar) {
    btnResetAvatar.addEventListener('click', () => {
      if (inputAvatarUrl) {
        inputAvatarUrl.value = originalData.avatar_url;
        updateAvatarPreview(originalData.avatar_url);
      }
    });
  }

  // Nút xóa ảnh đại diện (dùng avatar chữ cái mặc định)
  if (btnClearAvatar) {
    btnClearAvatar.addEventListener('click', () => {
      if (inputAvatarUrl) {
        inputAvatarUrl.value = '';
        updateAvatarPreview('');
      }
    });
  }

  // ==================== 4. LƯU THÔNG TIN CÁ NHÂN ====================
  if (profileForm) {
    profileForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const name = inputName ? inputName.value.trim() : '';
      const avatar_url = inputAvatarUrl ? inputAvatarUrl.value.trim() : '';

      if (!name) {
        showFeedback('danger', 'Họ và tên không được để trống.');
        inputName?.focus();
        return;
      }

      // Trạng thái loading
      const originalBtnText = btnSaveProfile ? btnSaveProfile.innerHTML : 'Lưu';
      if (btnSaveProfile) {
        btnSaveProfile.disabled = true;
        btnSaveProfile.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Đang lưu...';
      }

      try {
        const res = await fetch('/api/users/profile', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, avatar_url }),
        });

        const data = await res.json();

        if (data.success) {
          showFeedback('success', 'Cập nhật thông tin hồ sơ thành công!');

          // Cập nhật giá trị cache
          originalData.name = name;
          originalData.avatar_url = avatar_url;

          // Cập nhật giao diện trên trang realtime
          updateHeroDisplay(name, avatar_url);
        } else {
          showFeedback('danger', data.message || 'Lỗi khi cập nhật hồ sơ');
        }
      } catch (err) {
        showFeedback('danger', 'Lỗi kết nối máy chủ khi lưu hồ sơ.');
      } finally {
        if (btnSaveProfile) {
          btnSaveProfile.disabled = false;
          btnSaveProfile.innerHTML = originalBtnText;
        }
      }
    });
  }

  // Cập nhật realtime Hero và Sidebar widget
  function updateHeroDisplay(name, avatarUrl) {
    // Tên người dùng ở thẻ hero
    const heroName = document.getElementById('heroUserName');
    if (heroName) heroName.textContent = name;

    // Tên người dùng ở sidebar widget
    const sidebarName = document.querySelector('.sidebar-footer .user-name');
    if (sidebarName) sidebarName.textContent = name;

    // Avatar
    const initialChar = name ? name.charAt(0).toUpperCase() : 'U';
    const heroAvatarContainer = document.getElementById('heroAvatarContainer');

    if (heroAvatarContainer) {
      if (avatarUrl) {
        heroAvatarContainer.innerHTML = `
          <img src="${avatarUrl}" alt="Avatar" class="profile-avatar-lg">
          <span class="avatar-online-dot"></span>
        `;
      } else {
        heroAvatarContainer.innerHTML = `
          <div class="profile-avatar-initials-lg">${initialChar}</div>
          <span class="avatar-online-dot"></span>
        `;
      }
    }

    // Cập nhật avatar ở sidebar
    const sidebarAvatarContainer = document.getElementById('sidebarAvatarContainer');
    if (sidebarAvatarContainer) {
      if (avatarUrl) {
        sidebarAvatarContainer.innerHTML = `<img src="${avatarUrl}" alt="Avatar" class="user-avatar-sm">`;
      } else {
        sidebarAvatarContainer.innerHTML = `<div class="user-avatar-initials">${initialChar}</div>`;
      }
    }
  }

  // ==================== 5. CÀI ĐẶT TELEGRAM CHAT ID ====================
  if (btnSaveTelegram) {
    btnSaveTelegram.addEventListener('click', async () => {
      const telegramChatId = inputTelegramId ? inputTelegramId.value.trim() : '';

      const originalBtnText = btnSaveTelegram.innerHTML;
      btnSaveTelegram.disabled = true;
      btnSaveTelegram.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Đang lưu...';

      try {
        const res = await fetch('/api/users/profile', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ telegram_chat_id: telegramChatId }),
        });

        const data = await res.json();

        if (data.success) {
          showFeedback('success', 'Cập nhật Telegram Chat ID thành công!');
          originalData.telegram_chat_id = telegramChatId;

          // Cập nhật trạng thái badge
          if (telegramChatId) {
            if (telegramStatusBadge) {
              telegramStatusBadge.className = 'badge bg-success-subtle text-success border border-success-subtle';
              telegramStatusBadge.innerHTML = '<i class="bi bi-link-45deg me-1"></i>Đã kết nối';
            }
            if (telegramMetaVal) {
              telegramMetaVal.innerHTML = '<span class="badge bg-success-subtle text-success">Đã kết nối</span>';
            }
            if (btnTestTelegram) btnTestTelegram.disabled = false;
          } else {
            if (telegramStatusBadge) {
              telegramStatusBadge.className = 'badge bg-warning-subtle text-warning border border-warning-subtle';
              telegramStatusBadge.innerHTML = '<i class="bi bi-exclamation-circle me-1"></i>Chưa kết nối';
            }
            if (telegramMetaVal) {
              telegramMetaVal.innerHTML = '<span class="badge bg-warning-subtle text-warning">Chưa thiết lập</span>';
            }
          }
        } else {
          showFeedback('danger', data.message || 'Lỗi khi lưu Telegram Chat ID');
        }
      } catch (err) {
        showFeedback('danger', 'Lỗi kết nối máy chủ khi lưu Telegram Chat ID.');
      } finally {
        btnSaveTelegram.disabled = false;
        btnSaveTelegram.innerHTML = originalBtnText;
      }
    });
  }

  // ==================== 6. GỬI TIN NHẮN THỬ NGHIỆM TELEGRAM ====================
  if (btnTestTelegram) {
    btnTestTelegram.addEventListener('click', async () => {
      const chatId = inputTelegramId ? inputTelegramId.value.trim() : '';
      if (!chatId) {
        showFeedback('warning', 'Vui lòng nhập và lưu Telegram Chat ID trước khi kiểm tra.');
        inputTelegramId?.focus();
        return;
      }

      const originalBtnText = btnTestTelegram.innerHTML;
      btnTestTelegram.disabled = true;
      btnTestTelegram.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Đang gửi tin nhắn...';

      try {
        const res = await fetch('/api/users/test-telegram', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        });

        const data = await res.json();

        if (data.success) {
          showFeedback('success', data.message || 'Đã gửi tin nhắn thử nghiệm thành công! Vui lòng kiểm tra Telegram của bạn.');
        } else {
          showFeedback('danger', data.message || 'Không thể gửi tin nhắn qua Telegram Bot.');
        }
      } catch (err) {
        showFeedback('danger', 'Lỗi kết nối máy chủ khi gửi thông báo thử nghiệm.');
      } finally {
        btnTestTelegram.disabled = false;
        btnTestTelegram.innerHTML = originalBtnText;
      }
    });
  }
});

