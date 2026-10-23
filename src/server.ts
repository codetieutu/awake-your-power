import app from "./app.js";
import { config } from "./config/index.js";
import { initTelegramReminderScheduler } from "./services/telegram.service.js";

const PORT = config.port;

app.listen(PORT, async () => {
  console.log(`Server AYP running ...`);
  // Khởi động trình hẹn giờ động (Dynamic In-Memory Timer) cho Telegram
  await initTelegramReminderScheduler();
});
