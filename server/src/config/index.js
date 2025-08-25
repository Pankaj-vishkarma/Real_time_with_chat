import dotenv from "dotenv";
dotenv.config();

export const config = {
  port: process.env.PORT || 5000,
  googleApiKey: process.env.GOOGLE_API_KEY,
  model: process.env.MODEL || "gemini-2.5-flash-preview-native-audio-dialog",
  devModel: process.env.DEV_MODEL || "gemini-live-2.5-flash-preview",
  textModel: process.env.TEXT_MODEL || "gemini-2.0-flash",
  corsOrigin: process.env.CORS_ORIGIN || "*",
  systemPrompt:
    process.env.SYSTEM_PROMPT ||
    "You are Rev, an AI that ONLY talks about Revolt Motors. Refuse unrelated topics.",
  publicHost: process.env.PUBLIC_HOST || "http://localhost:5000"
};
