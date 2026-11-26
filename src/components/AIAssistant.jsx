import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  MessageCircle,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";

const suggestedQuestions = [
  "My POS is not working",
  "I need help with my network",
  "I need an IT helpdesk system",
  "I need a business software solution",
];

const welcomeMessage = {
  role: "assistant",
  content:
    "Hi! I'm Brian's AI IT Service Advisor. Tell me what technology challenge you're facing, and I'll help you identify the right next step.",
};

function AIAssistant() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([welcomeMessage]);
  const [input, setInput] = useState("");
  const [sessionId] = useState(() => {
  const existingSession = localStorage.getItem("ai_session_id");

  if (existingSession) {
    return existingSession;
  }

  const newSession = crypto.randomUUID();

  localStorage.setItem("ai_session_id", newSession);

  return newSession;
});
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus();
    }
  }, [isOpen]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages, isLoading]);

  const sendMessage = async (messageOverride = "") => {
    const message = (messageOverride || input).trim();

    if (!message || isLoading) {
      return;
    }

    setInput("");
    setError("");

    const userMessage = {
      role: "user",
      content: message,
    };

    const conversationHistory = messages
      .filter(
        (item) =>
          item.role === "user" || item.role === "assistant"
      )
      .slice(-10);

    setMessages((previous) => [
      ...previous,
      userMessage,
    ]);

    setIsLoading(true);

    try {
      const response = await fetch("/api/ai", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
        message,
        history: conversationHistory,
        sessionId,
      }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message ||
            "The AI assistant is temporarily unavailable."
        );
      }

      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          content: data.message,
        },
      ]);
    } catch (requestError) {
      console.error("AI assistant error:", requestError);

      setError(
        "I couldn't connect to the AI assistant right now. You can contact Brian directly on WhatsApp."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    sendMessage();
  };

  const handleSuggestedQuestion = (question) => {
    sendMessage(question);
  };

  const handleKeyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      handleSubmit(event);
    }
  };

  const whatsappMessage = encodeURIComponent(
    "Hello Brian, I visited your website and would like help with an IT service."
  );

  const whatsappUrl =
    `https://wa.me/254711437854?text=${whatsappMessage}`;

  return (
    <>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            className="ai-assistant-window"
            initial={{
              opacity: 0,
              y: 20,
              scale: 0.96,
            }}
            animate={{
              opacity: 1,
              y: 0,
              scale: 1,
            }}
            exit={{
              opacity: 0,
              y: 20,
              scale: 0.96,
            }}
            transition={{
              duration: 0.25,
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            <div className="ai-assistant-header">
              <div className="ai-assistant-identity">
                <div className="ai-assistant-avatar">
                  <Bot size={19} />
                </div>

                <div>
                  <strong>AI IT Advisor</strong>
                  <span>
                    <span className="ai-status-dot" />
                    Online
                  </span>
                </div>
              </div>

              <button
                type="button"
                className="ai-close-button"
                onClick={() => setIsOpen(false)}
                aria-label="Close AI assistant"
              >
                <X size={19} />
              </button>
            </div>

            <div className="ai-assistant-intro">
              <div className="ai-intro-icon">
                <Sparkles size={18} />
              </div>

              <div>
                <strong>How can I help?</strong>
                <p>
                  Describe your IT challenge and I'll help
                  you figure out the next step.
                </p>
              </div>
            </div>

            <div className="ai-assistant-messages">
              {messages.map((message, index) => (
                <motion.div
                  key={`${message.role}-${index}`}
                  className={`ai-message ${
                    message.role === "user"
                      ? "ai-message-user"
                      : "ai-message-assistant"
                  }`}
                  initial={{
                    opacity: 0,
                    y: 8,
                  }}
                  animate={{
                    opacity: 1,
                    y: 0,
                  }}
                  transition={{
                    duration: 0.22,
                  }}
                >
                  {message.role === "assistant" && (
                    <div className="ai-message-icon">
                      <Bot size={13} />
                    </div>
                  )}

                  <div className="ai-message-content">
                    {message.content}
                  </div>
                </motion.div>
              ))}

              {isLoading && (
                <div className="ai-message ai-message-assistant">
                  <div className="ai-message-icon">
                    <Bot size={13} />
                  </div>

                  <div className="ai-typing">
                    <span />
                    <span />
                    <span />
                  </div>
                </div>
              )}

              {error && (
                <div className="ai-error">
                  <span>{error}</span>

                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MessageCircle size={14} />
                    WhatsApp Brian
                  </a>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {messages.length === 1 && !isLoading && (
              <div className="ai-suggestions">
                <span>Try asking:</span>

                <div>
                  {suggestedQuestions.map((question) => (
                    <button
                      key={question}
                      type="button"
                      onClick={() =>
                        handleSuggestedQuestion(question)
                      }
                    >
                      {question}
                      <ArrowRight size={13} />
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="ai-assistant-footer">
              <form
                className="ai-input-form"
                onSubmit={handleSubmit}
              >
                <textarea
                  ref={inputRef}
                  value={input}
                  onChange={(event) =>
                    setInput(event.target.value)
                  }
                  onKeyDown={handleKeyDown}
                  placeholder="Describe your IT challenge..."
                  rows={1}
                  maxLength={1000}
                  aria-label="Ask the AI IT Advisor"
                />

                <button
                  type="submit"
                  disabled={!input.trim() || isLoading}
                  aria-label="Send message"
                >
                  <Send size={17} />
                </button>
              </form>

              <div className="ai-assistant-actions">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <MessageCircle size={13} />
                  WhatsApp Brian
                </a>

                <Link to="/contact">
                  <CheckCircle2 size={13} />
                  Request a Service
                </Link>
              </div>

              <p className="ai-disclaimer">
                AI-generated guidance. For critical systems or
                business outages, contact Brian directly.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        type="button"
        className={`ai-assistant-button ${
          isOpen ? "is-open" : ""
        }`}
        onClick={() => setIsOpen((previous) => !previous)}
        aria-label={
          isOpen
            ? "Close AI IT Advisor"
            : "Open AI IT Advisor"
        }
        whileHover={{
          y: -3,
        }}
        whileTap={{
          scale: 0.96,
        }}
      >
        <AnimatePresence mode="wait" initial={false}>
          {isOpen ? (
            <motion.span
              key="close"
              initial={{
                opacity: 0,
                rotate: -45,
              }}
              animate={{
                opacity: 1,
                rotate: 0,
              }}
              exit={{
                opacity: 0,
                rotate: 45,
              }}
            >
              <X size={21} />
            </motion.span>
          ) : (
            <motion.span
              key="bot"
              initial={{
                opacity: 0,
                rotate: 45,
              }}
              animate={{
                opacity: 1,
                rotate: 0,
              }}
              exit={{
                opacity: 0,
                rotate: -45,
              }}
            >
              <Bot size={21} />
            </motion.span>
          )}
        </AnimatePresence>

        <span className="ai-button-label">
          {isOpen ? "Close" : "Ask AI"}
        </span>

        {!isOpen && (
          <span className="ai-button-pulse" aria-hidden="true" />
        )}
      </motion.button>
    </>
  );
}

export default AIAssistant;