import React, { useEffect, useRef, useState } from "react";
import "bootstrap/dist/css/bootstrap.min.css";
import {
  initWS, startTurn, sendPcmChunk, endTurn
} from "../utils/wsClient";
import { ChatMessage } from "../models/ChatModel";
import MessageBubble from "./MessageBubble";

const ChatView = () => {
  const [messages, setMessages] = useState([]);
  const [recording, setRecording] = useState(false);

  // audio plumbing
  const audioCtxRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const mediaSrcRef = useRef(null);
  const recorderNodeRef = useRef(null);
  const playerNodeRef = useRef(null);

  // === 1) init WebSocket once
  useEffect(() => {
    initWS(
      // onAudioFrame (binary 24k PCM Int16 from server)
      (frame) => {
        // forward to player worklet
        if (playerNodeRef.current) {
          playerNodeRef.current.port.postMessage(frame, [frame]);
        }
      },
      // onEvent
      (evt) => {
        if (evt.type === "interrupted") {
          // flush audio playback immediately
          playerNodeRef.current?.port.postMessage({ type: "flush" });
        }
        if (evt.type === "turnComplete") {
          // optional UI marker
          // console.log("Turn complete");
        }
      }
    );
  }, []);

  async function ensureAudioGraph() {
    if (!audioCtxRef.current) {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      audioCtxRef.current = ctx;

      // load worklets (served from /public/worklets)
      await ctx.audioWorklet.addModule("/worklets/RecorderWorklet.js");
      await ctx.audioWorklet.addModule("/worklets/PlayerWorklet.js");

      // create player node and connect to speakers
      const player = new AudioWorkletNode(ctx, "player-worklet", {
        processorOptions: { sourceSampleRate: 24000 }
      });
      player.connect(ctx.destination);
      playerNodeRef.current = player;
    }
    if (audioCtxRef.current.state === "suspended") {
      await audioCtxRef.current.resume();
    }
  }

  // === 2) start streaming mic -> WS
  const startVoice = async () => {
    await ensureAudioGraph();

    // ask mic
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    mediaStreamRef.current = stream;

    // source
    const src = audioCtxRef.current.createMediaStreamSource(stream);
    mediaSrcRef.current = src;

    // recorder worklet
    const recorder = new AudioWorkletNode(audioCtxRef.current, "recorder-worklet", {
      processorOptions: { targetSampleRate: 16000, chunkSize: 320 } // 20ms
    });
    recorder.port.onmessage = (e) => {
      // e.data is ArrayBuffer containing Int16 samples
      sendPcmChunk(new Int16Array(e.data));
    };
    recorderNodeRef.current = recorder;

    // connect: mic -> recorder (no monitoring to speakers)
    src.connect(recorder);

    // start a turn
    startTurn("en-IN");

    setMessages((m) => [...m, new ChatMessage("user", "🎤 Listening... speak now")]);
    setRecording(true);
  };

  // === 3) stop mic + end turn
  const stopVoice = async () => {
    endTurn();
    setRecording(false);

    // disconnect nodes
    try { mediaSrcRef.current?.disconnect(); } catch {}
    try { recorderNodeRef.current?.disconnect(); } catch {}

    // stop tracks
    mediaStreamRef.current?.getTracks().forEach(t => t.stop());
    mediaStreamRef.current = null;

    setMessages((m) => [...m, new ChatMessage("user", "⏹ Stopped")]);
  };

  return (
    <div className="container-fluid d-flex flex-column vh-100 p-3 bg-light">
      <div className="text-center mb-3">
        <h3 className="fw-bold">🚀 Revolt Motors Voice Chat</h3>
        <p className="text-muted small">Press Voice to speak; press Stop to end your turn.</p>
      </div>

      <div className="flex-grow-1 overflow-auto mb-3 p-3 border rounded bg-white">
        {messages.map((m, i) => (
          <MessageBubble key={i} sender={m.sender} text={m.text} />
        ))}
      </div>

      <div className="d-flex gap-2">
        <button
          className={`btn ${recording ? "btn-secondary" : "btn-success"}`}
          onClick={!recording ? startVoice : undefined}
          disabled={recording}
        >
          {recording ? "Listening…" : "Voice 🎤"}
        </button>
        <button
          className={`btn ${recording ? "btn-danger" : "btn-outline-secondary"}`}
          onClick={recording ? stopVoice : undefined}
          disabled={!recording}
        >
          Stop ⏹
        </button>
      </div>
    </div>
  );
};

export default ChatView;

