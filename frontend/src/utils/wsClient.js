let ws;

export function initWS(onAudioFrame, onEvent) {
  ws = new WebSocket("ws://localhost:5000/ws");
  ws.binaryType = "arraybuffer";

  ws.onopen = () => {
    console.log("✅ WebSocket connected");
  };

  ws.onmessage = (evt) => {
    if (typeof evt.data === "string") {
      const msg = JSON.parse(evt.data);
      onEvent?.(msg); // forward events like interrupted / turnComplete
    } else {
      onAudioFrame?.(evt.data); // binary audio frame
    }
  };

  ws.onclose = () => console.log("❌ WebSocket closed");
  ws.onerror = (e) => console.error("⚠️ WebSocket error:", e);
}

export function startTurn(lang = "en-IN") {
  ws?.send(JSON.stringify({ type: "start", lang }));
}

export function sendPcmChunk(int16Array) {
  ws?.send(int16Array.buffer);
}

export function endTurn() {
  ws?.send(JSON.stringify({ type: "end" }));
}
