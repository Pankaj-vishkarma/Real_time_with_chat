import express from "express";
import http from "http";
import cors from "cors";
import { WebSocketServer } from "ws";
import multer from "multer";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors({
  origin: ["http://localhost:5173"], // frontend URL
  methods: ["GET", "POST"],
  credentials: true
}));
app.use(express.json());

// Serve static uploads
app.use("/uploads", express.static(path.join(__dirname, "../uploads")));

// REST test route
app.get("/api/ping", (req, res) => {
  res.json({ ok: true, msg: "pong" });
});

// Fake chat + voice endpoints
app.post("/api/chat", (req, res) => {
  const { message } = req.body;
  res.json({
    text: `AI reply to: ${message}`,
    audioUrl: "/uploads/dummy.wav"
  });
});

const upload = multer({ dest: "uploads/" });
app.post("/api/voice", upload.single("audio"), (req, res) => {
  res.json({
    text: "AI transcribed your voice.",
    audioUrl: "/uploads/dummy.wav"
  });
});

// Create HTTP + WS server
const server = http.createServer(app);

// WS server
const wss = new WebSocketServer({ server, path: "/ws" });

wss.on("connection", (socket) => {
  console.log("✅ WS client connected");

  socket.on("message", (msg) => {
    try {
      const parsed = JSON.parse(msg.toString());
      console.log("📩 Got JSON:", parsed);

      socket.send(JSON.stringify({
        type: "ack",
        received: parsed
      }));
    } catch {
      socket.send(JSON.stringify({
        type: "error",
        message: "Invalid JSON received"
      }));
    }
  });

  socket.on("close", () => {
    console.log("❌ WS client disconnected");
  });
});

server.listen(5000, () => {
  console.log("🚀 Server running at http://localhost:5000");
});
