import { askText } from "../services/GeminiTextService.js";
import { config } from "../config/index.js";
import { log } from "../utils/logger.js";

/** POST /api/chat  -> { message }  */
export async function chatText(req, res) {
  try {
    const { message } = req.body || {};
    if (!message) return res.status(400).json({ error: "message required" });

    // Dev fallback using text model (NOT the main Live streaming path)
    const text = await askText(message);
    // In a real app you’d also TTS the text or return audio from Live. For demo we send text only.
    return res.json({ text, audioUrl: null });
  } catch (e) {
    return res.status(500).json({ error: "chatText failed" });
  }
}

/** POST /api/voice -> multipart/form-data field: audio  (fallback: single-turn) */
export async function chatVoice(req, res) {
  try {
    const file = req.file;
    if (!file) return res.status(400).json({ error: "audio file required" });

    // Here you could: STT -> text -> call text service -> TTS -> return audioUrl
    // Since your main path is streaming WS, keep this as a simple acknowledgment demo:
    log("Received voice blob:", file.mimetype, file.size, "bytes");
    return res.json({
      text: "Received your voice message. (Streaming path is via WebSocket.)",
      audioUrl: null
    });
  } catch (e) {
    return res.status(500).json({ error: "chatVoice failed" });
  }
}
