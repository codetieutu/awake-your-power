/**
 * WeekPlanApp - Quản lý giao diện Lịch tuần (Weekly Schedule)
 */

const TODAY_STR = new Date().toISOString().split('T')[0];

function formatIsoToDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getMondayOfDate(dateStr) {
  const parts = dateStr.split('-').map(Number);
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(d.setDate(diff));
  return formatIsoToDate(monday);
}

function addDaysToIsoStr(dateStr, days) {
  const parts = dateStr.split('-').map(Number);
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + days));
  return d.toISOString().split('T')[0];
}

class WeekPlanApp {
  constructor() {
    this.selectedWeekStart = this.getInitialWeekStart();
    this.tasks = [];
    this.activeMobileDay = TODAY_STR;
    this.pendingUndoTaskIds = [];
    this.undoTimer = null;
    this.undoInterval = null;

    this.initElements();
    this.bindEvents();
    this.fetchWeekTasks();
  }

  getInitialWeekStart() {
    const params = new URLSearchParams(window.location.search);
    const startParam = params.get('start');
    if (startParam && /^\d{4}-\d{2}-\d{2}$/.test(startParam)) {
      return getMondayOfDate(startParam);
    }
    return getMondayOfDate(TODAY_STR);
  }

  initElements() {
    // Header & Navigation
    this.weekRangeTitle = document.getElementById('weekRangeTitle');
    this.btnPrevWeek = document.getElementById('btnPrevWeek');
    this.btnNextWeek = document.getElementById('btnNextWeek');
    this.btnCurrentWeek = document.getElementById('btnCurrentWeek');
    this.btnCopyWeekPrompt = document.getElementById('btnCopyWeekPrompt');
    this.weekColumnsGrid = document.getElementById('weekColumnsGrid');
    this.weekMobileDayTabs = document.getElementById('weekMobileDayTabs');

    // Sidebar
    this.sidebar = document.getElementById('appSidebar');
    this.sidebarBackdrop = document.getElementById('sidebarBackdrop');
    this.btnMobileMenu = document.getElementById('btnMobileMenu');
    this.sidebarToggleBtn = document.getElementById('sidebarToggleBtn');

    // Modals
    this.taskModalEl = document.getElementById('taskModal');
    this.taskModal = this.taskModalEl ? new bootstrap.Modal(this.taskModalEl) : null;
    this.taskForm = document.getElementById('taskForm');
    this.modalTitle = document.getElementById('taskModalTitle');
    this.taskIdInput = document.getElementById('taskId');
    this.taskTitleInput = document.getElementById('taskTitle');
    this.taskNoteInput = document.getElementById('taskNote');
    this.taskDateInput = document.getElementById('taskDate');

    this.taskStartGroup = document.getElementById('taskStartGroup');
    this.taskEndGroup = document.getElementById('taskEndGroup');
    this.taskDeadlineGroup = document.getElementById('taskDeadlineGroup');
    this.taskStartInput = document.getElementById('taskStart');
    this.taskEndInput = document.getElementById('taskEnd');
    this.taskDeadlineInput = document.getElementById('taskDeadline');

    this.subtasksFieldsGroup = document.getElementById('subtasksFieldsGroup');
    this.modalSubtasksList = document.getElementById('modalSubtasksList');
    this.btnAddSubtaskRow = document.getElementById('btnAddSubtaskRow');

    this.taskCategoryInput = document.getElementById('taskCategory');
    this.taskPriorityInput = document.getElementById('taskPriority');
    this.taskStatusInput = document.getElementById('taskStatus');
    this.taskRemindSwitch = document.getElementById('taskRemindSwitch');
    this.taskRemindTimeGroup = document.getElementById('taskRemindTimeGroup');
    this.taskRemindTimeInput = document.getElementById('taskRemindTime');

    // Copy Week Modal
    this.copyWeekModalEl = document.getElementById('copyWeekModal');
    this.copyWeekModal = this.copyWeekModalEl ? new bootstrap.Modal(this.copyWeekModalEl) : null;
    this.btnConfirmCopyWeek = document.getElementById('btnConfirmCopyWeek');
    this.copyWeekDryRunText = document.getElementById('copyWeekDryRunText');
    this.copyWeekLoadingSpinner = document.getElementById('copyWeekLoadingSpinner');

    // Copy Day Modal
    this.copyDayModalEl = document.getElementById('copyDayModal');
    this.copyDayModal = this.copyDayModalEl ? new bootstrap.Modal(this.copyDayModalEl) : null;
    this.copyDaySourceDate = document.getElementById('copyDaySourceDate');
    this.copyDayTargetCheckboxes = document.getElementById('copyDayTargetCheckboxes');
    this.btnConfirmCopyDay = document.getElementById('btnConfirmCopyDay');
    this.currentCopySourceDay = null;

    // Toast Undo
    this.copyToastEl = document.getElementById('copyToast');
    this.copyToast = this.copyToastEl ? bootstrap.Toast.getOrCreateInstance(this.copyToastEl) : null;
    this.btnUndoCopy = document.getElementById('btnUndoCopy');
    this.copyCountdown = document.getElementById('copyCountdown');
    this.copyToastMessage = document.getElementById('copyToastMessage');
  }

