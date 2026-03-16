import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";

export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username || !password) {
      setError("All fields required.");
      return;
    }
    setLoading(true);
    setError("");
    // slight delay for effect
    await new Promise((r) => setTimeout(r, 600));
    const result = login(username, password);
    if (result.success) {
      navigate("/list");
    } else {
      setError(result.error);
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen grid-bg flex items-center justify-center relative overflow-hidden"
      style={{ background: "var(--bg)" }}
    >
      <div className="scan-line" />

      {/* corner decorations */}
      <Corner pos="top-0 left-0" />
      <Corner pos="top-0 right-0" rotate />
      <Corner pos="bottom-0 left-0" rotateY />
      <Corner pos="bottom-0 right-0" rotateXY />

      {/* Glow orb */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(ellipse 60% 50% at 50% 50%, rgba(0,229,255,0.04) 0%, transparent 70%)",
        }}
      />

      <div className="fade-up w-full max-w-md px-6">
        {/* Header */}
        <div className="mb-10">
          <div className="flex items-center gap-3 mb-6">
            <div
              className="w-8 h-8 pulse-glow"
              style={{
                background: "var(--accent)",
                clipPath: "polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)",
              }}
            />
            <span
              className="text-xs tracking-[0.3em] uppercase"
              style={{ color: "var(--accent)", fontFamily: "'DM Mono', monospace" }}
            >
              Employee Insights
            </span>
          </div>
          <h1
            style={{
              fontFamily: "'Syne', sans-serif",
              fontSize: "2.5rem",
              fontWeight: 800,
              lineHeight: 1.1,
              color: "var(--text)",
            }}
          >
            Access
            <br />
            <span style={{ color: "var(--accent)" }}>Dashboard</span>
          </h1>
          <p
            className="mt-3 text-sm"
            style={{ color: "var(--text-dim)", fontFamily: "'DM Mono', monospace" }}
          >
            Authenticated access only. Verify identity to continue.
          </p>
        </div>

        {/* Form */}
        <div
          className="p-6 rounded-lg"
          style={{
            background: "var(--surface)",
            border: "1px solid var(--border)",
          }}
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <Field
              label="USERNAME"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="testuser"
            />
            <Field
              label="PASSWORD"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />

            {error && (
              <div
                className="text-sm px-3 py-2 rounded"
                style={{
                  background: "rgba(255,77,109,0.1)",
                  border: "1px solid rgba(255,77,109,0.3)",
                  color: "#ff4d6d",
                  fontFamily: "'DM Mono', monospace",
                }}
              >
                ⚠ {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded font-semibold text-sm tracking-widest uppercase transition-all duration-200"
              style={{
                background: loading ? "var(--border)" : "var(--accent)",
                color: loading ? "var(--text-dim)" : "#000",
                fontFamily: "'DM Mono', monospace",
                cursor: loading ? "not-allowed" : "pointer",
                border: "none",
              }}
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <Spinner /> Authenticating...
                </span>
              ) : (
                "→ Authenticate"
              )}
            </button>
          </form>
        </div>

        {/* hint */}
        <p
          className="mt-4 text-center text-xs"
          style={{ color: "var(--text-dim)", fontFamily: "'DM Mono', monospace" }}
        >
          demo: testuser / Test123
        </p>
      </div>
    </div>
  );
}

function Field({ label, type, value, onChange, placeholder }) {
  return (
    <div>
      <label
        className="block text-xs mb-1 tracking-widest"
        style={{ color: "var(--accent)", fontFamily: "'DM Mono', monospace" }}
      >
        {label}
      </label>
      <input
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className="w-full px-3 py-2 rounded text-sm outline-none transition-all duration-200"
        style={{
          background: "var(--bg)",
          border: "1px solid var(--border)",
          color: "var(--text)",
          fontFamily: "'DM Mono', monospace",
        }}
        onFocus={(e) => (e.target.style.borderColor = "var(--accent)")}
        onBlur={(e) => (e.target.style.borderColor = "var(--border)")}
      />
    </div>
  );
}

function Spinner() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 14 14"
      style={{ animation: "spin 0.8s linear infinite" }}
    >
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      <circle
        cx="7"
        cy="7"
        r="5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeDasharray="20 10"
      />
    </svg>
  );
}

function Corner({ pos, rotate, rotateY, rotateXY }) {
  const transform = rotate
    ? "rotate(90deg)"
    : rotateY
    ? "scaleX(-1)"
    : rotateXY
    ? "rotate(180deg)"
    : "none";
  return (
    <div
      className={`absolute ${pos} w-12 h-12`}
      style={{ transform }}
    >
      <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
        <path d="M4 44 L4 4 L44 4" stroke="rgba(0,229,255,0.2)" strokeWidth="1" />
        <circle cx="4" cy="4" r="2" fill="rgba(0,229,255,0.4)" />
      </svg>
    </div>
  );
}
