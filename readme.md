# 📅 DailyPlan - Hệ Thống Quản Lý Lịch Trình & Công Việc Cá Nhân

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-v18+-green.svg" alt="Node.js">
  <img src="https://img.shields.io/badge/TypeScript-v5.8-blue.svg" alt="TypeScript">
  <img src="https://img.shields.io/badge/Express-v5.3-lightgrey.svg" alt="Express">
  <img src="https://img.shields.io/badge/Prisma-v7.10-indigo.svg" alt="Prisma">
  <img src="https://img.shields.io/badge/MySQL-8.0-orange.svg" alt="MySQL">
  <img src="https://img.shields.io/badge/Telegram_Bot-API-blueviolet.svg" alt="Telegram Bot">
</p>

**DailyPlan** là ứng dụng web quản lý thời gian, công việc cá nhân thông minh và trực quan. Hệ thống kết hợp giữa mô hình quản trị công việc đa dạng (khung giờ, mốc thời điểm, mục tiêu số lượng, dự án lớn chia nhỏ) với hệ thống **nhắc nhở tự động qua Telegram Bot** sử dụng cơ chế Dynamic In-Memory Timer hiệu năng cao.

---

## 🌟 Tính Năng Nổi Bật

### 1. Quản lý công việc linh hoạt theo 4 mô hình
- ⏱️ **Loại 1: Task theo khung thời gian (Time-based task)**:
  - Có giờ bắt đầu và kết thúc cụ thể (`start` $\rightarrow$ `end`).
  - Phù hợp cho lịch họp, ca làm việc, phiên làm việc cố định.
- 📍 **Loại 2: Task theo mốc thời điểm (Scheduled task / Milestone)**:
  - Điểm rơi thời gian duy nhất (`start`), không cần giờ kết thúc.
  - Phù hợp cho sự kiện diễn ra tức thời: *20:00 Đi ngủ*, *07:00 Uống thuốc*, *12:00 Ăn trưa*.
- 🎯 **Loại 3: Task theo mục tiêu & Hạn chót (Goal / Deadline-based task)**:
  - Quản lý công việc dựa trên số lượng mục tiêu (`target_value`, `current_value`, `unit`) hoặc hạn chót (`deadline`).
  - Phù hợp cho thói quen hàng ngày: *Uống 3 cốc nước/ngày*, *Đọc 30 trang sách*, *Đi bộ 5000 bước*.
- 📁 **Loại 4: Task tổng hợp / Dự án chia nhỏ (Parent task / Project)**:
  - Công việc lớn chia thành các công việc con (`Subtasks`).
  - Tự động tính toán phần trăm tiến độ hoàn thành dựa trên danh sách việc con.

### 2. Hệ thống Nhắc nhở qua Telegram Bot thông minh
- **Hẹn giờ động (Dynamic In-Memory Scheduler)**:
  - Không chạy vòng lặp polling liên tục làm tốn tài nguyên CPU/Database.
  - Tự động dò tìm công việc tiếp theo có mốc `remind_time` gần nhất và đặt hẹn giờ chính xác tới từng giây.
- **Cơ chế nhắc nhở thông minh**:
  - Hỗ trợ chọn nhắc trước $X$ phút (5, 10, 15, 30, 60 phút).
  - Tự động nhắc nhở đúng vào thời điểm bắt đầu nếu người dùng không bật tùy chọn nhắc trước.
- **Nội dung thông báo tùy biến**:
  - Tự động thích ứng theo từng loại task (hiển thị mốc giờ, tiến độ mục tiêu, hoặc thông tin việc con).

### 3. Giao diện người dùng hiện đại (UI/UX)
- Thiết kế hiện đại trên nền tảng Bootstrap 5, Bootstrap Icons và phông chữ Plus Jakarta Sans.
- Dòng thời gian Timeline theo ngày, bộ lọc tìm kiếm realtime theo tiêu đề, danh mục, mức độ ưu tiên và trạng thái.
- Bộ thống kê trực quan: Tổng số công việc, đã hoàn thành, chờ xử lý, tỷ lệ hoàn thành (%).
- Xóa mềm (Soft Delete) an toàn: Chuyển trạng thái sang `deleted`.

