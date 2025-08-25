import { GeminiLiveService } from "../services/GeminiLiveService.js";
import { log, err } from "../utils/logger.js";

/**
 * WS message protocol (client <-> server):
 *  Client -> Server:
 *    { type: "start", lang?: "en-IN" }
 *    { type: "audio", chunk: <ArrayBuffer> }  // raw PCM16 mono @16k
 *    { type: "end" }                           // end of user activity
 *
 *  Server -> Client:
 *    { type: "started" }
 *    { type: "interrupted" }                   // when model barge-in triggers
 *    { type: "turnComplete" }
 *    Binary frames: raw PCM16 @24k from model (playback)
 */

export function attachWS({ wss }) {
  wss.on("connection", async (client) => {
    log("Client WS connected");
    let live = new GeminiLiveService();
    let open = false;

    const cleanup = () => {
      try { live.close(); } catch {}
      try { client.close(); } catch {}
    };

    try {
      await live.open({
        onServerMessage: (msg) => {
          // Forward audio binary directly
          if (Buffer.isBuffer(msg)) {
            // Model audio -> client
            client.send(msg);
            return;
          }

          // JSON control messages
          if (msg?.serverContent?.interrupted) {
            client.send(JSON.stringify({ type: "interrupted" }));
          }
          if (msg?.serverContent?.turnComplete) {
            client.send(JSON.stringify({ type: "turnComplete" }));
          }
          // Some previews send "data": <base64 audio>; handle if needed
          if (msg?.data && typeof msg.data === "string") {
            // Optional: decode base64 and forward as binary
            const bin = Buffer.from(msg.data, "base64");
            client.send(bin);
          }
        },
        onClose: () => {
          log("Live session closed");
          cleanup();
        }
      });
      open = true;
      client.send(JSON.stringify({ type: "started" }));
    } catch (e) {
      err("Failed to open Live session:", e?.message);
      cleanup();
      return;
    }

    client.on("message", (raw) => {
      // Distinguish JSON vs binary (audio)
      if (typeof raw === "string") {
        try {
          const msg = JSON.parse(raw);
          if (msg.type === "start") {
            // Start a user activity (turn)
            live.beginTurn({ locale: msg.lang || "en-IN" });
          } else if (msg.type === "end") {
            live.endTurn();
          }
        } catch {}
      } else if (Buffer.isBuffer(raw)) {
        // Browser may send raw PCM chunks directly (faster than JSON wrapping)
        live.sendPcm16Mono(raw);
      }
    });

    client.on("close", () => {
      log("Client WS closed");
      cleanup();
    });

    client.on("error", () => cleanup());
  });
}
