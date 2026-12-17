/* =========================================
   N2 IOT V5 - AUTOMATION ENGINE
   Worker API + D1 Database
   Bearer Session Authentication
   Live Countdown Integration
========================================= */

(() => {
  "use strict";

  // =====================================
  // CONFIGURATION
  // =====================================

  const API_URL = "https://YOUR-N2-IOT-WORKER.workers.dev";
  const TOKEN_KEY = "novia-home-session-token";

  const DEVICE_NAMES = [
    "Lampu Depan",
    "Lampu Tengah",
    "Lampu Kamar",
    "Kipas Angin"
  ];

  // Bit 0 sampai bit 6 mengikuti checkbox Senin sampai Minggu.
  const DAY_NAMES = [
    "Sen", "Sel", "Rab", "Kam",
    "Jum", "Sab", "Min"
  ];

  const $ = id => document.getElementById(id);

  let activeTimers = [];
  let serverTimeOffset = 0;

  let countdownInterval = null;
  let timerSyncInterval = null;

  const TIMER_STORAGE_KEY = "novia_home_timer_durations";

  // =====================================
  // SESSION TOKEN
  // Token dibuat dan dikelola oleh app.js.
  // Automation hanya membacanya untuk API.
  // =====================================

  function getSessionToken() {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch (error) {
      console.warn("N2 IOT: session tidak dapat dibaca.", error);
      return null;
    }
  }

  function handleUnauthorized() {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch (error) {
      console.warn("N2 IOT: session tidak dapat dihapus.", error);
    }

    // app.js akan menampilkan kembali layar login saat halaman dimuat ulang.
    window.alert("Sesi login telah berakhir. Silakan login kembali.");
    window.location.reload();
  }

  // =====================================
  // STATUS
  // =====================================

  function setStatus(id, message, type = "") {
    const element = $(id);
    if (!element) return;

    element.textContent = message;
    element.className = "automation-status " + type;
  }

  // =====================================
  // API REQUEST
  // Semua endpoint automation memerlukan Bearer Token.
  // =====================================

  async function request(path, options = {}) {
    const token = getSessionToken();

    if (!token) {
      throw new Error("Sesi login tidak ditemukan. Silakan login kembali.");
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 8000);

    try {
      const headers = new Headers(options.headers || {});
      headers.set("Accept", "application/json");
      headers.set("Authorization", `Bearer ${token}`);

      const response = await fetch(API_URL + path, {
        cache: "no-store",
        ...options,
        headers,
        signal: options.signal || controller.signal
      });

      let data;
      try {
        data = await response.json();
      } catch {
        throw new Error("Respons Worker tidak valid");
      }

      if (response.status === 401) {
        handleUnauthorized();
        throw new Error("Sesi login tidak valid. Silakan login kembali.");
      }

      if (!response.ok || data.success !== true) {
        throw new Error(
          data.error || `Permintaan gagal (HTTP ${response.status})`
        );
      }

      return data;

    } catch (error) {
      if (error && error.name === "AbortError") {
        throw new Error("Layanan terlalu lama merespons (timeout 8 detik)");
      }
      throw error;

    } finally {
      window.clearTimeout(timeoutId);
    }
  }

  // =====================================
  // POST
  // =====================================

  function post(path, body) {
    return request(path, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body)
    });
  }

  // =====================================
  // BUTTON STATE
  // =====================================

  function setBusy(button, busy) {
    if (button) button.disabled = busy;
  }

  // =====================================
  // TIMER STORAGE
  // =====================================

  function getTimerStorage() {
    try {
      const value = JSON.parse(
        localStorage.getItem(TIMER_STORAGE_KEY) || "{}"
      );
      return value && typeof value === "object" && !Array.isArray(value)
        ? value
        : {};
    } catch {
      return {};
    }
  }

  function saveTimerDuration(channel, deadline, duration) {
    const storage = getTimerStorage();

    storage[channel] = {
      deadline_at: deadline,
      duration_seconds: duration
    };

    try {
      localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(storage));
    } catch (error) {
      console.warn("Timer storage:", error);
    }
  }

  function removeTimerDuration(channel) {
    const storage = getTimerStorage();
    delete storage[channel];

    try {
      localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(storage));
    } catch (error) {
      console.warn("Timer storage:", error);
    }
  }

  // =====================================
  // COUNTDOWN FORMAT
  // =====================================

  function formatCountdown(seconds) {
    const safe = Math.max(0, Math.floor(seconds));
    const hours = Math.floor(safe / 3600);
    const minutes = Math.floor((safe % 3600) / 60);
    const secs = safe % 60;

    if (hours > 0) {
      return [
        String(hours).padStart(2, "0"),
        String(minutes).padStart(2, "0"),
        String(secs).padStart(2, "0")
      ].join(":");
    }

    return [
      String(minutes).padStart(2, "0"),
      String(secs).padStart(2, "0")
    ].join(":");
  }

  // =====================================
  // LIVE COUNTDOWN ENGINE
  // =====================================

  function renderTimerCountdown() {
    const panel = $("timerCountdown");
    if (!panel) return;

    const channel = Number($("timerChannel")?.value);
    const timer = activeTimers.find(item => item.channel === channel);

    if (!timer) {
      panel.hidden = true;
      return;
    }

    panel.hidden = false;

    const now = Math.floor((Date.now() + serverTimeOffset) / 1000);
    const remaining = Math.max(0, timer.deadline_at - now);
    const duration = Math.max(0, timer.duration_seconds);

    const progress = duration > 0
      ? Math.min(100, Math.max(0, remaining / duration * 100))
      : null;

    const value = $("timerCountdownValue");
    const badge = $("timerCountdownBadge");
    const device = $("timerDeviceName");
    const label = $("timerRemainingLabel");
    const bar = $("timerProgressBar");

    if (value) value.textContent = formatCountdown(remaining);

    if (badge) {
      badge.textContent = remaining > 0 ? "AKTIF" : "WAKTU HABIS";
      badge.className = remaining > 0
        ? "timer-countdown-badge active"
        : "timer-countdown-badge expired";
    }

    if (device) {
      device.textContent = DEVICE_NAMES[channel] || "Perangkat";
    }

    if (label) {
      label.textContent = remaining > 0
        ? "Perangkat akan mati otomatis"
        : "Menunggu konfirmasi OFF dari Worker";
    }

    if (bar) {
      bar.style.width = progress === null ? "0%" : progress + "%";
    }
  }

  // =====================================
  // LOAD ACTIVE TIMERS FROM WORKER
  // =====================================

  async function loadActiveTimers() {
    // Jangan meminta endpoint terlindungi sebelum sesi login tersedia.
    // Setelah login berhasil, app.js memuat ulang halaman dan fungsi ini berjalan kembali.
    if (!getSessionToken()) return;

    try {
      const data = await request("/api/timers");

      if (!Array.isArray(data.timers)) {
        throw new Error("Format data timer tidak valid");
      }

      const serverNow = Number(data.server_now);
      if (!Number.isFinite(serverNow)) {
        throw new Error("Waktu server tidak valid");
      }

      serverTimeOffset = serverNow * 1000 - Date.now();

      const storage = getTimerStorage();

      const nextTimers = data.timers.map(timer => {
        const channel = Number(timer.channel);
        const deadline = Number(timer.deadline_at);
        const saved = storage[channel];

        const duration =
          saved && Number(saved.deadline_at) === deadline
            ? Number(saved.duration_seconds)
            : 0;

        return {
          channel,
          deadline_at: deadline,
          duration_seconds: Number.isFinite(duration) ? duration : 0
        };
      });

      activeTimers = nextTimers.filter(timer =>
        Number.isInteger(timer.channel) &&
        timer.channel >= 0 &&
        timer.channel <= 3 &&
        Number.isFinite(timer.deadline_at)
      );

      // Bersihkan data durasi yang sudah tidak aktif.
      Object.keys(storage).forEach(key => {
        const exists = activeTimers.some(timer =>
          timer.channel === Number(key) &&
          timer.deadline_at === Number(storage[key].deadline_at)
        );

        if (!exists) removeTimerDuration(Number(key));
      });

      renderTimerCountdown();

    } catch (error) {
      console.warn("N2 IOT timer synchronization:", error);
    }
  }

  // =====================================
  // TIMER
  // =====================================

  async function startTimer() {
    const button = $("startTimer");
    const channel = Number($("timerChannel")?.value);
    const minutes = Number($("timerMinutes")?.value);

    if (
      !Number.isInteger(channel) ||
      channel < 0 ||
      channel > 3 ||
      !Number.isInteger(minutes) ||
      minutes < 1 ||
      minutes > 10080
    ) {
      setStatus(
        "timerStatus",
        "Pilihan timer tidak valid. Maksimal 7 hari.",
        "error"
      );
      return;
    }

    setBusy(button, true);
    let deviceTurnedOn = false;

    try {
      // 1. Nyalakan perangkat.
      await post("/api/control", {
        channel,
        value: 1
      });

      deviceTurnedOn = true;

      // 2. Pasang timer.
      const result = await post("/api/timer", {
        channel,
        minutes
      });

      // 3. Simpan durasi untuk progress bar.
      if (Number.isFinite(Number(result.deadline_at))) {
        saveTimerDuration(
          channel,
          Number(result.deadline_at),
          minutes * 60
        );
      }

      // 4. Sinkronisasi countdown.
      await loadActiveTimers();

      setStatus(
        "timerStatus",
        DEVICE_NAMES[channel] +
          " berhasil dinyalakan. Timer OFF dalam " +
          minutes + " menit.",
        "success"
      );

    } catch (error) {
      let message = error.message;

      // Jika pemasangan timer gagal setelah ON,
      // coba matikan kembali perangkat.
      if (deviceTurnedOn) {
        try {
          await post("/api/control", {
            channel,
            value: 0
          });

          removeTimerDuration(channel);
          await loadActiveTimers();

          message += ". Perangkat dikembalikan ke OFF.";

        } catch {
          message += ". PERINGATAN: Perangkat mungkin masih ON.";
        }
      }

      setStatus(
        "timerStatus",
        "Gagal mengatur timer: " + message,
        "error"
      );

    } finally {
      setBusy(button, false);
    }
  }

  // =====================================
  // CANCEL TIMER
  // =====================================

  async function cancelTimer() {
    const button = $("cancelTimer");
    const channel = Number($("timerChannel")?.value);

    if (!Number.isInteger(channel) || channel < 0 || channel > 3) {
      return;
    }

    setBusy(button, true);

    try {
      await post("/api/timer", {
        channel,
        minutes: 0
      });

      removeTimerDuration(channel);
      await loadActiveTimers();

      setStatus(
        "timerStatus",
        "Timer " + DEVICE_NAMES[channel] +
          " berhasil dibatalkan. Status perangkat tidak berubah.",
        "success"
      );

    } catch (error) {
      setStatus(
        "timerStatus",
        "Gagal membatalkan timer: " + error.message,
        "error"
      );

    } finally {
      setBusy(button, false);
    }
  }

  // =====================================
  // DAILY SCHEDULE
  // =====================================

  function selectedWeekdays() {
    const boxes = document.querySelectorAll(
      ".weekday-grid input[type='checkbox']"
    );

    let mask = 0;

    boxes.forEach(box => {
      if (box.checked) mask |= Number(box.value);
    });

    return mask;
  }

  // =====================================
  // SAVE SCHEDULE
  // =====================================

  async function saveSchedule() {
    const button = $("saveSchedule");
    const channel = Number($("scheduleChannel")?.value);
    const onTime = $("scheduleOn")?.value;
    const offTime = $("scheduleOff")?.value;
    const enabled = $("scheduleEnabled")?.checked ? 1 : 0;
    const weekdayMask = selectedWeekdays();

    if (
      !Number.isInteger(channel) ||
      channel < 0 ||
      channel > 3 ||
      !onTime ||
      !offTime ||
      onTime === offTime ||
      weekdayMask < 1
    ) {
      setStatus(
        "scheduleStatus",
        "Periksa perangkat, jam ON/OFF dan hari aktif.",
        "error"
      );
      return;
    }

    setBusy(button, true);

    try {
      await post("/api/schedule", {
        channel,
        name: DEVICE_NAMES[channel],
        enabled,
        on_time: onTime,
        off_time: offTime,
        weekday_mask: weekdayMask
      });

      setStatus(
        "scheduleStatus",
        "Jadwal " + DEVICE_NAMES[channel] + " berhasil disimpan.",
        "success"
      );

      await loadSchedules();

    } catch (error) {
      setStatus(
        "scheduleStatus",
        "Gagal menyimpan jadwal: " + error.message,
        "error"
      );

    } finally {
      setBusy(button, false);
    }
  }

  // =====================================
  // LOAD SAVED SCHEDULES
  // =====================================

  async function loadSchedules() {
    const container = $("scheduleList");
    if (!container || !getSessionToken()) return;

    try {
      const data = await request("/api/schedules");

      container.replaceChildren();

      if (!Array.isArray(data.schedules) || data.schedules.length === 0) {
        const empty = document.createElement("div");
        empty.className = "schedule-empty";
        empty.textContent = "Belum ada jadwal tersimpan.";
        container.appendChild(empty);
        return;
      }

      data.schedules.forEach(schedule => {
        const card = document.createElement("div");
        card.className = "schedule-item";

        const top = document.createElement("div");
        top.className = "schedule-item-top";

        const name = document.createElement("span");
        name.className = "schedule-item-name";

        const channel = Number(schedule.channel);
        name.textContent = DEVICE_NAMES[channel] || schedule.name;

        const state = document.createElement("span");
        const enabled = Number(schedule.enabled) === 1;

        state.className = "schedule-state" + (enabled ? "" : " off");
        state.textContent = enabled ? "AKTIF" : "NONAKTIF";

        top.append(name, state);

        const time = document.createElement("div");
        time.className = "schedule-item-time";
        time.textContent =
          schedule.on_time + " ON  →  " + schedule.off_time + " OFF";

        const days = document.createElement("div");
        days.className = "schedule-item-days";

        const mask = Number(schedule.weekday_mask);
        days.textContent = DAY_NAMES.filter(
          (_, index) => mask & (1 << index)
        ).join(" · ");

        card.append(top, time, days);
        container.appendChild(card);
      });

    } catch (error) {
      container.textContent = "Gagal memuat jadwal: " + error.message;
    }
  }

  // =====================================
  // INITIALIZE
  // =====================================

  function initialize() {
    if (!$("automation")) return;

    $("startTimer")?.addEventListener("click", startTimer);
    $("cancelTimer")?.addEventListener("click", cancelTimer);
    $("saveSchedule")?.addEventListener("click", saveSchedule);

    $("timerChannel")?.addEventListener(
      "change",
      renderTimerCountdown
    );

    // Ambil data awal.
    loadActiveTimers();
    loadSchedules();

    // Countdown berjalan setiap detik.
    countdownInterval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        renderTimerCountdown();
      }
    }, 1000);

    // Sinkronisasi hanya saat dashboard aktif.
    timerSyncInterval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        loadActiveTimers();
      }
    }, 15000);

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        loadActiveTimers();
        renderTimerCountdown();
      }
    });
  }

  // =====================================
  // DOM READY
  // =====================================

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize, {
      once: true
    });
  } else {
    initialize();
  }

})();