### 4. Trang Hồ sơ cá nhân độc lập (`/profile`)
- Tách biệt thành trang riêng thay vì modal popup.
- Chỉnh sửa họ tên hiển thị và cập nhật đường dẫn ảnh đại diện (`avatar_url`).
- Xem trước ảnh đại diện trực tiếp (Live Preview) kèm bộ sưu tập Avatar mẫu gợi ý (DiceBear).
- Tích hợp cấu hình và nút **Gửi tin nhắn thử nghiệm** tới Telegram Bot trực tiếp trên giao diện.

### 5. Xác thực & Bảo mật (Authentication & Authorization)
- Đăng nhập bảo mật qua tài khoản **Google OAuth 2.0**.
- Quản lý danh sách cấp phép truy cập (Allowed Emails Whitelist).
- Phân quyền người dùng (`admin` / `user`) và trạng thái tài khoản (`active` / `banned`).
- Quản lý phiên làm việc qua JWT và HTTP-only Cookie an toàn.

---

## 🛠️ Công Nghệ Sử Dụng

- **Ngôn ngữ**: TypeScript 5.8
- **Nền tảng**: Node.js (>= 18)
- **Framework backend**: Express 5.3 (hỗ trợ async handler gốc)
- **ORM & Database**: Prisma ORM 7.10 + MySQL 8.0
- **View Engine**: EJS (Embedded JavaScript templates)
- **Giao diện**: Bootstrap 5.3, Bootstrap Icons, CSS3 Variables
- **Tích hợp bên thứ ba**: Google OAuth 2.0 API, Telegram Bot HTTP API

---

## 📂 Cấu Trúc Thư Mục Dự Án

```
anh-em/
├── prisma/
│   ├── schema.prisma          # Định nghĩa cấu trúc Model và Enum database
│   └── migrations/            # Lịch sử các bản migration
├── public/                    # Tài nguyên tĩnh phía client
│   ├── css/
│   │   ├── dailyplan.css      # Giao diện chính hệ thống & sidebar
│   │   ├── profile.css        # Giao diện trang cá nhân & cài đặt
│   │   ├── login.css          # Giao diện trang đăng nhập
│   │   └── banned.css         # Giao diện thông báo tài khoản bị khóa
│   └── js/
│       ├── dailyplan.js       # Logic xử lý giao diện Dashboard & Timeline
│       ├── profile.js         # Logic trang hồ sơ & kiểm tra Telegram bot
│       └── login.js           # Xử lý đăng nhập Google
├── src/
│   ├── config/                # Cấu hình biến môi trường và kết nối Prisma
│   ├── controllers/           # Bộ điều khiển xử lý logic request/response
│   │   ├── auth.controller.ts
│   │   ├── schedule.controller.ts
│   │   ├── task.controller.ts
│   │   └── user.controller.ts
│   ├── middlewares/           # Middleware xác thực (requireAuth) và xử lý lỗi
│   ├── routes/                # Định tuyến API và Web views
│   ├── services/              # Tầng xử lý nghiệp vụ chính
│   │   ├── auth.service.ts
│   │   ├── schedule.service.ts
│   │   ├── task.service.ts
│   │   ├── telegram.service.ts
│   │   └── user.service.ts
│   ├── types/                 # Định nghĩa TypeScript interfaces & DTOs
│   ├── app.ts                 # Khởi tạo Express app & View engine
│   └── server.ts              # Khởi chạy server & kích hoạt Telegram Scheduler
├── views/                     # Giao diện EJS Templates
│   ├── index.ejs              # Dashboard chính quản lý lịch trình
│   ├── profile.ejs            # Trang hồ sơ cá nhân & cài đặt
│   ├── login.ejs              # Trang đăng nhập Google OAuth
│   └── banned.ejs             # Trang tài khoản bị tạm khóa
├── database.md                # Tài liệu thiết kế chi tiết cơ sở dữ liệu
├── CHANGELOG.md               # Lịch sử các phiên bản cập nhật
├── package.json
└── tsconfig.json
```

