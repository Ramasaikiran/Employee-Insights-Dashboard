import { useState, useRef, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { MOCK_EMPLOYEES } from "../data/mockData";

const normalizeRows = (json) => {
  const raw = Array.isArray(json) ? json : json?.data || json?.employees || json?.records || json?.result || [];
  if (!Array.isArray(raw) || raw.length === 0) return null;
  return raw.map((r, i) => ({
    id:         r.id ?? r.emp_id ?? r.employee_id ?? r.ID ?? (i + 1),
    name:       r.name ?? r.Name ?? r.employee_name ?? r.emp_name ?? "Unknown",
    department: r.department ?? r.Department ?? r.dept ?? "—",
    city:       r.city ?? r.City ?? r.location ?? "—",
    salary:     Number(r.salary ?? r.Salary ?? r.ctc ?? 0),
    status:     r.status ?? r.Status ?? "Active",
    email:      r.email ?? r.Email ?? r.emp_email ?? "—",
    phone:      r.phone ?? r.Phone ?? r.mobile ?? "—",
  }));
};

export default function Details() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);
  const [phase, setPhase] = useState("idle");
  const [photoDataURL, setPhotoDataURL] = useState(null);
  const [mergedDataURL, setMergedDataURL] = useState(null);

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const photoCanvasRef = useRef(null);
  const sigCanvasRef = useRef(null);
  const isDrawingRef = useRef(false);
  const lastPosRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch(
          "https://backend.jotish.in/backend_dev/gettabledata.php",
          { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: "test", password: "123456" }) }
        );
        const json = await res.json();
        const rows = normalizeRows(json) || MOCK_EMPLOYEES;
        setEmployee(rows.find((r) => String(r.id) === String(id)) || null);
      } catch {
        setEmployee(MOCK_EMPLOYEES.find((r) => String(r.id) === String(id)) || null);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  const startCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, facingMode: "user" } });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setPhase("camera");
    } catch (err) {
      alert("Camera unavailable: " + err.message);
    }
  }, []);

  const capturePhoto = useCallback(() => {
    const video = videoRef.current;
    const canvas = photoCanvasRef.current;
    if (!video || !canvas) return;
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    canvas.getContext("2d").drawImage(video, 0, 0);
    setPhotoDataURL(canvas.toDataURL("image/png"));
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setPhase("signing");
  }, []);

  useEffect(() => {
    if (phase !== "signing" || !sigCanvasRef.current || !photoCanvasRef.current) return;
    const sig = sigCanvasRef.current;
    sig.width = photoCanvasRef.current.width;
    sig.height = photoCanvasRef.current.height;
    sig.getContext("2d").clearRect(0, 0, sig.width, sig.height);
  }, [phase]);

  const getPos = (e, canvas) => {
    const rect = canvas.getBoundingClientRect();
    const sx = canvas.width / rect.width;
    const sy = canvas.height / rect.height;
    const cx = e.touches ? e.touches[0].clientX : e.clientX;
    const cy = e.touches ? e.touches[0].clientY : e.clientY;
    return { x: (cx - rect.left) * sx, y: (cy - rect.top) * sy };
  };

  const startDraw = useCallback((e) => {
    e.preventDefault();
    isDrawingRef.current = true;
    lastPosRef.current = getPos(e, sigCanvasRef.current);
  }, []);

  const draw = useCallback((e) => {
    e.preventDefault();
    if (!isDrawingRef.current) return;
    const canvas = sigCanvasRef.current;
    const ctx = canvas.getContext("2d");
    const pos = getPos(e, canvas);
    ctx.beginPath();
    ctx.moveTo(lastPosRef.current.x, lastPosRef.current.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.strokeStyle = "#00e5ff";
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
    lastPosRef.current = pos;
  }, []);

  const stopDraw = useCallback(() => { isDrawingRef.current = false; }, []);
  const clearSig = useCallback(() => {
    const c = sigCanvasRef.current;
    if (c) c.getContext("2d").clearRect(0, 0, c.width, c.height);
  }, []);

  // ─────────────────────────────────────────────────────────────────
  // BLOB MERGE: two canvas layers composited onto a third canvas.
  //
  // Layer 1 — photoCanvasRef: the webcam snapshot (drawImage from video)
  // Layer 2 — sigCanvasRef:   signature strokes drawn over the photo
  //
  // A third off-DOM canvas (mergeCanvas) draws both layers in order,
  // then toDataURL('image/png') produces the final Base64 Blob string.
  // Persisted to localStorage keyed by employee id.
  // ─────────────────────────────────────────────────────────────────
  const mergeAndSave = useCallback(() => {
    const photo = photoCanvasRef.current;
    const sig = sigCanvasRef.current;
    if (!photo || !sig) return;

    const merge = document.createElement("canvas");
    merge.width = photo.width;
    merge.height = photo.height;
    const ctx = merge.getContext("2d");

    const img = new Image();
    img.onload = () => {
      ctx.drawImage(img, 0, 0);       // layer 1: photo
      ctx.drawImage(sig, 0, 0);       // layer 2: signature overlay
      const merged = merge.toDataURL("image/png");
      setMergedDataURL(merged);
      try { localStorage.setItem(`eid_audit_${id}`, merged); } catch {}
      setPhase("done");
    };
    img.src = photo.toDataURL("image/png");
  }, [id]);

  useEffect(() => () => { streamRef.current?.getTracks().forEach((t) => t.stop()); }, []);

  if (loading) return <Center><LoadingDots /></Center>;
  if (!employee) return (
    <Center>
      <span style={{ color: "#ff4d6d", fontFamily: "'DM Mono',monospace" }}>Employee #{id} not found.</span>
      <button onClick={() => navigate("/list")} style={{ color: "var(--accent)", fontFamily: "'DM Mono',monospace", marginTop: 12, background: "none", border: "none", cursor: "pointer" }}>← back</button>
    </Center>
  );

  return (
    <div className="min-h-screen grid-bg" style={{ background: "var(--bg)" }}>
      <div className="scan-line" />
      <nav className="flex items-center justify-between px-8 py-4 sticky top-0 z-50"
        style={{ borderBottom: "1px solid var(--border)", background: "rgba(15,20,32,0.9)", backdropFilter: "blur(12px)" }}>
        <button onClick={() => navigate("/list")} style={{ fontFamily: "'DM Mono',monospace", color: "var(--accent)", background: "none", border: "none", cursor: "pointer", fontSize: "0.875rem" }}>
          ← Registry
        </button>
        <span className="text-xs tracking-widest" style={{ fontFamily: "'DM Mono',monospace", color: "var(--text-dim)" }}>
          IDENTITY VERIFICATION / #{String(id).padStart(4, "0")}
        </span>
      </nav>

      <div className="max-w-5xl mx-auto px-8 py-8 grid grid-cols-2 gap-8">
        {/* Left column: info + controls */}
        <div className="fade-up space-y-6">
          <div>
            <p className="text-xs tracking-widest mb-1" style={{ fontFamily: "'DM Mono',monospace", color: "var(--accent)" }}>EMPLOYEE PROFILE</p>
            <h1 style={{ fontFamily: "'Syne',sans-serif", fontSize: "1.8rem", fontWeight: 800, color: "var(--text)" }}>{employee.name}</h1>
          </div>

          <div className="rounded-lg p-5 space-y-3" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
            {[
              ["ID", `#${String(id).padStart(4, "0")}`],
              ["Department", employee.department],
              ["City", employee.city],
              ["Salary", `₹${employee.salary.toLocaleString("en-IN")}`],
              ["Email", employee.email],
              ["Phone", employee.phone],
            ].map(([label, val]) => (
              <div key={label} className="flex justify-between items-center">
                <span className="text-xs" style={{ fontFamily: "'DM Mono',monospace", color: "var(--text-dim)" }}>{label}</span>
                <span className="text-sm" style={{ fontFamily: "'DM Mono',monospace", color: "var(--text)" }}>{val}</span>
              </div>
            ))}
          </div>

          <div className="space-y-3">
            {phase === "idle" && (
              <ActionBtn onClick={startCamera} label="⊙ Open Camera" bg="var(--accent)" color="#000" />
            )}
            {phase === "camera" && (
              <ActionBtn onClick={capturePhoto} label="◎ Capture Photo" bg="#ffd166" color="#000" />
            )}
            {phase === "signing" && (
              <div className="flex gap-3">
                <ActionBtn onClick={clearSig} label="✕ Clear Sig" bg="var(--surface)" color="var(--text-dim)" border="1px solid var(--border)" />
                <ActionBtn onClick={mergeAndSave} label="✓ Merge & Save" bg="#00d68f" color="#000" />
              </div>
            )}
            {phase === "done" && (
              <ActionBtn onClick={() => navigate(`/analytics/${id}`)} label="→ View Analytics" bg="var(--accent)" color="#000" />
            )}
          </div>

          {phase === "signing" && (
            <p className="text-xs text-center" style={{ fontFamily: "'DM Mono',monospace", color: "var(--text-dim)" }}>
              Draw your signature over the photo — mouse or touch
            </p>
          )}
        </div>

        {/* Right column: camera / canvas */}
        <div className="fade-up" style={{ animationDelay: "0.1s" }}>
          <canvas ref={photoCanvasRef} style={{ display: "none" }} />

          {phase === "idle" && (
            <EmptyCamera />
          )}
          {phase === "camera" && (
            <div className="rounded-lg overflow-hidden" style={{ border: "1px solid var(--accent)" }}>
              <video ref={videoRef} autoPlay playsInline muted style={{ width: "100%", display: "block" }} />
            </div>
          )}
          {phase === "signing" && photoDataURL && (
            <div className="relative rounded-lg overflow-hidden" style={{ border: "1px solid var(--accent)" }}>
              <img src={photoDataURL} alt="captured" style={{ width: "100%", display: "block" }} />
              <canvas
                ref={sigCanvasRef}
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%", cursor: "crosshair", touchAction: "none" }}
                onMouseDown={startDraw} onMouseMove={draw} onMouseUp={stopDraw} onMouseLeave={stopDraw}
                onTouchStart={startDraw} onTouchMove={draw} onTouchEnd={stopDraw}
              />
              <div className="absolute bottom-2 left-2 text-xs px-2 py-0.5 rounded"
                style={{ background: "rgba(0,229,255,0.2)", border: "1px solid rgba(0,229,255,0.4)", color: "var(--accent)", fontFamily: "'DM Mono',monospace", pointerEvents: "none" }}>
                ✎ sign here
              </div>
            </div>
          )}
          {phase === "done" && mergedDataURL && (
            <div className="space-y-3">
              <div className="rounded-lg overflow-hidden" style={{ border: "1px solid #00d68f" }}>
                <img src={mergedDataURL} alt="Audit" style={{ width: "100%", display: "block" }} />
              </div>
              <div className="text-xs text-center px-3 py-2 rounded"
                style={{ background: "rgba(0,214,143,0.1)", border: "1px solid rgba(0,214,143,0.3)", color: "#00d68f", fontFamily: "'DM Mono',monospace" }}>
                ✓ Audit image — photo + signature merged
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ActionBtn({ onClick, label, bg, color, border }) {
  return (
    <button onClick={onClick} className="w-full py-3 rounded text-sm font-semibold tracking-widest uppercase transition-all"
      style={{ background: bg, color, border: border || "none", fontFamily: "'DM Mono',monospace", cursor: "pointer" }}>
      {label}
    </button>
  );
}

function EmptyCamera() {
  return (
    <div className="rounded-lg flex flex-col items-center justify-center"
      style={{ height: 360, background: "var(--surface)", border: "1px dashed var(--border)" }}>
      <div className="text-5xl mb-4" style={{ color: "var(--border)" }}>⊙</div>
      <p className="text-sm" style={{ fontFamily: "'DM Mono',monospace", color: "var(--text-dim)" }}>Camera preview</p>
    </div>
  );
}

function Center({ children }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4" style={{ background: "var(--bg)" }}>
      {children}
    </div>
  );
}

function LoadingDots() {
  return (
    <div className="flex gap-1.5">
      {[0,1,2].map((i) => (
        <div key={i} className="w-2 h-2 rounded-full"
          style={{ background: "var(--accent)", animation: `d 1s ease ${i*0.2}s infinite` }} />
      ))}
      <style>{`@keyframes d{0%,100%{opacity:.2}50%{opacity:1}}`}</style>
    </div>
  );
}
