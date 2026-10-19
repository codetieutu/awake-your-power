import express, { Application, Request, Response } from "express";
import apiRoutes from "./routes/index.js";
import { errorHandler, notFoundHandler } from "./middlewares/errorHandler.js";

const app: Application = express();

// Middlewares
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Trang chủ kiểm tra hoạt động server
app.get("/", (_req: Request, res: Response) => {
  res.send(`
    <!DOCTYPE html>
    <html lang="vi">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Anh Em Server (TypeScript)</title>
      <style>
        body { font-family: sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; margin: 0; background: #0f172a; color: #f8fafc; }
        .card { background: #1e293b; padding: 2.5rem; border-radius: 16px; box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.3); text-align: center; max-width: 480px; border: 1px solid #334155; }
        .badge { background: #3178c6; color: white; padding: 4px 10px; border-radius: 9999px; font-size: 13px; font-weight: 600; display: inline-block; margin-bottom: 12px; }
        h1 { margin-top: 0; font-size: 26px; }
        button { background: #3b82f6; color: white; border: none; padding: 12px 24px; border-radius: 8px; cursor: pointer; font-size: 15px; font-weight: 500; transition: background 0.2s; }
        button:hover { background: #2563eb; }
      </style>
    </head>
    <body>
      <div class="card">
        <span class="badge">TypeScript 5</span>
        <h1>🚀 Anh Em API Server</h1>
        <p>Hệ thống Express 5 + TypeScript đang hoạt động trơn tru!</p>
        <button onclick="fetch('/api/hello')
            .then(res => res.json())
            .then(data => alert(data.message))
            .catch(err => alert('Lỗi kết nối: ' + err))">
            Gửi yêu cầu thử nghiệm đến API
        </button>
      </div>
    </body>
    </html>
  `);
});

app.get("/hello", (_req: Request, res: Response) => {
  res.send(`
    <h1>My Web Server</h1>
    <p>Xin chào Nguyễn Đức Hà Nha!</p>
  `);
});

// Gắn toàn bộ API vào tiền tố /api
app.use("/api", apiRoutes);

// Bắt lỗi 404 và global errorHandler
app.use(notFoundHandler);
app.use(errorHandler);

export default app;

