import { escapeHtml } from '../core/dom.utils.js';
import { TaskApi } from '../services/task.api.js';

/**
 * Component quản lý Modal Thêm / Sửa Công việc (dùng chung cho DailyPlan & WeekPlan)
 */
export class TaskModalController {
  constructor({ getDefaultDate, getTasks, onSaved }) {
    this.getDefaultDate = getDefaultDate;
    this.getTasks = getTasks;
    this.onSaved = onSaved;

    this.initElements();
    this.initFlatpickr();
    this.bindEvents();
  }

  initElements() {
    this.modalEl = document.getElementById('taskModal');
    this.modal = this.modalEl ? new bootstrap.Modal(this.modalEl) : null;
    this.form = document.getElementById('taskForm');
    this.modalTitle = document.getElementById('taskModalTitle');
    this.taskIdInput = document.getElementById('taskId');
    this.taskTitleInput = document.getElementById('taskTitle');
    this.taskNoteInput = document.getElementById('taskNote');
    this.taskDateInput = document.getElementById('taskDate');

    this.taskTypeInputs = document.querySelectorAll('input[name="taskType"]');
    this.taskStartGroup = document.getElementById('taskStartGroup');
    this.taskStartLabel = document.getElementById('taskStartLabel');
    this.taskStartInput = document.getElementById('taskStart');
    this.taskEndGroup = document.getElementById('taskEndGroup');
    this.taskEndInput = document.getElementById('taskEnd');
    this.taskDeadlineGroup = document.getElementById('taskDeadlineGroup');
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
  }

  initFlatpickr() {
    if (typeof flatpickr === 'undefined' || !this.taskDeadlineInput) return;
    this.deadlinePicker = flatpickr(this.taskDeadlineInput, {
      enableTime: true,
      time_24hr: true,
      locale: 'vn',
      altInput: true,
      altFormat: 'd/m/Y H:i',
      dateFormat: 'Y-m-d\\TH:i',
      altInputClass: 'form-control',
      allowInput: true,
      minuteIncrement: 1,
      static: true,
    });
  }

