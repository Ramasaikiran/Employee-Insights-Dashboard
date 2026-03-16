import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useVirtualization } from "../hooks/useVirtualization";
import { MOCK_EMPLOYEES } from "../data/mockData";

const CONTAINER_HEIGHT = 520;
const ROW_HEIGHT = 64;

const normalizeRows = (json) => {
  const raw = Array.isArray(json)
    ? json
    : json?.data || json?.employees || json?.records || json?.result || [];
  if (!Array.isArray(raw) || raw.length === 0) return null;
  return raw.map((r, i) => ({
    id:         r.id ?? r.emp_id ?? r.employee_id ?? r.ID ?? r.EmployeeId ?? (i + 1),
    name:       r.name ?? r.Name ?? r.employee_name ?? r.EmployeeName ?? r.emp_name ?? "Unknown",
    department: r.department ?? r.Department ?? r.dept ?? r.Dept ?? "—",
    city:       r.city ?? r.City ?? r.location ?? r.Location ?? "—",
    salary:     Number(r.salary ?? r.Salary ?? r.ctc ?? r.CTC ?? 0),
    status:     r.status ?? r.Status ?? r.employment_status ?? "Active",
    email:      r.email ?? r.Email ?? r.emp_email ?? "—",
    phone:      r.phone ?? r.Phone ?? r.mobile ?? r.Mobile ?? r.contact ?? "—",
  }));
};

