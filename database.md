# Database Design (MySQL + Prisma ORM)

### 1. Bảng `users` (Quản lý người dùng)
- `id`: INT (Khóa chính, Auto Increment)
- `email`: VARCHAR(255) (Bắt buộc, Unique)
- `google_id`: VARCHAR(255) (Tùy chọn, Unique, phục vụ OAuth)
- `name`: VARCHAR(255) (Bắt buộc)
- `avatar_url`: VARCHAR(500) (Tùy chọn)
- `role`: ENUM ('admin', 'user') - Mặc định: 'user'
- `status`: ENUM ('active', 'inactive', 'banned') - Mặc định: 'active'
- `created_at`: DATETIME - Mặc định: NOW()
- `updated_at`: DATETIME - Tự động cập nhật khi sửa

### 2. Bảng `schedules` (Lịch trình theo mốc thời gian)
- `id`: INT (Khóa chính, Auto Increment)
- `user_id`: INT (Khóa ngoại tham chiếu `users.id`, ON DELETE CASCADE)
- `datetime`: DATETIME (Thời điểm lịch trình)
- `diary`: TEXT (Nhật ký / ghi chú chi tiết)
- `created_at`: DATETIME - Mặc định: NOW()
- `updated_at`: DATETIME - Tự động cập nhật khi sửa

### 3. Bảng `tasks` (Công việc cụ thể gắn với lịch trình)
- `id`: INT (Khóa chính, Auto Increment)
- `schedule_id`: INT (Khóa ngoại tham chiếu `schedules.id`, ON DELETE CASCADE)
- `title`: VARCHAR(255) (Tiêu đề công việc)
- `note`: TEXT (Ghi chú công việc)
- `status`: ENUM ('pending', 'happening', 'timeout', 'completed') - Mặc định: 'pending'
- `start`: DATETIME (Thời gian bắt đầu dự kiến)
- `end`: DATETIME (Thời gian kết thúc dự kiến)
- `remind_time`: DATETIME (Thời điểm gửi nhắc nhở)
- `created_at`: DATETIME - Mặc định: NOW()
- `updated_at`: DATETIME - Tự động cập nhật khi sửa

---

### Quan hệ thực thể (ERD Diagram):
```mermaid
erDiagram
    users ||--o{ schedules : "có nhiều"
    schedules ||--o{ tasks : "chứa nhiều"

    users {
        int id PK
        string email UK
        string google_id UK
        string name
        string avatar_url
        enum role
        enum status
        datetime created_at
        datetime updated_at
    }

    schedules {
        int id PK
        int user_id FK
        datetime datetime
        text diary
        datetime created_at
        datetime updated_at
    }

    tasks {
        int id PK
        int schedule_id FK
        string title
        text note
        enum status
        datetime start
        datetime end
        datetime remind_time
        datetime created_at
        datetime updated_at
    }
```