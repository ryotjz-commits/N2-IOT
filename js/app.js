document.addEventListener("DOMContentLoaded", () => {
  const API_URL = "https://YOUR-N2-IOT-WORKER.workers.dev";
  const SESSION_KEY = "novia-home-session-token";
  let authReady = false;
  let authOverlay = null;

  function readSessionToken() {
    try { return localStorage.getItem(SESSION_KEY); }
    catch (_) { return null; }
  }

  function clearSessionToken() {
    try { localStorage.removeItem(SESSION_KEY); } catch (_) {}
  }

  function buildAuthUI() {
    if (document.getElementById("noviaAuthOverlay")) return;

    const style = document.createElement("style");
    style.textContent = `
      #noviaAuthOverlay{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(5,12,19,.88);backdrop-filter:blur(14px)}
      #noviaAuthOverlay[hidden]{display:none}
      .novia-auth-card{width:min(100%,420px);padding:28px;border:1px solid rgba(120,160,185,.25);border-radius:22px;background:#122131;color:#edf5fb;box-shadow:0 24px 80px rgba(0,0,0,.38)}
      .novia-auth-card h2{margin:0 0 8px;font-size:24px}.novia-auth-card p{color:#a9bac9;line-height:1.5;margin:0 0 20px}
      .novia-auth-card label{display:block;margin:14px 0 6px;font-size:13px;color:#c8d7e3}
      .novia-auth-card input{display:block;width:100%;box-sizing:border-box;padding:13px 14px;border:1px solid #344b60;border-radius:11px;background:#0b1723;color:#fff;font:inherit;outline:none}
      .novia-auth-card input:focus{border-color:#12b8d4;box-shadow:0 0 0 3px rgba(18,184,212,.15)}
      .novia-auth-submit{width:100%;margin-top:20px;padding:13px;border:0;border-radius:11px;background:#08a9c9;color:#04151c;font-weight:800;font:inherit;cursor:pointer}
      .novia-auth-submit:disabled{opacity:.6;cursor:wait}.novia-auth-switch{display:block;margin:16px auto 0;border:0;background:none;color:#64d7eb;text-decoration:underline;cursor:pointer;font:inherit}
      #noviaAuthMessage{min-height:20px;margin:12px 0 0;color:#ffb5a8;font-size:13px}
      .novia-logout{margin-left:8px;border:1px solid currentColor;border-radius:9px;padding:8px 11px;background:transparent;color:inherit;font:inherit;font-size:12px;cursor:pointer}
    `;
    document.head.appendChild(style);

    const overlay = document.createElement("section");
    overlay.id = "noviaAuthOverlay";
    overlay.hidden = true;
    overlay.innerHTML = `
      <div class="novia-auth-card" role="dialog" aria-modal="true" aria-labelledby="noviaAuthTitle">
        <div style="font-size:12px;letter-spacing:2px;color:#55cde0;font-weight:800;margin-bottom:12px">N2 IOT · SECURE ACCESS</div>
        <h2 id="noviaAuthTitle">Masuk ke N2 IOT</h2>
        <p id="noviaAuthDescription">Gunakan username dan password untuk membuka dashboard rumah.</p>
        <form id="noviaAuthForm" autocomplete="on">
          <label for="noviaAuthUsername">Username</label>
          <input id="noviaAuthUsername" name="username" autocomplete="username" required minlength="3" maxlength="32">
          <label for="noviaAuthPassword">Password</label>
          <input id="noviaAuthPassword" name="password" type="password" autocomplete="current-password" required minlength="8" maxlength="128">
          <div id="noviaSetupSecretWrap" hidden>
            <label for="noviaSetupSecret">Setup Secret (hanya untuk pembuatan akun pertama)</label>
            <input id="noviaSetupSecret" type="password" autocomplete="off">
          </div>
          <button class="novia-auth-submit" id="noviaAuthSubmit" type="submit">MASUK</button>
          <div id="noviaAuthMessage" role="status" aria-live="polite"></div>
        </form>
        <button class="novia-auth-switch" id="noviaAuthMode" type="button">Pembuatan akun pertama</button>
      </div>`;
    document.body.appendChild(overlay);
    authOverlay = overlay;

    const form = overlay.querySelector("#noviaAuthForm");
    const modeButton = overlay.querySelector("#noviaAuthMode");
    const setupWrap = overlay.querySelector("#noviaSetupSecretWrap");
    const title = overlay.querySelector("#noviaAuthTitle");
    const description = overlay.querySelector("#noviaAuthDescription");
    const submit = overlay.querySelector("#noviaAuthSubmit");
    const message = overlay.querySelector("#noviaAuthMessage");
    let setupMode = false;

    modeButton.addEventListener("click", () => {
      setupMode = !setupMode;
      setupWrap.hidden = !setupMode;
      title.textContent = setupMode ? "Buat akun pemilik" : "Masuk ke N2 IOT";
      description.textContent = setupMode
        ? "Gunakan setup secret Worker untuk membuat akun pertama. Jangan bagikan secret ini."
        : "Gunakan username dan password untuk membuka dashboard rumah.";
      submit.textContent = setupMode ? "BUAT AKUN" : "MASUK";
      modeButton.textContent = setupMode ? "Kembali ke login" : "Pembuatan akun pertama";
      overlay.querySelector("#noviaAuthPassword").setAttribute("autocomplete", setupMode ? "new-password" : "current-password");
      message.textContent = "";
    });

    form.addEventListener("submit", async event => {
      event.preventDefault();
      message.textContent = "";
      submit.disabled = true;
      submit.textContent = setupMode ? "MEMBUAT AKUN..." : "MEMERIKSA...";
      const username = overlay.querySelector("#noviaAuthUsername").value.trim();
      const password = overlay.querySelector("#noviaAuthPassword").value;
      const setupSecret = overlay.querySelector("#noviaSetupSecret").value;
      try {
        const endpoint = setupMode ? "/api/auth/setup" : "/api/auth/login";
        const payload = setupMode
          ? { username, password, setup_secret: setupSecret }
          : { username, password };
        const response = await fetch(API_URL + endpoint, {
          method: "POST", cache: "no-store",
          headers: { "Content-Type": "application/json", "Accept": "application/json" },
          body: JSON.stringify(payload)
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok || data.success !== true || typeof data.token !== "string") {
          throw new Error(data.error || `Autentikasi gagal (HTTP ${response.status})`);
        }
        localStorage.setItem(SESSION_KEY, data.token);
        window.location.reload();
      } catch (error) {
        message.textContent = error.message || "Tidak dapat menghubungi layanan login.";
      } finally {
        submit.disabled = false;
        submit.textContent = setupMode ? "BUAT AKUN" : "MASUK";
      }
    });
  }

  function showAuthOverlay() {
    buildAuthUI();
    authOverlay.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function hideAuthOverlay() {
    if (authOverlay) authOverlay.hidden = true;
    document.body.style.overflow = "";
  }

  async function bootstrapAuth() {
    buildAuthUI();
    const token = readSessionToken();
    if (!token) { showAuthOverlay(); return; }
    try {
      const response = await fetch(API_URL + "/api/auth/me", {
        method: "GET", cache: "no-store",
        headers: { "Accept": "application/json", "Authorization": `Bearer ${token}` }
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data.success !== true) throw new Error("Sesi tidak valid");
      authReady = true;
      hideAuthOverlay();
      const logout = document.getElementById("noviaLogoutButton");
      if (logout) logout.hidden = false;
      loadStatus();
    } catch (_) {
      clearSessionToken();
      showAuthOverlay();
    }
  }

  function addLogoutButton() {
    const logoutHost =
      document.querySelector(".sidebar-bottom") ||
      document.querySelector(".topbar");
    if (!logoutHost || document.getElementById("noviaLogoutButton")) return;
    const button = document.createElement("button");
    button.id = "noviaLogoutButton";
    button.type = "button";
    button.className = "novia-logout";
    button.textContent = "KELUAR";
    button.hidden = true;
    button.addEventListener("click", async () => {
      if (!window.confirm("Keluar dari akun N2 IOT?")) return;
      const token = readSessionToken();
      try {
        await fetch(API_URL + "/api/auth/logout", {
          method: "POST", cache: "no-store",
          headers: { "Authorization": `Bearer ${token}`, "Accept": "application/json" }
        });
      } catch (_) {}
      clearSessionToken();
      window.location.reload();
    });
    button.classList.add("sidebar-logout");
    logoutHost.appendChild(button);
  }

  // ==========================================
  // N2 IOT V4 - THEME SWITCHER
  // ==========================================

  const themeButton = document.createElement("button");

  themeButton.type = "button";
  themeButton.className = "theme-toggle";
  themeButton.setAttribute("aria-label", "Ganti tema");

  const savedTheme = (() => {
    try {
      return localStorage.getItem("novia-home-theme");
    } catch (error) {
      return null;
    }
  })();

  let currentTheme =
    savedTheme === "dark" ? "dark" : "light";

  function applyTheme(theme) {
    currentTheme = theme;

    document.documentElement.setAttribute(
      "data-theme",
      theme
    );

    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) {
      themeColor.setAttribute("content", theme === "light" ? "#f3f6f7" : "#0d1319");
    }

    const isLight = theme === "light";

    themeButton.innerHTML = `
      <span class="theme-toggle-icon">
        ${isLight ? "☀" : "☾"}
      </span>
      <span>${isLight ? "LIGHT" : "DARK"}</span>
    `;

    themeButton.setAttribute(
      "aria-label",
      isLight ? "Aktifkan Dark Mode" : "Aktifkan Light Mode"
    );

    try {
      localStorage.setItem("novia-home-theme", theme);
    } catch (error) {
      console.warn("Tema tidak dapat disimpan:", error);
    }
  }

  // Tombol tema tidak ditambahkan ke .topbar

  themeButton.addEventListener("click", () => {
    applyTheme(
      currentTheme === "dark" ? "light" : "dark"
    );
  });

  applyTheme(currentTheme);

  // ==========================================
  // DEVICE LOCATION — GPS + reverse geocoding
  // Requires HTTPS and location permission from the browser.
  // ==========================================
  const locationElement = document.getElementById("deviceLocation");

  function setLocationLabel(message, isError = false) {
    if (!locationElement) return;
    locationElement.classList.toggle("is-error", isError);
    locationElement.innerHTML = `<span class="location-pin" aria-hidden="true">⌖</span> ${message}`;
    locationElement.title = message;
  }

  function getDeviceLocation() {
    if (!locationElement) return;
    if (!window.isSecureContext) {
      setLocationLabel("Lokasi perlu HTTPS", true);
      return;
    }
    if (!navigator.geolocation) {
      setLocationLabel("GPS tidak didukung browser", true);
      return;
    }

    setLocationLabel("Mengambil lokasi GPS...");
    navigator.geolocation.getCurrentPosition(async position => {
      const { latitude, longitude } = position.coords;
      try {
        const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(latitude)}&lon=${encodeURIComponent(longitude)}&zoom=18&addressdetails=1`;
        const response = await fetch(url, { headers: { Accept: "application/json" }, cache: "no-store" });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        const a = data.address || {};
        const road = a.road || a.pedestrian || a.residential || a.neighbourhood || a.suburb || "";
        const area = a.suburb || a.neighbourhood || a.village || a.town || a.city_district || "";
        const city = a.city || a.town || a.city_district || a.county || "";
        const parts = [...new Set([road, area, city].filter(Boolean))];
        const label = parts.join(", ") || data.display_name || `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
        setLocationLabel(label);
        locationElement.title = `${label} · Lokasi perangkat`;
      } catch (error) {
        console.warn("N2 IOT: alamat lokasi tidak dapat dimuat:", error);
        setLocationLabel(`GPS aktif · ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`, true);
      }
    }, error => {
      const messages = {
        1: "Izinkan akses lokasi di Chrome",
        2: "Lokasi perangkat tidak tersedia",
        3: "GPS terlalu lama merespons"
      };
      setLocationLabel(messages[error.code] || "Lokasi tidak tersedia", true);
    }, { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 });
  }

  getDeviceLocation();

  // ==========================================
  // API REAL-TIME MONITOR
  // ==========================================

  const API_CHECK_INTERVAL = 5000;
  const API_TIMEOUT = 3000;
  const CONTROL_TIMEOUT = 10000;

  const statusElement = document.getElementById("connectionStatus");
  const statusPill = statusElement
    ? statusElement.closest(".demo-pill")
    : null;

  const cards = [...document.querySelectorAll(".device-card")];
  const note = document.querySelector(".demo-note");
  const summaryCards = [...document.querySelectorAll(".summary-card")];
  const systemRows = [...document.querySelectorAll(".system-list div")];

  const channelNames = [
    "Lampu Depan",
    "Lampu Tengah",
    "Lampu Kamar",
    "Kipas Angin"
  ];

  let refreshing = false;
  let lastSuccessfulCheck = null;
  let lastLatency = null;
  let consecutiveFailures = 0;
  let nextCheckTimer = null;
  let requestInFlight = false;
  let controlInFlight = false;
  let refreshAfterCurrentRequest = false;
  let previousApiState = null;
  let previousBrowserState = null;
  const HISTORY_KEY = "novia-home-connection-history-v1";
  const HISTORY_LIMIT = 50;
  const historyList = document.getElementById("connectionHistoryList");
  const historyCount = document.getElementById("historyCount");
  const historyStorageState = document.getElementById("historyStorageState");
  const clearHistoryButton = document.getElementById("clearConnectionHistory");
  const refreshButton = document.getElementById("refreshStatus");
  const browserHealth = document.getElementById("browserHealth");
  const deviceHealth = document.getElementById("deviceHealth");
  const deviceLastSeenText = document.getElementById("deviceLastSeenText");
  const deviceHealthNote = document.getElementById("deviceHealthNote");
  const apiHealth = document.getElementById("apiHealth");
  let esp32Online = null;
  let lastDeviceOnlineAt = null;

  function setHealthCard(element, textId, state, message) {
    if (!element) return;
    element.dataset.health = state;
    const value = document.getElementById(textId);
    if (value) value.textContent = message;
  }

  // ==========================================
  // CONNECTION HISTORY - LOCAL DEVICE STORAGE
  // ==========================================

  function readConnectionHistory() {
    try {
      const parsed = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
      return Array.isArray(parsed) ? parsed.filter(item =>
        item && typeof item.time === "string" &&
        typeof item.source === "string" &&
        typeof item.title === "string" &&
        typeof item.detail === "string"
      ).slice(0, HISTORY_LIMIT) : [];
    } catch (error) {
      if (historyStorageState) historyStorageState.textContent = "Penyimpanan tidak tersedia";
      return [];
    }
  }

  let connectionHistory = readConnectionHistory();

  function renderConnectionHistory() {
    if (historyCount) {
      historyCount.textContent = `${connectionHistory.length} kejadian tersimpan`;
    }
    if (!historyList) return;

    historyList.replaceChildren();
    if (!connectionHistory.length) {
      const empty = document.createElement("li");
      empty.className = "history-empty";
      empty.textContent = "Belum ada riwayat koneksi.";
      historyList.appendChild(empty);
      return;
    }

    connectionHistory.forEach(item => {
      const entry = document.createElement("li");
      entry.className = `history-entry history-${item.state || "info"}`;

      const marker = document.createElement("span");
      marker.className = "history-marker";
      marker.setAttribute("aria-hidden", "true");

      const content = document.createElement("div");
      content.className = "history-content";
      const heading = document.createElement("strong");
      heading.textContent = item.title;
      const detail = document.createElement("span");
      detail.textContent = item.detail;
      const time = document.createElement("time");
      const date = new Date(item.time);
      time.dateTime = item.time;
      time.textContent = Number.isNaN(date.getTime()) ? item.time : date.toLocaleString("id-ID", {
        day: "2-digit", month: "short", year: "numeric",
        hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false
      });
      content.append(heading, detail, time);
      entry.append(marker, content);
      historyList.appendChild(entry);
    });
  }

  function recordConnectionEvent(source, state, title, detail) {
    const item = {
      time: new Date().toISOString(),
      source, state, title, detail
    };
    connectionHistory.unshift(item);
    connectionHistory = connectionHistory.slice(0, HISTORY_LIMIT);
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(connectionHistory));
      if (historyStorageState) historyStorageState.textContent = "Tersimpan di perangkat ini";
    } catch (error) {
      if (historyStorageState) historyStorageState.textContent = "Gagal menyimpan riwayat";
      console.warn("N2 IOT: riwayat tidak dapat disimpan", error);
    }
    renderConnectionHistory();
  }

  if (clearHistoryButton) {
    clearHistoryButton.addEventListener("click", () => {
      if (!connectionHistory.length) return;
      if (!window.confirm("Hapus seluruh riwayat koneksi pada perangkat ini?")) return;
      connectionHistory = [];
      try {
        localStorage.removeItem(HISTORY_KEY);
        if (historyStorageState) historyStorageState.textContent = "Tersimpan di perangkat ini";
      } catch (error) {
        if (historyStorageState) historyStorageState.textContent = "Penyimpanan tidak tersedia";
      }
      renderConnectionHistory();
    });
  }

  renderConnectionHistory();

  function updateReliability(state, latency = null) {
    const browserOnline = navigator.onLine;
    setHealthCard(browserHealth, "browserHealthText", browserOnline ? "online" : "offline", browserOnline ? "Browser online" : "Tidak ada jaringan");
    const apiMessage = state === "online"
      ? "Cloud API terhubung"
      : state === "checking"
        ? "Memeriksa layanan..."
        : "Tidak terjangkau";
    setHealthCard(apiHealth, "apiHealthText", state, apiMessage);
    const sync = document.getElementById("lastSyncText");
    const latencyNode = document.getElementById("latencyText");
    const failures = document.getElementById("failureCountText");
    if (sync) sync.textContent = formatClock(lastSuccessfulCheck);
    if (latencyNode) latencyNode.textContent = lastLatency === null ? "--" : `${lastLatency} ms`;
    if (failures) failures.textContent = String(consecutiveFailures);
  }

  function updateDeviceHealth(isOnline) {
    esp32Online = isOnline;
    if (isOnline === true) lastDeviceOnlineAt = new Date();
    const known = typeof isOnline === "boolean";
    const message = !known ? "Status ESP32 belum dapat diverifikasi" : isOnline ? "ESP32 ONLINE · terhubung ke Cloudflare" : "ESP32 OFFLINE · tidak terhubung ke Cloudflare";
    setHealthCard(deviceHealth, "deviceHealthText", !known ? "checking" : isOnline ? "online" : "offline", message);
    if (deviceLastSeenText) deviceLastSeenText.textContent = lastDeviceOnlineAt ? formatClock(lastDeviceOnlineAt) : "Belum pernah online";
    if (deviceHealthNote) {
      deviceHealthNote.textContent = !known
        ? "Cloud API belum dapat memverifikasi kondisi ESP32. Periksa koneksi internet HP atau layanan Cloudflare."
        : isOnline
          ? "ESP32 terdeteksi aktif oleh Cloudflare Worker. Pemantauan tetap berjalan meskipun HP memakai jaringan seluler."
          : "ESP32 tidak terdeteksi online oleh Cloudflare Worker. Periksa daya ESP32, Wi-Fi router, dan koneksi Worker. Status relay yang tampil adalah data terakhir yang tersimpan.";
    }
    cards.forEach(card => {
      const button = card.querySelector(".toggle-button");
      if (button) {
        button.disabled = !isOnline || controlInFlight;
        button.title = isOnline ? "Kontrol relay" : "Kontrol dinonaktifkan: ESP32 offline";
      }
      card.classList.toggle("device-unreachable", !isOnline);
    });
    if (known && previousDeviceState !== null && previousDeviceState !== isOnline) {
      recordConnectionEvent("ESP32", isOnline ? "online" : "offline", isOnline ? "ESP32 kembali online" : "ESP32 offline", isOnline ? "Perangkat kembali terdeteksi oleh Cloudflare Worker." : "Cloudflare Worker tidak lagi mendeteksi perangkat.");
    }
    if (known) previousDeviceState = isOnline;
  }
  let previousDeviceState = null;

  function scheduleNextCheck(delay) {
    if (nextCheckTimer) window.clearTimeout(nextCheckTimer);
    nextCheckTimer = window.setTimeout(() => {
      nextCheckTimer = null;
      loadStatus();
    }, delay);
  }

  function formatClock(date) {
    if (!date) return "Belum pernah";
    return date.toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false
    });
  }

  function setConnection(state, latency = null, recordTransition = true) {
    const connected = state === "online";
    const checking = state === "checking";

    if (recordTransition && state !== "checking" && state !== previousApiState) {
      if (state === "online") {
        recordConnectionEvent("API", "online", previousApiState === "offline" ? "API pulih" : "API terhubung", latency === null ? "Layanan API berhasil dijangkau." : `Layanan API merespons dalam ${latency} ms.`);
      } else if (state === "offline") {
        recordConnectionEvent("API", "offline", previousApiState === "online" ? "API terputus" : "API tidak tersedia", "Dashboard gagal membaca status dari API.");
      }
      previousApiState = state;
    }

    if (connected) {
      lastSuccessfulCheck = new Date();
      lastLatency = latency;
    }

    const lastSeenText = formatClock(lastSuccessfulCheck);
    const latencyText = lastLatency === null
      ? "--"
      : `${lastLatency} ms`;

    updateReliability(state, latency);

    if (statusElement) {
      if (connected) {
        statusElement.textContent = `API ONLINE · ${latencyText}`;
      } else if (checking) {
        statusElement.textContent = "API CONNECTING...";
      } else {
        statusElement.textContent = "API OFFLINE";
      }

      statusElement.title =
        `Last seen: ${lastSeenText}` +
        (lastLatency === null ? "" : ` | Respons terakhir: ${latencyText}`);
    }

    if (statusPill) {
      statusPill.classList.toggle("is-online", connected);
      statusPill.classList.toggle("is-offline", state === "offline");
      statusPill.classList.toggle("is-checking", checking);
      statusPill.setAttribute(
        "aria-label",
        connected
          ? `API online, respons ${latencyText}, terakhir terlihat ${lastSeenText}`
          : checking
            ? "Sedang memeriksa koneksi API"
            : `API offline, terakhir terlihat ${lastSeenText}`
      );
    }

    if (summaryCards[0]) {
      const strong = summaryCards[0].querySelector("strong");
      const small = summaryCards[0].querySelector(".summary-note");

      if (strong) {
        strong.textContent = connected
          ? "Terhubung"
          : checking
            ? "Memeriksa..."
            : "Tidak terhubung";
      }

      if (small) {
        small.textContent = connected
          ? `Worker aktif · ${latencyText} · ${lastSeenText}`
          : checking
            ? "Memeriksa API..."
            : `Last seen: ${lastSeenText}`;
      }
    }

    if (summaryCards[1]) {
      const strong = summaryCards[1].querySelector("strong");
      const small = summaryCards[1].querySelector(".summary-note");
      if (strong) strong.textContent = "4 channel terdaftar";
      if (small) small.textContent = "Sinkronisasi Cloudflare Worker";
    }

    if (systemRows[2]) {
      const label = systemRows[2].querySelector("span");
      const value = systemRows[2].querySelector("strong");
      if (label) label.textContent = "Komunikasi";
      if (value) value.textContent = "Cloudflare Worker";
    }

    if (systemRows[4]) {
      const value = systemRows[4].querySelector("strong");
      if (value) {
        value.textContent = connected
          ? `API sehat · ${latencyText}`
          : checking
            ? "Memeriksa koneksi API..."
            : `API gagal · Last seen ${lastSeenText}`;
        value.classList.remove("pending");
      }
    }

    if (note) {
      note.textContent = connected
        ? `Status channel disinkronkan dengan Cloudflare Worker. Respons API ${latencyText}.`
        : checking
          ? "Memeriksa koneksi API dan sinkronisasi channel..."
          : "Gagal memperbarui status. Dashboard akan mencoba kembali otomatis.";
    }
  }

  function updateCard(channel, value) {
    const card = cards.find(
      item => Number(item.dataset.channel) === channel
    );
    if (!card) return;

    const button = card.querySelector(".toggle-button");
    const badge = card.querySelector(".state-badge");
    const label = card.querySelector(".toggle-label");
    const isOn = value === 1;

    card.classList.toggle("is-on", isOn);

    if (button) {
      button.setAttribute("aria-pressed", String(isOn));
      button.setAttribute(
        "aria-label",
        `${channelNames[channel]}: ${isOn ? "ON" : "OFF"}`
      );
    }

    if (badge) badge.textContent = isOn ? "ON" : "OFF";
    if (label) label.textContent = isOn ? "MATIKAN" : "NYALAKAN";
  }

  async function loadStatus() {
    // Endpoint status juga dilindungi session Worker V5.
    if (!authReady || !readSessionToken()) return;
    // Cegah request status bertumpuk.
    if (refreshing || document.visibilityState === "hidden") return;

    refreshing = true;
    requestInFlight = true;
    if (!lastSuccessfulCheck) setConnection("checking");
    else updateReliability("checking");
    if (refreshButton) refreshButton.disabled = true;

    const controller = new AbortController();
    const timeoutId = window.setTimeout(
      () => controller.abort(),
      API_TIMEOUT
    );

    const startedAt = performance.now();

    try {
      const response = await fetch(`${API_URL}/api/status`, {
        method: "GET",
        cache: "no-store",
        signal: controller.signal,
        headers: {
          "Accept": "application/json",
          "Authorization": `Bearer ${readSessionToken()}`
        }
      });

      if (response.status === 401) {
        clearSessionToken();
        authReady = false;
        showAuthOverlay();
        throw new Error("Sesi login berakhir. Silakan login kembali.");
      }
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();

      if (
        data.success !== true ||
        typeof data.deviceOnline !== "boolean" ||
        !data.channels ||
        typeof data.channels !== "object"
      ) {
        throw new Error("Respons API tidak valid");
      }

      const values = [0, 1, 2, 3].map(index =>
        Number(data.channels[`V${index}`])
      );

      if (values.some(value => value !== 0 && value !== 1)) {
        throw new Error("Nilai datastream tidak valid");
      }

      const latency = Math.max(
        0,
        Math.round(performance.now() - startedAt)
      );

      values.forEach((value, index) => updateCard(index, value));
      updateDeviceHealth(data.deviceOnline);
      consecutiveFailures = 0;
      setConnection("online", latency);

    } catch (error) {
      consecutiveFailures += 1;
      updateDeviceHealth(null);
      setConnection("offline");

      if (error.name === "AbortError") {
        console.warn(`N2 IOT API timeout (${API_TIMEOUT} ms)`);
      } else {
        console.error("N2 IOT status:", error);
      }

    } finally {
      window.clearTimeout(timeoutId);
      refreshing = false;
      requestInFlight = false;
      if (refreshButton) refreshButton.disabled = false;
      const retryDelay = refreshAfterCurrentRequest
        ? 500
        : consecutiveFailures === 0
          ? API_CHECK_INTERVAL
          : Math.min(API_CHECK_INTERVAL * (2 ** Math.min(consecutiveFailures, 3)), 30000);
      refreshAfterCurrentRequest = false;
      scheduleNextCheck(retryDelay);
    }
  }

  async function controlDevice(channel, value, button) {
    // Satu perintah kontrol pada satu waktu untuk mencegah klik berulang
    // atau perintah bersamaan yang dapat saling menimpa.
    if (controlInFlight || !button || button.disabled) return;

    if (!navigator.onLine) {
      window.alert("Perangkat sedang offline. Periksa koneksi sebelum mengirim perintah.");
      return;
    }

    const sessionToken = readSessionToken();
    if (!authReady || !sessionToken) {
      showAuthOverlay();
      return;
    }

    const label = button.querySelector(".toggle-label");
    const previousLabel = label ? label.textContent : "";
    const controlButtons = cards
      .map(card => card.querySelector(".toggle-button"))
      .filter(Boolean);

    controlInFlight = true;
    controlButtons.forEach(item => { item.disabled = true; });
    if (label) label.textContent = "MENGIRIM...";
    if (note) note.textContent = `Mengirim perintah ${value ? "ON" : "OFF"} ke ${channelNames[channel]}...`;

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), CONTROL_TIMEOUT);

    try {
      const response = await fetch(`${API_URL}/api/control`, {
        method: "POST",
        cache: "no-store",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
          "Authorization": `Bearer ${sessionToken}`
        },
        body: JSON.stringify({ channel, value })
      });

      const result = await response.json().catch(() => ({}));

      if (response.status === 401) {
        clearSessionToken();
        authReady = false;
        showAuthOverlay();
        throw new Error("Sesi login berakhir. Silakan login kembali.");
      }
      if (!response.ok || !result.success) {
        throw new Error(result.error || `Perintah gagal (HTTP ${response.status})`);
      }

      if (statusElement) statusElement.textContent = "PERINTAH DITERIMA · MENYINKRONKAN";
      if (note) note.textContent = `Perintah ${value ? "ON" : "OFF"} diterima untuk ${channelNames[channel]}. Memverifikasi status dari API...`;

    } catch (error) {
      const message = error.name === "AbortError"
        ? "Waktu tunggu habis. Perintah mungkin sudah diterima perangkat; status akan diperiksa ulang. Jangan langsung mengirim perintah yang sama berulang kali."
        : error.message;
      if (label) label.textContent = previousLabel;
      if (note) note.textContent = `Kontrol ${channelNames[channel]} belum terkonfirmasi: ${message}`;
      window.alert(`N2 IOT — ${channelNames[channel]}: ${message}`);
      console.error("N2 IOT control:", error);

    } finally {
      window.clearTimeout(timeoutId);
      controlInFlight = false;
      controlButtons.forEach(item => { item.disabled = esp32Online !== true; });

      // Jika polling status sedang berjalan saat perintah selesai, minta
      // satu verifikasi segera setelah polling tersebut selesai.
      if (refreshing) {
        refreshAfterCurrentRequest = true;
      } else {
        if (nextCheckTimer) window.clearTimeout(nextCheckTimer);
        nextCheckTimer = null;
        loadStatus();
      }
    }
  }

  cards.forEach(card => {
    const button = card.querySelector(".toggle-button");
    if (!button) return;

    const channel = Number(card.dataset.channel);

    if (!Number.isInteger(channel) || channel < 0 || channel > 3) {
      return;
    }

    button.addEventListener("click", () => {
      if (button.disabled) return;

      const currentState =
        button.getAttribute("aria-pressed") === "true";

      controlDevice(channel, currentState ? 0 : 1, button);
    });
  });

  setConnection("checking");
  addLogoutButton();
  bootstrapAuth();

  if (refreshButton) {
    refreshButton.addEventListener("click", () => {
      if (nextCheckTimer) window.clearTimeout(nextCheckTimer);
      nextCheckTimer = null;
      loadStatus();
    });
  }

  function recordBrowserNetworkState(isOnline) {
    const state = isOnline ? "online" : "offline";
    if (state === previousBrowserState) return;
    if (previousBrowserState !== null) {
      recordConnectionEvent(
        "Browser", state,
        isOnline ? "Jaringan browser pulih" : "Jaringan browser terputus",
        isOnline ? "Perangkat kembali memiliki koneksi jaringan." : "Browser mendeteksi perangkat tidak memiliki koneksi jaringan."
      );
    }
    previousBrowserState = state;
  }

  recordBrowserNetworkState(navigator.onLine);

  window.addEventListener("online", () => {
    recordBrowserNetworkState(true);
    updateReliability(lastSuccessfulCheck ? "online" : "checking");
    if (nextCheckTimer) window.clearTimeout(nextCheckTimer);
    nextCheckTimer = null;
    loadStatus();
  });

  window.addEventListener("offline", () => {
    recordBrowserNetworkState(false);
    // Offline pada HP/browser tidak membuktikan Cloud API ikut offline.
    // Pertahankan status API terakhir dan perbarui indikator browser saja.
    setHealthCard(
      browserHealth,
      "browserHealthText",
      "offline",
      "Tidak ada jaringan pada browser"
    );
    if (note) {
      note.textContent =
        "Koneksi jaringan HP/browser terputus. Status Cloud API terakhir dipertahankan sampai pemeriksaan berikutnya berhasil.";
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && !requestInFlight) {
      if (nextCheckTimer) window.clearTimeout(nextCheckTimer);
      nextCheckTimer = null;
      loadStatus();
    }
  });

  // Polling adaptif: 5 detik saat sehat, backoff sampai 30 detik saat gagal.

  console.log(
    "N2 IOT V5 - Reliability + Safe Control active",
    `interval=${API_CHECK_INTERVAL}ms`,
    `timeout=${API_TIMEOUT}ms`
  );
});


