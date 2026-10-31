# Database Design (MySQL + Prisma ORM)

### 1. Bảng `users` (Quản lý người dùng)
- `id`: INT (Khóa chính, Auto Increment)
- `email`: VARCHAR(255) (Bắt buộc, Unique)
- `google_id`: VARCHAR(255) (Tùy chọn, Unique, phục vụ OAuth)
- `name`: VARCHAR(255) (Bắt buộc)
- `avatar_url`: VARCHAR(500) (Tùy chọn)
- `telegram_chat_id`: VARCHAR(255) (Tùy chọn, Chat ID nhận thông báo Telegram)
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
- `category`: ENUM ('work', 'study', 'personal', 'relax') - Mặc định: 'work'
- `priority`: ENUM ('low', 'medium', 'high') - Mặc định: 'medium'
- `status`: ENUM ('pending', 'happening', 'timeout', 'completed', 'deleted') - Mặc định: 'pending'
- `type`: ENUM ('time_block', 'milestone', 'goal', 'project') - Mặc định: 'time_block'
- `start`: DATETIME (Thời gian bắt đầu dự kiến - Dành cho loại 1 & 2)
- `end`: DATETIME (Thời gian kết thúc dự kiến - Dành cho loại 1)
- `deadline`: DATETIME (Hạn chót hoàn thành - Dành cho loại 3 & 4)
- `remind_time`: DATETIME (Thời điểm gửi nhắc nhở)
- `remind_sent`: BOOLEAN (Trạng thái đã gửi thông báo - Mặc định: false)
- `target_value`: INT (Chỉ số số lượng cần đạt - Dành cho loại 3)
- `current_value`: INT (Chỉ số số lượng đã đạt - Dành cho loại 3)
- `unit`: VARCHAR(50) (Đơn vị tính: cốc, trang, km... - Dành cho loại 3)
- `created_at`: DATETIME - Mặc định: NOW()
- `updated_at`: DATETIME - Tự động cập nhật khi sửa

### 4. Bảng `subtasks` (Công việc con thuộc Task cha / Project - Loại 4)
- `id`: INT (Khóa chính, Auto Increment)
- `task_id`: INT (Khóa ngoại tham chiếu `tasks.id`, ON DELETE CASCADE)
- `title`: VARCHAR(255) (Tên công việc con)
- `is_completed`: BOOLEAN (Trạng thái hoàn thành việc con - Mặc định: false)
- `order`: INT (Thứ tự sắp xếp - Mặc định: 0)
- `created_at`: DATETIME - Mặc định: NOW()
- `updated_at`: DATETIME - Tự động cập nhật khi sửa

---

### Quan hệ thực thể (ERD Diagram):
```mermaid
erDiagram
    users ||--o{ schedules : "có nhiều"
    schedules ||--o{ tasks : "chứa nhiều"
    tasks ||--o{ subtasks : "chứa nhiều"

    users {
        int id PK
        string email UK
        string google_id UK
        string name
        string avatar_url
        string telegram_chat_id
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
        enum category
        enum priority
        enum status
        enum type
        datetime start
        datetime end
        datetime deadline
        datetime remind_time
        boolean remind_sent
        int target_value
        int current_value
        string unit
        datetime created_at
        datetime updated_at
    }

    subtasks {
        int id PK
        int task_id FK
        string title
        boolean is_completed
        int order
        datetime created_at
        datetime updated_at
    }
```