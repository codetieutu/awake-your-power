// define data fom .env file
import dotenv from "dotenv";

dotenv.config();

export interface AppConfig {
  port: number;
  nodeEnv: string;
  jwtSecret: string;
  tokenExpired: string
  googleClientId: string;
  googleClientSecret: string;
  googleCallbackUrl: string;
  telegramBotToken: string;
  telegramChatId: string;
}

const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

export const config: AppConfig = {
  port,
  nodeEnv: process.env.NODE_ENV || "development",
  jwtSecret: process.env.JWT_SECRET || "anh-em-secret-key-2026",
  tokenExpired: process.env.TOKEN_EXPIRED || '7d',
  googleClientId: process.env.GOOGLE_CLIENT_ID || "",
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
  googleCallbackUrl:
    process.env.GOOGLE_CALLBACK_URL || `http://localhost:${port}/auth/google/callback`,
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN || "",
  telegramChatId: process.env.TELEGRAM_CHAT_ID || "",
};
