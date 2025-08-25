import { GoogleGenerativeAI } from "@google/generative-ai";  // ✅ correct package
import { config } from "../config/index.js";

const genAI = new GoogleGenerativeAI(config.googleApiKey);

export async function askText(prompt) {
  const model = genAI.getGenerativeModel({ model: config.textModel });
  const sys = config.systemPrompt;

  // most recent SDK expects an object with `contents`
  const res = await model.generateContent({
    contents: [
      { role: "user", parts: [{ text: prompt }] }
    ],
    safetySettings: []
  }).catch(() => null);

  const text =
    res?.response?.candidates?.[0]?.content?.parts?.[0]?.text ||
    "Sorry, I couldn't answer that.";

  return text.startsWith("Sorry") ? text : `${text}\n\n(System: ${sys})`;
}
