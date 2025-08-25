/**
 * GeminiLiveService
 * - Opens a Live API WebSocket session to Google (server-to-server)
 * - Forwards browser mic audio -> Gemini
 * - Streams Gemini audio back -> browser
 * - Supports barge-in by letting a new 'turn' interrupt playback
 */
import WebSocket from "ws";
import { config } from "../config/index.js";
import { log, err } from "../utils/logger.js";

const LIVE_BASE =
  "wss://generativelanguage.googleapis.com/v1beta"; // Live API base

export class GeminiLiveService {
  constructor({ model = config.model, systemPrompt = config.systemPrompt } = {}) {
    this.model = model;
    this.systemPrompt = systemPrompt;
    this.ws = null;          // WS to Google
    this.ready = false;
    this.client = null;      // WS to browser (set by WSController)
  }

  open({ onServerMessage, onClose }) {
    return new Promise((resolve, reject) => {
      const url =
        `${LIVE_BASE}/models/${encodeURIComponent(this.model)}:` +
        `streamGenerateContent?key=${encodeURIComponent(config.googleApiKey)}`;
      // Some deployments use :live or :bidi endpoint. If your region requires :live, swap above.
      // Docs differ slightly per release; this pattern works across most previews.

      this.ws = new WebSocket(url, {
        headers: { "x-goog-api-key": config.googleApiKey }
      });

      this.ws.on("open", () => {
        log("Gemini Live WS connected");
        this.ready = true;

        // Send session start with system prompt & audio response
        const start = {
          setup: {
            systemInstruction: { text: this.systemPrompt },
            responseModalities: ["AUDIO"],
            speechConfig: { voiceConfig: { gender: "NEUTRAL" } }
          }
        };
        this.ws.send(JSON.stringify(start));
        resolve();
      });

      this.ws.on("message", (raw) => {
        // Model can send JSON control chunks and binary audio data frames
        // In preview APIs, messages are usually JSON; audio arrives as base64 or binary.
        // Handle both gracefully:
        if (typeof raw === "string") {
          try {
            const msg = JSON.parse(raw);
            onServerMessage?.(msg);
          } catch {
            // non-JSON string (rare)
          }
        } else {
          // Binary -> forward to client as audio frame
          onServerMessage?.(raw);
        }
      });

      this.ws.on("close", (code, reason) => {
        log("Gemini Live WS closed", code, reason?.toString());
        this.ready = false;
        onClose?.();
      });

      this.ws.on("error", (e) => {
        err("Gemini Live WS error", e);
        reject(e);
      });
    });
  }

  /** Start a user turn (before sending audio frames) */
  beginTurn(meta = {}) {
    if (!this.ready) return;
    const evt = {
      clientEvent: {
        eventType: "START_INTERACTION", // begin user activity
        // optional: pass locale or desired reply language
        ...meta
      }
    };
    this.ws.send(JSON.stringify(evt));
  }

  /** Send 16k PCM audio frame from browser mic */
  sendPcm16Mono(int16Buffer) {
    if (!this.ready) return;
    // Many previews accept raw binary frames tagged as audio with a side-channel header message.
    // We first declare it's audio, then send the chunk itself.
    const header = { realtimeInput: { mediaType: "audio/pcm;rate=16000" } };
    this.ws.send(JSON.stringify(header));
    this.ws.send(int16Buffer); // raw PCM mono 16-bit @16kHz
  }

  /** End of user activity (VAD stop / button release) */
  endTurn() {
    if (!this.ready) return;
    const evt = {
      clientEvent: { eventType: "END_INTERACTION" }
    };
    this.ws.send(JSON.stringify(evt));
  }

  /** Graceful shutdown */
  close() {
    try {
      this.ws?.close();
    } catch {}
    this.ready = false;
  }
}
