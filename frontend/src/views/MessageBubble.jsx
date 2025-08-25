import React from "react";

const MessageBubble = ({ sender, text }) => {
  const isUser = sender === "user";

  return (
    <div className={`d-flex my-2 ${isUser ? "justify-content-end" : "justify-content-start"}`}>
      <div
        className={`p-2 rounded-3 shadow-sm ${
          isUser ? "bg-primary text-white" : "bg-light text-dark"
        }`}
        style={{ maxWidth: "75%", wordWrap: "break-word" }}
      >
        {text}
      </div>
    </div>
  );
};

export default MessageBubble;

