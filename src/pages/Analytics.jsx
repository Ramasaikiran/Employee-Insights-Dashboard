import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { MOCK_EMPLOYEES } from "../data/mockData";

// City→coordinate static lookup — built from API data inspection.
// All cities in the dataset are major Indian metros with known lat/lng.
// If dataset expands beyond these, a geocoding API call would be needed.
const CITY_COORDS = {
  "Mumbai":        [19.076,  72.877],
  "Delhi":         [28.704,  77.102],
  "Bangalore":     [12.971,  77.594],
  "Bengaluru":     [12.971,  77.594],
  "Hyderabad":     [17.385,  78.486],
  "Chennai":       [13.083,  80.270],
  "Pune":          [18.520,  73.856],
  "Kolkata":       [22.572,  88.363],
  "Ahmedabad":     [23.022,  72.571],
  "Jaipur":        [26.912,  75.787],
  "Surat":         [21.170,  72.831],
  "Lucknow":       [26.850,  80.949],
  "Nagpur":        [21.145,  79.088],
  "Indore":        [22.719,  75.857],
  "Bhopal":        [23.259,  77.412],
  "Chandigarh":    [30.733,  76.779],
  "Gurgaon":       [28.459,  77.026],
  "Noida":         [28.535,  77.391],
  "Coimbatore":    [11.016,  76.955],
  "Kochi":         [9.931,   76.267],
  "Visakhapatnam": [17.686,  83.218],
  "Patna":         [25.594,  85.137],
  "Vadodara":      [22.307,  73.181],
};

const getCoords = (city) => {
  if (!city) return null;
  const k = Object.keys(CITY_COORDS).find((c) => c.toLowerCase() === String(city).trim().toLowerCase());
  return k ? CITY_COORDS[k] : null;
};

const normalizeRows = (json) => {
  const raw = Array.isArray(json) ? json : json?.data || json?.employees || json?.records || json?.result || [];
  if (!Array.isArray(raw) || raw.length === 0) return null;
  return raw.map((r, i) => ({
    id:     r.id ?? r.emp_id ?? (i + 1),
    city:   r.city ?? r.City ?? r.location ?? "Unknown",
    salary: Number(r.salary ?? r.Salary ?? r.ctc ?? 0),
  }));
};

const buildCityStats = (rows) =>
  rows.reduce((acc, r) => {
    const c = r.city || "Unknown";
    if (!acc[c]) acc[c] = { total: 0, count: 0 };
    acc[c].total += r.salary;
    acc[c].count += 1;
    return acc;
  }, {});

