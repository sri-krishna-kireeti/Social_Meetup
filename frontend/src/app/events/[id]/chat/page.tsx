"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { apiRequest, getToken, WS_BASE_URL } from "../../../api";
import {
  ArrowLeft, Send, Users, ShieldAlert, Sparkles, MessageSquare,
  Volume2, Settings, UserPlus, PhoneOff, Radio
} from "lucide-react";

export default function EventChat() {
  const params = useParams();
  const router = useRouter();
  const eventId = params.id as string;

  // Connection State
  const [socket, setSocket] = useState<WebSocket | null>(null);
  const [status, setStatus] = useState<"connecting" | "connected" | "disconnected">("connecting");
  const [error, setError] = useState<string | null>(null);
  const [showSidebar, setShowSidebar] = useState(false);

  // Chat State
  const [event, setEvent] = useState<any>(null);
  const [participants, setParticipants] = useState<any[]>([]);
  const [messages, setMessages] = useState<any[]>([]);
  const [inputMessage, setInputMessage] = useState("");

  const threadEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchMetadata();
  }, [eventId]);

  useEffect(() => {
    if (!event) return;

    // Connect to WebSocket
    const token = getToken();
    if (!token) {
      setError("Unauthorized. Please log in first.");
      setStatus("disconnected");
      return;
    }

    const wsUrl = `${WS_BASE_URL}/events/${eventId}/chat/ws?token=${token}`;
    const ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      setStatus("connected");
      setError(null);
    };

    ws.onmessage = (eventMsg) => {
      try {
        const data = jsonParseSafe(eventMsg.data);
        if (!data) return;

        if (data.type === "history") {
          setMessages(data.messages);
        } else if (data.type === "message") {
          setMessages((prev) => [...prev, data]);
        }
      } catch (err) {
        console.error("Failed to parse websocket message", err);
      }
    };

    ws.onerror = () => {
      setError("Connection error. Reconnecting...");
      setStatus("disconnected");
    };

    ws.onclose = () => {
      setStatus("disconnected");
    };

    setSocket(ws);

    return () => {
      ws.close();
    };
  }, [event]);

  // Scroll to bottom on new messages
  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const fetchMetadata = async () => {
    try {
      const res = await apiRequest(`/events/${eventId}`);
      setEvent(res.event);

      // Verify that user is authorized participant or host
      if (!res.user_participation_status || res.user_participation_status === "rejected") {
        setError("You are not an approved participant of this meetup.");
        setStatus("disconnected");
        return;
      }

      // Fetch participants list
      const parts = await apiRequest(`/events/${eventId}/participants`);
      setParticipants(parts);
    } catch (err: any) {
      setError(err.message || "Failed to load chat parameters");
      setStatus("disconnected");
    }
  };

  const jsonParseSafe = (str: string) => {
    try {
      return JSON.parse(str);
    } catch (e) {
      return null;
    }
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!socket || status !== "connected" || !inputMessage.trim()) return;

    socket.send(JSON.stringify({
      content: inputMessage.trim()
    }));

    setInputMessage("");
  };

  return (
    <div className="flex-1 flex flex-col bg-slate-950 text-slate-100 min-h-screen">
      {/* Header */}
      <header className="border-b border-slate-900 bg-slate-900/40 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link
              href={`/events/${eventId}`}
              className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <h1 className="text-sm font-bold text-slate-200 truncate max-w-[200px] sm:max-w-[400px]">
                {event ? `${event.title} • Chat` : "Meetup Chat"}
              </h1>
              <p className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider">Event Coordination</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Toggle Members list button on mobile */}
            <button
              onClick={() => setShowSidebar(!showSidebar)}
              className="lg:hidden p-2 rounded-xl bg-slate-900 border border-slate-800 text-indigo-400 hover:text-indigo-300 transition-colors cursor-pointer"
              title="Show Members"
            >
              <Users className="w-4 h-4" />
            </button>

            {/* Status indicator */}
            {status === "connected" && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                <Radio className="w-3 h-3 animate-pulse" /> Live Connected
              </span>
            )}
            {status === "connecting" && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-yellow-500/10 text-yellow-400 border border-yellow-500/20 animate-pulse">
                Connecting...
              </span>
            )}
            {status === "disconnected" && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-500/10 text-red-400 border border-red-500/20">
                Disconnected
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Grid Container */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden h-[calc(100vh-64px)] relative">

        {/* Sidebar: Room Members (3 Cols) - Collapsible on Mobile */}
        <div className={`absolute lg:relative top-0 right-0 w-64 lg:w-auto h-full z-40 lg:z-auto bg-slate-950/95 lg:bg-slate-950/20 border-l lg:border-l-0 lg:border-r border-slate-900 flex flex-col transition-all duration-300 lg:col-span-3 overflow-y-auto ${showSidebar ? "translate-x-0" : "translate-x-full lg:translate-x-0"}`}>
          <div className="p-4 border-b border-slate-900">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
              <Users className="w-4 h-4 text-indigo-400" /> Approved Members ({participants.length})
            </h3>
          </div>

          <div className="p-2 space-y-1">
            {participants.map((part) => (
              <div
                key={part.id}
                className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-slate-900/40 transition-colors"
              >
                <div className="w-7 h-7 rounded-full bg-slate-800 flex items-center justify-center font-bold text-slate-300 text-xs border border-slate-700">
                  {part.user?.full_name?.charAt(0) || "U"}
                </div>
                <div className="truncate flex-1">
                  <p className="text-xs font-bold text-slate-200 truncate">
                    {part.user?.full_name || "Anonymous User"}
                  </p>
                  <p className="text-[9px] text-indigo-400 font-semibold">
                    Trust: {part.user?.reliability_score.toFixed(2)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Message Thread Panel (9 Cols) */}
        <div className="lg:col-span-9 flex flex-col h-full bg-slate-900/10">

          {error && (
            <div className="m-4 p-4 rounded-xl border border-red-500/20 bg-red-500/10 text-red-400 text-xs flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Scrollable messages area */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.length === 0 && (
              <div className="text-center py-12">
                <MessageSquare className="w-12 h-12 text-slate-700 mx-auto mb-2" />
                <p className="text-xs font-bold text-slate-500">Welcome to the meetup coordination chat!</p>
                <p className="text-[10px] text-slate-600 mt-1">Keep communication respectful and focused on event planning.</p>
              </div>
            )}

            {messages.map((msg) => (
              <div key={msg.id} className="flex flex-col space-y-1">
                <div className="flex items-baseline gap-2">
                  <span className="text-xs font-black text-indigo-400">{msg.user_name}</span>
                  <span className="text-[9px] text-slate-500">
                    {new Date(msg.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>
                <div className="inline-block max-w-[80%] bg-slate-900 border border-slate-900/60 text-slate-200 px-4 py-2.5 rounded-2xl rounded-tl-none text-xs leading-relaxed whitespace-pre-line">
                  {msg.content}
                </div>
              </div>
            ))}

            <div ref={threadEndRef} />
          </div>

          {/* Input Panel */}
          <div className="p-4 border-t border-slate-900 bg-slate-950/40">
            <form onSubmit={handleSendMessage} className="flex gap-2">
              <input
                type="text"
                disabled={status !== "connected"}
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                placeholder={status === "connected" ? "Message event group..." : "Waiting for connection..."}
                className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-xs focus:outline-none focus:border-indigo-500 text-slate-200"
              />
              <button
                type="submit"
                disabled={status !== "connected" || !inputMessage.trim()}
                className="p-3 bg-indigo-500 hover:bg-indigo-600 disabled:bg-slate-850 disabled:text-slate-550 text-white rounded-xl shadow-lg transition-colors flex items-center justify-center"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>

      </div>
    </div>
  );
}
