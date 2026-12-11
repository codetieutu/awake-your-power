V2.2.4: 15h30 11/12/2026
  - Cấu trúc lại phần code backend: chia tách file nhỏ ra để dễ chỉnh sửa

V2.2.3: 23h30 07/12/2026
  - Vào 6h sáng mỗi ngày hệ thống sẽ thông báo các công việc qua telegram
  
V2.2.2: 21h20 29/11/2026
  - Chỉnh sửa hiển thị:
    + Các task chỉ hiển thị ở ngày có deadline -> trải đều từ ngày tạo tới ngày deadline

V2.2.1: 17h30 29/11/2026
  - Chỉnh sửa task loại mục tiêu (goal)
    + Xóa bỏ target
    + Deadline có thể sang ngày khác
    + Thêm phần cập nhật tiến độ chi tiết
V2.2.0:
  - Cập nhật giao diện web tối ưu cho việc hiểu thị công việc cần làm
  - Giảm bớt các chi tiết thừa
  - Tách phần mục tiêu - dự án ra riêng
  - Task goal tự đánh giá giá timeout khi hết giờ + hiệu ứng timeout trên UI

V2.1.3: 06-11-2026 17h30
  - Task type milestone tự đánh dấu hoàn thành khi đến giờ
  - task time_block có 2 lần nhắc nhở vào lúc bắt đầu và kết thúc và đánh dấu hoàn thành
  - Thay đổi format tin nhắc nhắc nhở tập trung vào sự gọn gàng để tiếp nhận nhanh thông tín

V2.1.2: 05-11-2025 22h30 UTC+7
  - Thay đổi cấu trúc code, thực hiện polling để quét mỗi 30s thay vì lấy task gần nhất rồi đặt settimeout
  - Tách ra 1 bảng reminder để lưu các nhắc nhở thay vì lưu trong t

V2.1.1: 05-11-2026 11h10 UTCs+7
  - Chỉnh sửa hiển thị của tiến trình hoàn thành công việc gọn hơn trên điện thoại
  - Hiển thị các thuộc tính của task bằng các icon trên điện thoại
  - Ẩn các filter khi không tìm kiếm trên điện thoại

V2.1.0:
  - Thêm bảng permission ghi lại các quyền truy cập
  - Thêm trang admin với các chức năng:
    + Xem danh sách người dùng (name, email, role, status, permisson, creatAt)
    + Thay đổi vai trò, cấp quyền cho người dùng, khóa/mở khóa 
    + Thêm mail được phép truy cập
    + Xem danh mục quyền hệ thống
    

V2.0.0:
  - Chỉnh sửa chia Task thành 4 loại
    + Khung thời gian: các hoạt động diễn ra trong khung thời gian nào đó. VD: đi học 9h - 12h
    + Mốc thời gian: các hoạt động xảy ra khi tới giờ. VD: dậy lúc 6h
    + Mục tiêu: các hoạt động phải hoàn thành trước deadline. VD: rửa xe trước 6h tối
    + Dự án: các hoạt động lớn cần chia nhỏ ra. VD Làm web trong đó có 2 task con làm FE và làm BE
    

V1.3.1:
 - Sửa đổi cơ chế nhắc nhở:
    + Nếu không bật nhắc nhở trước thì vẫn tự động nhắc nhở khi đến giờ bắt đầu
 

V1.3.0:
 - Tách hoàn toàn hồ sơ cá nhân thành trang riêng biệt (/profile) thay vì modal trong index
 - Xây dựng trang giao diện Profile độc lập, đồng bộ với phong cách thiết kế DailyPlan
 - Bổ sung các chức năng chỉnh sửa thông tin cá nhân:
    + Chỉnh sửa họ và tên hiển thị (name)
    + Cập nhật đường dẫn ảnh đại diện (avatar_url) kèm tính năng Live Preview (xem trước trực tiếp) và bộ sưu tập avatar mẫu gợi ý
    + Tùy chọn khôi phục ảnh gốc hoặc xóa link ảnh để sử dụng avatar chữ cái mặc định
 - Cải tiến cài đặt Telegram Chat ID:
    + Lưu và cập nhật Telegram Chat ID
    + Thêm tính năng gửi tin nhắn thử nghiệm (Test Notification) qua Telegram Bot trực tiếp trên giao diện
 - Điều hướng người dùng mượt mà:
    + Thêm mục "Hồ sơ cá nhân" vào Sidebar điều hướng
    + Widget thông tin tài khoản ở chân Sidebar chuyển hướng trực tiếp đến trang Profile
    + Loại bỏ modal profile cũ trong trang index.ejs

V1.2.1:
 - Chỉnh sửa chức năng xóa task:
    + Thay vì xóa bản ghi thì thay đổi status thành "deleted" và khi truy vấn thì loại bỏ bản ghi có status = deleted

V1.2.0:
 - Thêm trang profile
    + Mới chỉ modal chưa phải trang riêng
    + Chưa chỉnh sửa được thông tin cá nhân, chỉ sửa được telegram chat id
 - Đưa phần telegram chat id vào trong profile
 - Xóa chức năng thêm mail cho phép truy cập ở mọi người dùng
