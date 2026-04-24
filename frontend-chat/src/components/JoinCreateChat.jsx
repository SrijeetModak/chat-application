import React, { useState, useEffect, useRef } from "react";
import toast from "react-hot-toast";
import { createRoomApi, joinChatApi } from "../services/RoomService";
import useChatContext from "../context/ChatContext";
import { useNavigate } from "react-router";

const JoinCreateChat = () => {
  const [detail, setDetail] = useState({ roomId: "", userName: "" });
  const [activeTab, setActiveTab] = useState("join");
  const [loading, setLoading] = useState(false);
  const canvasRef = useRef(null);
  const animRef = useRef(null);

  const { setRoomId, setCurrentUser, setConnected } = useChatContext();
  const navigate = useNavigate();

  /* ── Firefly forest background ── */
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

    const TREE_COUNT = 18;
    const trees = Array.from({ length: TREE_COUNT }, (_, i) => ({
      x: (window.innerWidth / TREE_COUNT) * i + (Math.random() - 0.5) * (window.innerWidth / TREE_COUNT),
      h: Math.random() * 220 + 160,
      w: Math.random() * 28 + 14,
      layer: Math.random(),
    })).sort((a, b) => a.layer - b.layer);

    const fogs = Array.from({ length: 7 }, () => ({
      x: Math.random() * window.innerWidth,
      y: window.innerHeight * (0.72 + Math.random() * 0.22),
      w: Math.random() * 320 + 180,
      h: Math.random() * 55 + 30,
      speed: (Math.random() - 0.5) * 0.18,
      alpha: Math.random() * 0.07 + 0.03,
    }));

    const FF_COUNT = 90;
    const fireflies = Array.from({ length: FF_COUNT }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight * 0.85 + window.innerHeight * 0.05,
      tx: Math.random() * window.innerWidth,
      ty: Math.random() * window.innerHeight * 0.85,
      speed: Math.random() * 0.4 + 0.15,
      blinkPhase: Math.random() * Math.PI * 2,
      blinkSpeed: Math.random() * 0.025 + 0.012,
      blinkDuration: Math.random() * 0.4 + 0.3,
      r: Math.random() * 1.6 + 0.7,
      hue: Math.random() * 40 + 75,
      wanderTimer: Math.random() * 180,
      wanderInterval: Math.random() * 220 + 120,
    }));

    let t = 0;

    const drawTree = (x, h, w, alpha) => {
      ctx.beginPath();
      ctx.moveTo(x - w * 0.12, H);
      ctx.lineTo(x - w * 0.08, H - h * 0.35);
      ctx.lineTo(x + w * 0.08, H - h * 0.35);
      ctx.lineTo(x + w * 0.12, H);
      ctx.closePath();
      ctx.fillStyle = `rgba(2,8,4,${alpha})`;
      ctx.fill();
      for (let l = 0; l < 3; l++) {
        const ly = H - h * (0.28 + l * 0.26);
        const lw = w * (1 - l * 0.18);
        const lh = h * 0.38;
        ctx.beginPath();
        ctx.moveTo(x, ly - lh);
        ctx.lineTo(x - lw, ly);
        ctx.lineTo(x + lw, ly);
        ctx.closePath();
        ctx.fillStyle = `rgba(2,${6 + l * 2},3,${alpha})`;
        ctx.fill();
      }
    };

    const draw = () => {
      t += 0.016;
      ctx.clearRect(0, 0, W, H);

      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#010a03");
      sky.addColorStop(0.45, "#020e05");
      sky.addColorStop(0.78, "#031206");
      sky.addColorStop(1, "#010a03");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      const moon = ctx.createRadialGradient(W * 0.82, H * 0.12, 0, W * 0.82, H * 0.12, H * 0.35);
      moon.addColorStop(0, "rgba(180,255,190,0.045)");
      moon.addColorStop(0.5, "rgba(80,200,100,0.018)");
      moon.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = moon;
      ctx.fillRect(0, 0, W, H);

      const scaleX = W / window.innerWidth;
      trees.filter(tr => tr.layer < 0.5).forEach(tr => drawTree(tr.x * scaleX, tr.h, tr.w, 0.82));

      fogs.forEach(fg => {
        fg.x += fg.speed;
        if (fg.x > W + fg.w) fg.x = -fg.w;
        if (fg.x < -fg.w) fg.x = W + fg.w;
        const g = ctx.createRadialGradient(fg.x, fg.y, 0, fg.x, fg.y, fg.w * 0.6);
        g.addColorStop(0, `rgba(10,40,18,${fg.alpha * 1.8})`);
        g.addColorStop(0.5, `rgba(5,22,10,${fg.alpha})`);
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.beginPath();
        ctx.ellipse(fg.x, fg.y, fg.w, fg.h, 0, 0, Math.PI * 2);
        ctx.fillStyle = g;
        ctx.fill();
      });

      trees.filter(tr => tr.layer >= 0.5).forEach(tr => drawTree(tr.x * scaleX, tr.h, tr.w, 0.96));

      fireflies.forEach(ff => {
        ff.wanderTimer++;
        if (ff.wanderTimer > ff.wanderInterval) {
          ff.tx = Math.random() * W;
          ff.ty = H * 0.08 + Math.random() * H * 0.78;
          ff.wanderTimer = 0;
          ff.wanderInterval = Math.random() * 220 + 100;
        }
        const dx = ff.tx - ff.x;
        const dy = ff.ty - ff.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > 1) {
          ff.x += (dx / dist) * ff.speed * (0.6 + 0.4 * Math.sin(t + ff.blinkPhase));
          ff.y += (dy / dist) * ff.speed * (0.6 + 0.4 * Math.cos(t * 0.7 + ff.blinkPhase));
        }

        ff.blinkPhase += ff.blinkSpeed;
        const raw = (Math.sin(ff.blinkPhase) + 1) / 2;
        const blink = raw > (1 - ff.blinkDuration)
          ? Math.pow((raw - (1 - ff.blinkDuration)) / ff.blinkDuration, 0.6)
          : 0;
        if (blink < 0.02) return;

        const haloR = ff.r * (10 + blink * 14);
        const halo = ctx.createRadialGradient(ff.x, ff.y, 0, ff.x, ff.y, haloR);
        halo.addColorStop(0, `hsla(${ff.hue},95%,68%,${blink * 0.22})`);
        halo.addColorStop(0.4, `hsla(${ff.hue},90%,52%,${blink * 0.10})`);
        halo.addColorStop(1, "hsla(0,0%,0%,0)");
        ctx.beginPath();
        ctx.arc(ff.x, ff.y, haloR, 0, Math.PI * 2);
        ctx.fillStyle = halo;
        ctx.fill();

        const coreR = ff.r * (2.2 + blink * 2.5);
        const core = ctx.createRadialGradient(ff.x, ff.y, 0, ff.x, ff.y, coreR);
        core.addColorStop(0, `hsla(${ff.hue + 15},100%,92%,${blink * 0.95})`);
        core.addColorStop(0.5, `hsla(${ff.hue},95%,65%,${blink * 0.55})`);
        core.addColorStop(1, "hsla(0,0%,0%,0)");
        ctx.beginPath();
        ctx.arc(ff.x, ff.y, coreR, 0, Math.PI * 2);
        ctx.fillStyle = core;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(ff.x, ff.y, ff.r * blink, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${ff.hue + 20},100%,95%,${blink})`;
        ctx.fill();
      });

      const vig = ctx.createRadialGradient(W / 2, H * 0.42, H * 0.05, W / 2, H * 0.5, H * 0.88);
      vig.addColorStop(0, "rgba(0,0,0,0)");
      vig.addColorStop(0.6, "rgba(0,0,0,0.15)");
      vig.addColorStop(1, "rgba(0,0,0,0.72)");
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

  function handleFormInputChange(e) {
    setDetail({ ...detail, [e.target.name]: e.target.value });
  }

  function validateForm() {
    if (!detail.roomId || !detail.userName) {
      toast.error("Please fill in all fields");
      return false;
    }
    return true;
  }

  async function joinChat() {
    if (!validateForm()) return;
    setLoading(true);
    try {
      const room = await joinChatApi(detail.roomId);
      toast.success("Joined room!");
      setCurrentUser(detail.userName);
      setRoomId(room.roomId);
      setConnected(true);
      navigate("/chat");
    } catch (error) {
      toast.error(error.status === 400 ? error.response.data : "Error joining room");
    } finally {
      setLoading(false);
    }
  }

  async function createRoom() {
    if (!validateForm()) return;
    setLoading(true);
    try {
      const response = await createRoomApi(detail.roomId);
      toast.success("Room created!");
      setCurrentUser(detail.userName);
      setRoomId(response.roomId);
      setConnected(true);
      navigate("/chat");
    } catch (error) {
      toast.error(error.status === 400 ? "Room already exists!" : "Error creating room");
    } finally {
      setLoading(false);
    }
  }

  const handleSubmit = () => (activeTab === "join" ? joinChat() : createRoom());

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=DM+Sans:wght@300;400;500&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }

        .jcc-wrap {
          position: fixed;
          inset: 0;
          background: #010a03;
          display: flex;
          align-items: center;
          justify-content: center;
          font-family: 'DM Sans', sans-serif;
          overflow: auto;
        }

        .jcc-canvas {
          position: fixed;
          inset: 0;
          width: 100%;
          height: 100%;
          z-index: 0;
          display: block;
        }

        .jcc-card {
          position: relative;
          z-index: 10;
          width: 100%;
          max-width: 420px;
          margin: 1rem;
          background: rgba(3, 18, 8, 0.72);
          border: 1px solid rgba(0, 220, 100, 0.15);
          border-radius: 24px;
          backdrop-filter: blur(28px);
          -webkit-backdrop-filter: blur(28px);
          padding: 40px 36px;
          box-shadow:
            0 0 0 1px rgba(0, 220, 100, 0.06),
            0 0 60px rgba(0, 180, 70, 0.08),
            0 32px 64px rgba(0, 0, 0, 0.7),
            inset 0 1px 0 rgba(0, 220, 100, 0.1);
          animation: cardIn 0.7s cubic-bezier(0.16, 1, 0.3, 1) both;
        }

        @keyframes cardIn {
          from { opacity: 0; transform: translateY(28px) scale(0.96); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }

        .jcc-card::before {
          content: '';
          position: absolute;
          top: 0; left: 15%; right: 15%;
          height: 1px;
          background: linear-gradient(90deg, transparent, rgba(0,230,100,0.5), transparent);
          border-radius: 1px;
        }

        .jcc-logo-wrap {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 6px;
        }

        .jcc-logo-icon {
          width: 42px; height: 42px;
          background: linear-gradient(135deg, rgba(0,220,100,0.25), rgba(0,180,80,0.15));
          border: 1px solid rgba(0,220,100,0.3);
          border-radius: 13px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 20px;
          box-shadow: 0 0 18px rgba(0,220,100,0.2), inset 0 1px 0 rgba(0,220,100,0.2);
        }

        .jcc-logo-text {
          font-family: 'Syne', sans-serif;
          font-weight: 800;
          font-size: 1.5rem;
          color: #fff;
          letter-spacing: -0.02em;
        }
        .jcc-logo-text span { color: #00e676; }

        .jcc-tagline {
          font-size: 0.8rem;
          color: rgba(255,255,255,0.3);
          margin-bottom: 28px;
          padding-left: 2px;
          letter-spacing: 0.02em;
        }

        .jcc-tabs {
          display: flex;
          background: rgba(0,0,0,0.3);
          border-radius: 12px;
          padding: 4px;
          margin-bottom: 24px;
          border: 1px solid rgba(0,220,100,0.08);
        }
        .jcc-tab {
          flex: 1;
          padding: 9px 0;
          border: none;
          border-radius: 9px;
          font-family: 'DM Sans', sans-serif;
          font-size: 0.85rem;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.25s ease;
          background: transparent;
          color: rgba(255,255,255,0.35);
        }
        .jcc-tab.active {
          background: rgba(0,220,100,0.12);
          color: #00e676;
          border: 1px solid rgba(0,220,100,0.22);
          box-shadow: 0 0 14px rgba(0,220,100,0.1);
        }
        .jcc-tab:not(.active):hover { color: rgba(255,255,255,0.6); background: rgba(255,255,255,0.04); }

        .jcc-field { margin-bottom: 16px; }
        .jcc-label {
          display: block;
          font-size: 0.74rem;
          font-weight: 500;
          color: rgba(0,220,100,0.6);
          text-transform: uppercase;
          letter-spacing: 0.1em;
          margin-bottom: 8px;
        }
        .jcc-input-wrap { position: relative; }
        .jcc-input-icon {
          position: absolute;
          left: 14px; top: 50%;
          transform: translateY(-50%);
          color: rgba(0,220,100,0.35);
          font-size: 14px;
          pointer-events: none;
        }
        .jcc-input {
          width: 100%;
          padding: 12px 14px 12px 40px;
          background: rgba(0,0,0,0.35);
          border: 1px solid rgba(0,220,100,0.12);
          border-radius: 12px;
          color: #e8ffe8;
          font-family: 'DM Sans', sans-serif;
          font-size: 0.95rem;
          outline: none;
          transition: all 0.2s ease;
        }
        .jcc-input::placeholder { color: rgba(255,255,255,0.18); }
        .jcc-input:focus {
          border-color: rgba(0,220,100,0.45);
          background: rgba(0,220,100,0.05);
          box-shadow: 0 0 0 3px rgba(0,220,100,0.08), 0 0 20px rgba(0,220,100,0.06);
        }

        .jcc-btn {
          width: 100%;
          margin-top: 8px;
          padding: 13px;
          border: none;
          border-radius: 12px;
          font-family: 'Syne', sans-serif;
          font-size: 0.95rem;
          font-weight: 700;
          letter-spacing: 0.02em;
          cursor: pointer;
          transition: all 0.22s ease;
          position: relative;
          overflow: hidden;
          background: linear-gradient(135deg, #6effa0, #00e676);
          color: #021508;
          box-shadow: 0 4px 22px rgba(110,255,160,0.38), 0 0 44px rgba(110,255,160,0.1);
          border: 1px solid rgba(110,255,160,0.28);
        }
        .jcc-btn:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 8px 32px rgba(110,255,160,0.55), 0 0 60px rgba(110,255,160,0.16);
          filter: brightness(1.06);
        }
        .jcc-btn:active:not(:disabled) { transform: translateY(0); }
        .jcc-btn:disabled { opacity: 0.55; cursor: not-allowed; }
        .jcc-btn-inner { display: flex; align-items: center; justify-content: center; gap: 8px; }

        .jcc-hint { text-align: center; margin-top: 18px; font-size: 0.78rem; color: rgba(255,255,255,0.2); }
        .jcc-hint button {
          background: none; border: none;
          color: rgba(0,220,100,0.7);
          cursor: pointer; font-size: inherit;
          font-family: inherit;
          text-decoration: underline;
          text-underline-offset: 2px;
        }
        .jcc-hint button:hover { color: #00e676; }

        @keyframes spin { to { transform: rotate(360deg); } }
        .jcc-spinner {
          width: 17px; height: 17px;
          border: 2px solid rgba(0,0,0,0.25);
          border-top-color: rgba(0,0,0,0.8);
          border-radius: 50%;
          animation: spin 0.7s linear infinite;
        }
      `}</style>

      <div className="jcc-wrap">
        <canvas ref={canvasRef} className="jcc-canvas" />

        <div className="jcc-card">
          <div className="jcc-logo-wrap">
            <div className="jcc-logo-icon">💬</div>
            <div className="jcc-logo-text">Msg<span>Karo</span></div>
          </div>
          <p className="jcc-tagline">Real-time rooms. Zero friction.</p>

          <div className="jcc-tabs">
            <button className={`jcc-tab ${activeTab === "join" ? "active" : ""}`} onClick={() => setActiveTab("join")}>Join Room</button>
            <button className={`jcc-tab ${activeTab === "create" ? "active" : ""}`} onClick={() => setActiveTab("create")}>Create Room</button>
          </div>

          <div className="jcc-field">
            <label className="jcc-label">Your Name</label>
            <div className="jcc-input-wrap">
              <span className="jcc-input-icon">👤</span>
              <input className="jcc-input" type="text" name="userName" value={detail.userName} onChange={handleFormInputChange} placeholder="How should we call you?" autoComplete="off" />
            </div>
          </div>

          <div className="jcc-field">
            <label className="jcc-label">{activeTab === "join" ? "Room ID" : "New Room ID"}</label>
            <div className="jcc-input-wrap">
              <span className="jcc-input-icon">#</span>
              <input className="jcc-input" type="text" name="roomId" value={detail.roomId} onChange={handleFormInputChange} placeholder={activeTab === "join" ? "Enter room ID" : "Choose a room ID"} autoComplete="off" onKeyDown={(e) => e.key === "Enter" && handleSubmit()} />
            </div>
          </div>

          <button className="jcc-btn" onClick={handleSubmit} disabled={loading}>
            <span className="jcc-btn-inner">
              {loading ? <span className="jcc-spinner" /> : <><span>{activeTab === "join" ? "⚡" : "✦"}</span><span>{activeTab === "join" ? "Join Room" : "Create Room"}</span></>}
            </span>
          </button>

          <p className="jcc-hint">
            {activeTab === "join"
              ? <>No room yet? <button onClick={() => setActiveTab("create")}>Create one</button></>
              : <>Have a room ID? <button onClick={() => setActiveTab("join")}>Join it</button></>}
          </p>
        </div>
      </div>
    </>
  );
};

export default JoinCreateChat;