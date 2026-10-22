/**
 * Xử lý thêm email vào danh sách cấp phép (Whitelist)
 * @param {Event} e
 */
async function handleAddEmail(e) {
  e.preventDefault();
  const input = document.getElementById('emailInput');
  const email = input.value.trim();
  if (!email) return;

  try {
    const res = await fetch('/api/auth/allowed-emails', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    const data = await res.json();
    if (data.success) {
      input.value = '';
      window.location.reload();
    } else {
      alert(data.message || 'Lỗi khi thêm email');
    }
  } catch (_err) {
    alert('Lỗi kết nối máy chủ');
  }
}

/**
 * Xử lý xóa email khỏi danh sách cấp phép (Whitelist)
 * @param {string} email
 */
async function handleDeleteEmail(email) {
  if (!confirm('Bạn có chắc muốn xóa email ' + email + ' khỏi danh sách cấp phép?')) {
    return;
  }

  try {
    const res = await fetch('/api/auth/allowed-emails/' + encodeURIComponent(email), {
      method: 'DELETE',
    });
    const data = await res.json();
    if (data.success) {
      window.location.reload();
    } else {
      alert(data.message || 'Lỗi khi xóa email');
    }
  } catch (_err) {
    alert('Lỗi kết nối máy chủ');
  }
}

