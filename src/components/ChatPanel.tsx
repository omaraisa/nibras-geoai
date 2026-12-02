"use client";

import { useEffect, useRef, useState } from "react";
import type { ChatResponse, LayerFilters } from "@/lib/types";

const EXAMPLES = [
  "Summarize Riyadh districts, total population, and average investment score.",
  "Filter Riyadh districts with investment score above 80 and zoom to them.",
  "Show top 10 districts in Riyadh by population.",
  "Compare top 10 Riyadh districts by amenity count.",
];

type Message = { role: "user" | "assistant"; text: string; error?: boolean };

type Props = {
  filters: LayerFilters;
  onResponse: (response: ChatResponse) => void;
};

export default function ChatPanel({ filters, onResponse }: Props) {
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", text: "Ask about Riyadh districts, population, investment, service levels, or request a map/chart action. Answers are calculated from the live ArcGIS layer; demo only, not an official government service." },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const logRef = useRef<HTMLDivElement | null>(null);
  const filtersRef = useRef(filters);
  filtersRef.current = filters;

  useEffect(() => { logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: "smooth" }); }, [messages, busy]);

  async function send(text: string) {
    const message = text.trim();
    if (!message || busy) return;
    setInput("");
    setBusy(true);
    setMessages((current) => [...current, { role: "user", text: message }]);
    try {
      const response = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message, filters: filtersRef.current }) });
      const payload = (await response.json()) as ChatResponse & { error?: string };
      if (!response.ok) throw new Error(payload.error ?? `Chat request failed (${response.status}).`);
      setMessages((current) => [...current, { role: "assistant", text: payload.reply || "I could not produce an answer for that request.", error: Boolean(payload.error) }]);
      if (!payload.error) onResponse(payload);
    } catch (error) {
      setMessages((current) => [...current, { role: "assistant", error: true, text: `Chat is unavailable: ${error instanceof Error ? error.message : "unknown error"}. The map and layers still work.` }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pane-body chat-pane">
      <div className="examples" aria-label="Example prompts">
        {EXAMPLES.map((example) => (
          <button key={example} type="button" className="button small" disabled={busy} onClick={() => void send(example)}>{example}</button>
        ))}
      </div>
      <div className="chat-log" ref={logRef} role="log" aria-live="polite" aria-label="Chat messages">
        {messages.map((message, index) => (
          <div key={`${message.role}-${index}`} className={`chat-message ${message.role}${message.error ? " error" : ""}`}>{message.text}</div>
        ))}
        {busy && <div className="chat-message assistant">Thinking…</div>}
      </div>
      <form className="chat-form" onSubmit={(event) => { event.preventDefault(); void send(input); }}>
        <label className="visually-hidden" htmlFor="chat-input">Message</label>
        <input id="chat-input" type="text" value={input} maxLength={600} placeholder="Ask about districts, regions, charts, or map actions…" onChange={(e) => setInput(e.target.value)} disabled={busy} />
        <button type="submit" className="button primary" disabled={busy || !input.trim()}>Send</button>
      </form>
    </div>
  );
}