---

## 🚀 Hướng Dẫn Cài Đặt & Khởi Chạy

### 1. Yêu cầu hệ thống
- **Node.js**: Phiên bản 18 trở lên.
- **MySQL / MariaDB**: Đang chạy trên máy chủ (cổng mặc định 3306).
- **Trình quản lý gói**: `npm` hoặc `pnpm`.

### 2. Cài đặt các gói phụ thuộc
```bash
# Clone dự án về máy
git clone https://github.com/codetieutu/anh-em.git
cd anh-em

# Cài đặt dependencies
npm install
```

### 3. Cấu hình biến môi trường (`.env`)
Tạo file `.env` tại thư mục gốc (hoặc sao chép từ file `.env.example`):

```bash
cp .env.example .env
```

Điền đầy đủ các thông tin cấu hình:
```env
PORT=3000
NODE_ENV=development

# Chuỗi kết nối MySQL
DATABASE_URL="mysql://root:password@localhost:3306/anh_em"

# Khóa bí mật ký JWT Token
JWT_SECRET="your_jwt_secret_key_random_long_string"

# Cấu hình Google OAuth 2.0 (từ Google Cloud Console)
GOOGLE_CLIENT_ID="your_google_client_id.apps.googleusercontent.com"
GOOGLE_CLIENT_SECRET="your_google_client_secret"
GOOGLE_CALLBACK_URL="http://localhost:3000/auth/google/callback"

# Token Bot Telegram gửi thông báo
TELEGRAM_BOT_TOKEN="your_telegram_bot_token"
```

### 4. Khởi tạo Cơ sở dữ liệu (Prisma ORM)
```bash
# Đồng bộ Schema trực tiếp vào MySQL
npx prisma db push

# Sinh mã Prisma Client TypeScript
npx prisma generate
```

### 5. Khởi chạy ứng dụng
```bash
# Chế độ phát triển (Tự động tải lại khi sửa code)
npm run dev

# Mở trình duyệt và truy cập:
# http://localhost:3000
```

---

## 🤖 Hướng Dẫn Thiết Lập Nhắc Nhở Telegram

1. **Tạo Bot Telegram**:
   - Mở Telegram, tìm bot `@BotFather` và gõ lệnh `/newbot`.
   - Làm theo hướng dẫn để đặt tên và nhận mã `TELEGRAM_BOT_TOKEN`, sau đó dán vào file `.env`.
2. **Lấy Chat ID cá nhân**:
   - Tìm bot `@userinfobot` trên Telegram và nhấn **Start**.
   - Bot sẽ trả về chuỗi số **Id** của bạn (ví dụ: `123456789`).
3. **Cấu hình trên DailyPlan**:
   - Đăng nhập vào ứng dụng $\rightarrow$ Vào trang **Hồ sơ cá nhân** (`/profile`).
   - Nhập Chat ID vào mục **Cài đặt Nhắc nhở Telegram** và nhấn **Lưu**.
   - Bấm nút **Gửi tin nhắn thử nghiệm** để đảm bảo bot kết nối thành công!

---

## 📝 Scripts Tiện Ích

| Lệnh | Chức năng |
| :--- | :--- |
| `npm run dev` | Khởi chạy máy chủ phát triển cùng `tsx watch` |
| `npm run build` | Biên dịch TypeScript sang JavaScript (`dist/`) |
| `npm start` | Chạy ứng dụng từ mã nguồn đã biên dịch |
| `npm run db:push` | Đẩy schema Prisma trực tiếp lên database |
| `npm run db:generate` | Sinh lại mã nguồn Prisma Client |
| `npm run db:studio` | Mở giao diện trực quan Prisma Studio để xem dữ liệu |

---

## 👨‍💻 Tác Giả & Bản Quyền

- **Tác giả**: Code Tiểu Tử ([@codetieutu](https://github.com/codetieutu))
- **Dự án**: DailyPlan (anh-em)
- **Giấy phép**: [ISC License](LICENSE)

