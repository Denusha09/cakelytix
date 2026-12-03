import React, { useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { Send, X, MessageSquare, AlertCircle, Sparkles, Truck } from 'lucide-react';
import { api, getSession } from '../../lib/api';

type Message = {
  id: number;
  message: string;
  created_at: string;
  sender_name: string;
  sender_role: string;
};

interface DeliveryOrderChatModalProps {
  orderId: number;
  cakeName: string;
  customerName: string;
  onClose: () => void;
}

const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const socketOrigin = apiUrl.startsWith('http') ? new URL(apiUrl).origin : window.location.origin;

const DRIVER_QUICK_REPLIES = [
  "I'm on my way with your cake!",
  "I have arrived outside your delivery destination.",
  "The cake is safely secured in a climate-controlled vehicle.",
  "Please confirm if I should ring the doorbell or call.",
];

export default function DeliveryOrderChatModal({
  orderId,
  cakeName,
  customerName,
  onClose,
}: DeliveryOrderChatModalProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;

    // Fetch historical messages for order
    api<Message[]>(`/orders/${orderId}/messages`)
      .then((data) => {
        if (active) setMessages(data);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    // Socket.IO realtime connection
    const session = getSession();
    const socket = io(socketOrigin, {
      auth: { token: session?.token },
      reconnectionAttempts: 3,
    });
    socketRef.current = socket;

    socket.emit('join-order', orderId, (result: { ok: boolean; message?: string }) => {
      if (!result.ok && active) {
        setError(result.message || 'Could not connect to live order communication room');
      }
    });

    socket.on('order-message', (incoming: Message) => {
      if (active) {
        setMessages((items) =>
          items.some((item) => item.id === incoming.id) ? items : [...items, incoming]
        );
      }
    });

    socket.on('connect_error', (err) => {
      if (active) setError(`Connection warning: ${err.message}`);
    });

    return () => {
      active = false;
      socket.disconnect();
    };
  }, [orderId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessageContent = async (msgText: string) => {
    const message = msgText.trim();
    if (!message || sending) return;

    setSending(true);
    setError('');

    if (socketRef.current?.connected) {
      socketRef.current.emit(
        'order-message',
        { orderId, message },
        (result: { ok: boolean; message?: string }) => {
          setSending(false);
          if (result?.ok) {
            setText('');
          } else {
            setError(result?.message || 'Failed to send message via socket');
          }
        }
      );
    } else {
      // Fallback REST call
      try {
        const saved = await api<Message>(`/orders/${orderId}/messages`, {
          method: 'POST',
          body: JSON.stringify({ message }),
        });
        setMessages((items) => [...items, saved]);
        setText('');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not deliver message');
      } finally {
        setSending(false);
      }
    }
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessageContent(text);
  };

  const handleQuickReply = (phrase: string) => {
    void sendMessageContent(phrase);
  };

  return (
    <div className="staff-chat-backdrop" role="presentation" onMouseDown={onClose}>
      <div
        className="staff-chat-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="driver-chat-title"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <header className="staff-chat-header">
          <div className="staff-chat-header-info">
            <span className="staff-chat-tag">
              <Truck size={13} /> Driver-Customer Chat · Order #{orderId}
            </span>
            <h3 id="driver-chat-title">{cakeName}</h3>
            <p className="staff-chat-sub">Direct messaging with recipient <strong>{customerName}</strong></p>
          </div>
          <button type="button" className="staff-chat-close-btn" onClick={onClose} aria-label="Close Chat">
            <X size={18} />
          </button>
        </header>

        {error && (
          <div className="staff-chat-error">
            <AlertCircle size={15} />
            <span>{error}</span>
          </div>
        )}

        <div className="staff-chat-body">
          {loading ? (
            <div className="staff-chat-loading">Connecting to order communication room…</div>
          ) : messages.length === 0 ? (
            <div className="staff-chat-empty">
              <MessageSquare size={36} />
              <h4>No messages yet</h4>
              <p>Send an update or ETA note to {customerName}. Tap a quick reply below or type a message.</p>
            </div>
          ) : (
            <div className="staff-chat-thread">
              {messages.map((m) => {
                const isDriver = m.sender_role === 'delivery_partner';
                const isStaff = m.sender_role === 'staff' || m.sender_role === 'admin';
                return (
                  <article
                    key={m.id}
                    className={`staff-msg-bubble ${isDriver ? 'from-staff' : isStaff ? 'from-staff' : 'from-customer'}`}
                  >
                    <div className="staff-msg-meta">
                      <strong>{m.sender_name}</strong>
                      <span>
                        {isDriver ? 'Delivery Partner' : m.sender_role.replace('_', ' ')} ·{' '}
                        {new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className="staff-msg-text">{m.message}</p>
                  </article>
                );
              })}
              <div ref={endRef} />
            </div>
          )}
        </div>

        <div className="driver-quick-replies-bar">
          <div className="quick-replies-title">
            <Sparkles size={13} /> Quick Driver Updates:
          </div>
          <div className="quick-replies-chips">
            {DRIVER_QUICK_REPLIES.map((phrase) => (
              <button
                key={phrase}
                type="button"
                className="quick-reply-chip"
                onClick={() => handleQuickReply(phrase)}
                disabled={sending}
              >
                {phrase}
              </button>
            ))}
          </div>
        </div>

        <form className="staff-chat-footer" onSubmit={handleSend}>
          <input
            type="text"
            className="system-input staff-chat-input"
            placeholder="Type message or ETA update for recipient…"
            value={text}
            maxLength={1000}
            onChange={(e) => setText(e.target.value)}
          />
          <button type="submit" className="system-button" disabled={!text.trim() || sending}>
            <Send size={15} /> {sending ? 'Sending…' : 'Send'}
          </button>
        </form>
      </div>
    </div>
  );
}
