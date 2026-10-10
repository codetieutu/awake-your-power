
import express from "express";

const app = express();
const PORT = 3000;

// Cho phép server đọc dữ liệu JSON từ client
app.use(express.json());

// Trang chủ
app.get("/", (req, res) => {
    res.send(`
        <h1>My Web Server</h1>
        <p>Server JavaScript đang hoạt động!</p>
        <button onclick="fetch('/api/hello')
            .then(res => res.json())
            .then(data => alert(data.message))">
            Gửi yêu cầu đến API
        </button>
    `);
});

app.get("/hello", (req, res) => {
    res.send(`
        <h1>My Web Server</h1>
        <p>Xin chào Cẩm Tiên dễ thương!</p>
        
    `);
});

// API trả về dữ liệu JSON
app.get("/api/hello", (req, res) => {
    res.json({
        message: "Xin chào! Server đang hoạt động.",
        status: "success"
    });
});

// API nhận dữ liệu từ client
app.post("/api/users", (req, res) => {
    const { name, age } = req.body;

    res.json({
        message: "Đã nhận dữ liệu người dùng",
        user: { name, age }
    });
});

// Khởi động server
app.listen(PORT, () => {
    console.log(`Server đang chạy tại http://localhost:${PORT}`);
});