// N2 IOT V5: navigasi tab utama
document.addEventListener("DOMContentLoaded", () => {
  const tabs = Array.from(document.querySelectorAll(".main-tab[data-tab]"));
  const panels = Array.from(document.querySelectorAll(".tab-panel"));
  if (!tabs.length || !panels.length) return;

  function activateTab(tab, updateHash = true) {
    const targetId = tab.dataset.tab;
    tabs.forEach(item => {
      const active = item === tab;
      item.classList.toggle("is-active", active);
      item.setAttribute("aria-selected", String(active));
      item.tabIndex = active ? 0 : -1;
    });
    panels.forEach(panel => {
      const active = panel.id === targetId;
      panel.hidden = !active;
      panel.classList.toggle("is-active", active);
    });
    if (updateHash) history.replaceState(null, "", `#${targetId}`);
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => activateTab(tab));
    tab.addEventListener("keydown", event => {
      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
      event.preventDefault();
      const direction = event.key === "ArrowRight" ? 1 : -1;
      const next = tabs[(index + direction + tabs.length) % tabs.length];
      activateTab(next);
      next.focus();
    });
  });

  // Selalu mulai dari Kontrol Saklar. Hash lama tidak boleh membuat
  // dashboard terbuka di tab Monitoring/Otomasi setelah refresh.
  const defaultTab = document.querySelector('.main-tab[data-tab="panelControl"]') || tabs[0];
  activateTab(defaultTab, false);
});
