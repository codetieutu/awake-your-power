/**
 * Xử lý phản hồi từ Google One Tap / Sign In With Google Credential
 * @param {{ credential: string }} response 
 */
function handleCredentialResponse(response) {
  fetch('/auth/google/credential', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ credential: response.credential })
  })
    .then((res) => res.json())
    .then((data) => {
      if (data.success) {
        window.location.href = data.redirectUrl || '/';
      } else {
        window.location.href =
          '/login?error=' + encodeURIComponent(data.message || 'Đăng nhập thất bại');
      }
    })
    .catch((_err) => {
      window.location.href = '/login?error=' + encodeURIComponent('Lỗi kết nối máy chủ');
    });
}