  bindEvents() {
    // Chuyển tuần
    this.btnPrevWeek?.addEventListener('click', () => this.shiftWeek(-7));
    this.btnNextWeek?.addEventListener('click', () => this.shiftWeek(7));
    this.btnCurrentWeek?.addEventListener('click', () => {
      this.selectedWeekStart = getMondayOfDate(TODAY_STR);
      this.activeMobileDay = TODAY_STR;
      this.fetchWeekTasks();
    });

    // Mở popup sao chép tuần
    this.btnCopyWeekPrompt?.addEventListener('click', () => this.openCopyWeekModal());

    // Xác nhận sao chép tuần
    this.btnConfirmCopyWeek?.addEventListener('click', () => this.executeCopyWeek());

    // Thay đổi chiến lược trùng lặp trong modal copy-week -> chạy lại dryRun
    document.querySelectorAll('input[name="weekConflictStrategy"]').forEach((r) => {
      r.addEventListener('change', () => this.triggerWeekDryRun());
    });

    // Xác nhận sao chép ngày
    this.btnConfirmCopyDay?.addEventListener('click', () => this.executeCopyDay());

    // Hoàn tác sao chép
    this.btnUndoCopy?.addEventListener('click', () => this.undoCopy());

    // Sidebar toggles
    this.btnMobileMenu?.addEventListener('click', () => {
      this.sidebar?.classList.add('show-mobile');
      this.sidebarBackdrop?.classList.add('active');
    });

    this.sidebarBackdrop?.addEventListener('click', () => {
      this.sidebar?.classList.remove('show-mobile');
      this.sidebarBackdrop?.classList.remove('active');
    });

    this.sidebarToggleBtn?.addEventListener('click', () => {
      this.sidebar?.classList.toggle('collapsed');
      document.querySelector('.app-main')?.classList.toggle('expanded');
    });

    // Modal Form events
    this.taskForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.saveTaskFromForm();
    });

    document.querySelectorAll('input[name="taskType"]').forEach((radio) => {
      radio.addEventListener('change', (e) => {
        this.updateModalTypeUI(e.target.value);
      });
    });

    this.taskRemindSwitch?.addEventListener('change', (e) => {
      if (this.taskRemindTimeGroup) {
        this.taskRemindTimeGroup.style.display = e.target.checked ? 'block' : 'none';
      }
    });

    this.btnAddSubtaskRow?.addEventListener('click', () => {
      this.addSubtaskRowToModal();
    });

    if (typeof Sortable !== 'undefined' && this.modalSubtasksList) {
      new Sortable(this.modalSubtasksList, {
        animation: 150,
        handle: '.modal-subtask-handle',
        ghostClass: 'subtask-ghost',
      });
    }
  }

  shiftWeek(days) {
    this.selectedWeekStart = addDaysToIsoStr(this.selectedWeekStart, days);
    this.fetchWeekTasks();
  }

  getWeekDays() {
    const dayNames = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
    const days = [];
    for (let i = 0; i < 7; i++) {
      const iso = addDaysToIsoStr(this.selectedWeekStart, i);
      const parts = iso.split('-').map(Number);
      days.push({
        iso,
        dayName: dayNames[i],
        dayNumber: parts[2],
        month: parts[1],
        isToday: iso === TODAY_STR,
        isPast: iso < TODAY_STR,
      });
    }
    return days;
  }

  async fetchWeekTasks() {
    const weekDays = this.getWeekDays();
    const fromIso = weekDays[0].iso;
    const toIso = weekDays[6].iso;

    // Cập nhật tiêu đề khoảng ngày
    this.updateHeaderRangeTitle(weekDays);

    // Cập nhật URL
    const newUrl = `/week?start=${this.selectedWeekStart}`;
    window.history.replaceState({ path: newUrl }, '', newUrl);

    try {
      const res = await fetch(`/api/tasks?from=${encodeURIComponent(fromIso)}&to=${encodeURIComponent(toIso)}`);
      const result = await res.json();

      if (result.success) {
        let rawTasks = [];
        if (Array.isArray(result.data)) {
          rawTasks = result.data;
        } else if (result.data && typeof result.data === 'object') {
          rawTasks = Object.values(result.data).flat();
        }

        this.tasks = rawTasks.map((t) => {
          const startDate = t.start ? new Date(t.start) : null;
          const deadlineDate = t.deadline ? new Date(t.deadline) : null;
          const dateStr = t.schedule?.datetime
            ? new Date(t.schedule.datetime).toISOString().split('T')[0]
            : (t.date || (startDate ? formatIsoToDate(startDate) : (deadlineDate ? formatIsoToDate(deadlineDate) : '')));

          const deadlineInputVal = deadlineDate
            ? `${formatIsoToDate(deadlineDate)}T${this.formatTimeHHMM(deadlineDate)}`
            : '';
          const deadlineDisplay = deadlineDate
            ? `${String(deadlineDate.getDate()).padStart(2, '0')}/${String(deadlineDate.getMonth() + 1).padStart(2, '0')} ${this.formatTimeHHMM(deadlineDate)}`
            : null;

          return {
            ...t,
            date: dateStr,
            startTime: startDate ? this.formatTimeHHMM(startDate) : null,
            endTime: t.end ? this.formatTimeHHMM(new Date(t.end)) : null,
            deadlineTime: deadlineDate ? this.formatTimeHHMM(deadlineDate) : null,
            deadlineInputVal,
            deadlineDisplay,
          };
        });

        this.render();
      }
    } catch (err) {
      console.error('Lỗi khi tải lịch tuần:', err);
    }
  }

  formatTimeHHMM(date) {
    if (!date || isNaN(date.getTime())) return null;
    const h = String(date.getHours()).padStart(2, '0');
    const m = String(date.getMinutes()).padStart(2, '0');
    return `${h}:${m}`;
  }

  updateHeaderRangeTitle(weekDays) {
    if (!this.weekRangeTitle) return;
    const startParts = weekDays[0].iso.split('-').map(Number);
    const endParts = weekDays[6].iso.split('-').map(Number);
    const text = `${startParts[2]} – ${endParts[2]} tháng ${endParts[1]}, ${endParts[0]}`;
    this.weekRangeTitle.innerHTML = `<i class="bi bi-calendar-range me-1 text-primary"></i> ${text}`;
  }

  render() {
    const weekDays = this.getWeekDays();

    // 1. Render Mobile Day Tabs (< 900px)
    if (this.weekMobileDayTabs) {
      this.weekMobileDayTabs.innerHTML = weekDays
        .map((d) => {
          const isActive = d.iso === this.activeMobileDay ? 'active' : '';
          return `
            <button type="button" class="mobile-day-tab-pill ${isActive}" data-date="${d.iso}">
              <span>${d.dayName}</span>
              <b>${d.dayNumber}</b>
            </button>
          `;
        })
        .join('');

      this.weekMobileDayTabs.querySelectorAll('.mobile-day-tab-pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.activeMobileDay = btn.getAttribute('data-date');
          this.render();
        });
      });
    }

    // 2. Render 7 cột tuần
    if (!this.weekColumnsGrid) return;

    let columnsHtml = '';
    weekDays.forEach((day) => {
      const dayTasks = this.tasks.filter((t) => t.date === day.iso && t.status !== 'deleted');
      const completedCount = dayTasks.filter((t) => t.status === 'completed').length;
      const totalCount = dayTasks.length;

      const isMobileActive = day.iso === this.activeMobileDay ? 'mobile-active' : '';
      const todayClass = day.isToday ? 'is-today' : '';
      const pastClass = day.isPast ? 'is-past' : '';

      // Render từng task card trong cột
      let tasksListHtml = '';
      if (dayTasks.length > 0) {
        tasksListHtml = dayTasks.map((t) => this.renderTaskCardHtml(t)).join('');
      } else {
        tasksListHtml = `<div class="week-col-empty">Chưa có việc</div>`;
      }

      columnsHtml += `
        <div class="week-column ${todayClass} ${pastClass} ${isMobileActive}" id="week-col-${day.iso}">
          <!-- Đầu cột -->
          <div class="week-col-header">
            <a href="/?date=${day.iso}" class="week-day-title-link" title="Mở lịch ngày ${day.iso}">
              <span>${day.dayName}</span>
              <span class="fs-6">${day.dayNumber}</span>
              ${day.isToday ? '<span class="badge rounded-pill bg-primary text-white" style="font-size: 0.6rem;">Hôm nay</span>' : ''}
            </a>

            <div class="d-flex align-items-center gap-1">
              <span class="col-stat-pill" title="Đã hoàn thành ${completedCount}/${totalCount}">${completedCount}/${totalCount}</span>
              <div class="dropdown">
                <button type="button" class="btn-col-more" data-bs-toggle="dropdown" aria-expanded="false" title="Tùy chọn ngày">⋯</button>
                <ul class="dropdown-menu dropdown-menu-end shadow-sm" style="font-size: 0.82rem;">
                  <li>
                    <button class="dropdown-item d-flex align-items-center gap-2" type="button" onclick="weekApp.openCopyDayModal('${day.iso}')">
                      <i class="bi bi-copy text-primary"></i> Sao chép ngày này sang…
                    </button>
                  </li>
                  <li>
                    <button class="dropdown-item d-flex align-items-center gap-2 text-danger" type="button" onclick="weekApp.deleteUncompletedOfDay('${day.iso}')">
                      <i class="bi bi-trash"></i> Xóa các việc chưa xong
                    </button>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <!-- Thân cột: Danh sách thẻ công việc -->
          <div class="week-col-body">
            ${tasksListHtml}
          </div>

          <!-- Chân cột: Nút thêm việc nhanh -->
          <div class="week-col-footer">
            <button type="button" class="btn-add-col-task" onclick="weekApp.openAddModal('${day.iso}')">
              <i class="bi bi-plus-lg"></i> Thêm việc
            </button>
          </div>
        </div>
      `;
    });

    this.weekColumnsGrid.innerHTML = columnsHtml;
  }

  renderTaskCardHtml(task) {
    const isCompleted = task.status === 'completed';
    const isTimeout = task.status === 'timeout';
    const catClass = `cat-${task.category || 'work'}`;

    // Thời gian hiển thị
    let timeLabel = '';
    if (task.type === 'milestone') {
      timeLabel = `<span class="text-warning"><i class="bi bi-geo-alt-fill me-1"></i>${task.startTime || 'Mốc'}</span>`;
    } else if (task.type === 'goal') {
      timeLabel = `<span class="text-info"><i class="bi bi-bullseye me-1"></i>${task.deadlineDisplay ? `Hạn: ${task.deadlineDisplay}` : 'Mục tiêu'}</span>`;
    } else if (task.type === 'project') {
      timeLabel = `<span class="text-purple"><i class="bi bi-folder-check me-1"></i>${task.deadlineDisplay ? `Hạn: ${task.deadlineDisplay}` : 'Dự án'}</span>`;
    } else {
      timeLabel = `<span>${task.startTime || '--:--'}${task.endTime ? ` - ${task.endTime}` : ''}</span>`;
    }

    // Tiến độ hạng mục nếu có (Goal hoặc Project có subtasks)
    let goalProgressHtml = '';
    if ((task.type === 'goal' || task.type === 'project') && Array.isArray(task.subtasks) && task.subtasks.length > 0) {
      const cur = task.subtasks.filter((st) => st.is_completed || st.status === 'done').length;
      const tgt = task.subtasks.length;
      const pct = Math.round((cur / tgt) * 100);
      goalProgressHtml = `
        <div class="d-flex align-items-center justify-content-between text-muted" style="font-size: 0.68rem;">
          <span>${cur}/${tgt} hạng mục</span>
          <span>${pct}%</span>
        </div>
        <div class="week-goal-bar">
          <div class="week-goal-fill ${isTimeout ? 'bg-danger' : ''}" style="width: ${pct}%;"></div>
        </div>
      `;
    }

    // Nhãn phụ chỉ hiện khi khác mặc định
    let badgesHtml = '';
    if (task.priority === 'high') {
      badgesHtml += `<span class="badge bg-danger-subtle text-danger py-0 px-1" style="font-size: 0.62rem;">Cao</span>`;
    } else if (task.priority === 'low') {
      badgesHtml += `<span class="badge bg-success-subtle text-success py-0 px-1" style="font-size: 0.62rem;">Thấp</span>`;
    }

    if (task.remind && parseInt(task.remindTimeMinutes, 10) > 0) {
      badgesHtml += `<span class="text-warning" style="font-size: 0.65rem;" title="Nhắc trước ${task.remindTimeMinutes}p"><i class="bi bi-bell-fill"></i></span>`;
    }

    if (isTimeout) {
      badgesHtml += `<span class="badge bg-danger text-white py-0 px-1" style="font-size: 0.62rem;">Hết giờ</span>`;
    }

    const typeClass = `type-${task.type || 'time_block'}`;
    const statusClass = isCompleted ? 'completed' : isTimeout ? 'status-timeout' : '';

    return `
      <div class="week-task-card ${typeClass} ${statusClass}" onclick="weekApp.openEditModal(${task.id})">
        <div class="week-card-time">
          ${timeLabel}
          <div class="d-flex align-items-center gap-1">${badgesHtml}</div>
        </div>

        <div class="d-flex align-items-start gap-1 min-w-0">
          <span class="cat-dot ${catClass} mt-1 flex-shrink-0" style="width: 6px; height: 6px;"></span>
          <span class="week-card-title flex-1 text-break">${this.escapeHtml(task.title)}</span>
        </div>

        ${goalProgressHtml}
      </div>
    `;
  }

  escapeHtml(str) {
    if (!str) return '';
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  // ==================== QUẢN LÝ TASK MODAL ====================
  openAddModal(presetDateStr) {
    if (!this.taskModal) return;
    this.taskForm?.reset();
    this.modalTitle.innerText = 'Thêm công việc mới';
    this.taskIdInput.value = '';

    const defaultDate = presetDateStr || this.selectedWeekStart;
    this.taskDateInput.value = defaultDate;

    // Reset loại task về time_block
    const defaultRadio = document.getElementById('typeTimeBlock');
    if (defaultRadio) defaultRadio.checked = true;
    this.updateModalTypeUI('time_block');

    if (this.modalSubtasksList) {
      this.modalSubtasksList.innerHTML = '';
      this.addSubtaskRowToModal();
    }

    const completedOpt = this.taskStatusInput?.querySelector('option[value="completed"]');
    if (completedOpt) {
      completedOpt.disabled = false;
      completedOpt.innerText = 'Đã hoàn thành';
    }

    this.taskModal.show();
  }

  openEditModal(taskId) {
    const task = this.tasks.find((t) => t.id === taskId);
    if (!task || !this.taskModal) return;

    this.modalTitle.innerText = 'Chỉnh sửa công việc';
    this.taskIdInput.value = task.id;
    this.taskTitleInput.value = task.title;
    this.taskNoteInput.value = task.note || '';
    this.taskDateInput.value = task.date;

    const taskType = task.type || 'time_block';
    const typeRadio = document.querySelector(`input[name="taskType"][value="${taskType}"]`);
    if (typeRadio) typeRadio.checked = true;
    this.updateModalTypeUI(taskType);

    this.taskStartInput.value = task.startTime || '';
    this.taskEndInput.value = task.endTime || '';
    this.taskDeadlineInput.value = task.deadlineInputVal || '';

    // Load subtasks
    if (this.modalSubtasksList) {
      this.modalSubtasksList.innerHTML = '';
      if (Array.isArray(task.subtasks) && task.subtasks.length > 0) {
        task.subtasks.forEach((st) => this.addSubtaskRowToModal(st.title, st.is_completed));
      } else {
        this.addSubtaskRowToModal();
      }
    }

    const isTimeout = task.status === 'timeout';
    const completedOpt = this.taskStatusInput?.querySelector('option[value="completed"]');
    if (completedOpt) {
      if (isTimeout) {
        completedOpt.disabled = true;
        completedOpt.innerText = 'Đã hoàn thành (Không khả dụng vì đã timeout)';
      } else {
        completedOpt.disabled = false;
        completedOpt.innerText = 'Đã hoàn thành';
      }
    }

    this.taskCategoryInput.value = task.category || 'work';
    this.taskPriorityInput.value = task.priority || 'medium';
    this.taskStatusInput.value = task.status || 'pending';
    this.taskRemindSwitch.checked = !!task.remind;
    this.taskRemindTimeInput.value = task.remindTimeMinutes ? String(task.remindTimeMinutes) : '15';

    if (this.taskRemindTimeGroup) {
      this.taskRemindTimeGroup.style.display = task.remind ? 'block' : 'none';
    }

    this.taskModal.show();
  }

  updateModalTypeUI(type) {
    if (this.taskStartGroup) this.taskStartGroup.style.display = (type === 'time_block' || type === 'milestone') ? 'block' : 'none';
    if (this.taskEndGroup) this.taskEndGroup.style.display = (type === 'time_block') ? 'block' : 'none';
    if (this.taskDeadlineGroup) this.taskDeadlineGroup.style.display = (type === 'goal' || type === 'project') ? 'block' : 'none';
    if (this.subtasksFieldsGroup) this.subtasksFieldsGroup.style.display = (type === 'goal' || type === 'project') ? 'block' : 'none';
  }

  addSubtaskRowToModal(title = '', isCompleted = false) {
    if (!this.modalSubtasksList) return;
    const row = document.createElement('div');
    row.className = 'input-group input-group-sm mb-1';
    row.innerHTML = `
      <span class="input-group-text bg-white modal-subtask-handle" title="Kéo để sắp xếp">
        <i class="bi bi-grip-vertical text-muted"></i>
      </span>
      <div class="input-group-text bg-white">
        <input class="form-check-input mt-0 subtask-modal-check" type="checkbox" ${isCompleted ? 'checked' : ''}>
      </div>
      <input type="text" class="form-control subtask-modal-input" placeholder="Tên việc con..." value="${this.escapeHtml(title)}">
      <button class="btn btn-outline-danger" type="button" onclick="this.closest('.input-group').remove()"><i class="bi bi-x"></i></button>
    `;
    this.modalSubtasksList.appendChild(row);
  }

  async saveTaskFromForm() {
    const id = this.taskIdInput.value ? parseInt(this.taskIdInput.value, 10) : null;
    const title = this.taskTitleInput.value.trim();
    if (!title) return;

    if (id) {
      const existing = this.tasks.find((t) => t.id === id);
      if (existing && existing.status === 'timeout' && this.taskStatusInput.value === 'completed') {
        alert('Mục tiêu đã hết thời gian (timeout), không thể chuyển thành hoàn thành.');
        return;
      }
    }

    const selectedTypeInput = document.querySelector('input[name="taskType"]:checked');
    const type = selectedTypeInput ? selectedTypeInput.value : 'time_block';

    const subtasks = [];
    if ((type === 'goal' || type === 'project') && this.modalSubtasksList) {
      this.modalSubtasksList.querySelectorAll('.input-group').forEach((row) => {
        const input = row.querySelector('.subtask-modal-input');
        const check = row.querySelector('.subtask-modal-check');
        const stTitle = input ? input.value.trim() : '';
        if (stTitle) {
          subtasks.push({
            title: stTitle,
            status: check && check.checked ? 'done' : 'todo',
            is_completed: check ? check.checked : false,
          });
        }
      });
    }

    const taskDate = this.taskDateInput.value || this.selectedWeekStart;
    let deadlineIso = null;
    if (this.taskDeadlineInput.value) {
      deadlineIso = `${this.taskDeadlineInput.value}:00`;
    }

    const taskPayload = {
      title,
      note: this.taskNoteInput.value.trim(),
      date: taskDate,
      type,
      start: (type === 'time_block' || type === 'milestone') ? this.taskStartInput.value : null,
      end: (type === 'time_block') ? this.taskEndInput.value : null,
      deadline: deadlineIso,
      target_value: null,
      current_value: null,
      unit: null,
      subtasks: (type === 'goal' || type === 'project') ? subtasks : undefined,
      category: this.taskCategoryInput.value,
      priority: this.taskPriorityInput.value,
      status: this.taskStatusInput.value,
      remind: this.taskRemindSwitch.checked,
      remindTimeMinutes: parseInt(this.taskRemindTimeInput.value, 10) || 0,
    };

    try {
      let res;
      if (id) {
        res = await fetch(`/api/tasks/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(taskPayload),
        });
      } else {
        res = await fetch('/api/tasks', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(taskPayload),
        });
      }
      const data = await res.json();
      if (data.success) {
        this.taskModal.hide();
        await this.fetchWeekTasks();
      } else {
        alert(data.message || 'Lỗi khi lưu công việc');
      }
    } catch (err) {
      alert('Lỗi kết nối máy chủ');
    }
  }

  // ==================== SAO CHÉP TUẦN (COPY WEEK) ====================
  openCopyWeekModal() {
    if (!this.copyWeekModal) return;
    const nextWeekStart = addDaysToIsoStr(this.selectedWeekStart, 7);
    const descEl = document.getElementById('copyWeekModalDesc');
    if (descEl) {
      descEl.innerText = `Sao chép toàn bộ công việc tuần này (${this.selectedWeekStart}) sang tuần sau (${nextWeekStart})?`;
    }
    this.copyWeekModal.show();
    this.triggerWeekDryRun();
  }

  async triggerWeekDryRun() {
    const nextWeekStart = addDaysToIsoStr(this.selectedWeekStart, 7);
    const strategyRadio = document.querySelector('input[name="weekConflictStrategy"]:checked');
    const strategy = strategyRadio ? strategyRadio.value : 'skip';

    if (this.copyWeekLoadingSpinner) this.copyWeekLoadingSpinner.classList.remove('d-none');
    if (this.copyWeekDryRunText) this.copyWeekDryRunText.innerText = 'Đang kiểm tra số lượng việc sẽ tạo...';

    try {
      const res = await fetch('/api/tasks/copy-week', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fromWeekStart: this.selectedWeekStart,
          toWeekStart: nextWeekStart,
          onConflict: strategy,
          dryRun: true,
        }),
      });
      const data = await res.json();
      if (this.copyWeekLoadingSpinner) this.copyWeekLoadingSpinner.classList.add('d-none');

      if (data.success && data.data) {
        const { created, skipped } = data.data;
        if (this.copyWeekDryRunText) {
          this.copyWeekDryRunText.innerHTML = `Sẽ tạo <b>${created}</b> việc mới, bỏ qua <b>${skipped}</b> việc đã có.`;
        }
      } else {
        if (this.copyWeekDryRunText) this.copyWeekDryRunText.innerText = data.message || 'Lỗi khi kiểm tra';
      }
    } catch (err) {
      if (this.copyWeekLoadingSpinner) this.copyWeekLoadingSpinner.classList.add('d-none');
      if (this.copyWeekDryRunText) this.copyWeekDryRunText.innerText = 'Lỗi kết nối';
    }
  }

  async executeCopyWeek() {
    const nextWeekStart = addDaysToIsoStr(this.selectedWeekStart, 7);
    const strategyRadio = document.querySelector('input[name="weekConflictStrategy"]:checked');
    const strategy = strategyRadio ? strategyRadio.value : 'skip';

    try {
      this.btnConfirmCopyWeek.disabled = true;
      this.btnConfirmCopyWeek.innerText = 'Đang sao chép...';

      const res = await fetch('/api/tasks/copy-week', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fromWeekStart: this.selectedWeekStart,
          toWeekStart: nextWeekStart,
          onConflict: strategy,
          dryRun: false,
        }),
      });
      const data = await res.json();
      this.btnConfirmCopyWeek.disabled = false;
      this.btnConfirmCopyWeek.innerText = 'Xác nhận sao chép';

      if (data.success) {
        this.copyWeekModal.hide();
        // Hiển thị toast hoàn tác
        this.showUndoToast(`Đã sao chép ${data.data.created} việc sang tuần sau`, data.data.createdTaskIds);
      } else {
        alert(data.message || 'Lỗi khi sao chép tuần');
      }
    } catch (err) {
      this.btnConfirmCopyWeek.disabled = false;
      this.btnConfirmCopyWeek.innerText = 'Xác nhận sao chép';
      alert('Lỗi kết nối máy chủ');
    }
  }

  // ==================== SAO CHÉP NGÀY (COPY DAY) ====================
  openCopyDayModal(sourceDate) {
    if (!this.copyDayModal) return;
    this.currentCopySourceDay = sourceDate;
    if (this.copyDaySourceDate) this.copyDaySourceDate.innerText = sourceDate;

    // Render checkbox các ngày trong tuần này và tuần kế tiếp (trừ ngày nguồn)
    const options = [];
    const currentWeekDays = this.getWeekDays();
    const nextWeekStart = addDaysToIsoStr(this.selectedWeekStart, 7);

    // Ngày trong tuần này
    currentWeekDays.forEach((d) => {
      if (d.iso !== sourceDate) {
        options.push({ iso: d.iso, label: `${d.dayName} (${d.iso}) - Tuần này` });
      }
    });

    // 7 ngày trong tuần sau
    const dayNames = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
    for (let i = 0; i < 7; i++) {
      const nextIso = addDaysToIsoStr(nextWeekStart, i);
      options.push({ iso: nextIso, label: `${dayNames[i]} (${nextIso}) - Tuần sau` });
    }

    if (this.copyDayTargetCheckboxes) {
      this.copyDayTargetCheckboxes.innerHTML = options
        .map(
          (opt) => `
          <div class="form-check form-check-sm">
            <input class="form-check-input target-day-check" type="checkbox" value="${opt.iso}" id="chk_${opt.iso}">
            <label class="form-check-label small" for="chk_${opt.iso}">${opt.label}</label>
          </div>
        `
        )
        .join('');
    }

    this.copyDayModal.show();
  }

  async executeCopyDay() {
    if (!this.currentCopySourceDay) return;

    const checkedBoxes = document.querySelectorAll('.target-day-check:checked');
    const toDates = Array.from(checkedBoxes).map((c) => c.value);

    if (toDates.length === 0) {
      alert('Vui lòng chọn ít nhất một ngày đích để sao chép.');
      return;
    }

    const strategyRadio = document.querySelector('input[name="dayConflictStrategy"]:checked');
    const strategy = strategyRadio ? strategyRadio.value : 'skip';

    try {
      this.btnConfirmCopyDay.disabled = true;
      this.btnConfirmCopyDay.innerText = 'Đang sao chép...';

      const res = await fetch('/api/tasks/copy-day', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fromDate: this.currentCopySourceDay,
          toDates,
          onConflict: strategy,
        }),
      });
      const data = await res.json();
      this.btnConfirmCopyDay.disabled = false;
      this.btnConfirmCopyDay.innerText = 'Thực hiện sao chép';

      if (data.success) {
        this.copyDayModal.hide();
        await this.fetchWeekTasks();
        this.showUndoToast(`Đã sao chép ${data.data.created} việc sang ${toDates.length} ngày`, data.data.createdTaskIds);
      } else {
        alert(data.message || 'Lỗi khi sao chép ngày');
      }
    } catch (err) {
      this.btnConfirmCopyDay.disabled = false;
      this.btnConfirmCopyDay.innerText = 'Thực hiện sao chép';
      alert('Lỗi kết nối máy chủ');
    }
  }

  // ==================== XÓA VIỆC CHƯA XONG CỦA NGÀY ====================
  async deleteUncompletedOfDay(dateStr) {
    const uncompletedTasks = this.tasks.filter((t) => t.date === dateStr && t.status !== 'completed' && t.status !== 'deleted');
    if (uncompletedTasks.length === 0) {
      alert('Không có công việc chưa hoàn thành nào trong ngày này.');
      return;
    }

    if (!confirm(`Bạn có chắc chắn muốn xóa ${uncompletedTasks.length} công việc chưa xong của ngày ${dateStr}?`)) {
      return;
    }

    try {
      for (const t of uncompletedTasks) {
        await fetch(`/api/tasks/${t.id}`, { method: 'DELETE' });
      }
      await this.fetchWeekTasks();
    } catch (err) {
      alert('Lỗi khi xóa các công việc');
    }
  }

  // ==================== TOAST HOÀN TÁC (UNDO COPY) ====================
  showUndoToast(message, taskIds = []) {
    if (!this.copyToast || !taskIds || taskIds.length === 0) return;

    this.pendingUndoTaskIds = taskIds;
    if (this.copyToastMessage) this.copyToastMessage.innerText = message;

    let secondsLeft = 10;
    if (this.copyCountdown) this.copyCountdown.innerText = secondsLeft;

    clearInterval(this.undoInterval);
    clearTimeout(this.undoTimer);

    this.undoInterval = setInterval(() => {
      secondsLeft--;
      if (this.copyCountdown) this.copyCountdown.innerText = secondsLeft;
      if (secondsLeft <= 0) {
        clearInterval(this.undoInterval);
      }
    }, 1000);

    this.copyToast.show();

    this.undoTimer = setTimeout(() => {
      this.pendingUndoTaskIds = [];
      clearInterval(this.undoInterval);
      this.copyToast.hide();
    }, 10000);
  }

  async undoCopy() {
    if (!this.pendingUndoTaskIds || this.pendingUndoTaskIds.length === 0) return;

    clearTimeout(this.undoTimer);
    clearInterval(this.undoInterval);
    this.copyToast?.hide();

    try {
      const idsToDelete = [...this.pendingUndoTaskIds];
      this.pendingUndoTaskIds = [];

      for (const id of idsToDelete) {
        await fetch(`/api/tasks/${id}`, { method: 'DELETE' });
      }

      await this.fetchWeekTasks();
      alert(`Đã hoàn tác và xóa ${idsToDelete.length} công việc vừa sao chép.`);
    } catch (err) {
      alert('Lỗi khi hoàn tác');
    }
  }
}

// Khởi tạo App Lịch tuần khi DOM sẵn sàng
document.addEventListener('DOMContentLoaded', () => {
  window.weekApp = new WeekPlanApp();
});
