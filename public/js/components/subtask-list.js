import { escapeHtml } from '../core/dom.utils.js';

/**
 * Render HTML danh sách subtasks trên thẻ Goal / Project
 */
export function renderSubtaskListHtml(subtasks) {
  return subtasks
    .map(
      (st) => `
      <div class="subtask-item ${st.is_completed ? 'completed' : ''}" data-subtask-id="${st.id}" onclick="app.toggleSubtaskItem(${st.id})">
        <span class="subtask-drag-handle" title="Kéo để sắp xếp" onclick="event.stopPropagation()">
          <i class="bi bi-grip-vertical"></i>
        </span>
        <input type="checkbox" class="subtask-checkbox" ${st.is_completed ? 'checked' : ''} onclick="event.stopPropagation(); app.toggleSubtaskItem(${st.id})">
        <span>${escapeHtml(st.title)}</span>
      </div>
    `
    )
    .join('');
}

/**
 * Khởi tạo SortableJS cho các danh sách subtask trong container
 */
export function initSubtasksSortable(container, onReorder) {
  if (typeof Sortable === 'undefined' || !container) return;

  const lists = container.querySelectorAll('.subtasks-list[data-task-id]');
  lists.forEach((listEl) => {
    const taskId = parseInt(listEl.dataset.taskId, 10);
    if (!taskId) return;

    new Sortable(listEl, {
      animation: 150,
      handle: '.subtask-drag-handle',
      ghostClass: 'subtask-ghost',
      chosenClass: 'subtask-chosen',
      dragClass: 'subtask-drag',
      onEnd: async () => {
        const orderedIds = Array.from(listEl.querySelectorAll('.subtask-item[data-subtask-id]'))
          .map((el) => parseInt(el.dataset.subtaskId, 10))
          .filter((id) => !isNaN(id));

        if (orderedIds.length > 0 && typeof onReorder === 'function') {
          await onReorder(taskId, orderedIds);
        }
      },
    });
  });
}
