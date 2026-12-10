import { apiRequest } from '../core/api.js';

export const ScheduleApi = {
  getByDate(dateStr) {
    return apiRequest(`/api/schedules?date=${encodeURIComponent(dateStr)}`);
  },

  saveDiary(dateStr, diary) {
    return apiRequest('/api/schedules/diary', {
      method: 'PUT',
      body: JSON.stringify({ date: dateStr, diary }),
    });
  },
};
