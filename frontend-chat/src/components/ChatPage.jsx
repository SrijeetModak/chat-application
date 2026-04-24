import React, { useEffect, useRef, useState } from "react";
import { MdAttachFile, MdSend, MdLogout } from "react-icons/md";
import useChatContext from "../context/ChatContext";
import { useNavigate } from "react-router";
import { baseURL } from "../config/AxiosHelper";
import SockJS from "sockjs-client";
import { Stomp } from "@stomp/stompjs";
import toast from "react-hot-toast";
import { getMessagess } from "../services/RoomService";
import { timeAgo } from "../config/Helper";

const ChatPage = () => {
  const { roomId, currentUser, connected, setConnected, setRoomId, setCurrentUser } = useChatContext();
  const navigate = useNavigate();
  const canvasRef = useRef(null);
  const animRef = useRef(null);

  useEffect(() => {
    if (!connected) navigate("/");
  }, [connected, roomId, currentUser]);

  /* ── Green grid lines background ── */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let W, H;

    const resize = () => {
      W = canvas.width = window.innerWidth;
      H = canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    /* glowing intersection dots */
    let dots = [];
    const CELL = 48;
    const buildDots = () => {
      dots = [];
      const cols = Math.ceil(W / CELL) + 1;
      const rows = Math.ceil(H / CELL) + 1;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (Math.random() < 0.12) {
            dots.push({
              x: c * CELL,
              y: r * CELL,
              phase: Math.random() * Math.PI * 2,
              speed: Math.random() * 0.02 + 0.008,
            });
          }
        }
      }
    };
    buildDots();

    /* slow-moving radial glow blobs */
    const glows = Array.from({ length: 4 }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      vx: (Math.random() - 0.5) * 0.25,
      vy: (Math.random() - 0.5) * 0.25,
      r: Math.random() * 280 + 180,
    }));

    let t = 0;

    const draw = () => {
      t += 0.012;
      ctx.clearRect(0, 0, W, H);

      /* base background */
      ctx.fillStyle = "#020c06";
      ctx.fillRect(0, 0, W, H);

      /* slow radial glows underneath grid */
      glows.forEach(g => {
        g.x += g.vx; g.y += g.vy;
        if (g.x < -g.r) g.x = W + g.r;
        if (g.x > W + g.r) g.x = -g.r;
        if (g.y < -g.r) g.y = H + g.r;
        if (g.y > H + g.r) g.y = -g.r;
        const grad = ctx.createRadialGradient(g.x, g.y, 0, g.x, g.y, g.r);
        grad.addColorStop(0, "rgba(0,200,80,0.07)");
        grad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.beginPath();
        ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();
      });

      /* vertical grid lines */
      const cols = Math.ceil(W / CELL) + 1;
      for (let c = 0; c < cols; c++) {
        const x = c * CELL;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.strokeStyle = "rgba(0,200,80,0.07)";
        ctx.lineWidth = 0.5;
        ctx.stroke();
      }

      /* horizontal grid lines */
      const rows = Math.ceil(H / CELL) + 1;
      for (let r = 0; r < rows; r++) {
        const y = r * CELL;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.strokeStyle = "rgba(0,200,80,0.07)";
        ctx.lineWidth = 0.5;
        ctx.stroke();
      }

      /* pulsing intersection dots */
      dots.forEach(d => {
        d.phase += d.speed;
        const blink = (Math.sin(d.phase) + 1) / 2;
        const alpha = 0.15 + blink * 0.55;
        const r = 1.2 + blink * 1.8;

        /* outer glow */
        const glow = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, r * 5);
        glow.addColorStop(0, `rgba(0,230,100,${alpha * 0.35})`);
        glow.addColorStop(1, "rgba(0,0,0,0)");
        ctx.beginPath();
        ctx.arc(d.x, d.y, r * 5, 0, Math.PI * 2);
        ctx.fillStyle = glow;
        ctx.fill();

        /* dot center */
        ctx.beginPath();
        ctx.arc(d.x, d.y, r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(80,255,140,${alpha})`;
        ctx.fill();
      });

      /* vignette */
      const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.18, W / 2, H / 2, H * 0.88);
      vig.addColorStop(0, "rgba(0,0,0,0)");
      vig.addColorStop(1, "rgba(0,0,0,0.65)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);

      animRef.current = requestAnimationFrame(draw);
    };

    draw();
    return () => {
      cancelAnimationFrame(animRef.current);
      window.removeEventListener("resize", resize);
    };
  }, []);

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const inputRef = useRef(null);
  const chatBoxRef = useRef(null);
  const [stompClient, setStompClient] = useState(null);

  useEffect(() => {
    async function loadMessages() {
      try { setMessages(await getMessagess(roomId)); } catch {}
    }
    if (connected) loadMessages();
  }, []);

  useEffect(() => {
    if (chatBoxRef.current) {
      chatBoxRef.current.scroll({ top: chatBoxRef.current.scrollHeight, behavior: "smooth" });
    }
  }, [messages]);

  useEffect(() => {
    if (!connected) return;
    const sock = new SockJS(`${baseURL}/chat`);
    const client = Stomp.over(sock);
    client.connect({}, () => {
      setStompClient(client);
      toast.success("Connected to room");
      client.subscribe(`/topic/room/${roomId}`, (msg) => {
        setMessages((prev) => [...prev, JSON.parse(msg.body)]);
      });
    });
  }, [roomId]);

  const sendMessage = () => {
    if (stompClient && connected && input.trim()) {
      stompClient.send(`/app/sendMessage/${roomId}`, {}, JSON.stringify({ sender: currentUser, content: input, roomId }));
      setInput("");
    }
  };

  function handleLogout() {
    stompClient.disconnect();
    setConnected(false);
    setRoomId("");
    setCurrentUser("");
    navigate("/");
  }

  function getAvatarColor(name) {
    const colors = ["#00e676","#69f0ae","#00c853","#b9f6ca","#1de9b6","#a5d6a7","#43a047","#66bb6a"];
    let h = 0;
    for (let i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h);
    return colors[Math.abs(h) % colors.length];
  }

  function getInitials(name) {
    return name?.slice(0, 2).toUpperCase() || "??";
  }

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=DM+Sans:wght@300;400;500&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }

        .cp-wrap {
          position: fixed;
          inset: 0;
          background: #020c06;
        }

        .cp-canvas {
          position: fixed;
          inset: 0;
          width: 100%; height: 100%;
          z-index: 0;
          display: block;
        }

        .cp-root {
          position: fixed;
          inset: 0;
          display: flex;
          flex-direction: column;
          background: transparent;
          font-family: 'DM Sans', sans-serif;
          z-index: 1;
        }

        /* ── HEADER ── */
        .cp-header {
          position: relative;
          z-index: 10;
          background: rgba(2, 12, 6, 0.82);
          backdrop-filter: blur(22px);
          -webkit-backdrop-filter: blur(22px);
          border-bottom: 1px solid rgba(0, 220, 100, 0.1);
          box-shadow: 0 1px 0 rgba(0,220,100,0.05);
        }

        .cp-header::after {
          content: '';
          position: absolute;
          bottom: -1px; left: 10%; right: 10%;
          height: 1px;
          background: linear-gradient(90deg, transparent, rgba(0,220,100,0.3), transparent);
        }

        .cp-header-row1 {
          height: 60px;
          display: flex;
          align-items: center;
          padding: 0 20px;
          gap: 12px;
        }

        .cp-header-row2 {
          display: none;
          align-items: center;
          gap: 8px;
          padding: 0 16px 10px;
        }

        .cp-header-logo {
          font-family: 'Syne', sans-serif;
          font-weight: 800;
          font-size: 1.15rem;
          color: #fff;
          letter-spacing: -0.02em;
          flex-shrink: 0;
        }
        .cp-header-logo span { color: #00e676; }

        .cp-vdivider {
          width: 1px; height: 22px;
          background: rgba(0,220,100,0.15);
          flex-shrink: 0;
        }

        .cp-chip {
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 4px 12px;
          border-radius: 999px;
          background: rgba(0,220,100,0.06);
          border: 1px solid rgba(0,220,100,0.12);
          font-size: 0.8rem;
          color: rgba(255,255,255,0.55);
          white-space: nowrap;
          overflow: hidden;
          max-width: 200px;
        }
        .cp-chip strong { color: rgba(0,230,118,0.9); font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

        .cp-chip-dot {
          width: 7px; height: 7px;
          border-radius: 50%;
          background: #00e676;
          box-shadow: 0 0 8px #00e676, 0 0 16px rgba(0,230,118,0.4);
          flex-shrink: 0;
          animation: blink 2s ease-in-out infinite;
        }
        @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0.35} }

        .cp-spacer { flex: 1; }

        .cp-logout-btn {
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 8px 16px;
          border: 1px solid rgba(239,68,68,0.3);
          border-radius: 999px;
          background: rgba(239,68,68,0.08);
          color: rgba(239,68,68,0.8);
          font-family: 'DM Sans', sans-serif;
          font-size: 0.82rem;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.2s ease;
          white-space: nowrap;
          flex-shrink: 0;
        }
        .cp-logout-btn:hover {
          background: rgba(239,68,68,0.18);
          color: #f87171;
          border-color: rgba(239,68,68,0.5);
          transform: translateY(-1px);
        }
        .cp-logout-label { display: inline; }

        @media (max-width: 600px) {
          .cp-header-row1 { height: 52px; padding: 0 14px; }
          .cp-header-row2 { display: flex; }
          .cp-chip-desktop { display: none; }
          .cp-vdivider { display: none; }
          .cp-logout-btn { width: 36px; height: 36px; padding: 0; border-radius: 50%; justify-content: center; }
          .cp-logout-label { display: none; }
          .cp-messages { padding-top: 106px !important; }
        }

        /* ── MESSAGES ── */
        .cp-messages {
          position: relative;
          z-index: 1;
          flex: 1;
          overflow-y: auto;
          padding: 76px 0 90px;
          scroll-behavior: smooth;
        }
        .cp-messages::-webkit-scrollbar { width: 3px; }
        .cp-messages::-webkit-scrollbar-track { background: transparent; }
        .cp-messages::-webkit-scrollbar-thumb { background: rgba(0,220,100,0.15); border-radius: 4px; }

        .cp-messages-inner {
          max-width: 720px;
          margin: 0 auto;
          padding: 0 16px;
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .cp-msg-row {
          display: flex;
          align-items: flex-end;
          gap: 8px;
          animation: msgIn 0.28s cubic-bezier(0.16, 1, 0.3, 1) both;
        }
        @keyframes msgIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        .cp-msg-row.own { flex-direction: row-reverse; }

        .cp-avatar {
          width: 30px; height: 30px;
          border-radius: 50%;
          display: flex; align-items: center; justify-content: center;
          font-size: 0.68rem; font-weight: 700;
          color: #020c06;
          flex-shrink: 0;
          font-family: 'Syne', sans-serif;
          box-shadow: 0 0 10px rgba(0,220,100,0.25);
        }

        .cp-bubble-wrap {
          max-width: 72%;
          display: flex; flex-direction: column; gap: 3px;
        }
        .cp-msg-row.own .cp-bubble-wrap { align-items: flex-end; }

        .cp-sender-name { font-size: 0.7rem; color: rgba(0,220,100,0.45); padding: 0 4px; }

        .cp-bubble {
          padding: 9px 14px;
          border-radius: 18px;
          font-size: 0.92rem;
          line-height: 1.5;
          word-break: break-word;
        }
        .cp-bubble.other {
          background: rgba(255,255,255,0.055);
          border: 1px solid rgba(255,255,255,0.07);
          color: rgba(255,255,255,0.88);
          border-bottom-left-radius: 5px;
          backdrop-filter: blur(8px);
        }
        .cp-bubble.own {
          background: rgba(0,200,80,0.14);
          border: 1px solid rgba(0,220,100,0.25);
          color: #e8ffe8;
          border-bottom-right-radius: 5px;
          backdrop-filter: blur(8px);
          box-shadow: 0 0 16px rgba(0,220,100,0.08);
        }

        .cp-bubble-time { font-size: 0.67rem; color: rgba(255,255,255,0.18); padding: 0 4px; }

        /* ── INPUT BAR ── */
        .cp-input-bar {
          position: relative;
          z-index: 10;
          padding: 10px 16px 14px;
          background: rgba(2, 12, 6, 0.88);
          backdrop-filter: blur(22px);
          -webkit-backdrop-filter: blur(22px);
          border-top: 1px solid rgba(0,220,100,0.08);
        }
        .cp-input-bar::before {
          content: '';
          position: absolute;
          top: 0; left: 15%; right: 15%;
          height: 1px;
          background: linear-gradient(90deg, transparent, rgba(0,220,100,0.2), transparent);
        }

        .cp-input-inner {
          max-width: 720px;
          margin: 0 auto;
          display: flex;
          align-items: center;
          gap: 8px;
          background: rgba(0, 40, 18, 0.55);
          border: 1px solid rgba(0,220,100,0.28);
          border-radius: 14px;
          padding: 5px 6px 5px 14px;
          transition: border-color 0.25s, box-shadow 0.25s, background 0.25s;
          box-shadow: 0 0 0 1px rgba(0,220,100,0.06), inset 0 1px 0 rgba(0,220,100,0.06);
        }
        .cp-input-inner:focus-within {
          background: rgba(0, 55, 24, 0.7);
          border-color: rgba(0,220,100,0.65);
          box-shadow: 0 0 0 3px rgba(0,220,100,0.14), 0 0 28px rgba(0,220,100,0.12), inset 0 1px 0 rgba(0,220,100,0.12);
        }

        .cp-text-input {
          flex: 1; min-width: 0;
          background: none; border: none; outline: none;
          color: #e8ffe8;
          font-family: 'DM Sans', sans-serif;
          font-size: 0.95rem;
          line-height: 1.5;
          padding: 6px 0;
        }
        .cp-text-input::placeholder { color: rgba(0,220,100,0.38); }

        .cp-icon-btn {
          width: 36px; height: 36px;
          border-radius: 9px; border: none;
          display: flex; align-items: center; justify-content: center;
          cursor: pointer; transition: all 0.2s ease;
          flex-shrink: 0;
          color: rgba(0,220,100,0.3);
          background: transparent;
        }
        .cp-icon-btn:hover { background: rgba(0,220,100,0.07); color: rgba(0,220,100,0.6); }

        .cp-send-btn {
          width: 36px; height: 36px;
          border-radius: 9px; border: none;
          display: flex; align-items: center; justify-content: center;
          cursor: pointer; transition: all 0.2s ease; flex-shrink: 0;
          background: linear-gradient(135deg, #00e676, #00c853);
          color: #020c06;
          box-shadow: 0 2px 12px rgba(0,230,118,0.35);
        }
        .cp-send-btn:hover { transform: scale(1.08); box-shadow: 0 4px 20px rgba(0,230,118,0.5); }
        .cp-send-btn:active { transform: scale(0.96); }

        .cp-empty {
          display: flex; flex-direction: column;
          align-items: center; justify-content: center;
          gap: 12px; padding: 60px 20px;
          color: rgba(0,220,100,0.2);
        }
        .cp-empty-icon { font-size: 2.5rem; opacity: 0.4; }
        .cp-empty-text { font-size: 0.88rem; text-align: center; }
      `}</style>

      <div className="cp-wrap">
        <canvas ref={canvasRef} className="cp-canvas" />

        <div className="cp-root">
          {/* ── HEADER ── */}
          <header className="cp-header">
            <div className="cp-header-row1">
              <div className="cp-header-logo">Msg<span>Karo</span></div>
              <div className="cp-vdivider" />
              <div className="cp-chip cp-chip-desktop">
                <div className="cp-chip-dot" />
                <span># <strong>{roomId}</strong></span>
              </div>
              <div className="cp-chip cp-chip-desktop">
                <span style={{fontSize:13}}>👤</span>
                <strong>{currentUser}</strong>
              </div>
              <div className="cp-spacer" />
              <button className="cp-logout-btn" onClick={handleLogout} title="Leave Room">
                <MdLogout size={15} />
                <span className="cp-logout-label">Leave Room</span>
              </button>
            </div>
            <div className="cp-header-row2">
              <div className="cp-chip">
                <div className="cp-chip-dot" />
                <span># <strong>{roomId}</strong></span>
              </div>
              <div className="cp-chip">
                <span style={{fontSize:13}}>👤</span>
                <strong>{currentUser}</strong>
              </div>
            </div>
          </header>

          {/* ── MESSAGES ── */}
          <main className="cp-messages" ref={chatBoxRef}>
            <div className="cp-messages-inner">
              {messages.length === 0 && (
                <div className="cp-empty">
                  <div className="cp-empty-icon">💬</div>
                  <div className="cp-empty-text">No messages yet.<br />Be the first to say something!</div>
                </div>
              )}
              {messages.map((msg, i) => {
                const isOwn = msg.sender === currentUser;
                return (
                  <div key={i} className={`cp-msg-row ${isOwn ? "own" : ""}`}>
                    <div className="cp-avatar" style={{ background: getAvatarColor(msg.sender) }} title={msg.sender}>
                      {getInitials(msg.sender)}
                    </div>
                    <div className="cp-bubble-wrap">
                      {!isOwn && <span className="cp-sender-name">{msg.sender}</span>}
                      <div className={`cp-bubble ${isOwn ? "own" : "other"}`}>{msg.content}</div>
                      <span className="cp-bubble-time">{timeAgo(msg.timeStamp)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </main>

          {/* ── INPUT BAR ── */}
          <div className="cp-input-bar">
            <div className="cp-input-inner">
              <input
                className="cp-text-input"
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
                type="text"
                placeholder={`Message #${roomId}...`}
              />
              <button className="cp-icon-btn" title="Attach file"><MdAttachFile size={18} /></button>
              <button className="cp-send-btn" onClick={sendMessage} title="Send"><MdSend size={16} /></button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default ChatPage;