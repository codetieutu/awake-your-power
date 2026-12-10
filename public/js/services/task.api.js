import { apiRequest } from '../core/api.js';

export const TaskApi = {
  getTasks({ from, to } = {}) {
    let url = '/api/tasks';
    if (from && to) {
      url += `?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
    }
    return apiRequest(url);
  },

  createTask(payload) {
    return apiRequest('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateTask(id, payload) {
    return apiRequest(`/api/tasks/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  deleteTask(id) {
    return apiRequest(`/api/tasks/${id}`, {
      method: 'DELETE',
    });
  },

  toggleTask(id) {
    return apiRequest(`/api/tasks/${id}/toggle`, {
      method: 'PATCH',
    });
  },

  toggleSubtask(subtaskId) {
    return apiRequest(`/api/tasks/subtasks/${subtaskId}/toggle`, {
      method: 'PATCH',
    });
  },

  reorderSubtasks(taskId, subtaskIds) {
    return apiRequest(`/api/tasks/${taskId}/subtasks/reorder`, {
      method: 'PATCH',
      body: JSON.stringify({ subtaskIds }),
    });
  },

  copyDay(payload) {
    return apiRequest('/api/tasks/copy-day', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  copyWeek(payload) {
    return apiRequest('/api/tasks/copy-week', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