export default function Analytics() {
  const { id } = useParams();
  const navigate = useNavigate();
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const [auditImage, setAuditImage] = useState(null);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setAuditImage(localStorage.getItem(`eid_audit_${id}`) || null);
  }, [id]);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch("https://backend.jotish.in/backend_dev/gettabledata.php",
          { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: "test", password: "123456" }) });
        const json = await res.json();
        setRows(normalizeRows(json) || MOCK_EMPLOYEES);
      } catch {
        setRows(MOCK_EMPLOYEES);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  // Build Leaflet map once rows loaded
  useEffect(() => {
    if (loading || !mapContainerRef.current || mapRef.current) return;
    const map = L.map(mapContainerRef.current, { center: [20.5, 78.9], zoom: 5 });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenStreetMap contributors",
    }).addTo(map);

    const cityStats = buildCityStats(rows);
    const maxCount = Math.max(...Object.values(cityStats).map((v) => v.count));

    Object.entries(cityStats).forEach(([city, { total, count }]) => {
      const coords = getCoords(city);
      if (!coords) return;
      const size = Math.max(18, Math.min(52, 18 + (count / maxCount) * 34));
      const icon = L.divIcon({
        className: "",
        html: `<div style="width:${size}px;height:${size}px;border-radius:50%;
          background:rgba(0,229,255,0.18);border:2px solid #00e5ff;
          display:flex;align-items:center;justify-content:center;
          color:#00e5ff;font-size:9px;font-family:'DM Mono',monospace;
          box-shadow:0 0 14px rgba(0,229,255,0.35);">${count}</div>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
      });
      L.marker(coords, { icon }).addTo(map).bindPopup(
        `<div style="font-family:'DM Mono',monospace;font-size:11px;line-height:1.8">
          <strong>${city}</strong><br/>
          Employees: ${count}<br/>
          Avg: ₹${Math.round(total / count).toLocaleString("en-IN")}
        </div>`
      );
    });

    mapRef.current = map;
    return () => { if (mapRef.current) { mapRef.current.remove(); mapRef.current = null; } };
  }, [loading, rows]);

  const cityStats = buildCityStats(rows);
  const chartData = Object.entries(cityStats).sort((a, b) => b[1].total - a[1].total).slice(0, 10);

  const totalEmps = rows.length;
  const avgSalary = totalEmps ? Math.round(rows.reduce((s, r) => s + r.salary, 0) / totalEmps) : 0;
  const maxSalary = totalEmps ? Math.max(...rows.map((r) => r.salary)) : 0;
  const numCities = Object.keys(cityStats).length;

  return (
    <div className="min-h-screen grid-bg" style={{ background: "var(--bg)" }}>
      <div className="scan-line" />
      <nav className="flex items-center justify-between px-8 py-4 sticky top-0 z-50"
        style={{ borderBottom: "1px solid var(--border)", background: "rgba(15,20,32,0.9)", backdropFilter: "blur(12px)" }}>
        <button onClick={() => navigate("/list")} style={{ fontFamily: "'DM Mono',monospace", color: "var(--accent)", background: "none", border: "none", cursor: "pointer", fontSize: "0.875rem" }}>
          ← Registry
        </button>
        <span className="text-xs tracking-widest" style={{ fontFamily: "'DM Mono',monospace", color: "var(--text-dim)" }}>
          ANALYTICS / #{String(id).padStart(4, "0")}
        </span>
        <button onClick={() => navigate(`/details/${id}`)}
          className="text-xs px-3 py-1 rounded"
          style={{ fontFamily: "'DM Mono',monospace", color: "var(--text-dim)", border: "1px solid var(--border)", background: "transparent", cursor: "pointer" }}>
          re-verify
        </button>
      </nav>

      <div className="max-w-6xl mx-auto px-8 py-8 space-y-10">

        {/* Audit Image */}
        <section className="fade-up">
          <SectionHeader label="IDENTITY VERIFICATION" title="Audit Image" />
          <div className="mt-4 rounded-lg overflow-hidden" style={{ maxWidth: 480, border: auditImage ? "1px solid rgba(0,214,143,0.4)" : "1px dashed var(--border)" }}>
            {auditImage ? (
              <>
                <img src={auditImage} alt="Audit" style={{ width: "100%", display: "block" }} />
                <div className="text-xs px-4 py-2" style={{ background: "rgba(0,214,143,0.08)", color: "#00d68f", fontFamily: "'DM Mono',monospace", borderTop: "1px solid rgba(0,214,143,0.2)" }}>
                  ✓ Verified — photo + signature merged
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 gap-3" style={{ background: "var(--surface)" }}>
                <span style={{ fontSize: 32, color: "var(--border)" }}>⊘</span>
                <p className="text-sm" style={{ fontFamily: "'DM Mono',monospace", color: "var(--text-dim)" }}>
                  No audit image.{" "}
                  <button onClick={() => navigate(`/details/${id}`)}
                    style={{ color: "var(--accent)", background: "none", border: "none", cursor: "pointer", textDecoration: "underline", fontFamily: "inherit", fontSize: "inherit" }}>
                    Complete verification →
                  </button>
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Stats */}
        {!loading && (
          <section className="fade-up" style={{ animationDelay: "0.05s" }}>
            <SectionHeader label="SUMMARY" title="Quick Stats" />
            <div className="grid grid-cols-4 gap-4 mt-4">
              {[
                ["Total Employees", totalEmps],
                ["Cities Covered", numCities],
                ["Avg Salary", "₹" + avgSalary.toLocaleString("en-IN")],
                ["Max Salary", "₹" + maxSalary.toLocaleString("en-IN")],
              ].map(([label, value]) => (
                <StatCard key={label} label={label} value={String(value)} />
              ))}
            </div>
          </section>
        )}

        {/* SVG Chart */}
        <section className="fade-up" style={{ animationDelay: "0.1s" }}>
          <SectionHeader label="SALARY ANALYTICS" title="Total Salary Distribution by City" />
          {loading ? (
            <div className="mt-4 text-sm" style={{ fontFamily: "'DM Mono',monospace", color: "var(--text-dim)" }}>Loading...</div>
          ) : (
            <SalaryChart data={chartData} />
          )}
        </section>

        {/* Map */}
        <section className="fade-up" style={{ animationDelay: "0.2s" }}>
          <SectionHeader label="GEOSPATIAL" title="Employee Distribution" />
          <p className="text-xs mt-1 mb-4" style={{ fontFamily: "'DM Mono',monospace", color: "var(--text-dim)" }}>
            City→coordinate via static lookup table. Bubble size ∝ headcount. Popup shows avg salary.
          </p>
          <div ref={mapContainerRef} className="rounded-lg" style={{ height: 420, border: "1px solid var(--border)" }} />
        </section>
      </div>
    </div>
  );
}

// ─── Pure SVG bar chart — no Chart.js, no D3 ───────────────────────
function SalaryChart({ data }) {
  if (!data.length) return <p style={{ fontFamily: "'DM Mono',monospace", color: "var(--text-dim)", marginTop: 12 }}>No data.</p>;

  const W = 720, H = 280;
  const PAD = { top: 24, right: 20, bottom: 64, left: 74 };
  const cW = W - PAD.left - PAD.right;
  const cH = H - PAD.top - PAD.bottom;
  const maxVal = Math.max(...data.map(([, v]) => v.total));
  const bW = Math.floor(cW / data.length) - 6;
  const yTicks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="mt-4">
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", maxWidth: W, borderRadius: 8, background: "var(--surface)", border: "1px solid var(--border)" }}>
        {/* Gridlines + Y labels */}
        {yTicks.map((f) => {
          const y = PAD.top + cH * (1 - f);
          return (
            <g key={f}>
              <line x1={PAD.left} y1={y} x2={W - PAD.right} y2={y} stroke="var(--border)" strokeWidth="1" strokeDasharray="4 4" />
              <text x={PAD.left - 6} y={y + 4} textAnchor="end" fill="var(--text-dim)" fontSize="9" fontFamily="'DM Mono',monospace">
                ₹{Math.round((maxVal * f) / 100000)}L
              </text>
            </g>
          );
        })}

        {/* Bars */}
        {data.map(([city, { total, count }], i) => {
          const bH = (total / maxVal) * cH;
          const x = PAD.left + i * (bW + 6) + 3;
          const y = PAD.top + cH - bH;
          const hue = 180 + i * 15;
          return (
            <g key={city}>
              <rect x={x} y={y} width={bW} height={bH} rx={3}
                fill={`hsla(${hue},90%,58%,0.65)`} stroke={`hsla(${hue},90%,70%,0.9)`} strokeWidth="1">
                <title>{city} · ₹{total.toLocaleString("en-IN")} · {count} employees</title>
              </rect>
              <text x={x + bW / 2} y={y - 5} textAnchor="middle" fill="var(--text-dim)" fontSize="8" fontFamily="'DM Mono',monospace">
                {count}
              </text>
              <text x={x + bW / 2} y={H - PAD.bottom + 14} textAnchor="middle" fill="var(--text-dim)" fontSize="9" fontFamily="'DM Mono',monospace"
                transform={`rotate(-38, ${x + bW / 2}, ${H - PAD.bottom + 14})`}>
                {city.length > 9 ? city.slice(0, 9) + "." : city}
              </text>
            </g>
          );
        })}

        {/* Axes */}
        <line x1={PAD.left} y1={PAD.top} x2={PAD.left} y2={H - PAD.bottom} stroke="var(--border)" strokeWidth="1" />
        <line x1={PAD.left} y1={H - PAD.bottom} x2={W - PAD.right} y2={H - PAD.bottom} stroke="var(--border)" strokeWidth="1" />
        <text x={16} y={H / 2} textAnchor="middle" fill="var(--text-dim)" fontSize="9" fontFamily="'DM Mono',monospace"
          transform={`rotate(-90, 16, ${H / 2})`}>
          TOTAL SALARY
        </text>
      </svg>
      <p className="mt-2 text-xs" style={{ fontFamily: "'DM Mono',monospace", color: "var(--text-dim)" }}>
        Top {data.length} cities · numbers above bars = employee count · L = Lakh
      </p>
    </div>
  );
}

function StatCard({ label, value }) {
  return (
    <div className="rounded-lg p-4" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
      <div className="text-2xl font-bold mb-1" style={{ fontFamily: "'Syne',sans-serif", color: "var(--accent)" }}>{value}</div>
      <div className="text-xs" style={{ fontFamily: "'DM Mono',monospace", color: "var(--text-dim)" }}>{label}</div>
    </div>
  );
}

function SectionHeader({ label, title }) {
  return (
    <div>
      <p className="text-xs tracking-widest mb-0.5" style={{ fontFamily: "'DM Mono',monospace", color: "var(--accent)" }}>{label}</p>
      <h2 style={{ fontFamily: "'Syne',sans-serif", fontSize: "1.4rem", fontWeight: 700, color: "var(--text)" }}>{title}</h2>
    </div>
  );
}