export default function List() {
  const [allData, setAllData] = useState([]);
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [usingMock, setUsingMock] = useState(false);
  const [search, setSearch] = useState("");
  const { logout, user } = useAuth();
  const navigate = useNavigate();
  const containerRef = useRef(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await fetch(
          "https://backend.jotish.in/backend_dev/gettabledata.php",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username: "test", password: "123456" }),
          }
        );
        const json = await res.json();
        const rows = normalizeRows(json);
        if (rows && rows.length > 0) {
          setAllData(rows);
          setData(rows);
        } else {
          setAllData(MOCK_EMPLOYEES);
          setData(MOCK_EMPLOYEES);
          setUsingMock(true);
        }
      } catch {
        setAllData(MOCK_EMPLOYEES);
        setData(MOCK_EMPLOYEES);
        setUsingMock(true);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  useEffect(() => {
    if (!search.trim()) {
      setData(allData);
    } else {
      const q = search.toLowerCase();
      setData(
        allData.filter(
          (r) =>
            r.name.toLowerCase().includes(q) ||
            r.city.toLowerCase().includes(q) ||
            r.department.toLowerCase().includes(q)
        )
      );
    }
  }, [search, allData]);

  const { totalHeight, offsetY, visibleRows, handleScroll } = useVirtualization(data, CONTAINER_HEIGHT);

  // ─────────────────────────────────────────────────────────────────────────
  // INTENTIONAL BUG (documented in README):
  //
  // This useEffect attaches a scroll listener that calculates scroll percentage.
  // `data` is captured at mount time via closure. When data changes (e.g. user
  // types in search box and filters rows), the `data.length` inside the handler
  // remains stale — it still refers to the original full dataset, causing an
  // incorrect percentage calculation.
  //
  // Location: src/pages/List.jsx, this useEffect block.
  // Fix: add `data` to the dependency array.
  // ─────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // BUG: `data` captured at mount — stale after search filter changes data
    const logScrollPercent = () => {
      const maxScroll = data.length * ROW_HEIGHT - CONTAINER_HEIGHT; // stale!
      const pct = maxScroll > 0
        ? ((container.scrollTop / maxScroll) * 100).toFixed(1)
        : 0;
      console.debug(`[VList] scroll=${pct}% (stale data.length=${data.length})`);
    };

    container.addEventListener("scroll", logScrollPercent, { passive: true });
    return () => container.removeEventListener("scroll", logScrollPercent);
  }, []); // ← INTENTIONAL BUG: `data` is missing from deps

  return (
    <div className="min-h-screen grid-bg" style={{ background: "var(--bg)" }}>
      <div className="scan-line" />

      <nav
        className="flex items-center justify-between px-8 py-4 sticky top-0 z-50"
        style={{
          borderBottom: "1px solid var(--border)",
          background: "rgba(15,20,32,0.85)",
          backdropFilter: "blur(12px)",
        }}
      >
        <div className="flex items-center gap-3">
          <Diamond />
          <span style={{ fontFamily: "'Syne',sans-serif", fontWeight: 700, color: "var(--text)" }}>
            Employee<span style={{ color: "var(--accent)" }}>DB</span>
          </span>
        </div>
        <div className="flex items-center gap-4">
          {usingMock && (
            <span className="text-xs px-2 py-0.5 rounded" style={{
              fontFamily: "'DM Mono',monospace",
              color: "#ffd166",
              background: "rgba(255,209,102,0.1)",
              border: "1px solid rgba(255,209,102,0.3)",
            }}>
              demo data
            </span>
          )}
          <span className="text-xs" style={{ fontFamily: "'DM Mono',monospace", color: "var(--text-dim)" }}>
            {user?.username}
          </span>
          <Btn onClick={logout} label="logout →" />
        </div>
      </nav>

      <div className="max-w-6xl mx-auto px-8 py-8">
        <div className="fade-up flex items-end justify-between mb-8">
          <div>
            <p className="text-xs tracking-widest mb-1" style={{ fontFamily: "'DM Mono',monospace", color: "var(--accent)" }}>
              SYSTEM / RECORDS
            </p>
            <h1 style={{ fontFamily: "'Syne',sans-serif", fontSize: "2rem", fontWeight: 800, color: "var(--text)" }}>
              Employee Registry
            </h1>
          </div>
          <div className="text-right">
            <div className="text-3xl font-bold" style={{ fontFamily: "'DM Mono',monospace", color: "var(--accent)" }}>
              {data.length}
            </div>
            <div className="text-xs" style={{ fontFamily: "'DM Mono',monospace", color: "var(--text-dim)" }}>
              records
            </div>
          </div>
        </div>

        <div className="mb-5 fade-up" style={{ animationDelay: "0.1s" }}>
          <div className="relative max-w-sm">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm" style={{ color: "var(--text-dim)" }}>⌕</span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, city, department..."
              className="w-full pl-8 pr-4 py-2 text-sm rounded outline-none"
              style={{ background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text)", fontFamily: "'DM Mono',monospace" }}
              onFocus={(e) => (e.target.style.borderColor = "var(--accent)")}
              onBlur={(e) => (e.target.style.borderColor = "var(--border)")}
            />
          </div>
        </div>

        <div className="rounded-lg overflow-hidden fade-up" style={{ border: "1px solid var(--border)", animationDelay: "0.15s" }}>
          {/* Header */}
          <div
            className="grid text-xs tracking-widest px-6 py-3"
            style={{
              gridTemplateColumns: "2fr 1.5fr 1.5fr 1fr 1fr 80px",
              background: "var(--surface)",
              borderBottom: "1px solid var(--border)",
              fontFamily: "'DM Mono',monospace",
              color: "var(--accent)",
            }}
          >
            <span>EMPLOYEE</span>
            <span>DEPARTMENT</span>
            <span>CITY</span>
            <span>SALARY</span>
            <span>STATUS</span>
            <span></span>
          </div>

          {loading && <LoadingState msg="Fetching records..." />}

          {!loading && data.length === 0 && (
            <div className="py-10 text-center" style={{ background: "var(--surface)", color: "var(--text-dim)", fontFamily: "'DM Mono',monospace", fontSize: "0.8rem" }}>
              No records found.
            </div>
          )}

          {!loading && data.length > 0 && (
            <div
              ref={containerRef}
              onScroll={handleScroll}
              style={{ height: CONTAINER_HEIGHT, overflowY: "scroll", background: "var(--surface)" }}
            >
              {/* Spacer holds true scroll height */}
              <div style={{ height: totalHeight, position: "relative" }}>
                {/* Absolutely positioned rendered rows only */}
                <div style={{ position: "absolute", top: offsetY, width: "100%" }}>
                  {visibleRows.map((row) => (
                    <div
                      key={row.id}
                      className="grid items-center px-6 transition-colors cursor-pointer"
                      style={{
                        gridTemplateColumns: "2fr 1.5fr 1.5fr 1fr 1fr 80px",
                        height: ROW_HEIGHT,
                        borderBottom: "1px solid var(--border)",
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(0,229,255,0.04)")}
                      onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                      onClick={() => navigate(`/details/${row.id}`)}
                    >
                      <div className="flex items-center gap-3">
                        <Avatar name={row.name} />
                        <div>
                          <div className="text-sm font-medium" style={{ color: "var(--text)" }}>{row.name}</div>
                          <div className="text-xs" style={{ fontFamily: "'DM Mono',monospace", color: "var(--text-dim)" }}>
                            #{String(row.id).padStart(4, "0")}
                          </div>
                        </div>
                      </div>
                      <div className="text-sm" style={{ color: "var(--text-dim)" }}>{row.department}</div>
                      <div className="text-sm" style={{ fontFamily: "'DM Mono',monospace", color: "var(--text)" }}>{row.city}</div>
                      <div className="text-sm" style={{ fontFamily: "'DM Mono',monospace", color: "#00d68f" }}>
                        ₹{row.salary.toLocaleString("en-IN")}
                      </div>
                      <StatusBadge status={row.status} />
                      <button
                        className="text-xs px-2 py-1 rounded"
                        style={{ fontFamily: "'DM Mono',monospace", color: "var(--accent)", border: "1px solid var(--border)", background: "transparent", cursor: "pointer" }}
                        onClick={(e) => { e.stopPropagation(); navigate(`/details/${row.id}`); }}
                      >
                        view →
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {!loading && data.length > 0 && (
          <div className="mt-3 flex gap-6 text-xs" style={{ fontFamily: "'DM Mono',monospace", color: "var(--text-dim)" }}>
            <span>total: {data.length} rows</span>
            <span>rendered: {visibleRows.length} rows</span>
            <span>row height: {ROW_HEIGHT}px</span>
            <span>buffer: 5</span>
          </div>
        )}
      </div>
    </div>
  );
}

function Avatar({ name }) {
  const initials = String(name).split(" ").slice(0, 2).map((n) => n[0]).join("").toUpperCase();
  const colors = ["#00e5ff", "#ffd166", "#00d68f", "#ff4d6d", "#a78bfa"];
  const color = colors[(initials.charCodeAt(0) || 0) % colors.length];
  return (
    <div className="flex-shrink-0 flex items-center justify-center rounded text-xs font-bold"
      style={{ width: 32, height: 32, background: color + "22", border: `1px solid ${color}44`, color, fontFamily: "'Syne',sans-serif" }}>
      {initials || "?"}
    </div>
  );
}

function StatusBadge({ status }) {
  const s = String(status).toLowerCase();
  const active = s === "active" || s === "1";
  return (
    <span className="text-xs px-2 py-0.5 rounded-full"
      style={{
        fontFamily: "'DM Mono',monospace",
        background: active ? "rgba(0,214,143,0.1)" : "rgba(255,77,109,0.1)",
        border: `1px solid ${active ? "rgba(0,214,143,0.3)" : "rgba(255,77,109,0.3)"}`,
        color: active ? "#00d68f" : "#ff4d6d",
      }}>
      {active ? "active" : "inactive"}
    </span>
  );
}

function LoadingState({ msg }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16" style={{ background: "var(--surface)" }}>
      <div className="flex gap-1">
        {[0,1,2].map((i) => (
          <div key={i} className="w-1.5 h-1.5 rounded-full"
            style={{ background: "var(--accent)", animation: `dot 1s ease ${i * 0.2}s infinite` }} />
        ))}
        <style>{`@keyframes dot{0%,100%{opacity:.2}50%{opacity:1}}`}</style>
      </div>
      <span style={{ fontFamily: "'DM Mono',monospace", color: "var(--text-dim)", fontSize: "0.8rem" }}>{msg}</span>
    </div>
  );
}

function Btn({ onClick, label }) {
  return (
    <button onClick={onClick}
      className="text-xs px-3 py-1 rounded transition-colors"
      style={{ fontFamily: "'DM Mono',monospace", color: "var(--accent)", border: "1px solid var(--accent)", background: "transparent", cursor: "pointer" }}
      onMouseEnter={(e) => (e.target.style.background = "rgba(0,229,255,0.1)")}
      onMouseLeave={(e) => (e.target.style.background = "transparent")}>
      {label}
    </button>
  );
}

function Diamond() {
  return (
    <div className="w-5 h-5 pulse-glow"
      style={{ background: "var(--accent)", clipPath: "polygon(50% 0%,100% 50%,50% 100%,0% 50%)" }} />
  );
}
