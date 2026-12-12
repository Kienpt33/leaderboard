/* =========================================================
 *  FAnRoC Leaderboard — đọc điểm từ Google Sheet, tự xếp hạng
 * ========================================================= */
(function () {
  "use strict";

  const params = new URLSearchParams(location.search);
  const CFG = Object.assign(
    {
      SHEET_ID: "", SHEET_NAME: "", CSV_URL: "", BOARDS: [],
      REFRESH_SECONDS: 5, TOP_N: 16, SCROLL_SPEED: 35,
      PUBLIC_URL: "", TITLE: "BẢNG XẾP HẠNG", SUBTITLE: "",
    },
    window.LEADERBOARD_CONFIG || {}
  );
  // Cho phép ghi đè nhanh bằng tham số URL: ?sheet=ID&tab=Sheet1&demo=1
  if (params.get("sheet")) CFG.SHEET_ID = params.get("sheet");
  if (params.get("tab")) CFG.SHEET_NAME = params.get("tab");
  if (params.get("csv")) CFG.CSV_URL = params.get("csv");
  const DEMO = params.get("demo") === "1" || (!CFG.SHEET_ID && !CFG.CSV_URL);
  // Chế độ người xem (mở từ mã QR): chỉ xem điểm + bảng xếp hạng, ẩn nút chọn bảng / toàn màn hình / QR
  const VIEWER = params.get("xem") === "1";
  if (VIEWER) document.documentElement.classList.add("viewer");

  const SHOWN_MEMBERS = 3;  // số cột "Thành viên" hiện ở khung trái
  const RECENT_MS = 3000;  // đội vừa cập nhật được tô sáng + dòng "Vừa cập nhật" hiện trong 3 giây
  const MOVE_MS = 12000;   // mũi tên lên/xuống hạng hiện trong 12 giây

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // ---------- Bảng thi (TH / THCS …) ----------
  const BOARDS = CFG.BOARDS && CFG.BOARDS.length ? CFG.BOARDS : [{ id: "", label: "", sheet: CFG.SHEET_NAME }];
  let board = BOARDS.find((b) => b.id.toLowerCase() === (params.get("bang") || "").toLowerCase()) || BOARDS[0];

  // ---------- Tiêu đề ----------
  $("title").textContent = CFG.TITLE;
  const renderSubtitle = () =>
    ($("subtitle").textContent = CFG.SUBTITLE);
  renderSubtitle();
  document.querySelectorAll(".topN").forEach((el) => (el.textContent = CFG.TOP_N));

  // =========================================================
  //  1. Đọc dữ liệu
  // =========================================================
  function sheetUrl() {
    if (CFG.CSV_URL && CFG.CSV_URL.startsWith("data:")) return CFG.CSV_URL;
    if (CFG.CSV_URL) CFG.CSV_URL = CFG.CSV_URL.replace(/\/pubhtml(\?.*)?$/, "/pub?output=csv");
    if (CFG.CSV_URL) return CFG.CSV_URL + (CFG.CSV_URL.includes("?") ? "&" : "?") + "_t=" + Date.now();
    return (
      "https://docs.google.com/spreadsheets/d/" + encodeURIComponent(CFG.SHEET_ID) +
      "/gviz/tq?tqx=out:csv" + (board.sheet ? "&sheet=" + encodeURIComponent(board.sheet) : "") + "&_t=" + Date.now()
    );
  }

  function parseCSV(text) {
    const rows = []; let row = []; let cur = ""; let q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; }
        else cur += c;
      } else if (c === '"') q = true;
      else if (c === ",") { row.push(cur); cur = ""; }
      else if (c === "\n") { row.push(cur); rows.push(row); row = []; cur = ""; }
      else if (c !== "\r") cur += c;
    }
    if (cur !== "" || row.length) { row.push(cur); rows.push(row); }
    return rows;
  }

  const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/đ/gi, "d").toLowerCase().replace(/[^a-z0-9]/g, "");

  // Tìm cột theo tên tiêu đề (không phân biệt dấu/hoa thường), nếu không thấy thì theo vị trí
  function mapColumns(header) {
    const h = header.map(norm);
    const find = (tests, fallback) => {
      const i = h.findIndex((x) => tests.some((t) => (t instanceof RegExp ? t.test(x) : x === t)));
      return i >= 0 ? i : fallback;
    };
    return {
      code: find(["doithi", "sbd", "sobaodanh", "madoi", /^doithi/], 0),
      name: find(["tendoi", /^ten/], 1),
      m: [1, 2, 3, 4].map((n, k) => find([new RegExp("^(diem)?(tv|thanhvien)" + n + "$")], 2 + k)),
      total: find(["diemtong", "tong", "tongdiem", /tong/], 6),
    };
  }

  function num(v) {
    if (v == null) return null;
    let s = String(v).trim();
    if (s === "") return null;
    // "8,5" -> 8.5 ; "1.234,5" -> 1234.5
    if (s.includes(",") && !s.includes(".")) s = s.replace(",", ".");
    else if (s.includes(",") && s.includes(".")) s = s.replace(/\./g, "").replace(",", ".");
    const n = parseFloat(s);
    return isFinite(n) ? n : null;
  }

  function toTeams(rows) {
    if (!rows.length) return [];
    const col = mapColumns(rows[0]);
    const teams = [];
    const seen = new Set();
    rows.slice(1).forEach((r, idx) => {
      const code = (r[col.code] || "").trim();
      const name = (r[col.name] || "").trim();
      if (!code && !name) return;
      const members = col.m.map((i) => num(r[i]));
      const sheetTotal = num(r[col.total]);
      const hasAny = members.some((x) => x != null);
      const total = sheetTotal != null ? sheetTotal : hasAny ? members.reduce((a, b) => a + (b || 0), 0) : null;
      let key = code || name;
      while (seen.has(key)) key += "·";
      seen.add(key);
      teams.push({ key, code, name, members, total, order: idx });
    });
    return teams;
  }

  // Tiêu chí phụ khi bằng điểm tổng: so điểm thành viên cao nhất của mỗi đội;
  // nếu vẫn bằng thì so tiếp điểm thành viên cao thứ hai, thứ ba…
  const memberDesc = (t) => t.members.filter((x) => x != null).sort((a, b) => b - a);
  function cmpTie(a, b) {
    const ma = memberDesc(a), mb = memberDesc(b);
    for (let i = 0; i < Math.max(ma.length, mb.length); i++) {
      const d = (mb[i] ?? -Infinity) - (ma[i] ?? -Infinity);
      if (d) return d;
    }
    return 0;
  }

  // Xếp hạng: điểm tổng giảm dần; bằng điểm thì đội có thành viên điểm cao nhất xếp trước;
  // chỉ đồng hạng (1,1,3…) khi cả điểm tổng lẫn điểm các thành viên đều như nhau; đội chưa có điểm xếp cuối
  function rankTeams(teams) {
    const sorted = [...teams].sort((a, b) => {
      if (a.total == null && b.total == null) return a.order - b.order;
      if (a.total == null) return 1;
      if (b.total == null) return -1;
      return b.total - a.total || cmpTie(a, b) || a.code.localeCompare(b.code, "vi", { numeric: true });
    });
    let rank = 0, prev = null;
    sorted.forEach((t, i) => {
      if (t.total == null) { t.rank = null; return; }
      if (!prev || t.total !== prev.total || cmpTie(t, prev)) { rank = i + 1; prev = t; }
      t.rank = rank;
    });
    return sorted;
  }

  // =========================================================
  //  2. Trạng thái & phát hiện thay đổi
  // =========================================================
  const state = {
    teams: [],        // theo thứ tự trong sheet
    ranked: [],
    prev: new Map(),  // key -> {sig, rank, members, total}
    recent: new Map(),// key -> timestamp cập nhật
    moves: new Map(), // key -> {dir, n, at}
    lastChanged: null,
    first: true,
  };

  const sig = (t) => JSON.stringify([t.code, t.name, t.members, t.total]);

  function applyData(teams) {
    const ranked = rankTeams(teams);
    const now = Date.now();
    const changedCells = new Map();
    teams.forEach((t) => {
      const p = state.prev.get(t.key);
      if (!state.first) {
        if (!p) {
          state.recent.set(t.key, now);
          state.lastChanged = t; state.lastChangedAt = now;
        } else if (p.sig !== sig(t)) {
          state.recent.set(t.key, now);
          state.lastChanged = t; state.lastChangedAt = now;
          const cells = [];
          t.members.forEach((v, i) => { if (v !== p.members[i]) cells.push("m" + i); });
          if (t.total !== p.total) cells.push("total");
          changedCells.set(t.key, cells);
        }
        if (p && p.rank != null && t.rank != null && p.rank !== t.rank) {
          state.moves.set(t.key, { dir: t.rank < p.rank ? "up" : "down", n: Math.abs(p.rank - t.rank), at: now });
        }
      }
    });
    state.prev = new Map(teams.map((t) => [t.key, { sig: sig(t), rank: t.rank, members: t.members.slice(), total: t.total }]));
    state.teams = teams;
    state.ranked = ranked;
    const wasFirst = state.first;
    state.first = false;
    renderAll(changedCells, wasFirst);
    renderTop();
    renderMeta();
  }

  // =========================================================
  //  3. Khung trái — danh sách cuộn liên tục
  // =========================================================
  const viewport = $("scrollViewport");
  const track = $("scrollTrack");
  let offset = 0, loopH = 0, scrolling = false, paused = false;

  const fmt = (v) => (v == null ? "–" : Number.isInteger(v) ? String(v) : v.toFixed(2).replace(/\.?0+$/, ""));
  // Font không có số đều độ rộng -> mỗi chữ số nằm trong một ô cố định để cột điểm thẳng hàng
  const digits = (v) => v == null ? "–" :
    [...fmt(v)].map((c) => `<i class="d${/[0-9]/.test(c) ? "" : " p"}">${c}</i>`).join("");

  function rowHTML(t) {
    const isRecent = state.recent.has(t.key) && Date.now() - state.recent.get(t.key) < RECENT_MS;
    return (
      `<div class="row grid-all${isRecent ? " recent" : ""}" data-key="${esc(t.key)}">` +
      `<span class="code">${esc(t.code)}</span>` +
      `<span class="name">${esc(t.name)}${isRecent ? '<span class="badge-new">MỚI</span>' : ""}</span>` +
      t.members.slice(0, SHOWN_MEMBERS).map((v, i) => `<span class="sc${v == null ? " empty" : ""}" data-c="m${i}">${digits(v)}</span>`).join("") +
      `<span class="total" data-c="total">${digits(t.total)}</span>` +
      `</div>`
    );
  }

  function renderAll(changedCells, initial) {
    if (!state.teams.length) {
      track.innerHTML = '<div class="empty-state">Chưa có dữ liệu. Hãy nhập điểm vào Google Sheet.</div>';
      scrolling = false; track.style.transform = "";
      return;
    }
    const body = state.teams.map(rowHTML).join("");
    track.innerHTML = `<div class="copy">${body}</div>`;
    const first = track.firstElementChild;
    const fits = isMobile() || first.offsetHeight <= viewport.clientHeight;
    scrolling = !fits;
    if (scrolling) {
      track.insertAdjacentHTML("beforeend", `<div class="copy" aria-hidden="true">${body}</div>`);
      loopH = first.offsetHeight;
      offset = loopH ? offset % loopH : 0;
    } else {
      offset = 0;
    }
    track.style.transform = `translateY(${-offset}px)`;

    if (!initial) {
      changedCells.forEach((cells, key) => {
        track.querySelectorAll(`.row[data-key="${CSS.escape(key)}"]`).forEach((row) => {
          row.classList.add("flash");
          cells.forEach((c) => row.querySelector(`[data-c="${c}"]`)?.classList.add("cell-flash"));
        });
      });
    }
  }

  // Trên điện thoại: người xem tự vuốt, không tự cuộn
  function isMobile() { return window.matchMedia("(max-width: 820px)").matches; }

  let lastTs = null;
  function tick(ts) {
    if (lastTs != null) {
      const dt = Math.min(0.1, (ts - lastTs) / 1000);
      if (scrolling && !paused && loopH > 0) {
        offset = (offset + CFG.SCROLL_SPEED * dt) % loopH;
        track.style.transform = `translateY(${-offset}px)`;
      }
      tickTop(dt);
    }
    lastTs = ts;
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  viewport.addEventListener("mouseenter", () => (paused = true));
  viewport.addEventListener("mouseleave", () => (paused = false));
  window.addEventListener("resize", () => renderAll(new Map(), true));

  // =========================================================
  //  4. Khung phải — bảng xếp hạng toàn bộ đội, tự cuộn, hiệu ứng đổi hạng
  // =========================================================
  // Hiển thị toàn bộ các đội; TOP_N = số dòng nhìn thấy cùng lúc trên màn hình.
  // Nếu không vừa thì tự cuộn vòng: mỗi đội có 2 dòng (gốc + bản sao đặt ngay bên dưới) để cuộn liền mạch.
  const topList = $("topList");
  const topTrack = $("topTrack");
  const topEls = new Map(); // key -> [dòng gốc, dòng bản sao]
  let topOffset = 0, topLoopH = 0, topScrolling = false, topPaused = false;

  function topRowInner(t) {
    const mv = state.moves.get(t.key);
    let move = "";
    if (mv && Date.now() - mv.at < MOVE_MS) {
      move = mv.dir === "up" ? `<span class="move up">▲${mv.n}</span>` : `<span class="move down">▼${mv.n}</span>`;
    }
    return (
      `<div class="inner">` +
      `<div><div class="medal">${t.rank ?? "–"}</div></div>` +
      `<div class="top-team"><span class="name">${esc(t.name || t.code)}</span></div>` +
      `<div class="top-total"><span class="score">${digits(t.total)}</span><span class="move-slot">${move}</span></div>` +
      `</div>`
    );
  }

  function renderTop() {
    const all = state.ranked;
    const n = all.length;
    let rowH;
    if (isMobile()) { rowH = 50; topList.style.height = rowH * n + "px"; }
    else { topList.style.height = ""; rowH = topList.clientHeight / CFG.TOP_N; }
    topList.style.setProperty("--top-h", rowH + "px");
    const totalH = rowH * n;
    topScrolling = !isMobile() && totalH > topList.clientHeight + 1;
    topLoopH = totalH;
    topTrack.classList.toggle("looping", topScrolling);
    topOffset = topScrolling && topLoopH ? topOffset % topLoopH : 0;
    topTrack.style.transform = `translateY(${-topOffset}px)`;
    const keep = new Set(all.map((t) => t.key));

    topEls.forEach((els, key) => {
      if (!keep.has(key)) {
        els.forEach((el) => { el.classList.add("leaving"); setTimeout(() => el.remove(), 500); });
        topEls.delete(key);
      }
    });

    const html = all.map(topRowInner);
    all.forEach((t, i) => {
      let els = topEls.get(t.key);
      const isNew = !els;
      if (isNew) {
        els = [0, 1].map((copy) => {
          const el = document.createElement("div");
          el.className = "top-row";
          if (copy) el.setAttribute("aria-hidden", "true");
          el.style.transform = `translateY(${i * rowH + copy * totalH}px)`;
          el.style.opacity = "0";
          topTrack.appendChild(el);
          return el;
        });
        topEls.set(t.key, els);
      }
      els.forEach((el, copy) => {
        const changed = el.dataset.sig !== sig(t);
        if (el.innerHTML !== html[i]) el.innerHTML = html[i];
        el.dataset.sig = sig(t);
        el.style.height = rowH + "px";
        el.className = "top-row" + (copy ? " clone" : "");
        if (changed && !isNew && !state.first) {
          void el.offsetWidth; el.classList.add("bump");
        }
        if (isNew) { void el.offsetWidth; el.style.opacity = "1"; }
        el.style.transform = `translateY(${i * rowH + copy * totalH}px)`;
      });
    });
  }
  window.addEventListener("resize", renderTop);

  function tickTop(dt) {
    if (!topScrolling || topPaused || topLoopH <= 0) return;
    topOffset = (topOffset + CFG.SCROLL_SPEED * dt) % topLoopH;
    topTrack.style.transform = `translateY(${-topOffset}px)`;
  }
  topList.addEventListener("mouseenter", () => (topPaused = true));
  topList.addEventListener("mouseleave", () => (topPaused = false));

  // =========================================================
  //  5. Thông tin phụ
  // =========================================================
  function renderMeta() {
    const scored = state.teams.filter((t) => t.total != null).length;
    $("teamCount").textContent = `${scored}/${state.teams.length} đội đã có điểm`;
    const lc = state.lastChanged;
    if (!lc || Date.now() - (state.lastChangedAt || 0) >= RECENT_MS) { $("lastUpdate").innerHTML = ""; return; }
    const who = lc.name && lc.name !== lc.code ? `<b>${esc(lc.code)}</b> · ${esc(lc.name)}` : `<b>${esc(lc.code || lc.name)}</b>`;
    $("lastUpdate").innerHTML = `Vừa cập nhật: ${who} · <b class="pts">${fmt(lc.total)}</b> điểm`;
  }

  function setStatus(kind, text) {
    const s = $("status");
    s.className = "status " + kind;
    $("statusText").textContent = text;
  }

  // Xoá nhãn "MỚI"/mũi tên khi hết hạn
  setInterval(() => {
    const now = Date.now();
    let dirty = false;
    state.recent.forEach((t, k) => { if (now - t >= RECENT_MS) { state.recent.delete(k); dirty = true; } });
    state.moves.forEach((m, k) => { if (now - m.at >= MOVE_MS) { state.moves.delete(k); dirty = true; } });
    if (dirty) { renderAll(new Map(), true); renderTop(); }
    if (state.lastChanged && now - (state.lastChangedAt || 0) >= RECENT_MS && $("lastUpdate").innerHTML) renderMeta();
  }, 500);

  // =========================================================
  //  6. Vòng lặp lấy dữ liệu
  // =========================================================

  let fetchTimer = null, fetchGen = 0;
  async function fetchSheet() {
    clearTimeout(fetchTimer);
    const gen = ++fetchGen;
    try {
      const res = await fetch(sheetUrl(), { cache: "no-store" });
      if (gen !== fetchGen) return; // đã đổi bảng trong lúc chờ
      if (res.status === 401 || res.status === 403) throw new Error("Sheet đang yêu cầu đăng nhập — cần xuất bản/chia sẻ công khai");
      if (!res.ok) throw new Error("HTTP " + res.status);
      const text = await res.text();
      if (gen !== fetchGen) return;
      if (/^\s*</.test(text)) throw new Error("Sheet chưa được chia sẻ công khai");
      applyData(toTeams(parseCSV(text)));
      setStatus("live", "LIVE");
    } catch (e) {
      if (gen !== fetchGen) return;
      console.error(e);
      const msg = e instanceof TypeError ? "Không đọc được Google Sheet (sheet chưa công khai?)" : e.message;
      setStatus("error", msg);
      if (!state.teams.length) track.innerHTML = `<div class="empty-state">⚠️ ${esc(msg)}<br/>Xem mục 1 trong HUONG-DAN.md để mở quyền xem cho Google Sheet.</div>`;
    } finally {
      if (gen === fetchGen) fetchTimer = setTimeout(fetchSheet, CFG.REFRESH_SECONDS * 1000);
    }
  }

  // ----- Chế độ DEMO -----
  let demoTimer = null;
  function startDemo() {
    clearInterval(demoTimer);
    const names = ["Cyan Flames", "Robo Hawks", "Iron Ants", "Thunder Bots", "Neo Drones", "Sky Raiders", "Mecha Lotus",
      "Blue Phoenix", "Volt Tigers", "Gear Masters", "Pixel Knights", "Nova Rangers", "Storm Riders", "Cyber Dragons",
      "Quantum Bees", "Turbo Owls", "Delta Force", "Rocket Panda", "Atom Wolves", "Solar Sparks", "Hyper Foxes",
      "Titan Crabs", "Laser Lynx", "Echo Squad"];
    const teams = names.map((n, i) => ({
      key: "FR" + String(i + 1).padStart(3, "0"), code: "FR" + String(i + 1).padStart(3, "0"), name: n, order: i,
      members: [0, 1, 2, 3].map(() => (Math.random() < 0.75 ? Math.round(Math.random() * 40 + 40) : null)),
    }));
    const calc = (t) => { t.total = t.members.some((x) => x != null) ? t.members.reduce((a, b) => a + (b || 0), 0) : null; };
    teams.forEach(calc);
    const clone = () => teams.map((t) => ({ ...t, members: t.members.slice() }));
    applyData(clone());
    setStatus("demo", "DEMO · chưa kết nối Google Sheet");
    demoTimer = setInterval(() => {
      const t = teams[Math.floor(Math.random() * teams.length)];
      const i = Math.floor(Math.random() * 4);
      t.members[i] = Math.round(Math.random() * 50 + 40);
      calc(t);
      applyData(clone());
    }, 3500);
  }

  // =========================================================
  //  7. QR code
  // =========================================================
  function qrSVG(text) {
    if (typeof qrcode !== "function") return '<div style="color:#000;font-size:11px">Không tải được thư viện QR</div>';
    const qr = qrcode(0, "M");
    qr.addData(text, "Byte");
    qr.make();
    const n = qr.getModuleCount();
    let d = "";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
    return `<svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg"><path d="${d}" fill="#050940"/></svg>`;
  }

  function viewerUrl() {
    const u = new URL(CFG.PUBLIC_URL || location.href, location.href);
    if (board.id) u.searchParams.set("bang", board.id);
    u.searchParams.set("xem", "1");
    return u.toString();
  }

  let url;
  function refreshQR() {
    url = viewerUrl();
    $("qrSmall").innerHTML = qrSVG(url);
  }

  function initQR() {
    refreshQR();
    const modal = $("qrModal");
    const input = $("qrUrl");
    const open = () => { $("qrTitle").textContent = board.qrTitle || "Xem bảng xếp hạng trên điện thoại"; input.value = url; $("qrBig").innerHTML = qrSVG(input.value); modal.hidden = false; };
    $("qrMini").addEventListener("click", open);
    $("qrClose").addEventListener("click", () => (modal.hidden = true));
    modal.addEventListener("click", (e) => { if (e.target === modal) modal.hidden = true; });
    input.addEventListener("input", () => {
      $("qrBig").innerHTML = qrSVG(input.value || " ");
      $("qrSmall").innerHTML = qrSVG(input.value || " ");
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") modal.hidden = true;
      if (!VIEWER && e.key.toLowerCase() === "q" && document.activeElement !== input) modal.hidden ? open() : (modal.hidden = true);
    });
  }

  // ---------- Tabs trên điện thoại ----------
  document.querySelectorAll(".tab").forEach((btn) =>
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("active", b === btn));
      document.querySelectorAll(".panel").forEach((p) => p.classList.toggle("active", p.id === btn.dataset.target));
      renderAll(new Map(), true);
      renderTop();
    })
  );

  // ---------- Chọn bảng thi ----------
  function resetBoardState() {
    Object.assign(state, { teams: [], ranked: [], prev: new Map(), recent: new Map(), moves: new Map(), lastChanged: null, first: true });
    topEls.forEach((els) => els.forEach((el) => el.remove()));
    topEls.clear();
    topOffset = 0;
    topScrolling = false;
    topTrack.style.transform = "";
    offset = 0;
    scrolling = false;
    track.style.transform = "";
    track.innerHTML = '<div class="empty-state">Đang tải dữ liệu bảng ' + esc(board.label) + "…</div>";
    renderMeta();
  }

  function selectBoard(b) {
    if (b === board) return;
    board = b;
    const u = new URL(location.href);
    u.searchParams.set("bang", b.id);
    history.replaceState(null, "", u);
    document.querySelectorAll(".board-btn").forEach((x) => x.classList.toggle("active", x.dataset.id === b.id));
    renderSubtitle();
    refreshQR();
    if (!$("qrModal").hidden) { $("qrTitle").textContent = b.qrTitle || ""; $("qrUrl").value = url; $("qrBig").innerHTML = qrSVG(url); }
    resetBoardState();
    if (DEMO) startDemo();
    else fetchSheet();
  }

  function initBoards() {
    const box = $("boardSwitch");
    if (BOARDS.length < 2 || VIEWER) return;
    box.hidden = false;
    box.innerHTML = BOARDS.map((b, i) =>
      `<button class="board-btn${b === board ? " active" : ""}" data-id="${esc(b.id)}" title="Phím ${i + 1}">${esc(b.label)}</button>`
    ).join("");
    box.querySelectorAll(".board-btn").forEach((btn) =>
      btn.addEventListener("click", () => selectBoard(BOARDS.find((b) => b.id === btn.dataset.id)))
    );
    // Phím 1, 2, … để đổi bảng nhanh trên máy chiếu
    document.addEventListener("keydown", (e) => {
      if (document.activeElement && document.activeElement.tagName === "INPUT") return;
      const b = BOARDS[Number(e.key) - 1];
      if (b) selectBoard(b);
    });
  }

  // ---------- Toàn màn hình (nút ⛶ hoặc phím F) ----------
  function toggleFullscreen() {
    const d = document;
    if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
    else {
      const el = d.documentElement;
      const r = (el.requestFullscreen || el.webkitRequestFullscreen).call(el);
      if (r && r.catch) r.catch((err) => console.warn("Không bật được toàn màn hình:", err));
    }
  }
  $("fsBtn").addEventListener("click", toggleFullscreen);
  document.addEventListener("keydown", (e) => {
    if (document.activeElement && document.activeElement.tagName === "INPUT") return;
    if (!VIEWER && e.key.toLowerCase() === "f" && !e.metaKey && !e.ctrlKey) toggleFullscreen();
  });
  const syncFs = () => document.body.classList.toggle("is-fs", !!(document.fullscreenElement || document.webkitFullscreenElement));
  document.addEventListener("fullscreenchange", syncFs);
  document.addEventListener("webkitfullscreenchange", syncFs);

  // ---------- Khởi động ----------
  function start() {
    initBoards();
    initQR();
    if (DEMO) startDemo();
    else fetchSheet();
  }
  if (document.readyState === "complete") start();
  else window.addEventListener("load", start);
})();
