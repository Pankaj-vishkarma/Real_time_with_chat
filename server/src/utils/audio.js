import { v4 as uuidv4 } from "uuid";
import fs from "fs";
import path from "path";

export function bufferToWav(int16Array, sampleRate = 16000) {
  // int16Array: Int16Array PCM mono
  const numFrames = int16Array.length;
  const buffer = Buffer.alloc(44 + numFrames * 2);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + numFrames * 2, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);        // PCM chunk size
  buffer.writeUInt16LE(1, 20);         // PCM format
  buffer.writeUInt16LE(1, 22);         // mono
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28); // byte rate
  buffer.writeUInt16LE(2, 32);         // block align
  buffer.writeUInt16LE(16, 34);        // bits per sample
  buffer.write("data", 36);
  buffer.writeUInt32LE(numFrames * 2, 40);
  // PCM
  for (let i = 0; i < numFrames; i++) {
    buffer.writeInt16LE(int16Array[i], 44 + i * 2);
  }
  return buffer;
}

export function saveTempWav(buffer, dir = "tmp") {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${uuidv4()}.wav`);
  fs.writeFileSync(file, buffer);
  return file;
}
