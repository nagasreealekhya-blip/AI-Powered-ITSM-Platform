/**
 * AI Chatbot Widget — floating support widget.
 * Connects to the AI service chatbot endpoint for first-line support.
 * Can escalate to ticket creation when the chatbot cannot answer.
 */
import { useState, useEffect, useRef } from "react";
import { MessageCircle, X, SendHorizontal } from "lucide-react";
import { api } from "@/lib/api";

interface ChatMessage {
  id: string;
  text: string;
  sender: "user" | "bot";
  timestamp: string;
  isEscalation?: boolean;
}

interface ChatbotResponse {
  reply: string;
  kbMatches: {
    id: string;
    title: string;
    summary: string;
    relevance: number;
  }[];
  shouldEscalate: boolean;
  escalationReason: string | null;
  conversationId: string;
}

export function ChatbotWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [escalating, setEscalating] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Initialize conversation
    setConversationId(`conv-${Date.now()}`);
    setMessages((prev) => [
      ...prev,
      {
        id: "1",
        text: "Hello! I'm your AI support assistant. How can I help you today?",
        sender: "bot",
        timestamp: new Date().toISOString(),
      },
    ]);
  }, []);

  // Scroll to bottom of messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !conversationId) return;

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      text: input,
      sender: "user",
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsTyping(true);

    try {
      const res = await api.post<ChatbotResponse>("/api/v1/ai/chatbot", {
        message: input,
        tenantId: "00000000-0000-0000-0000-000000000001", // default tenant
        conversationId,
      });

      const botMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        text: res.reply,
        sender: "bot",
        timestamp: new Date().toISOString(),
        isEscalation: res.shouldEscalate,
      };

      setMessages((prev) => [...prev, botMessage]);

      if (res.shouldEscalate) {
        setEscalating(true);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          text: "I'm having trouble connecting. Please try again or create a ticket directly.",
          sender: "bot",
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleEscalate = () => {
    setEscalating(false);
    // Navigate to create ticket page
    window.location.href = "/incidents/new";
  };

  return (
    <div className="fixed bottom-6 right-6 z-50">
      {/* Floating toggle button */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="bg-blue-600 hover:bg-blue-700 text-white p-3 rounded-full shadow-lg transition-all transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:ring-offset-2"
          aria-label="Open AI support chat"
          title="AI Support Chat"
        >
          <MessageCircle className="h-6 w-6" />
        </button>
      )}

      {/* Chat panel */}
      {isOpen && (
        <div className="flex flex-col h-[500px] w-[400px] bg-white dark:bg-gray-800 rounded-xl shadow-2xl border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-gray-100">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 bg-blue-600 dark:bg-blue-700 rounded-t-xl text-white">
            <div className="flex items-center gap-2">
              <MessageCircle className="h-5 w-5" />
              <span className="font-semibold text-sm">
                AI Support Assistant
              </span>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="text-white hover:text-blue-100 focus:outline-none"
              aria-label="Close chat"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Messages */}
          <div
            className="flex-1 overflow-y-auto p-4 space-y-4"
            id="chatbot-messages"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex max-w-[80%] ${
                  msg.sender === "user" ? "flex-row-reverse" : "flex-row"
                }`}
              >
                <div
                  className={`px-3 py-2 rounded-lg rounded-tr-lg rounded-bl-lg ${
                    msg.sender === "user"
                      ? "bg-blue-600 text-white"
                      : msg.isEscalation
                        ? "bg-amber-100 dark:bg-amber-900 text-amber-900 dark:text-amber-100 border border-amber-200 dark:border-amber-700"
                        : "bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                  }`}
                >
                  <div className="text-xs font-medium mb-1 opacity-70">
                    {msg.sender === "user"
                      ? "You"
                      : msg.isEscalation
                        ? "AI (Escalation)"
                        : "AI"}
                  </div>
                  <div className="text-sm whitespace-pre-wrap break-words">
                    {msg.text}
                  </div>
                  <div className="text-[10px] text-gray-400 mt-1">
                    {new Date(msg.timestamp).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </div>
                </div>
              </div>
            ))}
            {isTyping && (
              <div className="flex max-w-[80%] flex-row">
                <div className="px-3 py-2 bg-gray-100 dark:bg-gray-700 rounded-lg rounded-tr-lg rounded-bl-lg text-gray-900 dark:text-gray-100 text-sm">
                  AI is typing...
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* KB matches preview (when bot returns matches) */}
          {messages.some((m) => m.sender === "bot") && !escalating && (
            <div className="border-t border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 p-2">
              <p className="text-[10px] text-gray-500 uppercase tracking-wider mb-1">
                Related articles
              </p>
              <div className="flex gap-2 overflow-x-auto pb-2">
                {messages.filter((m) => m.sender === "bot").slice(-1)[0]?.text
                  ? []
                  : []}
              </div>
            </div>
          )}

          {/* Escalation banner */}
          {escalating && (
            <div className="p-3 bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-700 text-amber-900 dark:text-amber-100">
              <p className="text-sm font-medium mb-2">
                I can't resolve this automatically. Would you like to create a
                ticket?
              </p>
              <button
                onClick={handleEscalate}
                className="bg-amber-600 hover:bg-amber-700 text-white px-4 py-1.5 rounded text-sm font-medium transition-colors"
              >
                Create Ticket
              </button>
            </div>
          )}

          {/* Input */}
          <form
            onSubmit={sendMessage}
            className="p-3 border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 rounded-b-xl"
          >
            <div className="flex gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Type your question..."
                className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-500 placeholder-gray-500 dark:placeholder-gray-400"
                disabled={isTyping}
              />
              <button
                type="submit"
                disabled={!input.trim() || isTyping}
                className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
                aria-label="Send message"
              >
                <SendHorizontal className="h-4 w-4" />
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
