import prisma from "../src/config/prisma.js";

interface PermissionSeed {
  code: string;
  resource: string;
  action: string;
  description: string;
}

const permissions: PermissionSeed[] = [
  // --- Task permissions ---
  {
    code: "task:create",
    resource: "task",
    action: "create",
    description: "Tạo công việc mới",
  },
  {
    code: "task:read",
    resource: "task",
    action: "read",
    description: "Xem danh sách và chi tiết công việc",
  },
  {
    code: "task:update",
    resource: "task",
    action: "update",
    description: "Chỉnh sửa công việc",
  },
  {
    code: "task:delete",
    resource: "task",
    action: "delete",
    description: "Xóa công việc",
  },

  // --- Subtask permissions ---
  {
    code: "subtask:create",
    resource: "subtask",
    action: "create",
    description: "Tạo công việc phụ (subtask)",
  },
  {
    code: "subtask:read",
    resource: "subtask",
    action: "read",
    description: "Xem công việc phụ",
  },
  {
    code: "subtask:update",
    resource: "subtask",
    action: "update",
    description: "Cập nhật tiến độ công việc phụ",
  },
  {
    code: "subtask:delete",
    resource: "subtask",
    action: "delete",
    description: "Xóa công việc phụ",
  },

  // --- Schedule permissions ---
  {
    code: "schedule:create",
    resource: "schedule",
    action: "create",
    description: "Tạo lịch trình mới",
  },
  {
    code: "schedule:read",
    resource: "schedule",
    action: "read",
    description: "Xem danh sách và chi tiết lịch trình",
  },
  {
    code: "schedule:update",
    resource: "schedule",
    action: "update",
    description: "Chỉnh sửa lịch trình / nhật ký",
  },
  {
    code: "schedule:delete",
    resource: "schedule",
    action: "delete",
    description: "Xóa lịch trình",
  },

  // --- User & RBAC permissions ---
  {
    code: "user:read",
    resource: "user",
    action: "read",
    description: "Xem danh sách và thông tin người dùng",
  },
  {
    code: "user:update",
    resource: "user",
    action: "update",
    description: "Cập nhật thông tin người dùng",
  },
  {
    code: "user:ban",
    resource: "user",
    action: "ban",
    description: "Khóa hoặc mở khóa tài khoản người dùng",
  },
  {
    code: "user:manage_permissions",
    resource: "user",
    action: "manage_permissions",
    description: "Phân quyền và thu hồi quyền của người dùng",
  },

  // --- Allowed Email permissions ---
  {
    code: "allowed_email:manage",
    resource: "allowed_email",
    action: "manage",
    description: "Quản lý danh sách email được phép đăng nhập",
  },

  // --- Admin permissions ---
  {
    code: "admin:access",
    resource: "admin",
    action: "access",
    description: "Truy cập trang điều khiển quản trị (Admin Dashboard)",
  },
];

async function main() {
  console.log("🌱 Bắt đầu seed permissions...");

  // 1. Seed danh sách permissions (sử dụng upsert để tránh trùng lặp)
  for (const item of permissions) {
    const perm = await prisma.permission.upsert({
      where: { code: item.code },
      update: {
        resource: item.resource,
        action: item.action,
        description: item.description,
      },
      create: item,
    });
    console.log(`  ✓ Permission: [${perm.code}] - ${perm.description}`);
  }

  // 2. Tự động gán tất cả permissions cho các tài khoản role 'admin' (nếu có)
  const adminUsers = await prisma.user.findMany({
    where: { role: "admin" },
  });

  if (adminUsers.length > 0) {
    console.log(`\n👑 Đang đồng bộ toàn bộ permissions cho ${adminUsers.length} tài khoản admin...`);
    const allDbPermissions = await prisma.permission.findMany();

    for (const admin of adminUsers) {
      for (const perm of allDbPermissions) {
        await prisma.userPermission.upsert({
          where: {
            user_id_permission_id: {
              user_id: admin.id,
              permission_id: perm.id,
            },
          },
          update: {},
          create: {
            user_id: admin.id,
            permission_id: perm.id,
          },
        });
      }
      console.log(`  ✓ Đã cấp toàn bộ quyền cho admin: ${admin.email}`);
    }
  }

  console.log(`\n✅ Hoàn thành seed permissions thành công! (${permissions.length} permissions)`);
}

main()
  .catch((e) => {
    console.error("❌ Lỗi trong quá trình seed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

