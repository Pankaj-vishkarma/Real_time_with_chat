import { ChatMessage } from "../models/ChatModel";
import { playAudio } from "../utils/AudioUtils";

// API base (from env or fallback to localhost)
const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:5000";

export class ChatController {
  static async sendText(message) {
    try {
      const res = await fetch(`${API_BASE}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      });

      const data = await res.json();

      // Construct full audio URL if provided
      const audioUrl = data.audioUrl ? `${API_BASE}${data.audioUrl}` : null;
      if (audioUrl) playAudio(audioUrl);

      return new ChatMessage("ai", data.text, audioUrl);
    } catch (err) {
      console.error("ChatController error:", err);
      return new ChatMessage("ai", "⚠️ Error connecting to AI server.");
    }
  }

  static async sendVoice(blob) {
    try {
      const formData = new FormData();
      formData.append("audio", blob, "voice.wav");

      const res = await fetch(`${API_BASE}/api/voice`, {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      // Construct full audio URL if provided
      const audioUrl = data.audioUrl ? `${API_BASE}${data.audioUrl}` : null;
      if (audioUrl) playAudio(audioUrl);

      return new ChatMessage("ai", data.text, audioUrl);
    } catch (err) {
      console.error("ChatController voice error:", err);
      return new ChatMessage("ai", "⚠️ Error with voice processing.");
    }
  }
}
