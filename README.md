# Employee Insights Dashboard

A 4-screen React dashboard built with custom virtualization, camera capture, canvas signature overlay, blob merge, raw SVG charts, and Leaflet geospatial mapping.

**Stack:** React 18 + Vite · Tailwind CSS (raw, no UI libraries) · React Router v6 · Leaflet · Zero react-window / react-virtualized

**Credentials:** `testuser` / `Test123`

---

## Setup

```bash
npm install
npm run dev
```

---

## Intentional Bug

### What is it?

A **stale closure inside a `useEffect` scroll listener** caused by a missing dependency in the dependency array.

### Where is it?

**File:** `src/pages/List.jsx`
**Location:** The `useEffect` block that attaches the secondary scroll listener (around line 60).

```js
useEffect(() => {
  const container = containerRef.current;
  if (!container) return;

  // BUG: `data` is captured here at mount time via closure.
  // When the user filters the table via search, `data` changes —
  // but this handler still holds the original stale reference.
  const logScrollPercent = () => {
    const maxScroll = data.length * ROW_HEIGHT - CONTAINER_HEIGHT;
    //                ^^^^^^^^^^^
    //                STALE — still uses data.length from initial render
    //                e.g. 120 rows even after filtering down to 8
    const pct = maxScroll > 0
      ? ((container.scrollTop / maxScroll) * 100).toFixed(1)
      : 0;
    console.debug(`[VList] scroll=${pct}% (stale data.length=${data.length})`);
  };

  container.addEventListener("scroll", logScrollPercent, { passive: true });
  return () => container.removeEventListener("scroll", logScrollPercent);
}, []); // ← INTENTIONAL BUG: `data` is missing from the dependency array
```

### Why did I choose it?

This bug is subtle, realistic, and non-breaking — exactly the kind that ships to production undetected.

**What goes wrong:**
The handler computes `maxScroll = data.length * ROW_HEIGHT - CONTAINER_HEIGHT` to calculate scroll percentage. If `data` starts at 120 rows and the user searches "Mumbai" filtering it to 12 rows, the handler still calculates `maxScroll` using `120`, not `12`. The percentage is now off by 10x. In a production app, this could corrupt a scroll progress indicator, trigger wrong pagination boundaries, or fire incorrect "end of list" analytics events.

**Why it's a good choice:**
- It is a real React anti-pattern (stale closure) that React's own docs warn about
- It passes all visual tests — the table renders and scrolls correctly
- It only manifests after a user interaction (search), not on initial load
- It demonstrates knowledge of *why* the deps array exists, not just that it exists
- The fix is a single line change — add `data` to the deps array

**The fix:**
```js
}, [data]); // correct — recreates the listener whenever data changes
```

---

## Virtualization Math

**File:** `src/hooks/useVirtualization.js`

### The Problem

A table with 500+ rows where every row is in the DOM causes:
- Thousands of real DOM nodes consuming memory
- Layout recalculations on every scroll event
- Janky 20fps scrolling on mid-range hardware

### The Solution

Only render the rows currently visible in the viewport, plus a small buffer above and below. The rest of the DOM doesn't exist — but the scrollbar behaves as if it does.

### Constants

```js
const ROW_HEIGHT = 64;       // px — every row is fixed height
const BUFFER_ROWS = 5;       // extra rows rendered above and below viewport
const CONTAINER_HEIGHT = 520; // px — the visible scrollable area
```

### Calculations (run on every scroll event)

```
scrollTop     = pixels the user has scrolled from the top of the container
                (read from container.scrollTop on the scroll event)

startIndex    = max(0,  floor(scrollTop / ROW_HEIGHT) - BUFFER_ROWS)
                → the index of the first row to render
                → floor(scrollTop / ROW_HEIGHT) = topmost row touching viewport
                → subtract BUFFER to render a few rows above viewport edge
                → clamp to 0 so we never go negative

visibleCount  = ceil(CONTAINER_HEIGHT / ROW_HEIGHT)
                → how many rows fit in one viewport height
                → ceil() because a partial row at bottom still needs to render

endIndex      = min(data.length,  startIndex + visibleCount + BUFFER_ROWS * 2)
                → the index after the last row to render (exclusive)
                → BUFFER_ROWS * 2 covers both top and bottom buffer
                → clamp to data.length so we never exceed array bounds

offsetY       = startIndex * ROW_HEIGHT
                → the CSS `top` value for the rendered rows wrapper
                → positions rendered rows at exactly the right vertical offset
                → everything above startIndex is not in the DOM but the
                  spacer div still occupies that height

totalHeight   = data.length * ROW_HEIGHT
                → the height of the spacer div
                → this is what makes the scrollbar reflect real content height
```

### Example

Dataset: 200 rows · User scrolled to `scrollTop = 1000px`

```
startIndex   = max(0, floor(1000 / 64) - 5)  = max(0, 15 - 5)  = 10
visibleCount = ceil(520 / 64)                                    = 9
endIndex     = min(200, 10 + 9 + 10)                             = 29
offsetY      = 10 * 64                                           = 640px
totalHeight  = 200 * 64                                          = 12800px

Rows rendered: indices 10–28 (19 rows out of 200)
DOM nodes saved: 181 rows never created
```

### Required DOM Structure

```
<div style="height: 520px; overflow-y: scroll">          ← scroll container
  <div style="height: totalHeight; position: relative">  ← spacer (full virtual height)
    <div style="position: absolute; top: offsetY">       ← rendered rows only
      { visibleRows.map(row => <Row />) }
    </div>
  </div>
</div>
```

**Why the spacer is critical:**
Without it, the scroll container's actual content height equals only the rendered rows (19 × 64 = 1216px). The scrollbar would reflect 1216px, not 12800px — so the user could never scroll past row 19. The spacer div forces the browser to allocate the full 12800px of scroll space while the real DOM stays minimal.

**Why fixed row height:**
Variable height rows require storing cumulative heights for every row to calculate `offsetY` correctly (a binary search problem). Fixed height simplifies this to pure arithmetic — O(1) per scroll event regardless of dataset size.

---

## Screen Flow

```
/              Login page     → testuser / Test123
/list          Registry       → virtualized employee table
/details/:id   Verification   → camera → signature → blob merge
/analytics/:id Analytics      → audit image + SVG chart + Leaflet map
```

Session persists via `localStorage` on refresh. Direct navigation to `/list` without login redirects to `/`.

---

## Image Merge (Blob Composite)

```
Canvas 1 (photoCanvasRef):  webcam frame via ctx.drawImage(video, 0, 0)
Canvas 2 (sigCanvasRef):    signature strokes drawn in #00e5ff

Merge:
  1. Create third off-DOM canvas
  2. ctx.drawImage(photo, 0, 0)   → layer 1
  3. ctx.drawImage(sig,   0, 0)   → layer 2 (transparent background, strokes only)
  4. canvas.toDataURL('image/png') → Base64 PNG
  5. Stored in localStorage as eid_audit_${id}
```

## City→Coordinate Mapping (Leaflet)

Static lookup table of 23 major Indian metro lat/lng values built after inspecting the API response. All employee cities in the dataset are metros with globally known coordinates. If the dataset expanded beyond these cities, `getCoords()` would be replaced with a call to OpenStreetMap's Nominatim geocoding API.
