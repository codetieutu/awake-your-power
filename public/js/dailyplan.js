/**
 * DailyPlan - Quản lý lịch làm việc hằng ngày
 * Kết nối REST API Backend Express & Prisma
 * Hỗ trợ 4 loại công việc: Khung giờ, Mốc thời điểm, Mục tiêu, Dự án lớn (Checklist)
 */

// Định dạng ngày thành chuỗi YYYY-MM-DD
function formatDateToISO(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// Chuyển đối tượng Date / chuỗi ISO thành giờ HH:mm
function formatTimeToHHMM(dateValue) {
  if (!dateValue) return '';
  const d = new Date(dateValue);
  if (isNaN(d.getTime())) return '';
  const h = String(d.getHours()).padStart(2, '0');
  const m = String(d.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

// Khởi tạo ngày hiện tại
const TODAY_STR = formatDateToISO(new Date());

class DailyPlanApp {
  constructor() {
    this.selectedDate = TODAY_STR;
    this.currentViewMode = 'today'; // 'dashboard' | 'today' | 'all-tasks' | 'completed'
    this.filterType = 'all'; // 'all' | 'time_block' | 'milestone' | 'goal' | 'project'
    this.filterCategory = 'all';
    this.filterPriority = 'all';
    this.filterStatusTab = 'all'; // 'all' | 'uncompleted' | 'completed'
    this.searchKeyword = '';
    this.tasks = [];
    this.isLoading = false;

    this.initElements();
    this.bindEvents();
    this.fetchTasks();
  }

  initElements() {
    this.dateInput = document.getElementById('selectedDateInput');
    this.headerDateText = document.getElementById('headerDateText');
    this.taskListContainer = document.getElementById('taskListContainer');
    this.emptyState = document.getElementById('emptyState');
    this.searchBox = document.getElementById('searchTaskInput');
    this.typeSelect = document.getElementById('filterTypeSelect');
    this.categorySelect = document.getElementById('filterCategorySelect');
    this.prioritySelect = document.getElementById('filterPrioritySelect');
    this.filterCard = document.querySelector('.filter-card');
    this.btnFilterToggle = document.getElementById('btnFilterToggle');

    // Stats elements
    this.statTotal = document.getElementById('statTotalTasks');
    this.statCompleted = document.getElementById('statCompletedTasks');
    this.statPending = document.getElementById('statPendingTasks');
    this.statRate = document.getElementById('statCompletionRate');
    this.statProgressBar = document.getElementById('statProgressBar');

    // Modal elements
    this.taskModalEl = document.getElementById('taskModal');
    this.taskModal = new bootstrap.Modal(this.taskModalEl);
    this.taskForm = document.getElementById('taskForm');
    this.modalTitle = document.getElementById('taskModalTitle');
    this.taskIdInput = document.getElementById('taskId');
    this.taskTitleInput = document.getElementById('taskTitle');
    this.taskNoteInput = document.getElementById('taskNote');
    this.taskDateInput = document.getElementById('taskDate');

    // Dynamic Type Selector & Groups
    this.taskTypeInputs = document.querySelectorAll('input[name="taskType"]');
    this.taskStartGroup = document.getElementById('taskStartGroup');
    this.taskStartLabel = document.getElementById('taskStartLabel');
    this.taskStartInput = document.getElementById('taskStart');
    this.taskEndGroup = document.getElementById('taskEndGroup');
    this.taskEndInput = document.getElementById('taskEnd');
    this.taskDeadlineGroup = document.getElementById('taskDeadlineGroup');
    this.taskDeadlineInput = document.getElementById('taskDeadline');

    // Goal Fields Group
    this.goalFieldsGroup = document.getElementById('goalFieldsGroup');
    this.taskTargetValueInput = document.getElementById('taskTargetValue');
    this.taskCurrentValueInput = document.getElementById('taskCurrentValue');
    this.taskUnitInput = document.getElementById('taskUnit');

    // Subtasks Fields Group
    this.subtasksFieldsGroup = document.getElementById('subtasksFieldsGroup');
    this.modalSubtasksList = document.getElementById('modalSubtasksList');
    this.btnAddSubtaskRow = document.getElementById('btnAddSubtaskRow');

    this.taskCategoryInput = document.getElementById('taskCategory');
    this.taskPriorityInput = document.getElementById('taskPriority');
    this.taskStatusInput = document.getElementById('taskStatus');
    this.taskRemindSwitch = document.getElementById('taskRemindSwitch');
    this.taskRemindTimeGroup = document.getElementById('taskRemindTimeGroup');
    this.taskRemindTimeInput = document.getElementById('taskRemindTime');

    // Sidebar
    this.sidebar = document.getElementById('appSidebar');
    this.sidebarBackdrop = document.getElementById('sidebarBackdrop');

    // Week Strip elements
    this.weekStripContainer = document.getElementById('weekStripContainer');
    this.btnPrevWeek = document.getElementById('btnPrevWeek');
    this.btnNextWeek = document.getElementById('btnNextWeek');
    this.btnOpenCalendarPicker = document.getElementById('btnOpenCalendarPicker');

    // Goals & Projects section
    this.goalsProjectsSection = document.getElementById('goalsProjectsSection');
    this.goalsProjectsContainer = document.getElementById('goalsProjectsContainer');
    this.goalsProjectsCount = document.getElementById('goalsProjectsCount');
    this.btnToggleGoals = document.getElementById('btnToggleGoals');
    this.goalsToggleIcon = document.getElementById('goalsToggleIcon');
    this.goalsSummaryText = document.getElementById('goalsSummaryText');

    // Next Task Banner
    this.nextTaskBanner = document.getElementById('nextTaskBanner');
    this.nextTaskTitle = document.getElementById('nextTaskTitle');
    this.nextTaskTime = document.getElementById('nextTaskTime');

    // Filter elements
    this.filterActiveDot = document.getElementById('filterActiveDot');
    this.btnResetFilters = document.getElementById('btnResetFilters');

    // Undo deletion state
    this.pendingDeletions = new Map();
  }

  bindEvents() {
    // Thay đổi ngày chọn bằng date input
    if (this.dateInput) {
      this.dateInput.value = this.selectedDate;
      this.dateInput.addEventListener('change', (e) => {
        this.selectedDate = e.target.value;
        this.fetchTasks();
      });
    }

    // Nút mở date picker ẩn
    this.btnOpenCalendarPicker?.addEventListener('click', () => {
      if (this.dateInput) {
        if (typeof this.dateInput.showPicker === 'function') {
          this.dateInput.showPicker();
        } else {
          this.dateInput.click();
        }
      }
    });

    // Nút thu gọn / mở rộng khu Mục tiêu
    this.btnToggleGoals?.addEventListener('click', () => this.toggleGoalsCollapse());

    // Nút chuyển tuần
    this.btnPrevWeek?.addEventListener('click', () => this.shiftDay(-7));
    this.btnNextWeek?.addEventListener('click', () => this.shiftDay(7));

    // Nút Hôm nay
    document.getElementById('btnToday')?.addEventListener('click', () => {
      this.selectedDate = TODAY_STR;
      if (this.dateInput) this.dateInput.value = TODAY_STR;
      this.fetchTasks();
    });

    // Nút lùi / tiến 1 ngày
    document.getElementById('btnPrevDay')?.addEventListener('click', () => this.shiftDay(-1));
    document.getElementById('btnNextDay')?.addEventListener('click', () => this.shiftDay(1));

    // Bộ lọc Search & Selects
    this.searchBox?.addEventListener('input', (e) => {
      this.searchKeyword = e.target.value.trim().toLowerCase();
      this.renderTasks();
    });

    this.typeSelect?.addEventListener('change', (e) => {
      this.filterType = e.target.value;
      this.renderTasks();
    });

    this.categorySelect?.addEventListener('change', (e) => {
      this.filterCategory = e.target.value;
      this.renderTasks();
    });

    this.prioritySelect?.addEventListener('change', (e) => {
      this.filterPriority = e.target.value;
      this.renderTasks();
    });

    this.btnResetFilters?.addEventListener('click', () => {
      if (this.typeSelect) this.typeSelect.value = 'all';
      if (this.categorySelect) this.categorySelect.value = 'all';
      if (this.prioritySelect) this.prioritySelect.value = 'all';
      this.filterType = 'all';
      this.filterCategory = 'all';
      this.filterPriority = 'all';
      this.renderTasks();
    });

    // Segmented tab buttons (Tất cả / Chưa xong / Đã xong)
    document.querySelectorAll('.tab-pill-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        document.querySelectorAll('.tab-pill-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.filterStatusTab = btn.getAttribute('data-tab');
        this.renderTasks();
      });
    });

    // Cập nhật "Bây giờ" mỗi 60 giây
    setInterval(() => {
      if (this.selectedDate === TODAY_STR) {
        this.renderTasks();
        this.renderNextTaskBanner();
      }
    }, 60000);

    // Xử lý trước khi đóng trang: gửi xóa ngay các task đang chờ
    window.addEventListener('beforeunload', () => {
      this.flushPendingDeletions();
    });

    // Sidebar navigation clicks
    document.querySelectorAll('.sidebar-nav-link[data-nav]').forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        document.querySelectorAll('.sidebar-nav-link').forEach((l) => l.classList.remove('active'));
        link.classList.add('active');
        this.currentViewMode = link.getAttribute('data-nav');
        this.handleNavChange();
        this.closeMobileSidebar();
      });
    });

    // Toggle Sidebar Desktop
    document.getElementById('sidebarToggleBtn')?.addEventListener('click', () => {
      this.sidebar.classList.toggle('collapsed');
    });

    // Toggle Sidebar Mobile
    document.getElementById('btnMobileMenu')?.addEventListener('click', () => {
      this.sidebar.classList.add('show-mobile');
      this.sidebarBackdrop.classList.add('active');
    });

    this.sidebarBackdrop?.addEventListener('click', () => {
      this.closeMobileSidebar();
    });

    // Bật tắt ô chọn thời gian nhắc nhở trong Modal
    this.taskRemindSwitch?.addEventListener('change', (e) => {
      if (this.taskRemindTimeGroup) {
        this.taskRemindTimeGroup.style.display = e.target.checked ? 'block' : 'none';
      }
    });

    // Chuyển tab Loại Task trong Modal
    this.taskTypeInputs?.forEach((input) => {
      input.addEventListener('change', (e) => {
        this.updateModalTypeUI(e.target.value);
      });
    });

    // Nút thêm công việc con trong Modal
    this.btnAddSubtaskRow?.addEventListener('click', () => {
      this.addSubtaskRowToModal();
    });

    // Lưu công việc trong form Modal
    this.taskForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.saveTaskFromForm();
    });
  }

  // Cập nhật giao diện Modal theo Loại Task
  updateModalTypeUI(type) {
    if (type === 'time_block') {
      if (this.taskStartGroup) this.taskStartGroup.style.display = 'block';
      if (this.taskStartLabel) this.taskStartLabel.innerText = 'Giờ bắt đầu';
      if (this.taskEndGroup) this.taskEndGroup.style.display = 'block';
      if (this.taskDeadlineGroup) this.taskDeadlineGroup.style.display = 'none';
      if (this.goalFieldsGroup) this.goalFieldsGroup.style.display = 'none';
      if (this.subtasksFieldsGroup) this.subtasksFieldsGroup.style.display = 'none';
    } else if (type === 'milestone') {
      if (this.taskStartGroup) this.taskStartGroup.style.display = 'block';
      if (this.taskStartLabel) this.taskStartLabel.innerText = 'Thời điểm diễn ra';
      if (this.taskEndGroup) this.taskEndGroup.style.display = 'none';
      if (this.taskDeadlineGroup) this.taskDeadlineGroup.style.display = 'none';
      if (this.goalFieldsGroup) this.goalFieldsGroup.style.display = 'none';
      if (this.subtasksFieldsGroup) this.subtasksFieldsGroup.style.display = 'none';
    } else if (type === 'goal') {
      if (this.taskStartGroup) this.taskStartGroup.style.display = 'none';
      if (this.taskEndGroup) this.taskEndGroup.style.display = 'none';
      if (this.taskDeadlineGroup) this.taskDeadlineGroup.style.display = 'block';
      if (this.goalFieldsGroup) this.goalFieldsGroup.style.display = 'block';
      if (this.subtasksFieldsGroup) this.subtasksFieldsGroup.style.display = 'none';
    } else if (type === 'project') {
      if (this.taskStartGroup) this.taskStartGroup.style.display = 'none';
      if (this.taskEndGroup) this.taskEndGroup.style.display = 'none';
      if (this.taskDeadlineGroup) this.taskDeadlineGroup.style.display = 'block';
      if (this.goalFieldsGroup) this.goalFieldsGroup.style.display = 'none';
      if (this.subtasksFieldsGroup) this.subtasksFieldsGroup.style.display = 'block';
    }
  }

  // Thêm 1 dòng nhập việc con vào Modal
  addSubtaskRowToModal(title = '', is_completed = false) {
    if (!this.modalSubtasksList) return;
    const rowId = 'st_row_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4);
    const div = document.createElement('div');
    div.className = 'input-group input-group-sm';
    div.id = rowId;
    div.innerHTML = `
      <span class="input-group-text bg-white">
        <input class="form-check-input mt-0 subtask-modal-check" type="checkbox" ${is_completed ? 'checked' : ''}>
      </span>
      <input type="text" class="form-control subtask-modal-input" placeholder="Tên việc con..." value="${this.escapeHtml(title)}">
      <button class="btn btn-outline-danger" type="button" onclick="document.getElementById('${rowId}').remove()">
        <i class="bi bi-trash"></i>
      </button>
    `;
    this.modalSubtasksList.appendChild(div);
  }

  closeMobileSidebar() {
    this.sidebar?.classList.remove('show-mobile');
    this.sidebarBackdrop?.classList.remove('active');
  }

  openMobileFilters() {
    this.filterCard?.classList.add('filters-expanded');
    this.btnFilterToggle?.classList.add('active');
  }

  closeMobileFilters() {
    this.filterCard?.classList.remove('filters-expanded');
    this.btnFilterToggle?.classList.remove('active');
  }

  toggleMobileFilters() {
    if (this.filterCard?.classList.contains('filters-expanded')) {
      this.closeMobileFilters();
    } else {
      this.openMobileFilters();
    }
  }

  updateFilterIndicator() {
    const hasSecondaryFilter =
      this.filterType !== 'all' ||
      this.filterCategory !== 'all' ||
      this.filterPriority !== 'all';

    if (this.filterActiveDot) {
      if (hasSecondaryFilter) {
        this.filterActiveDot.classList.remove('d-none');
      } else {
        this.filterActiveDot.classList.add('d-none');
      }
    }
  }

  // Lấy danh sách 7 ngày trong tuần chứa ngày dateIso (T2 -> CN)
  getWeekDates(dateIso) {
    const parts = dateIso.split('-');
    const y = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10) - 1;
    const d = parseInt(parts[2], 10);
    const curr = new Date(y, m, d);
    const dayOfWeek = curr.getDay(); // 0: CN, 1: T2, ..., 6: T7
    const mondayOffset = (dayOfWeek + 6) % 7;

    const monday = new Date(y, m, d - mondayOffset);
    const days = [];
    const dayNames = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

    for (let i = 0; i < 7; i++) {
      const dt = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
      const iso = formatDateToISO(dt);
      days.push({
        iso,
        name: dayNames[i],
        number: dt.getDate(),
        isToday: iso === TODAY_STR,
        isSelected: iso === this.selectedDate,
      });
    }
    return days;
  }

  renderWeekStrip() {
    if (!this.weekStripContainer) return;
    const weekDays = this.getWeekDates(this.selectedDate);

    this.weekStripContainer.innerHTML = weekDays
      .map((day) => {
        const count = this.tasks.filter((t) => t.date === day.iso).length;
        const activeClass = day.isSelected ? 'active' : '';
        const todayClass = day.isToday ? 'is-today' : '';
        return `
          <button type="button" class="day-pill ${activeClass} ${todayClass}" data-date="${day.iso}" title="${day.iso}">
            <span class="day-name">${day.name}</span>
            <span class="day-number">${day.number}</span>
            ${count > 0 ? `<span class="day-dot" title="${count} công việc"></span>` : '<span class="day-dot-empty"></span>'}
          </button>
        `;
      })
      .join('');

    this.weekStripContainer.querySelectorAll('.day-pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        const clickedDate = pill.getAttribute('data-date');
        if (clickedDate && clickedDate !== this.selectedDate) {
          this.selectedDate = clickedDate;
          if (this.dateInput) this.dateInput.value = this.selectedDate;
          this.fetchTasks();
        }
      });
    });
  }

  renderNextTaskBanner() {
    if (!this.nextTaskBanner) return;

    if (this.selectedDate !== TODAY_STR) {
      this.nextTaskBanner.style.display = 'none';
      return;
    }

    const now = new Date();
    const nowHHMM = formatTimeToHHMM(now);

    // Chỉ xét time_block và milestone có start > bây giờ, không tính goal/project và không tính việc đang diễn ra
    const upcomingTasks = this.tasks
      .filter((t) => {
        if (t.date !== TODAY_STR) return false;
        if (t.status === 'completed') return false;
        if (t.type !== 'time_block' && t.type !== 'milestone') return false;
        if (!t.startTime) return false;
        return t.startTime > nowHHMM;
      })
      .sort((a, b) => a.startTime.localeCompare(b.startTime));

    if (upcomingTasks.length > 0) {
      const nextTask = upcomingTasks[0];
      if (this.nextTaskTitle) this.nextTaskTitle.innerText = nextTask.title;
      if (this.nextTaskTime) this.nextTaskTime.innerText = nextTask.startTime;
      this.nextTaskBanner.style.display = 'block';
    } else {
      this.nextTaskBanner.style.display = 'none';
    }
  }

  toggleGoalsCollapse() {
    const isCurrentlyCollapsed = this.goalsProjectsContainer?.classList.contains('d-none');
    this.setGoalsCollapsed(!isCurrentlyCollapsed);
  }

  setGoalsCollapsed(collapse) {
    if (!this.goalsProjectsContainer) return;
    if (collapse) {
      this.goalsProjectsContainer.classList.add('d-none');
      if (this.goalsToggleIcon) {
        this.goalsToggleIcon.className = 'bi bi-chevron-right fs-6';
      }
      if (this.goalsSummaryText) {
        this.goalsSummaryText.classList.remove('d-none');
      }
      localStorage.setItem('dailyplan_goals_collapsed', 'true');
    } else {
      this.goalsProjectsContainer.classList.remove('d-none');
      if (this.goalsToggleIcon) {
        this.goalsToggleIcon.className = 'bi bi-chevron-down fs-6';
      }
      if (this.goalsSummaryText) {
        this.goalsSummaryText.classList.add('d-none');
      }
      localStorage.setItem('dailyplan_goals_collapsed', 'false');
    }
  }

  getDeadlineWarningBadge(task) {
    if (task.status === 'completed' || this.selectedDate !== TODAY_STR || !task.deadline) {
      return '';
    }

    const now = new Date();
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    const parts = task.deadline.split(':');
    if (parts.length < 2) return '';
    const deadlineMinutes = parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
    const diff = deadlineMinutes - nowMinutes;

    if (diff > 0 && diff <= 60) {
      return `<span class="badge-deadline-warning"><i class="bi bi-hourglass-split me-1"></i>Còn ${diff} phút</span>`;
    } else if (diff <= 0) {
      return `<span class="badge-deadline-overdue"><i class="bi bi-exclamation-triangle me-1"></i>Quá hạn</span>`;
    }
    return '';
  }

  shiftDay(offset) {
    const parts = this.selectedDate.split('-');
    const y = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10) - 1;
    const d = parseInt(parts[2], 10);
    const dt = new Date(y, m, d + offset);
    this.selectedDate = formatDateToISO(dt);
    if (this.dateInput) this.dateInput.value = this.selectedDate;
    this.fetchTasks();
  }

  handleNavChange() {
    if (this.currentViewMode === 'today') {
      this.selectedDate = TODAY_STR;
      if (this.dateInput) this.dateInput.value = TODAY_STR;
      this.filterStatusTab = 'all';
    } else if (this.currentViewMode === 'completed') {
      this.filterStatusTab = 'completed';
    } else if (this.currentViewMode === 'all-tasks') {
      this.filterStatusTab = 'all';
    }
    this.fetchTasks();
  }

  formatDateTitle(isoString) {
    const parts = isoString.split('-');
    const dateObj = new Date(parts[0], parts[1] - 1, parts[2]);
    const days = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
    const dayOfWeek = days[dateObj.getDay()];
    const isToday = isoString === TODAY_STR;
    return `${isToday ? 'Hôm nay, ' : ''}${dayOfWeek}, ngày ${parts[2]} tháng ${parts[1]} năm ${parts[0]}`;
  }

  /**
   * Gọi API Backend lấy danh sách công việc
   */
  async fetchTasks() {
    this.isLoading = true;
    try {
      let url = '/api/tasks';
      // Nếu xem lịch ngày thì lấy các công việc trong tuần chứa ngày đó
      if (this.currentViewMode === 'today' || this.currentViewMode === 'dashboard') {
        const weekDays = this.getWeekDates(this.selectedDate);
        const fromIso = weekDays[0].iso;
        const toIso = weekDays[6].iso;
        url += `?from=${encodeURIComponent(fromIso)}&to=${encodeURIComponent(toIso)}`;
      }

      const res = await fetch(url);
      const result = await res.json();

      if (result.success && Array.isArray(result.data)) {
        this.tasks = result.data.map((item) => {
          const startDate = item.start ? new Date(item.start) : null;
          const endDate = item.end ? new Date(item.end) : null;
          const deadlineDate = item.deadline ? new Date(item.deadline) : null;
          const remindDate = item.remind_time ? new Date(item.remind_time) : null;

          const isRemindBefore = item.remind !== undefined
            ? Boolean(item.remind)
            : (startDate && remindDate ? (startDate.getTime() - remindDate.getTime() >= 60000) : false);

          const diffMinutes = item.remindTimeMinutes !== undefined
            ? item.remindTimeMinutes
            : (startDate && remindDate ? Math.round((startDate.getTime() - remindDate.getTime()) / 60000) : 15);

          return {
            id: item.id,
            title: item.title,
            note: item.note || '',
            date: startDate ? formatDateToISO(startDate) : (deadlineDate ? formatDateToISO(deadlineDate) : this.selectedDate),
            type: item.type || 'time_block',
            startTime: formatTimeToHHMM(item.start),
            endTime: formatTimeToHHMM(item.end),
            deadline: formatTimeToHHMM(item.deadline),
            target_value: item.target_value !== undefined && item.target_value !== null ? item.target_value : 1,
            current_value: item.current_value !== undefined && item.current_value !== null ? item.current_value : 0,
            unit: item.unit || '',
            subtasks: Array.isArray(item.subtasks) ? item.subtasks : [],
            category: item.category || 'work',
            priority: item.priority || 'medium',
            status: item.status || 'pending',
            remind: isRemindBefore,
            remindTime: String(diffMinutes > 0 ? diffMinutes : 15),
            remind_sent: !!item.remind_sent,
          };
        });
      } else {
        this.tasks = [];
      }
    } catch (err) {
      console.error('Lỗi khi tải danh sách công việc:', err);
      this.tasks = [];
    } finally {
      this.isLoading = false;
      this.render();
    }
  }

  render() {
    // 1. Cập nhật Tiêu đề ngày tháng
    if (this.headerDateText) {
      this.headerDateText.innerHTML = `<i class="bi bi-calendar3 me-1"></i> ${this.formatDateTitle(this.selectedDate)}`;
    }

    // 2. Render thanh 7 ngày
    this.renderWeekStrip();

    // 3. Render banner công việc tiếp theo
    this.renderNextTaskBanner();

    // 4. Cập nhật Thống kê
    this.renderStats();

    // 5. Render danh sách công việc
    this.renderTasks();

    // 6. Cập nhật số đếm trên sidebar
    this.updateSidebarCounters();
  }

  updateSidebarCounters() {
    const todayTasks = this.tasks.filter((t) => t.date === TODAY_STR);
    const completedTasks = this.tasks.filter((t) => t.status === 'completed');

    const badgeToday = document.getElementById('badgeTodayCount');
    const badgeAll = document.getElementById('badgeAllCount');
    const badgeCompleted = document.getElementById('badgeCompletedCount');

    if (badgeToday) badgeToday.innerText = todayTasks.length;
    if (badgeAll) badgeAll.innerText = this.tasks.length;
    if (badgeCompleted) badgeCompleted.innerText = completedTasks.length;
  }

  getFilteredTasks() {
    return this.tasks
      .filter((task) => {
        // Lọc theo ngày nếu đang ở chế độ xem 'today'
        if (this.currentViewMode === 'today') {
          if (task.date !== this.selectedDate) return false;
        }

        // Lọc theo loại công việc
        if (this.filterType !== 'all' && task.type !== this.filterType) return false;

        // Lọc theo tab trạng thái
        if (this.filterStatusTab === 'uncompleted' && task.status === 'completed') return false;
        if (this.filterStatusTab === 'completed' && task.status !== 'completed') return false;

        // Lọc theo Danh mục
        if (this.filterCategory !== 'all' && task.category !== this.filterCategory) return false;

        // Lọc theo Mức độ ưu tiên
        if (this.filterPriority !== 'all' && task.priority !== this.filterPriority) return false;

        // Lọc theo từ khóa tìm kiếm
        if (this.searchKeyword) {
          const titleMatch = task.title.toLowerCase().includes(this.searchKeyword);
          const noteMatch = (task.note || '').toLowerCase().includes(this.searchKeyword);
          if (!titleMatch && !noteMatch) return false;
        }

        return true;
      })
      .sort((a, b) => {
        const timeA = a.startTime || a.deadline || '99:99';
        const timeB = b.startTime || b.deadline || '99:99';
        return timeA.localeCompare(timeB);
      });
  }

  renderStats() {
    const dayTasks = this.tasks.filter((t) => t.date === this.selectedDate);
    const total = dayTasks.length;
    const completed = dayTasks.filter((t) => t.status === 'completed').length;
    const pending = dayTasks.filter((t) => t.status !== 'completed').length;
    const rate = total > 0 ? Math.round((completed / total) * 100) : 0;

    if (this.statTotal) this.statTotal.innerText = total;
    if (this.statCompleted) this.statCompleted.innerText = completed;
    if (this.statPending) this.statPending.innerText = pending;
    if (this.statRate) this.statRate.innerText = `${rate}%`;
    if (this.statProgressBar) {
      this.statProgressBar.style.width = `${rate}%`;
      this.statProgressBar.className = `stat-progress-bar ${rate === 100 ? 'bg-success' : ''}`;
    }
  }

  renderTasks() {
    this.updateFilterIndicator();
    const filteredTasks = this.getFilteredTasks();

    if (!this.taskListContainer) return;

    // 1. Tách riêng Mục tiêu (goal) & Dự án (project) khỏi timeline theo giờ
    const goalsAndProjects = filteredTasks.filter((t) => t.type === 'goal' || t.type === 'project');
    const timelineTasks = filteredTasks.filter((t) => t.type === 'time_block' || t.type === 'milestone');

    // 2. Render khu vực Mục tiêu & Dự án trong ngày
    this.renderGoalsAndProjects(goalsAndProjects);

    // 3. Xử lý trạng thái rỗng
    if (goalsAndProjects.length === 0 && timelineTasks.length === 0) {
      this.taskListContainer.innerHTML = '';
      if (this.emptyState) this.emptyState.style.display = 'block';
      return;
    }

    if (this.emptyState) this.emptyState.style.display = 'none';

    // 4. Render các công việc trong dòng thời gian (timeline)
    const isToday = this.selectedDate === TODAY_STR;
    const nowHHMM = isToday ? formatTimeToHHMM(new Date()) : null;
    let nowIndicatorInserted = false;
    let html = '';

    const categoryMap = {
      work: { label: 'Công việc', dotClass: 'cat-work' },
      study: { label: 'Học tập', dotClass: 'cat-study' },
      personal: { label: 'Cá nhân', dotClass: 'cat-personal' },
      relax: { label: 'Nghỉ ngơi', dotClass: 'cat-relax' },
    };

    const priorityMap = {
      high: { label: 'Ưu tiên Cao', class: 'priority-high', icon: 'bi-flag-fill' },
      medium: { label: 'Ưu tiên Trung bình', class: 'priority-medium', icon: 'bi-flag' },
      low: { label: 'Ưu tiên Thấp', class: 'priority-low', icon: 'bi-flag' },
    };

    timelineTasks.forEach((task) => {
      // Chèn vạch "Bây giờ" tại vị trí đúng theo mốc thời gian
      if (isToday && !nowIndicatorInserted && nowHHMM && task.startTime && task.startTime > nowHHMM) {
        html += this.renderNowIndicatorHtml(nowHHMM);
        nowIndicatorInserted = true;
      }

      const isCompleted = task.status === 'completed';
      const isHappening =
        isToday &&
        task.type === 'time_block' &&
        task.startTime &&
        task.endTime &&
        task.startTime <= nowHHMM &&
        nowHHMM < task.endTime &&
        !isCompleted;

      const cat = categoryMap[task.category] || categoryMap.work;
      const prio = priorityMap[task.priority] || priorityMap.medium;

      // Cột thời gian bên trái
      let timeColHtml = '';
      if (task.type === 'milestone') {
        timeColHtml = `
          <div class="time-start text-warning"><i class="bi bi-pin-map me-1"></i>${task.startTime || '--:--'}</div>
          <div class="time-end">Mốc thời điểm</div>
        `;
      } else {
        timeColHtml = `
          <div class="time-start">${task.startTime || '--:--'}</div>
          <div class="time-end">${task.endTime ? `đến ${task.endTime}` : ''}</div>
        `;
      }

      // Nhãn giảm trùng lặp:
      // - Ưu tiên: chỉ hiện khi Cao hoặc Thấp (ẩn Trung bình)
      const showPriority = task.priority === 'high' || task.priority === 'low';
      // - Nhắc nhở: chỉ hiện khi bật nhắc trước > 0 phút (ẩn "Đúng giờ")
      const showRemind = task.remind && parseInt(task.remindTime, 10) > 0;
      const isTimeout = task.status === 'timeout';

      const rowClass = isCompleted ? 'completed' : isHappening ? 'happening' : isTimeout ? 'status-timeout' : '';

      html += `
        <div class="timeline-row ${rowClass}" id="task-row-${task.id}">
          <div class="timeline-time-col">
            ${timeColHtml}
          </div>

          <div class="timeline-dot"></div>

          <div class="task-card">
            <div class="task-left">
              <div class="task-checkbox-wrapper">
                <input 
                  type="checkbox" 
                  class="task-check-input" 
                  ${isCompleted ? 'checked' : ''} 
                  ${isTimeout ? 'disabled title="Công việc đã hết thời gian (timeout), không thể chuyển thành hoàn thành"' : `onchange="app.toggleTaskStatus(${task.id})" title="${isCompleted ? 'Đánh dấu chưa hoàn thành' : 'Đánh dấu đã hoàn thành'}"`}
                />
              </div>

              <div class="task-info">
                <div class="d-flex align-items-start gap-2 mb-1 min-w-0">
                  <span class="cat-dot ${cat.dotClass} mt-1 flex-shrink-0" title="Danh mục: ${cat.label}"></span>
                  <div class="task-title mb-0 min-w-0 flex-1 text-break">${this.escapeHtml(task.title)}</div>
                </div>
                ${task.note ? `<div class="task-desc">${this.escapeHtml(task.note)}</div>` : ''}

                <div class="task-badges mt-2">
                  ${
                    showPriority
                      ? `<span class="badge-priority ${prio.class}" title="${prio.label}"><i class="bi ${prio.icon}"></i> <span class="badge-text">${prio.label}</span></span>`
                      : ''
                  }
                  ${
                    isHappening
                      ? `<span class="badge-status status-happening"><i class="bi bi-play-circle-fill"></i> Đang diễn ra</span>`
                      : isCompleted
                      ? `<span class="badge-status status-completed"><i class="bi bi-check-circle-fill"></i> Đã xong</span>`
                      : isTimeout
                      ? `<span class="badge-status status-timeout"><i class="bi bi-clock-history"></i> Hết giờ</span>`
                      : ''
                  }
                  ${
                    showRemind
                      ? `<span class="badge-remind" title="Nhắc trước ${task.remindTime} phút"><i class="bi bi-bell-fill text-warning"></i> <span class="badge-text">${task.remindTime}p</span></span>`
                      : ''
                  }
                </div>
              </div>
            </div>

            <div class="task-actions">
              <button class="task-action-btn" onclick="app.openEditModal(${task.id})" title="Chỉnh sửa">
                <i class="bi bi-pencil"></i>
              </button>
              <button class="task-action-btn btn-delete" onclick="app.deleteTask(${task.id})" title="Xóa công việc">
                <i class="bi bi-trash"></i>
              </button>
            </div>
          </div>
        </div>
      `;
    });

    // Nếu vạch "Bây giờ" chưa chèn mà thời gian hiện tại lớn hơn tất cả task hôm nay
    if (isToday && !nowIndicatorInserted && nowHHMM) {
      html += this.renderNowIndicatorHtml(nowHHMM);
      nowIndicatorInserted = true;
    }

    this.taskListContainer.innerHTML = html;
  }

  renderNowIndicatorHtml(nowTimeStr) {
    return `
      <div class="timeline-now-row" id="timelineNowRow">
        <div class="timeline-time-col">
          <span class="now-badge">Bây giờ</span>
        </div>
        <div class="timeline-now-dot"></div>
        <div class="timeline-now-line">
          <span class="now-time-text">${nowTimeStr}</span>
        </div>
      </div>
    `;
  }

  renderGoalsAndProjects(goalsAndProjects) {
    if (!this.goalsProjectsSection || !this.goalsProjectsContainer) return;

    if (goalsAndProjects.length === 0) {
      this.goalsProjectsSection.style.display = 'none';
      this.goalsProjectsContainer.innerHTML = '';
      return;
    }

    this.goalsProjectsSection.style.display = 'block';
    if (this.goalsProjectsCount) this.goalsProjectsCount.innerText = goalsAndProjects.length;

    // Tính tiến độ trung bình khi thu gọn
    const goalTasks = goalsAndProjects.filter((t) => t.type === 'goal');
    let avgPercent = 0;
    if (goalTasks.length > 0) {
      const sum = goalTasks.reduce((acc, t) => {
        const cur = t.current_value || 0;
        const tgt = t.target_value || 1;
        return acc + Math.min(100, Math.round((cur / tgt) * 100));
      }, 0);
      avgPercent = Math.round(sum / goalTasks.length);
    }

    if (this.goalsSummaryText) {
      this.goalsSummaryText.innerText = `(${goalsAndProjects.length} mục tiêu · Tiến độ TB: ${avgPercent}%)`;
    }

    // Đọc trạng thái thu gọn đã lưu từ localStorage
    const isCollapsed = localStorage.getItem('dailyplan_goals_collapsed') === 'true';
    this.setGoalsCollapsed(isCollapsed);

    const categoryMap = {
      work: { label: 'Công việc', dotClass: 'cat-work' },
      study: { label: 'Học tập', dotClass: 'cat-study' },
      personal: { label: 'Cá nhân', dotClass: 'cat-personal' },
      relax: { label: 'Nghỉ ngơi', dotClass: 'cat-relax' },
    };

    const priorityMap = {
      high: { label: 'Ưu tiên Cao', class: 'priority-high', icon: 'bi-flag-fill' },
      medium: { label: 'Ưu tiên Trung bình', class: 'priority-medium', icon: 'bi-flag' },
      low: { label: 'Ưu tiên Thấp', class: 'priority-low', icon: 'bi-flag' },
    };

    let html = '';

    goalsAndProjects.forEach((task) => {
      const isCompleted = task.status === 'completed';
      const isTimeout = task.status === 'timeout';
      const cat = categoryMap[task.category] || categoryMap.work;
      const prio = priorityMap[task.priority] || priorityMap.medium;
      const showPriority = task.priority === 'high' || task.priority === 'low';
      const showRemind = task.remind && parseInt(task.remindTime, 10) > 0;

      // Đổi đơn vị 'minutes' thành 'phút' khi hiển thị giao diện
      const unitDisplay = task.unit === 'minutes' ? 'phút' : (task.unit || '');
      const warningBadge = this.getDeadlineWarningBadge(task);

      if (task.type === 'goal') {
        const cur = task.current_value || 0;
        const target = task.target_value || 1;
        const percent = Math.min(100, Math.round((cur / target) * 100));

        // Nút bước mặc định:
        // +15 nếu đơn vị là phút, +1 nếu mục tiêu đếm số lần nhỏ (< 10), +5 nếu target >= 10
        const isMinuteUnit = task.unit === 'minutes' || task.unit === 'phút';
        let defaultStepBtnHtml = '';
        if (isMinuteUnit) {
          defaultStepBtnHtml = `<button type="button" class="btn-target-step default-step" ${isTimeout ? 'disabled title="Mục tiêu đã hết thời gian"' : `onclick="app.stepTaskTarget(${task.id}, 15)" title="Tăng 15 phút"`}>+15</button>`;
        } else if (target >= 10) {
          defaultStepBtnHtml = `<button type="button" class="btn-target-step default-step" ${isTimeout ? 'disabled title="Mục tiêu đã hết thời gian"' : `onclick="app.stepTaskTarget(${task.id}, 5)" title="Tăng 5"`}>+5</button>`;
        }

        html += `
          <div class="goal-card-item ${isCompleted ? 'completed' : ''} ${isTimeout ? 'status-timeout' : ''}" id="goal-card-${task.id}">
            <!-- (a) Checkbox + Tiêu đề + Thao tác -->
            <div class="d-flex align-items-start justify-content-between gap-2">
              <div class="d-flex align-items-start gap-2 min-w-0 flex-1">
                <input 
                  type="checkbox" 
                  class="task-check-input mt-1 flex-shrink-0" 
                  ${isCompleted ? 'checked' : ''} 
                  ${isTimeout ? 'disabled title="Mục tiêu đã hết thời gian (timeout), không thể chuyển thành hoàn thành"' : `onchange="app.toggleTaskStatus(${task.id})" title="${isCompleted ? 'Đánh dấu chưa hoàn thành' : 'Đánh dấu đã hoàn thành'}"`}
                />
                <div class="d-flex align-items-start gap-2 min-w-0 flex-1">
                  <span class="cat-dot ${cat.dotClass} mt-1 flex-shrink-0" title="Danh mục: ${cat.label}"></span>
                  <span class="task-title fw-bold text-dark text-break min-w-0 flex-1">${this.escapeHtml(task.title)}</span>
                </div>
              </div>

              <div class="task-actions flex-shrink-0">
                <button class="task-action-btn" onclick="app.openEditModal(${task.id})" title="Chỉnh sửa">
                  <i class="bi bi-pencil"></i>
                </button>
                <button class="task-action-btn btn-delete" onclick="app.deleteTask(${task.id})" title="Xóa công việc">
                  <i class="bi bi-trash"></i>
                </button>
              </div>
            </div>

            <!-- (b) Hạn & Cảnh báo -->
            <div class="d-flex align-items-center gap-2 mt-1 flex-wrap">
              <span class="badge bg-light text-secondary border small">
                <i class="bi bi-clock me-1"></i>Hạn: ${task.deadline || 'Trong ngày'}
              </span>
              ${isTimeout ? `<span class="badge-deadline-timeout"><i class="bi bi-clock-history me-1"></i>Đã hết hạn</span>` : warningBadge}
            </div>
            ${task.note ? `<div class="task-desc small mt-1 text-truncate">${this.escapeHtml(task.note)}</div>` : ''}

            <!-- (c) Dòng tiến độ riêng biệt cùng thanh tiến độ rộng 100% -->
            <div class="goal-row-progress mt-2">
              <div class="d-flex justify-content-between align-items-center mb-1">
                <span class="small fw-semibold ${isTimeout ? 'text-danger' : 'text-secondary'}">
                  ${cur} / ${target} ${unitDisplay} (${percent}%) ${isTimeout ? '· <span class="fw-bold">Hết thời gian</span>' : ''}
                </span>
              </div>
              <div class="target-progress-track">
                <div class="target-progress-fill" style="width: ${percent}%;"></div>
              </div>
            </div>

            <!-- (d) Hàng nút ở dưới flex-wrap -->
            <div class="goal-row-actions d-flex align-items-center gap-1 flex-wrap mt-2">
              <button type="button" class="btn-target-step" ${isTimeout ? 'disabled title="Mục tiêu đã hết thời gian"' : `onclick="app.stepTaskTarget(${task.id}, -1)" title="Giảm 1"`}>-1</button>
              <button type="button" class="btn-target-step" ${isTimeout ? 'disabled title="Mục tiêu đã hết thời gian"' : `onclick="app.stepTaskTarget(${task.id}, 1)" title="Tăng 1"`}>+1</button>
              ${defaultStepBtnHtml}

              <!-- Popover ⋯ chứa +5, +30 và ô nhập số tùy ý -->
              <div class="dropdown d-inline-block">
                <button type="button" class="btn-target-more" ${isTimeout ? 'disabled title="Mục tiêu đã hết thời gian"' : 'data-bs-toggle="dropdown" data-bs-auto-close="outside" aria-expanded="false" title="Thêm bước nhảy"'}>⋯</button>
                <div class="dropdown-menu dropdown-menu-end p-2 shadow-sm target-popover-menu" style="min-width: 175px;">
                  <div class="small fw-bold text-muted mb-1 px-1">Bước tăng nhanh</div>
                  <div class="d-flex gap-1 mb-2">
                    <button type="button" class="btn btn-sm btn-outline-secondary flex-1 py-1" onclick="app.stepTaskTarget(${task.id}, 5)">+5</button>
                    <button type="button" class="btn btn-sm btn-outline-secondary flex-1 py-1" onclick="app.stepTaskTarget(${task.id}, 30)">+30</button>
                  </div>
                  <div class="small fw-bold text-muted mb-1 px-1">Tùy chỉnh số lượng</div>
                  <div class="input-group input-group-sm">
                    <input type="number" class="form-control" id="customDelta_${task.id}" placeholder="+/- số" onkeydown="if(event.key==='Enter'){ const v=parseInt(this.value,10); if(!isNaN(v)&&v!==0){ app.stepTaskTarget(${task.id}, v); } }">
                    <button class="btn btn-primary" type="button" onclick="const input = document.getElementById('customDelta_${task.id}'); const v=parseInt(input.value,10); if(!isNaN(v)&&v!==0){ app.stepTaskTarget(${task.id}, v); }">Lưu</button>
                  </div>
                </div>
              </div>

              <div class="ms-auto d-flex align-items-center gap-1">
                ${showPriority ? `<span class="badge-priority ${prio.class} py-0 px-1" style="font-size: 0.68rem;">${prio.label}</span>` : ''}
                ${showRemind ? `<span class="badge-remind py-0 px-1" style="font-size: 0.68rem;" title="Nhắc trước ${task.remindTime}p"><i class="bi bi-bell-fill text-warning"></i> ${task.remindTime}p</span>` : ''}
                ${isCompleted ? `<span class="badge-status status-completed py-0 px-1" style="font-size: 0.68rem;"><i class="bi bi-check-circle-fill"></i> Đã xong</span>` : ''}
                ${isTimeout ? `<span class="badge-status status-timeout py-0 px-1" style="font-size: 0.68rem;"><i class="bi bi-clock-history"></i> Hết giờ</span>` : ''}
              </div>
            </div>
          </div>
        `;
      } else if (task.type === 'project') {
        const subtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
        const completedCount = subtasks.filter((s) => s.is_completed).length;
        const totalCount = subtasks.length;
        const percent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

        const subtasksListHtml = subtasks
          .map(
            (st) => `
            <div class="subtask-item ${st.is_completed ? 'completed' : ''}" onclick="app.toggleSubtaskItem(${st.id})">
              <input type="checkbox" class="subtask-checkbox" ${st.is_completed ? 'checked' : ''} onclick="event.stopPropagation(); app.toggleSubtaskItem(${st.id})">
              <span>${this.escapeHtml(st.title)}</span>
            </div>
          `
          )
          .join('');

        html += `
          <div class="project-card-item ${isCompleted ? 'completed' : ''}" id="goal-card-${task.id}">
            <!-- (a) Checkbox + Tiêu đề + Thao tác -->
            <div class="d-flex align-items-start justify-content-between gap-2">
              <div class="d-flex align-items-start gap-2 min-w-0 flex-1">
                <input 
                  type="checkbox" 
                  class="task-check-input mt-1 flex-shrink-0" 
                  ${isCompleted ? 'checked' : ''} 
                  onchange="app.toggleTaskStatus(${task.id})"
                  title="${isCompleted ? 'Đánh dấu chưa hoàn thành' : 'Đánh dấu đã hoàn thành'}"
                />
                <div class="d-flex align-items-start gap-2 min-w-0 flex-1">
                  <span class="cat-dot ${cat.dotClass} mt-1 flex-shrink-0" title="Danh mục: ${cat.label}"></span>
                  <span class="task-title fw-bold text-dark text-break min-w-0 flex-1">${this.escapeHtml(task.title)}</span>
                </div>
              </div>

              <div class="task-actions flex-shrink-0">
                <button class="task-action-btn" onclick="app.openEditModal(${task.id})" title="Chỉnh sửa">
                  <i class="bi bi-pencil"></i>
                </button>
                <button class="task-action-btn btn-delete" onclick="app.deleteTask(${task.id})" title="Xóa công việc">
                  <i class="bi bi-trash"></i>
                </button>
              </div>
            </div>

            <!-- (b) Hạn & Cảnh báo -->
            <div class="d-flex align-items-center gap-2 mt-1 flex-wrap">
              <span class="badge bg-light text-secondary border small">
                <i class="bi bi-clock me-1"></i>Hạn: ${task.deadline || 'Trong ngày'}
              </span>
              ${warningBadge}
            </div>
            ${task.note ? `<div class="task-desc small mt-1 text-truncate">${this.escapeHtml(task.note)}</div>` : ''}

            <!-- (c) Tiến độ việc con 100% -->
            <div class="goal-row-progress mt-2">
              <div class="d-flex justify-content-between align-items-center mb-1">
                <span class="small fw-semibold text-secondary">
                  <i class="bi bi-list-task me-1"></i>Việc con: ${completedCount}/${totalCount} (${percent}%)
                </span>
              </div>
              <div class="subtasks-progress-bar">
                <div class="subtasks-progress-fill" style="width: ${percent}%;"></div>
              </div>
            </div>

            <!-- Danh sách việc con -->
            ${subtasks.length > 0 ? `<div class="subtasks-list mt-2">${subtasksListHtml}</div>` : ''}

            <div class="d-flex align-items-center gap-1 mt-2">
              <div class="ms-auto d-flex align-items-center gap-1">
                ${showPriority ? `<span class="badge-priority ${prio.class} py-0 px-1" style="font-size: 0.68rem;">${prio.label}</span>` : ''}
                ${showRemind ? `<span class="badge-remind py-0 px-1" style="font-size: 0.68rem;" title="Nhắc trước ${task.remindTime}p"><i class="bi bi-bell-fill text-warning"></i> ${task.remindTime}p</span>` : ''}
                ${isCompleted ? `<span class="badge-status status-completed py-0 px-1" style="font-size: 0.68rem;"><i class="bi bi-check-circle-fill"></i> Đã xong</span>` : ''}
              </div>
            </div>
          </div>
        `;
      }
    });

    this.goalsProjectsContainer.innerHTML = html;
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

  // Mở Modal thêm công việc
  openAddModal(defaultStart = '09:00', defaultEnd = '10:00') {
    this.modalTitle.innerText = 'Thêm công việc mới';
    this.taskForm.reset();
    this.taskIdInput.value = '';
    this.taskDateInput.value = this.selectedDate;

    // Reset radio type về 'time_block'
    const defaultTypeRadio = document.getElementById('typeTimeBlock');
    if (defaultTypeRadio) defaultTypeRadio.checked = true;
    this.updateModalTypeUI('time_block');

    this.taskStartInput.value = defaultStart;
    this.taskEndInput.value = defaultEnd;
    this.taskDeadlineInput.value = '';
    this.taskTargetValueInput.value = '3';
    this.taskCurrentValueInput.value = '0';
    this.taskUnitInput.value = '';

    if (this.modalSubtasksList) {
      this.modalSubtasksList.innerHTML = '';
      this.addSubtaskRowToModal();
    }

    this.taskCategoryInput.value = 'work';
    this.taskPriorityInput.value = 'medium';
    this.taskStatusInput.value = 'pending';
    this.taskRemindSwitch.checked = false;
    if (this.taskRemindTimeGroup) this.taskRemindTimeGroup.style.display = 'none';

    const completedOpt = this.taskStatusInput?.querySelector('option[value="completed"]');
    if (completedOpt) {
      completedOpt.disabled = false;
      completedOpt.innerText = 'Đã hoàn thành';
    }

    this.taskModal.show();
  }

  // Mở Modal chỉnh sửa công việc
  openEditModal(taskId) {
    const task = this.tasks.find((t) => t.id === taskId);
    if (!task) return;

    this.modalTitle.innerText = 'Chỉnh sửa công việc';
    this.taskIdInput.value = task.id;
    this.taskTitleInput.value = task.title;
    this.taskNoteInput.value = task.note || '';
    this.taskDateInput.value = task.date;

    // Set task type
    const taskType = task.type || 'time_block';
    const typeRadio = document.querySelector(`input[name="taskType"][value="${taskType}"]`);
    if (typeRadio) typeRadio.checked = true;
    this.updateModalTypeUI(taskType);

    this.taskStartInput.value = task.startTime || '';
    this.taskEndInput.value = task.endTime || '';
    this.taskDeadlineInput.value = task.deadline || '';
    this.taskTargetValueInput.value = task.target_value ?? 1;
    this.taskCurrentValueInput.value = task.current_value ?? 0;
    this.taskUnitInput.value = task.unit || '';

    // Load subtasks
    if (this.modalSubtasksList) {
      this.modalSubtasksList.innerHTML = '';
      if (Array.isArray(task.subtasks) && task.subtasks.length > 0) {
        task.subtasks.forEach((st) => {
          this.addSubtaskRowToModal(st.title, st.is_completed);
        });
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
    this.taskRemindTimeInput.value = (task.remindTime && task.remindTime !== '0') ? task.remindTime : '15';

    if (this.taskRemindTimeGroup) {
      this.taskRemindTimeGroup.style.display = task.remind ? 'block' : 'none';
    }

    this.taskModal.show();
  }

  // Lưu công việc (Thêm mới hoặc Cập nhật) qua REST API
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

    // Lấy loại task được chọn
    const selectedTypeInput = document.querySelector('input[name="taskType"]:checked');
    const type = selectedTypeInput ? selectedTypeInput.value : 'time_block';

    // Lấy danh sách subtasks nếu là project
    const subtasks = [];
    if (type === 'project' && this.modalSubtasksList) {
      this.modalSubtasksList.querySelectorAll('.input-group').forEach((row, index) => {
        const input = row.querySelector('.subtask-modal-input');
        const check = row.querySelector('.subtask-modal-check');
        const stTitle = input ? input.value.trim() : '';
        if (stTitle) {
          subtasks.push({
            title: stTitle,
            is_completed: check ? check.checked : false,
            order: index,
          });
        }
      });
    }

    const taskDate = this.taskDateInput.value || this.selectedDate;

    // Tính toán deadline ISO nếu có
    let deadlineIso = null;
    if (this.taskDeadlineInput.value) {
      deadlineIso = `${taskDate}T${this.taskDeadlineInput.value}:00`;
    }

    const taskPayload = {
      title,
      note: this.taskNoteInput.value.trim(),
      date: taskDate,
      type,
      start: (type === 'time_block' || type === 'milestone') ? this.taskStartInput.value : null,
      end: (type === 'time_block') ? this.taskEndInput.value : null,
      deadline: deadlineIso,
      target_value: type === 'goal' ? (parseInt(this.taskTargetValueInput.value, 10) || 1) : null,
      current_value: type === 'goal' ? (parseInt(this.taskCurrentValueInput.value, 10) || 0) : null,
      unit: type === 'goal' ? this.taskUnitInput.value.trim() : null,
      subtasks: type === 'project' ? subtasks : undefined,
      category: this.taskCategoryInput.value,
      priority: this.taskPriorityInput.value,
      status: this.taskStatusInput.value,
      remind: this.taskRemindSwitch.checked,
      remindTimeMinutes: parseInt(this.taskRemindTimeInput.value, 10) || 0,
    };

    try {
      let res;
      if (id) {
        // Cập nhật công việc hiện có (PUT)
        res = await fetch(`/api/tasks/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(taskPayload),
        });
      } else {
        // Tạo công việc mới (POST)
        res = await fetch('/api/tasks', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(taskPayload),
        });
      }

      const data = await res.json();
      if (data.success) {
        this.taskModal.hide();
        await this.fetchTasks();
      } else {
        alert(data.message || 'Lỗi khi lưu công việc');
      }
    } catch (err) {
      alert('Lỗi kết nối máy chủ');
    }
  }

  // Tăng hoặc giảm chỉ số tiến độ của Task Mục tiêu
  async stepTaskTarget(taskId, delta) {
    const task = this.tasks.find((t) => t.id === taskId);
    if (task && task.status === 'timeout') {
      alert('Mục tiêu đã hết thời gian (timeout), không thể thay đổi tiến độ hoặc chuyển thành hoàn thành.');
      return;
    }

    try {
      const res = await fetch(`/api/tasks/${taskId}/target`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ delta }),
      });
      const data = await res.json();
      if (data.success) {
        await this.fetchTasks();
      } else {
        alert(data.message || 'Lỗi khi cập nhật mục tiêu');
      }
    } catch (err) {
      alert('Lỗi kết nối');
    }
  }

  // Đổi trạng thái hoàn thành của một Subtask (Việc con)
  async toggleSubtaskItem(subtaskId) {
    try {
      const res = await fetch(`/api/tasks/subtasks/${subtaskId}/toggle`, {
        method: 'PATCH',
      });
      const data = await res.json();
      if (data.success) {
        await this.fetchTasks();
      } else {
        alert(data.message || 'Lỗi khi cập nhật công việc con');
      }
    } catch (err) {
      alert('Lỗi kết nối');
    }
  }

  // Đổi trạng thái hoàn thành (Checkbox) qua API
  async toggleTaskStatus(taskId) {
    const task = this.tasks.find((t) => t.id === taskId);
    if (task && task.status === 'timeout') {
      alert('Mục tiêu đã hết thời gian (timeout), không thể chuyển thành hoàn thành.');
      this.render();
      return;
    }

    try {
      const res = await fetch(`/api/tasks/${taskId}/toggle`, {
        method: 'PATCH',
      });
      const data = await res.json();
      if (data.success) {
        await this.fetchTasks();
      } else {
        alert(data.message || 'Lỗi khi cập nhật trạng thái');
      }
    } catch (err) {
      alert('Lỗi kết nối');
    }
  }

  // Xóa công việc với cơ chế Hoàn tác 5 giây (Undoable Soft Delete)
  deleteTask(taskId) {
    const task = this.tasks.find((t) => t.id === taskId);
    if (!task) return;

    // 1. Tìm phần tử trong DOM và ẩn ngay lập tức
    const rowEl = document.getElementById(`task-row-${taskId}`) || document.getElementById(`goal-card-${taskId}`);
    if (rowEl) {
      rowEl.style.display = 'none';
    }

    // Nếu đang có việc khác chờ xóa thì gửi yêu cầu xóa việc cũ ngay
    this.flushPendingDeletions();

    // 2. Hiển thị Toast Hoàn tác trong 5 giây
    const toastEl = document.getElementById('undoToast');
    const msgEl = document.getElementById('undoToastMessage');
    const countdownEl = document.getElementById('undoCountdown');
    const undoBtn = document.getElementById('btnUndoDelete');

    if (msgEl) msgEl.innerText = `Đã xóa "${task.title}"`;

    let secondsLeft = 5;
    if (countdownEl) countdownEl.innerText = secondsLeft;

    const countdownInterval = setInterval(() => {
      secondsLeft--;
      if (countdownEl) countdownEl.innerText = secondsLeft;
      if (secondsLeft <= 0) {
        clearInterval(countdownInterval);
      }
    }, 1000);

    const toastInstance = toastEl && window.bootstrap ? bootstrap.Toast.getOrCreateInstance(toastEl) : null;
    toastInstance?.show();

    // 3. Hoãn gọi DELETE API 5 giây
    const deleteTimer = setTimeout(async () => {
      this.pendingDeletions.delete(taskId);
      clearInterval(countdownInterval);
      toastInstance?.hide();

      try {
        const res = await fetch(`/api/tasks/${taskId}`, { method: 'DELETE' });
        const data = await res.json();
        if (data.success) {
          this.tasks = this.tasks.filter((t) => t.id !== taskId);
          this.render();
        }
      } catch (err) {
        console.error('Lỗi khi xóa công việc:', err);
      }
    }, 5000);

    // Lưu thông tin để hủy khi bấm Hoàn tác
    this.pendingDeletions.set(taskId, {
      timer: deleteTimer,
      countdownInterval,
      element: rowEl,
      task,
      toastInstance,
    });

    // 4. Bắt sự kiện bấm "Hoàn tác"
    if (undoBtn) {
      undoBtn.onclick = () => {
        const pending = this.pendingDeletions.get(taskId);
        if (pending) {
          clearTimeout(pending.timer);
          clearInterval(pending.countdownInterval);
          if (pending.element) pending.element.style.display = '';
          pending.toastInstance?.hide();
          this.pendingDeletions.delete(taskId);
        }
      };
    }
  }

  // Thực thi ngay lập tức các lệnh xóa đang chờ nếu người dùng rời trang
  flushPendingDeletions() {
    this.pendingDeletions.forEach((pending, taskId) => {
      clearTimeout(pending.timer);
      clearInterval(pending.countdownInterval);
      try {
        fetch(`/api/tasks/${taskId}`, { method: 'DELETE', keepalive: true }).catch(() => {});
      } catch (e) {}
      this.tasks = this.tasks.filter((t) => t.id !== taskId);
    });
    this.pendingDeletions.clear();
  }
}

// Khởi chạy App khi DOM sẵn sàng
let app;
document.addEventListener('DOMContentLoaded', () => {
  app = new DailyPlanApp();
  window.app = app;
});
