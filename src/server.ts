import app from "./app.js";
import { config } from "./config/index.js";
import { startDailyDigest } from "./daily_cron.js";
import { initTelegramReminderPolling } from "./services/telegram.service.js";

const PORT = config.port;

app.listen(PORT, async () => {
  console.log(`Server AYP running on port ${PORT}...`);
  // Khởi động trình quét nhắc nhở định kỳ (Polling Worker) cho Telegram
  initTelegramReminderPolling();
  startDailyDigest()
});
