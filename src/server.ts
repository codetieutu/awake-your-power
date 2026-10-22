import app from "./app.js";
import { config } from "./config/index.js";
import { initTelegramReminderJob } from "./services/telegram.service.js";

const PORT = config.port;

app.listen(PORT, () => {
  console.log(`Server TypeScript đang chạy tại: http://localhost:${PORT}`);
  // Khởi động trình quét thông báo nhắc nhở qua Telegram
  initTelegramReminderJob();
});
