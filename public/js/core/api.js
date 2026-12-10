/**
 * Wrapper fetch chung cho các API JSON của ứng dụng
 */
export async function apiRequest(url, options = {}) {
  const config = {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
  };

  const res = await fetch(url, config);
  const data = await res.json().catch(() => ({}));

  if (!res.ok || data.success === false) {
    const err = new Error(data.message || `Yêu cầu thất bại (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data;
}
