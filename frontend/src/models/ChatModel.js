export class ChatMessage {
  constructor(sender, text, audioUrl = null) {
    this.sender = sender;     // "user" or "ai"
    this.text = text;
    this.audioUrl = audioUrl; // optional AI reply audio
  }
}

