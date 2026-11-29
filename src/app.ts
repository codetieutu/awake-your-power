import express, { Application, Request, Response } from "express";
import path from "path";
import { fileURLToPath } from "url";
import cookieParser from "cookie-parser";
import jwt from "jsonwebtoken";
import apiRoutes from "./routes/index.js";
import authRoutes from "./routes/auth.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import { errorHandler, notFoundHandler } from "./middlewares/errorHandler.js";
import { checkUserHasPermission } from "./middlewares/permission.middleware.js";
import { config } from "./config/index.js";
import prisma from "./config/prisma.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app: Application = express();

app.set('trust proxy', 1);

// Cấu hình View Engine EJS
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "../views"));

// Phục vụ tài nguyên tĩnh (Static Files: CSS, JS, hình ảnh)
app.use(express.static(path.join(__dirname, "../public")));

// Middlewares
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Định tuyến Authentication & Google Login
app.use("/", authRoutes);

// Trang chủ Dashboard (yêu cầu đăng nhập tài khoản hợp lệ)
app.get("/", async (req: Request, res: Response) => {
  const token = req.cookies?.auth_token;
  if (!token) {
    return res.redirect("/login");
  }

  try {
    const decoded = jwt.verify(token, config.jwtSecret) as any;
    if (decoded.status === "banned") {
      res.clearCookie("auth_token");
      return res.redirect("/login?error=" + encodeURIComponent("Tài khoản của bạn đã bị khóa (banned)"));
    }

    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      include: {
        permissions: {
          include: { permission: true },
        },
      },
    });

    if (!user || user.status === "banned") {
      res.clearCookie("auth_token");
      return res.redirect(
        "/login?error=" + encodeURIComponent("Tài khoản không tồn tại hoặc đã bị khóa (status: banned)")
      );
    }

    const hasAdminAccess = await checkUserHasPermission(user.id, "admin:access");

    const allowedEmails = await prisma.allowedEmail.findMany({
      orderBy: { createdAt: "desc" },
    });

    return res.render("index", {
      user,
      hasAdminAccess,
      allowedEmails,
    });
  } catch (err) {
    res.clearCookie("auth_token");
    return res.redirect("/login");
  }
});

// Trang Lịch tuần (Weekly Schedule)
app.get("/week", async (req: Request, res: Response) => {
  const token = req.cookies?.auth_token;
  if (!token) {
    return res.redirect("/login");
  }

  try {
    const decoded = jwt.verify(token, config.jwtSecret) as any;
    if (decoded.status === "banned") {
      res.clearCookie("auth_token");
      return res.redirect("/login?error=" + encodeURIComponent("Tài khoản của bạn đã bị khóa (banned)"));
    }

    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      include: {
        permissions: {
          include: { permission: true },
        },
      },
    });

    if (!user || user.status === "banned") {
      res.clearCookie("auth_token");
      return res.redirect(
        "/login?error=" + encodeURIComponent("Tài khoản không tồn tại hoặc đã bị khóa (status: banned)")
      );
    }

    const hasAdminAccess = await checkUserHasPermission(user.id, "admin:access");

    return res.render("week", {
      user,
      hasAdminAccess,
    });
  } catch (err) {
    res.clearCookie("auth_token");
    return res.redirect("/login");
  }
});

// Trang Hồ sơ cá nhân & Cài đặt (Profile riêng biệt)
app.get("/profile", async (req: Request, res: Response) => {
  const token = req.cookies?.auth_token;
  if (!token) {
    return res.redirect("/login");
  }

  try {
    const decoded = jwt.verify(token, config.jwtSecret) as any;
    if (decoded.status === "banned") {
      res.clearCookie("auth_token");
      return res.redirect("/login?error=" + encodeURIComponent("Tài khoản của bạn đã bị khóa (banned)"));
    }

    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      include: {
        permissions: {
          include: { permission: true },
        },
      },
    });

    if (!user || user.status === "banned") {
      res.clearCookie("auth_token");
      return res.redirect(
        "/login?error=" + encodeURIComponent("Tài khoản không tồn tại hoặc đã bị khóa (status: banned)")
      );
    }

    const hasAdminAccess = await checkUserHasPermission(user.id, "admin:access");

    return res.render("profile", {
      user,
      hasAdminAccess,
    });
  } catch (err) {
    res.clearCookie("auth_token");
    return res.redirect("/login");
  }
});

// Khu vực Quản trị Admin (Yêu cầu quyền admin:access)
app.use("/admin", adminRoutes);

// Gắn toàn bộ API vào tiền tố /api
app.use("/api", apiRoutes);

// Bắt lỗi 404 và global errorHandler
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
