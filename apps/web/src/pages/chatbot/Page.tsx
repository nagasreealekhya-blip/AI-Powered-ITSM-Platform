/**
 * AI Chatbot page — first-line support with KB grounding and ticket escalation.
 * Calls the FastAI microservice POST /api/v1/ai/chatbot endpoint.
 */
import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { chatbotService } from "@/services";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Send, Bot, MessageCircle, AlertTriangle } from "lucide-react";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  kbMatches?: Array<{
    id: string;
    title: string;
    summary: string;
    relevance: number;
  }>;
  shouldEscalate?: boolean;
  escalationReason?: string;
  createdAt: string;
}

export function ChatbotPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);

  const scrollToBottom = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  };

  // Auto-scroll when messages change
  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    if (!user) return;

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: input,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setLoading(true);
    setError("");

    try {
      const response = await chatbotService.send({
        message: input,
        tenantId: user.tenantId,
        conversationId: conversationId ?? undefined,
        userId: user.id,
      });

      setConversationId(response.conversationId);

      const assistantMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: response.reply,
        kbMatches: response.kbMatches,
        shouldEscalate: response.shouldEscalate,
        escalationReason: response.escalationReason,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMessage]);
    } catch (err: any) {
      setError(err.message || "Failed to get response from AI assistant");
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content:
            "I'm sorry, I'm having trouble connecting right now. Please try again or create a ticket directly.",
          createdAt: new Date().toISOString(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage({ preventDefault: () => {} } as unknown as React.FormEvent);
    }
  };

  const createTicket = () => {
    navigate("/incidents/new");
  };

  return (
    <div className="flex h-screen flex-col">
      {/* Header */}
      <div className="bg-background border-b p-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Bot className="h-6 w-6 text-blue-600" />
          <div>
            <h2 className="text-lg font-bold">AI Support Assistant</h2>
            <p className="text-sm text-gray-500">
              First-line support — I can search our knowledge base or help you
              create a ticket
            </p>
          </div>
        </div>
        <div className="text-right text-sm text-gray-500">
          {conversationId && (
            <div className="flex items-center justify-end gap-2">
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-green-500" />{" "}
                Conversation active
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto p-6 space-y-4" ref={scrollRef}>
        {error && (
          <Alert variant="error" className="max-w-md">
            {error}
          </Alert>
        )}
        {messages.length === 0 && (
          <div className="text-center text-gray-500 mt-10">
            <MessageCircle className="mx-auto h-8 w-8 text-gray-300 mb-2" />
            <p>
              Ask me anything about IT support. I'll search our knowledge base
              and help you resolve issues — or create a ticket if needed.
            </p>
          </div>
        )}
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${
              msg.role === "user" ? "justify-end" : "justify-start"
            }`}
          >
            <div
              className={`max-w-[80%] px-4 py-3 rounded-2xl ${
                msg.role === "user"
                  ? "bg-blue-600 text-white rounded-tr-none"
                  : "bg-gray-100 text-gray-900 rounded-tl-none"
              }`}
            >
              <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
              {msg.role === "assistant" &&
                msg.kbMatches &&
                msg.kbMatches.length > 0 && (
                  <div className="mt-3">
                    <p className="text-xs font-semibold text-gray-600 mb-2">
                      Based on our knowledge base:
                    </p>
                    <div className="space-y-1">
                      {msg.kbMatches.slice(0, 3).map((match) => (
                        <div
                          key={match.id}
                          className="p-2 bg-white border border-gray-200 rounded-lg text-xs"
                        >
                          <p className="font-medium">{match.title}</p>
                          <p className="text-gray-600">{match.summary}</p>
                          <Badge variant="outline" className="text-[10px]">
                            Relevance: {(match.relevance * 100).toFixed(0)}%
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              {msg.role === "assistant" && msg.shouldEscalate && (
                <div className="mt-3 flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 text-orange-500 shrink-0 mt-0.5" />
                  <div className="text-xs text-orange-600 bg-orange-50 px-2 py-1 rounded">
                    {msg.escalationReason || "Escalation recommended"}
                  </div>
                </div>
              )}
              {msg.role === "assistant" && msg.shouldEscalate && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={createTicket}
                  className="mt-2 text-orange-600 border-orange-200 hover:bg-orange-50"
                >
                  Create a ticket
                </Button>
              )}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="bg-gray-100 text-gray-900 px-4 py-3 rounded-2xl rounded-tl-none animate-pulse">
              <span className="flex gap-1">
                <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce"></span>
                <span
                  className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce"
                  style={{ animationDelay: "0.1s" }}
                ></span>
                <span
                  className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce"
                  style={{ animationDelay: "0.2s" }}
                ></span>
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Input area */}
      <div className="p-4 border-t bg-background">
        <form onSubmit={sendMessage} className="max-w-2xl mx-auto flex gap-3">
          <div className="flex-1">
            <Label htmlFor="chat-input" className="sr-only">
              Message
            </Label>
            <Input
              id="chat-input"
              placeholder="Ask about password reset, VPN, Outlook, or anything IT-related..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={loading}
              onKeyDown={handleKeyDown}
            />
          </div>
          <Button
            type="submit"
            disabled={loading || !input.trim()}
            className="flex items-center gap-2"
          >
            <Send className="h-4 w-4" />
            {loading ? "Sending..." : "Send"}
          </Button>
        </form>
        {user && (
          <p className="text-xs text-gray-400 text-center mt-2">
            Powered by AI • Escalates to a ticket when needed
          </p>
        )}
      </div>
    </div>
  );
}
