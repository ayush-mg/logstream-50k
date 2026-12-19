# LOGSTREAM 50K (LITE) — Zero-Jank Virtualized Terminal

Pure Vanilla HTML5, CSS3, and ES6+ JavaScript virtualized log inspector built for **Script Wars (20 Dec 2026)** — **Task 04 (Moderate, 200 pts)**.

## Live Demo & Repository

- **Repository:** https://github.com/ayush-mg/logstream-50k
- **Live Demo (Vercel):** https://logstream-50k.vercel.app/

## Screenshots

### 1. Live 50,000+ Log Stream, Sparkline & 48-Node Virtualizer

![LogStream 50K Live Stream](screenshot-stream.png)

### 2. Severity Filter, Regex Search & JSON Payload Inspector

![LogStream 50K Filter and Inspector](screenshot-filter.png)

### 3. 3D Perspective Stage, Scroll Ribbon & Jump to Latest

![LogStream 50K 3D Stage](screenshot-3dstage.png)

## Virtualization & Performance Architecture

- **Fixed 48-Node DOM Pool (`poolsize = 48`):** Pre-allocates 48 `.log-row` nodes once on startup and recycles them via GPU-composited `translate3d(0, y, 0)` transforms inside a full-height `#spacer` container (`filtered.length * 28px`). `document.querySelectorAll('.log-row').length` is strictly `48 <= 60` at all times.
- **50,000 Initial Logs + 25 Live Logs/Sec:** Generates 50,000 logs on load and streams 5 new logs every `200ms` (`25/sec`), batching DOM updates into a single `requestAnimationFrame` pass (`schedulerender`).
- **Safe XSS-Free Highlighting:** Uses `textContent` and `document.createTextNode` / `<mark>` splitting (`renderhighlighted`) — never `innerHTML`.
- **Sticky Auto-Scroll & Jump to Latest (`J`):** Automatically pins to the latest row, pauses immediately on upward user scroll, and reveals `Jump to Latest (J)`.
- **Severity Filtering, Keyword + Regex Search (`.*` / `R`), & Match Navigation:** Filters across historical and incoming logs by `ALL`, `INFO`, `WARN`, `ERROR`, `DEBUG`, supports invalid-regex error handling, and jumps directly to `Next` (`Enter`) / `Prev` (`Shift+Enter`) matches.
- **Bonus & Visual Features:** Live `<canvas>` Error+Warn rate sparkline, Log Payload JSON Inspector with **Copy JSON** (click any row, `Esc` to close), Export Filtered Logs, Warm Cream-Paper Swiss Print Bento with full-height 6-column Grid Overlay, Analog Film Noise Texture, Split-Text Hero + Text Scramble, toggleable **3D Stage** (`perspective(1400px)`), 3D Tilt Telemetry Cards, Espresso Ticker Tape, and Magnetic Cursor Ring.

---

## README Questions

### Question 01
> *Show me how you update `.log-row` elements on scroll. Are you reusing a fixed pool of nodes or re-rendering the visible slice, and how do you guarantee it never goes above 60 nodes even if I zoom out?*

In `script.js` (lines 60–77 and `renderwindow` at lines 206–232):

1. **Fixed Pool of 48 Nodes:** On startup (`poolsize = 48`), we create exactly 48 `.log-row` elements once and store their child `<span>` references in `pool`. On scroll, `renderwindow()` never creates or destroys DOM nodes — it only updates `transform: translate3d(0, (fidx * 28) + "px", 0)` and `textContent` on the existing pool slots, hiding any unused slots with `display: none`.
2. **Guaranteed `<= 60` Even When Zoomed Out:** `getvisiblerange()` (`script.js` lines 95–100) computes `start` and `end`, and `renderwindow()` hard-clamps the rendered count:
   ```js
   const count = Math.min(poolsize, Math.max(0, range.end - range.start));
   ```
   Because `poolsize` is `48` and no new `.log-row` elements are ever appended after initialization, `document.querySelectorAll('.log-row').length` is mathematically guaranteed to never exceed `48` (`<= 60`) even if the user zooms out to `25%`.

### Question 02
> *While 25 new logs are coming in every second, how does your code know the difference between me scrolling up and your own auto-scroll? Also, how does "Next Match" figure out the exact scrollTop when a level filter is turned on?*

1. **User Scroll-Up vs. Auto-Scroll:** In `scrolltobottom()` (`script.js` lines 150–156), whenever the app scrolls programmatically, it sets `programmaticscroll = true` before assigning `viewport.scrollTop` and resets it in the next `requestAnimationFrame`. In the `scroll` listener (`script.js` lines 375–382):
   ```js
   if (!programmaticscroll) {
     const atbottom = viewport.scrollTop + viewport.clientHeight >= viewport.scrollHeight - rowheight * 2;
     autoscroll = atbottom;
     btnjump.hidden = atbottom;
   }
   ```
   Thus programmatic auto-scrolls never clear `autoscroll`, whereas any upward user scroll immediately sets `autoscroll = false` and shows `Jump to Latest`.
2. **Exact `scrollTop` for "Next Match" Under a Level Filter:** `rebuildfilter()` stores `matches` as indices into the **currently filtered array `filtered`** (not `alllogs`). When `jumpmatch(dir)` (`script.js` lines 244–255) runs, `targetfidx = matches[matchcursor]` is already the exact row index inside `filtered`, so it scrolls directly to:
   ```js
   viewport.scrollTop = Math.max(0, targetfidx * rowheight - viewport.clientHeight * 0.4);
   ```

---

## Run Locally

Open `index.html` directly in a browser, or serve the folder statically:

```bash
python -m http.server 4176
```
