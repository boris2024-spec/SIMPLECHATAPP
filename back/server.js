
import express from "express";
import cors from "cors";
import http from "http";
import { Server } from "socket.io";
import mongoose from "mongoose";


const app = express();
app.use(cors({ origin: "http://localhost:5173" }));
app.use(express.json());


mongoose.connect("mongodb://localhost:27017/simplechat", {
    useNewUrlParser: true,
    useUnifiedTopology: true,
});

const messageSchema = new mongoose.Schema({
    user: String,
    text: String,
    createdAt: { type: Date, default: Date.now },
});
const Message = mongoose.model("Message", messageSchema);

const server = http.createServer(app);
const io = new Server(server, {
    cors: { origin: "http://localhost:5173", methods: ["GET", "POST"] },
});

// API для получения всех сообщений
app.get("/api/messages", async (req, res) => {
    try {
        const messages = await Message.find().sort({ createdAt: 1 });
        res.json(messages);
    } catch (err) {
        res.status(500).json({ error: "Ошибка получения сообщений" });
    }
});

// API для добавления нового сообщения
app.post("/api/messages", async (req, res) => {
    try {
        const { user, text } = req.body;
        const message = new Message({ user, text });
        await message.save();
        res.status(201).json(message);
    } catch (err) {
        res.status(500).json({ error: "Ошибка сохранения сообщения" });
    }
});

// Храним пользователей: socket.id -> { id, name }
const users = new Map();

function broadcastUsers() {
    io.emit("users", Array.from(users.values()));
}

io.on("connection", (socket) => {
    // Для отладки: выводим handshake.auth
    console.log('socket.handshake.auth:', socket.handshake.auth);
    // Имя пользователя берём из socket.handshake.auth.name
    const name = (socket.handshake.auth && socket.handshake.auth.name) || `User-${socket.id.slice(-4)}`;
    users.set(socket.id, { id: socket.id, name });
    broadcastUsers();
    console.log("New user connected:", socket.id, name);

    socket.on("message send", async (msg) => {
        console.log("Message received:", msg);
        // Сохраняем сообщение в базе
        try {
            const message = new Message(msg);
            await message.save();
            io.emit("message", message); // Отправляем сохранённое сообщение всем
        } catch (err) {
            console.error("Ошибка сохранения сообщения:", err);
        }
    });

    socket.on("disconnect", () => {
        users.delete(socket.id);
        broadcastUsers();
        console.log("User disconnected:", socket.id);
    });
});

app.get("/", (req, res) => res.send("Hello from server"));
server.listen(8181, () => console.log("Server is listening to port 8181"));