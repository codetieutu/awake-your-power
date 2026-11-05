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
  }

  bindEvents() {
    // Thay đổi ngày chọn
    if (this.dateInput) {
      this.dateInput.value = this.selectedDate;
      this.dateInput.addEventListener('change', (e) => {
        this.selectedDate = e.target.value;
        this.fetchTasks();
      });
    }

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

    // Mở bộ lọc trên Mobile khi nhấn / focus vào ô tìm kiếm
    this.searchBox?.addEventListener('focus', () => {
      this.openMobileFilters();
    });

    this.searchBox?.addEventListener('click', () => {
      this.openMobileFilters();
    });

    // Nút toggle mở / đóng bộ lọc trên Mobile
    this.btnFilterToggle?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleMobileFilters();
    });

    // Đóng bộ lọc trên Mobile khi chạm ra ngoài khu vực filter-card
    document.addEventListener('click', (e) => {
      if (this.filterCard && !this.filterCard.contains(e.target)) {
        this.closeMobileFilters();
      }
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

    // Segmented tab buttons (Tất cả / Chưa xong / Đã xong)
    document.querySelectorAll('.tab-pill-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        document.querySelectorAll('.tab-pill-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.filterStatusTab = btn.getAttribute('data-tab');
        this.renderTasks();
      });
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
    const hasFilter =
      (this.searchKeyword && this.searchKeyword.length > 0) ||
      this.filterType !== 'all' ||
      this.filterCategory !== 'all' ||
      this.filterPriority !== 'all' ||
      this.filterStatusTab !== 'all';

    if (this.btnFilterToggle) {
      if (hasFilter) {
        this.btnFilterToggle.classList.add('has-filter');
      } else {
        this.btnFilterToggle.classList.remove('has-filter');
      }
    }
  }

  shiftDay(offset) {
    const d = new Date(this.selectedDate);
    d.setDate(d.getDate() + offset);
    this.selectedDate = formatDateToISO(d);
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
      // Nếu xem lịch ngày thì truyền tham số date
      if (this.currentViewMode === 'today' || this.currentViewMode === 'dashboard') {
        url += `?date=${encodeURIComponent(this.selectedDate)}`;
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

    // 2. Cập nhật Thống kê
    this.renderStats();

    // 3. Render danh sách công việc
    this.renderTasks();

    // 4. Cập nhật số đếm trên sidebar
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

    if (filteredTasks.length === 0) {
      this.taskListContainer.innerHTML = '';
      if (this.emptyState) this.emptyState.style.display = 'block';
      return;
    }

    if (this.emptyState) this.emptyState.style.display = 'none';

    let html = '';

    filteredTasks.forEach((task) => {
      const isCompleted = task.status === 'completed';
      const isHappening = task.status === 'happening';

      // 1. Danh mục
      const categoryMap = {
        work: { label: 'Công việc', class: 'category-work', icon: 'bi-briefcase' },
        study: { label: 'Học tập', class: 'category-study', icon: 'bi-book' },
        personal: { label: 'Cá nhân', class: 'category-personal', icon: 'bi-person' },
        relax: { label: 'Nghỉ ngơi', class: 'category-relax', icon: 'bi-cup-hot' },
      };
      const cat = categoryMap[task.category] || categoryMap.work;

      // 2. Ưu tiên
      const priorityMap = {
        high: { label: 'Ưu tiên Cao', short: 'Cao', class: 'priority-high', icon: 'bi-flag-fill' },
        medium: { label: 'Ưu tiên Trung bình', short: 'TB', class: 'priority-medium', icon: 'bi-flag' },
        low: { label: 'Ưu tiên Thấp', short: 'Thấp', class: 'priority-low', icon: 'bi-flag' },
      };
      const prio = priorityMap[task.priority] || priorityMap.medium;

      // 3. Trạng thái
      const statusMap = {
        happening: { label: 'Đang diễn ra', short: 'Đang làm', class: 'status-happening', icon: 'bi-play-circle-fill' },
        pending: { label: 'Chờ thực hiện', short: 'Chờ', class: 'status-pending', icon: 'bi-hourglass-split' },
        completed: { label: 'Đã hoàn thành', short: 'Xong', class: 'status-completed', icon: 'bi-check-circle-fill' },
      };
      const st = statusMap[task.status] || statusMap.pending;

      // 4. Loại Task Badge
      const typeBadgeMap = {
        time_block: `<span class="badge-type badge-type-time_block" title="Khung giờ"><i class="bi bi-clock-history"></i> <span class="badge-text">Khung giờ</span></span>`,
        milestone: `<span class="badge-type badge-type-milestone" title="Mốc thời gian"><i class="bi bi-pin-map-fill"></i> <span class="badge-text">Mốc thời gian</span></span>`,
        goal: `<span class="badge-type badge-type-goal" title="Mục tiêu"><i class="bi bi-bullseye"></i> <span class="badge-text">Mục tiêu</span></span>`,
        project: `<span class="badge-type badge-type-project" title="Dự án lớn"><i class="bi bi-folder-check"></i> <span class="badge-text">Dự án lớn</span></span>`,
      };
      const typeBadge = typeBadgeMap[task.type] || typeBadgeMap.time_block;

      // 5. Cột thời gian bên trái
      let timeColHtml = '';
      if (task.type === 'milestone') {
        timeColHtml = `
          <div class="time-start text-warning"><i class="bi bi-pin-map me-1"></i>${task.startTime || '--:--'}</div>
          <div class="time-end">
            <span class="time-label-desktop">Mốc thời điểm</span>
            <span class="time-label-mobile" title="Mốc thời điểm"><i class="bi bi-pin-map-fill"></i></span>
          </div>
        `;
      } else if (task.type === 'goal') {
        timeColHtml = `
          <div class="time-start text-info">
            <i class="bi bi-bullseye me-1"></i><span class="time-label-desktop">Mục tiêu</span>
          </div>
          <div class="time-end">${task.deadline ? `<span class="time-label-desktop">Hạn: </span>${task.deadline}` : 'Trong ngày'}</div>
        `;
      } else if (task.type === 'project') {
        timeColHtml = `
          <div class="time-start text-purple" style="color: #7e22ce;">
            <i class="bi bi-folder me-1"></i><span class="time-label-desktop">Dự án</span>
          </div>
          <div class="time-end">${task.deadline ? `<span class="time-label-desktop">Hạn: </span>${task.deadline}` : 'Chia nhỏ'}</div>
        `;
      } else {
        timeColHtml = `
          <div class="time-start">${task.startTime || '--:--'}</div>
          <div class="time-end">${task.endTime ? `<span class="time-label-desktop">đến </span>${task.endTime}` : ''}</div>
        `;
      }

      // 6. Khu vực nội dung chuyên biệt theo từng loại Task
      let customContentHtml = '';

      // Dành cho Loại 3: Mục tiêu (Goal / Target)
      if (task.type === 'goal') {
        const cur = task.current_value || 0;
        const target = task.target_value || 1;
        const percent = Math.min(100, Math.round((cur / target) * 100));
        customContentHtml = `
          <div class="task-target-box">
            <div class="target-counter-row">
              <span class="target-counter-text">
                <i class="bi bi-check2-circle text-primary me-1"></i> Tiến độ: <b>${cur}</b> / ${target} ${task.unit || ''} (${percent}%)
              </span>
              <div class="target-btn-group">
                <button type="button" class="btn-target-step" onclick="app.stepTaskTarget(${task.id}, -1)" title="Giảm 1">-</button>
                <button type="button" class="btn-target-step" onclick="app.stepTaskTarget(${task.id}, 1)" title="Tăng 1">+</button>
              </div>
            </div>
            <div class="target-progress-track">
              <div class="target-progress-fill" style="width: ${percent}%;"></div>
            </div>
          </div>
        `;
      }

      // Dành cho Loại 4: Dự án lớn (Project Subtasks)
      if (task.type === 'project' && Array.isArray(task.subtasks) && task.subtasks.length > 0) {
        const completedCount = task.subtasks.filter((s) => s.is_completed).length;
        const totalCount = task.subtasks.length;
        const percent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

        const subtasksListHtml = task.subtasks
          .map((st) => `
            <div class="subtask-item ${st.is_completed ? 'completed' : ''}" onclick="app.toggleSubtaskItem(${st.id})">
              <input type="checkbox" class="subtask-checkbox" ${st.is_completed ? 'checked' : ''} onclick="event.stopPropagation(); app.toggleSubtaskItem(${st.id})">
              <span>${this.escapeHtml(st.title)}</span>
            </div>
          `)
          .join('');

        customContentHtml = `
          <div class="task-subtasks-wrapper">
            <div class="subtasks-header">
              <span><i class="bi bi-list-task me-1"></i> Việc con (${completedCount}/${totalCount})</span>
              <span>${percent}%</span>
            </div>
            <div class="subtasks-list">
              ${subtasksListHtml}
            </div>
            <div class="subtasks-progress-bar">
              <div class="subtasks-progress-fill" style="width: ${percent}%;"></div>
            </div>
          </div>
        `;
      }

      const rowClass = isCompleted ? 'completed' : isHappening ? 'happening' : '';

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
                  onchange="app.toggleTaskStatus(${task.id})"
                  title="${isCompleted ? 'Đánh dấu chưa hoàn thành' : 'Đánh dấu đã hoàn thành'}"
                />
              </div>

              <div class="task-info">
                <div class="task-title">${this.escapeHtml(task.title)}</div>
                ${task.note ? `<div class="task-desc">${this.escapeHtml(task.note)}</div>` : ''}

                ${customContentHtml}

                <div class="task-badges">
                  ${typeBadge}
                  <span class="badge-category ${cat.class}" title="${cat.label}">
                    <i class="bi ${cat.icon}"></i> <span class="badge-text">${cat.label}</span>
                  </span>
                  <span class="badge-priority ${prio.class}" title="${prio.label}">
                    <i class="bi ${prio.icon}"></i> <span class="badge-text">${prio.label}</span><span class="badge-text-mobile">${prio.short}</span>
                  </span>
                  <span class="badge-status ${st.class}" title="${st.label}">
                    <i class="bi ${st.icon}"></i> <span class="badge-text">${st.label}</span><span class="badge-text-mobile">${st.short}</span>
                  </span>
                  ${task.remind
          ? `
                    <span class="badge-remind" title="Nhắc nhở qua Telegram: trước ${task.remindTime || 15} phút">
                      <i class="bi bi-bell-fill text-warning"></i> <span class="badge-text">${task.remindTime || 15}p (Telegram)</span><span class="badge-text-mobile">${task.remindTime || 15}p</span>
                    </span>
                  `
          : (task.startTime || task.deadline)
            ? `
                    <span class="badge-remind opacity-75" title="Nhắc nhở qua Telegram: đúng giờ diễn ra">
                      <i class="bi bi-bell text-secondary"></i> <span class="badge-text">Đúng giờ</span><span class="badge-text-mobile">0p</span>
                    </span>
                  `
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

    this.taskListContainer.innerHTML = html;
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

  // Xóa công việc qua API
  async deleteTask(taskId) {
    const task = this.tasks.find((t) => t.id === taskId);
    if (!task) return;

    if (!confirm(`Bạn có chắc muốn xóa công việc "${task.title}"?`)) {
      return;
    }

    try {
      const res = await fetch(`/api/tasks/${taskId}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data.success) {
        await this.fetchTasks();
      } else {
        alert(data.message || 'Lỗi khi xóa công việc');
      }
    } catch (err) {
      alert('Lỗi kết nối máy chủ');
    }
  }
}

// Khởi chạy App khi DOM sẵn sàng
let app;
document.addEventListener('DOMContentLoaded', () => {
  app = new DailyPlanApp();
  window.app = app;
});