  bindEvents() {
    this.taskRemindSwitch?.addEventListener('change', (e) => {
      if (this.taskRemindTimeGroup) {
        this.taskRemindTimeGroup.style.display = e.target.checked ? 'block' : 'none';
      }
    });

    this.taskTypeInputs?.forEach((input) => {
      input.addEventListener('change', (e) => {
        this.updateTypeUI(e.target.value);
      });
    });

    this.btnAddSubtaskRow?.addEventListener('click', () => {
      this.addSubtaskRow();
    });

    if (typeof Sortable !== 'undefined' && this.modalSubtasksList) {
      new Sortable(this.modalSubtasksList, {
        animation: 150,
        handle: '.modal-subtask-handle',
        ghostClass: 'subtask-ghost',
      });
    }

    this.form?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.saveFromForm();
    });
  }

  updateTypeUI(type) {
    if (type === 'time_block') {
      if (this.taskStartGroup) this.taskStartGroup.style.display = 'block';
      if (this.taskStartLabel) this.taskStartLabel.innerText = 'Giờ bắt đầu';
      if (this.taskEndGroup) this.taskEndGroup.style.display = 'block';
      if (this.taskDeadlineGroup) this.taskDeadlineGroup.style.display = 'none';
      if (this.subtasksFieldsGroup) this.subtasksFieldsGroup.style.display = 'none';
    } else if (type === 'milestone') {
      if (this.taskStartGroup) this.taskStartGroup.style.display = 'block';
      if (this.taskStartLabel) this.taskStartLabel.innerText = 'Thời điểm (Giờ)';
      if (this.taskEndGroup) this.taskEndGroup.style.display = 'none';
      if (this.taskDeadlineGroup) this.taskDeadlineGroup.style.display = 'none';
      if (this.subtasksFieldsGroup) this.subtasksFieldsGroup.style.display = 'none';
    } else if (type === 'goal' || type === 'project') {
      if (this.taskStartGroup) this.taskStartGroup.style.display = 'none';
      if (this.taskEndGroup) this.taskEndGroup.style.display = 'none';
      if (this.taskDeadlineGroup) this.taskDeadlineGroup.style.display = 'block';
      if (this.subtasksFieldsGroup) this.subtasksFieldsGroup.style.display = 'block';
    }
  }

  addSubtaskRow(title = '', isCompleted = false) {
    if (!this.modalSubtasksList) return;
    const rowId = 'st_row_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
    const div = document.createElement('div');
    div.className = 'input-group input-group-sm';
    div.id = rowId;
    div.innerHTML = `
      <span class="input-group-text bg-white modal-subtask-handle" title="Kéo để sắp xếp">
        <i class="bi bi-grip-vertical text-muted"></i>
      </span>
      <span class="input-group-text bg-white">
        <input class="form-check-input mt-0 subtask-modal-check" type="checkbox" ${isCompleted ? 'checked' : ''}>
      </span>
      <input type="text" class="form-control subtask-modal-input" placeholder="Tên việc con..." value="${escapeHtml(title)}">
      <button class="btn btn-outline-danger" type="button" onclick="document.getElementById('${rowId}').remove()">
        <i class="bi bi-trash"></i>
      </button>
    `;
    this.modalSubtasksList.appendChild(div);
  }

  openAdd({ date, start = '09:00', end = '10:00' } = {}) {
    if (!this.modal) return;
    this.modalTitle.innerText = 'Thêm công việc mới';
    this.form.reset();
    this.taskIdInput.value = '';
    this.taskDateInput.value = date || this.getDefaultDate();

    const defaultTypeRadio = document.getElementById('typeTimeBlock');
    if (defaultTypeRadio) defaultTypeRadio.checked = true;
    this.updateTypeUI('time_block');

    this.taskStartInput.value = start;
    this.taskEndInput.value = end;
    if (this.deadlinePicker) {
      this.deadlinePicker.clear();
    } else if (this.taskDeadlineInput) {
      this.taskDeadlineInput.value = '';
    }

    if (this.modalSubtasksList) {
      this.modalSubtasksList.innerHTML = '';
      this.addSubtaskRow();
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

    this.modal.show();
  }

  openEdit(taskId) {
    const tasks = this.getTasks();
    const task = tasks.find((t) => t.id === taskId);
    if (!task || !this.modal) return;

    this.modalTitle.innerText = 'Chỉnh sửa công việc';
    this.taskIdInput.value = task.id;
    this.taskTitleInput.value = task.title;
    this.taskNoteInput.value = task.note || '';
    this.taskDateInput.value = task.date;

    const taskType = task.type || 'time_block';
    const typeRadio = document.querySelector(`input[name="taskType"][value="${taskType}"]`);
    if (typeRadio) typeRadio.checked = true;
    this.updateTypeUI(taskType);

    this.taskStartInput.value = task.startTime || '';
    this.taskEndInput.value = task.endTime || '';
    if (this.deadlinePicker) {
      this.deadlinePicker.setDate(task.deadlineInputVal || '', false);
    } else if (this.taskDeadlineInput) {
      this.taskDeadlineInput.value = task.deadlineInputVal || '';
    }

    if (this.modalSubtasksList) {
      this.modalSubtasksList.innerHTML = '';
      if (Array.isArray(task.subtasks) && task.subtasks.length > 0) {
        task.subtasks.forEach((st) => {
          this.addSubtaskRow(st.title, st.is_completed || st.status === 'done');
        });
      } else {
        this.addSubtaskRow();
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
    this.taskRemindTimeInput.value =
      task.remindTime && task.remindTime !== '0'
        ? task.remindTime
        : String(task.remindTimeMinutes || 15);

    if (this.taskRemindTimeGroup) {
      this.taskRemindTimeGroup.style.display = task.remind ? 'block' : 'none';
    }

    this.modal.show();
  }

  async saveFromForm() {
    const id = this.taskIdInput.value ? parseInt(this.taskIdInput.value, 10) : null;
    const title = this.taskTitleInput.value.trim();
    if (!title) return;

    if (id) {
      const existing = this.getTasks().find((t) => t.id === id);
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

    const taskDate = this.taskDateInput.value || this.getDefaultDate();
    let deadlineIso = null;
    if (this.taskDeadlineInput?.value) {
      deadlineIso = `${this.taskDeadlineInput.value}:00`;
    }

    const payload = {
      title,
      note: this.taskNoteInput.value.trim(),
      date: taskDate,
      type,
      start: type === 'time_block' || type === 'milestone' ? this.taskStartInput.value : null,
      end: type === 'time_block' ? this.taskEndInput.value : null,
      deadline: deadlineIso,
      target_value: null,
      current_value: null,
      unit: null,
      subtasks: type === 'goal' || type === 'project' ? subtasks : undefined,
      category: this.taskCategoryInput.value,
      priority: this.taskPriorityInput.value,
      status: this.taskStatusInput.value,
      remind: this.taskRemindSwitch.checked,
      remindTimeMinutes: parseInt(this.taskRemindTimeInput.value, 10) || 0,
    };

    try {
      if (id) {
        await TaskApi.updateTask(id, payload);
      } else {
        await TaskApi.createTask(payload);
      }
      this.modal.hide();
      if (typeof this.onSaved === 'function') {
        await this.onSaved(taskDate);
      }
    } catch (err) {
      alert(err.message || 'Có lỗi xảy ra khi lưu công việc');
    }
  }
}
