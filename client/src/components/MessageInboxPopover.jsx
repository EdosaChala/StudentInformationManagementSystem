import { useEffect, useRef, useState } from "react";
import {
  getMessageInbox,
  markDirectMessageInboxRead,
  markDirectMessageRead,
  markSystemNotificationRead,
  sendDirectMessage,
} from "../services/api";
import {
  GMAIL_EMAIL_MESSAGE,
  isValidGmailEmail,
} from "../utils/emailValidation";
import "./MessageInboxPopover.css";

function senderName(sender, sourceType) {
  if (sourceType === "NOTIFICATION") return "SIMS";
  return `${sender?.firstName || ""} ${sender?.lastName || ""}`.trim() || sender?.email || "SIMS user";
}

function formatMessageDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function MessageInboxPopover() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [selected, setSelected] = useState(null);
  const [compose, setCompose] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState({ recipientEmail: "", subject: "", body: "" });
  const containerRef = useRef(null);

  async function refreshInbox({ quiet = false } = {}) {
    if (!quiet) setLoading(true);
    try {
      const data = await getMessageInbox();
      setMessages(data.messages || []);
      setUnreadCount(Number(data.unreadCount) || 0);
      setError("");
    } catch (err) {
      if (!quiet) setError(err.message || "Unable to load your inbox.");
    } finally {
      if (!quiet) setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const data = await getMessageInbox();
        if (!active) return;
        setMessages(data.messages || []);
        setUnreadCount(Number(data.unreadCount) || 0);
      } catch {
        // A temporary inbox failure should not interrupt use of the SIMS layout.
      }
    };
    load();
    const timer = window.setInterval(load, 30000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (!containerRef.current?.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  async function openMessage(message) {
    setSelected(message);
    setCompose(false);
    setNotice("");
    if (!message.isRead) {
      try {
        if (message.sourceType === "NOTIFICATION") await markSystemNotificationRead(message.id);
        else await markDirectMessageRead(message.id);
        setMessages((current) => current.map((item) => item.id === message.id && item.sourceType === message.sourceType ? { ...item, isRead: true, readAt: new Date().toISOString() } : item));
        setUnreadCount((current) => Math.max(0, current - 1));
        setSelected((current) => current?.id === message.id && current.sourceType === message.sourceType ? { ...current, isRead: true, readAt: new Date().toISOString() } : current);
      } catch (err) {
        setError(err.message || "Unable to mark this message as read.");
      }
    }
  }

  async function markAllRead() {
    setError("");
    try {
      await markDirectMessageInboxRead();
      setMessages((current) => current.map((message) => ({ ...message, isRead: true })));
      setUnreadCount(0);
      setSelected((current) => current ? { ...current, isRead: true } : current);
    } catch (err) {
      setError(err.message || "Unable to update the inbox.");
    }
  }

  async function handleSend(event) {
    event.preventDefault();
    if (!isValidGmailEmail(form.recipientEmail)) {
      setError(GMAIL_EMAIL_MESSAGE);
      return;
    }
    setSending(true);
    setError("");
    setNotice("");
    try {
      const result = await sendDirectMessage(form);
      setNotice(result.message || "Message sent.");
      setForm({ recipientEmail: "", subject: "", body: "" });
      setCompose(false);
      setSelected(null);
      await refreshInbox({ quiet: true });
    } catch (err) {
      setError(err.message || "Unable to send your message.");
    } finally {
      setSending(false);
    }
  }

  function toggleInbox() {
    const next = !open;
    setOpen(next);
    setError("");
    setNotice("");
    if (next) refreshInbox();
  }

  return (
    <div className="sims-inbox-wrap" ref={containerRef}>
      <button
        type="button"
        className="sims-header-icon sims-notification"
        title={unreadCount ? `${unreadCount} unread message${unreadCount === 1 ? "" : "s"}` : "Messages"}
        aria-label={unreadCount ? `Messages, ${unreadCount} unread` : "Messages"}
        aria-expanded={open}
        onClick={toggleInbox}
      >
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" aria-hidden="true">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {unreadCount > 0 && <span>{unreadCount > 99 ? "99+" : unreadCount}</span>}
      </button>

      {open && (
        <section className="sims-inbox-popover" aria-label="Private messages">
          <header className="sims-inbox-header">
            <div>
              <strong>Messages</strong>
              <small>{unreadCount ? `${unreadCount} unread` : "Your private inbox"}</small>
            </div>
            <div className="sims-inbox-header-actions">
              {unreadCount > 0 && <button type="button" onClick={markAllRead}>Mark all read</button>}
              <button type="button" className="sims-inbox-compose-button" onClick={() => { setCompose(true); setSelected(null); setNotice(""); setError(""); }}>New message</button>
            </div>
          </header>

          {error && <div className="sims-inbox-alert" role="alert">{error}</div>}
          {notice && <div className="sims-inbox-notice" role="status">{notice}</div>}

          {compose ? (
            <form className="sims-inbox-compose" onSubmit={handleSend}>
              <label>Recipient SIMS email
                <input type="email" autoComplete="email" required maxLength={254} pattern="[A-Za-z0-9._%+-]+@gmail\.com" value={form.recipientEmail} onChange={(event) => setForm((current) => ({ ...current, recipientEmail: event.target.value }))} placeholder="name@gmail.com" />
              </label>
              <label>Subject
                <input required maxLength={180} value={form.subject} onChange={(event) => setForm((current) => ({ ...current, subject: event.target.value }))} />
              </label>
              <label>Message
                <textarea required maxLength={5000} rows={5} value={form.body} onChange={(event) => setForm((current) => ({ ...current, body: event.target.value }))} />
              </label>
              <div className="sims-inbox-compose-actions">
                <button type="button" className="sims-inbox-secondary" onClick={() => setCompose(false)}>Cancel</button>
                <button type="submit" disabled={sending}>{sending ? "Sending…" : "Send message"}</button>
              </div>
              <small>Messages can be sent to an active SIMS account by email.</small>
            </form>
          ) : selected ? (
            <article className="sims-inbox-message-detail">
              <button type="button" className="sims-inbox-back" onClick={() => setSelected(null)}>← Back to inbox</button>
              <h3>{selected.subject}</h3>
              <div className="sims-inbox-sender">From {senderName(selected.sender, selected.sourceType)}{selected.sender?.role ? ` · ${selected.sender.role.replaceAll("_", " ")}` : selected.sourceType === "NOTIFICATION" ? " · System notification" : ""}</div>
              <time>{formatMessageDate(selected.createdAt)}</time>
              <p>{selected.body}</p>
            </article>
          ) : (
            <div className="sims-inbox-list">
              {loading ? <div className="sims-inbox-empty">Loading messages…</div> : messages.length === 0 ? (
                <div className="sims-inbox-empty"><strong>Your inbox is empty</strong><span>Messages and SIMS alerts sent to your account will appear here.</span></div>
              ) : messages.map((message) => (
                <button type="button" className={`sims-inbox-item${message.isRead ? " is-read" : " is-unread"}`} key={`${message.sourceType}:${message.id}`} onClick={() => openMessage(message)}>
                  <span className="sims-inbox-item-top"><strong>{senderName(message.sender, message.sourceType)}{message.sender?.role ? ` · ${message.sender.role.replaceAll("_", " ")}` : message.sourceType === "NOTIFICATION" ? " · System" : ""}</strong><time>{formatMessageDate(message.createdAt)}</time></span>
                  <span className="sims-inbox-item-subject">{message.subject}</span>
                  <span className="sims-inbox-item-preview">{message.body}</span>
                </button>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export default MessageInboxPopover;
