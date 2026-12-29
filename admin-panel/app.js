(() => {
  "use strict";

  const CONFIG = window.ADMIN_PANEL_CONFIG || {};
  const POLL_INTERVAL_MS =
    typeof CONFIG.pollIntervalMs === "number" && CONFIG.pollIntervalMs >= 5000
      ? CONFIG.pollIntervalMs
      : 20000;

  const STORAGE_KEYS = {
    apiBaseUrl: "deep9_admin_api_base_url",
    soundEnabled: "deep9_admin_sound_enabled",
    browserNotifyEnabled: "deep9_admin_browser_notify_enabled",
  };

  const state = {
    apiBaseUrl: "",
    adminToken: "",
    adminIdentity: "",
    activeTab: "orders",
    statusFilter: "pending",
    searchQuery: "",
    orders: [],
    counts: { all: 0, pending: 0, approved: 0, rejected: 0 },
    loadingOrders: false,
    processingIds: new Set(),
    knownPendingIds: new Set(),
    hasLoadedBaseline: false,
    soundEnabled: loadBoolPref(STORAGE_KEYS.soundEnabled, true),
    browserNotifyEnabled: loadBoolPref(STORAGE_KEYS.browserNotifyEnabled, false),
    pollTimerId: null,
    playerTimerIntervalId: null,
    audioCtx: null,
    players: [],
    playersTotalMatched: 0,
    playersScannedCount: 0,
    playersTruncatedScan: false,
    playersSort: "gold",
    playersQuery: "",
    playersLoading: false,
    playersLoadedOnce: false,
    selectedPlayerId: "",
    selectedPlayerDetail: null,
    playerDetailLoading: false,
    playerDetailError: "",
    events: [],
    grantLogs: [],
    eventsLoading: false,
    eventsLoadedOnce: false,
    submittingGrant: false,
    submittingEvent: false,
    editingEventId: "",
  };

  const els = {
    authView: document.getElementById("authView"),
    dashboardView: document.getElementById("dashboardView"),
    loginForm: document.getElementById("loginForm"),
    apiBaseInput: document.getElementById("apiBaseInput"),
    passcodeInput: document.getElementById("passcodeInput"),
    authErrorBox: document.getElementById("authErrorBox"),
    loginSubmitBtn: document.getElementById("loginSubmitBtn"),

    sidebar: document.getElementById("sidebar"),
    sidebarBackdrop: document.getElementById("sidebarBackdrop"),
    mobileMenuBtn: document.getElementById("mobileMenuBtn"),
    navItems: Array.from(document.querySelectorAll(".nav-item")),
    sidebarPendingBadge: document.getElementById("sidebarPendingBadge"),
    connectedOriginLabel: document.getElementById("connectedOriginLabel"),
    lastPollLabel: document.getElementById("lastPollLabel"),
    logoutBtn: document.getElementById("logoutBtn"),

    topbarTitle: document.getElementById("topbarTitle"),
    topbarSubtitle: document.getElementById("topbarSubtitle"),
    quickSoundBtn: document.getElementById("quickSoundBtn"),
    quickSoundLabel: document.getElementById("quickSoundLabel"),
    quickNotifyBtn: document.getElementById("quickNotifyBtn"),
    quickNotifyLabel: document.getElementById("quickNotifyLabel"),
    manualRefreshBtn: document.getElementById("manualRefreshBtn"),

    newOrderBanner: document.getElementById("newOrderBanner"),
    newOrderBannerTitle: document.getElementById("newOrderBannerTitle"),
    newOrderBannerDesc: document.getElementById("newOrderBannerDesc"),
    jumpToPendingBtn: document.getElementById("jumpToPendingBtn"),
    dismissBannerBtn: document.getElementById("dismissBannerBtn"),
    globalToastBox: document.getElementById("globalToastBox"),

    ordersSection: document.getElementById("ordersSection"),
    playersSection: document.getElementById("playersSection"),
    eventsSection: document.getElementById("eventsSection"),
    configSection: document.getElementById("configSection"),
    notificationsSection: document.getElementById("notificationsSection"),
    sidebarEventsBadge: document.getElementById("sidebarEventsBadge"),

    kpiPending: document.getElementById("kpiPending"),
    kpiApproved: document.getElementById("kpiApproved"),
    kpiRejected: document.getElementById("kpiRejected"),
    kpiAll: document.getElementById("kpiAll"),
    filterCountPending: document.getElementById("filterCountPending"),
    filterCountApproved: document.getElementById("filterCountApproved"),
    filterCountRejected: document.getElementById("filterCountRejected"),
    filterCountAll: document.getElementById("filterCountAll"),
    filterButtons: Array.from(document.querySelectorAll(".seg-btn[data-status]")),
    orderSearchInput: document.getElementById("orderSearchInput"),
    ordersListContainer: document.getElementById("ordersListContainer"),

    playerSearchForm: document.getElementById("playerSearchForm"),
    playerSearchInput: document.getElementById("playerSearchInput"),
    playerSearchBtn: document.getElementById("playerSearchBtn"),
    playerClearBtn: document.getElementById("playerClearBtn"),
    playerSortButtons: Array.from(document.querySelectorAll(".player-sort-btn[data-sort]")),
    playersResultMeta: document.getElementById("playersResultMeta"),
    playersListContainer: document.getElementById("playersListContainer"),
    playerDetailContainer: document.getElementById("playerDetailContainer"),

    directGrantForm: document.getElementById("directGrantForm"),
    grantPlayerIdInput: document.getElementById("grantPlayerIdInput"),
    grantReasonInput: document.getElementById("grantReasonInput"),
    grantGoldInput: document.getElementById("grantGoldInput"),
    grantGemsInput: document.getElementById("grantGemsInput"),
    sendDirectGrantBtn: document.getElementById("sendDirectGrantBtn"),

    adminEventForm: document.getElementById("adminEventForm"),
    eventEditIdInput: document.getElementById("eventEditIdInput"),
    eventTitleInput: document.getElementById("eventTitleInput"),
    eventTypeSelect: document.getElementById("eventTypeSelect"),
    eventBadgeInput: document.getElementById("eventBadgeInput"),
    eventActiveCheckbox: document.getElementById("eventActiveCheckbox"),
    eventGoldInput: document.getElementById("eventGoldInput"),
    eventGemsInput: document.getElementById("eventGemsInput"),
    eventStartsAtInput: document.getElementById("eventStartsAtInput"),
    eventEndsAtInput: document.getElementById("eventEndsAtInput"),
    eventDescInput: document.getElementById("eventDescInput"),
    saveEventBtn: document.getElementById("saveEventBtn"),
    cancelEditEventBtn: document.getElementById("cancelEditEventBtn"),
    eventFormHeading: document.getElementById("eventFormHeading"),
    eventFormModeBadge: document.getElementById("eventFormModeBadge"),
    reloadEventsBtn: document.getElementById("reloadEventsBtn"),
    adminEventsListContainer: document.getElementById("adminEventsListContainer"),
    adminGrantsLogContainer: document.getElementById("adminGrantsLogContainer"),

    transferConfigForm: document.getElementById("transferConfigForm"),
    cfgBankName: document.getElementById("cfgBankName"),
    cfgAccountHolder: document.getElementById("cfgAccountHolder"),
    cfgIban: document.getElementById("cfgIban"),
    cfgAccountNumber: document.getElementById("cfgAccountNumber"),
    cfgStcPay: document.getElementById("cfgStcPay"),
    cfgInstructions: document.getElementById("cfgInstructions"),
    configUpdatedLabel: document.getElementById("configUpdatedLabel"),
    saveConfigBtn: document.getElementById("saveConfigBtn"),
    reloadConfigBtn: document.getElementById("reloadConfigBtn"),

    toggleSoundSettingBtn: document.getElementById("toggleSoundSettingBtn"),
    browserPermDesc: document.getElementById("browserPermDesc"),
    requestBrowserPermBtn: document.getElementById("requestBrowserPermBtn"),
    testAlertBtn: document.getElementById("testAlertBtn"),

    receiptLightbox: document.getElementById("receiptLightbox"),
    lightboxTitle: document.getElementById("lightboxTitle"),
    lightboxOpenLink: document.getElementById("lightboxOpenLink"),
    lightboxCloseBtn: document.getElementById("lightboxCloseBtn"),
    lightboxImage: document.getElementById("lightboxImage"),
  };

  function loadBoolPref(key, fallback) {
    try {
      const val = localStorage.getItem(key);
      if (val === "true") return true;
      if (val === "false") return false;
      return fallback;
    } catch {
      return fallback;
    }
  }

  function savePref(key, value) {
    try {
      localStorage.setItem(key, String(value));
    } catch {
      // Ignore storage quota errors
    }
  }

  function normalizeApiBaseUrl(raw) {
    const trimmed = String(raw || "").trim();
    if (!trimmed) return "";
    let parsed;
    try {
      parsed = new URL(trimmed);
    } catch {
      throw new Error("صيغة رابط خادم اللعبة غير صالحة. يجب أن يبدأ بـ https:// أو http://");
    }
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      throw new Error("رابط خادم اللعبة يجب أن يستخدم بروتوكول HTTP أو HTTPS فقط.");
    }
    return parsed.origin + parsed.pathname.replace(/\/+$/, "");
  }

  function sanitizeHttpUrl(rawUrl) {
    const clean = String(rawUrl || "").trim();
    if (!clean) return "";
    try {
      const parsed = new URL(clean);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed.toString();
      }
      return "";
    } catch {
      return "";
    }
  }

  function openReceiptLightbox(url, titleText) {
    const safeUrl = sanitizeHttpUrl(url);
    if (!safeUrl) return;
    els.lightboxTitle.textContent = titleText || "معاينة صورة الإيصال";
    els.lightboxImage.src = safeUrl;
    els.lightboxOpenLink.href = safeUrl;
    els.receiptLightbox.classList.remove("hidden");
  }

  function closeReceiptLightbox() {
    els.receiptLightbox.classList.add("hidden");
    els.lightboxImage.src = "";
  }

  function buildApiUrl(path) {
    return `${state.apiBaseUrl}${path}`;
  }

  function formatDateTime(iso) {
    if (!iso) return "—";
    try {
      return new Intl.DateTimeFormat("ar-SA", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(iso));
    } catch {
      return String(iso);
    }
  }

  function showAuthError(msg) {
    els.authErrorBox.textContent = msg;
    els.authErrorBox.classList.remove("hidden");
  }

  function clearAuthError() {
    els.authErrorBox.textContent = "";
    els.authErrorBox.classList.add("hidden");
  }

  function showToast(message, type = "success") {
    els.globalToastBox.textContent = message;
    els.globalToastBox.className = `alert-box ${type === "error" ? "alert-error" : "alert-success"}`;
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      els.globalToastBox.classList.add("hidden");
    }, 5500);
  }

  function unlockAudioContext() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!state.audioCtx) {
      state.audioCtx = new AudioCtx();
    }
    if (state.audioCtx.state === "suspended") {
      state.audioCtx.resume().catch(() => {});
    }
    return state.audioCtx;
  }

  function playAlertChime() {
    if (!state.soundEnabled) return;
    try {
      const ctx = unlockAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const notes = [
        { freq: 659.25, start: 0, dur: 0.14 },
        { freq: 880.0, start: 0.16, dur: 0.22 },
      ];

      notes.forEach((n) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(n.freq, now + n.start);

        gain.gain.setValueAtTime(0.001, now + n.start);
        gain.gain.exponentialRampToValueAtTime(0.18, now + n.start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + n.start + n.dur);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + n.start);
        osc.stop(now + n.start + n.dur + 0.02);
      });
    } catch {
      // Ignore autoplay blocks until user interaction
    }
  }

  function getNotificationPermission() {
    if (typeof window === "undefined" || !("Notification" in window)) {
      return "unsupported";
    }
    return Notification.permission;
  }

  function triggerBrowserNotification(title, body) {
    if (!state.browserNotifyEnabled) return;
    if (getNotificationPermission() !== "granted") return;
    try {
      const notification = new Notification(title, {
        body,
        tag: "deep9-new-transfer-order",
        renotify: true,
      });
      notification.onclick = () => {
        try {
          window.focus();
          switchTab("orders");
          state.statusFilter = "pending";
          syncFilterButtons();
          renderOrders();
          notification.close();
        } catch {
          // ignore
        }
      };
    } catch {
      // ignore Notification constructor errors
    }
  }

  function syncNotificationUI() {
    els.quickSoundLabel.textContent = state.soundEnabled ? "الصوت: مفعّل" : "الصوت: مكتوم";
    els.toggleSoundSettingBtn.textContent = state.soundEnabled ? "تعطيل الصوت" : "تفعيل الصوت";

    const perm = getNotificationPermission();
    if (perm === "unsupported") {
      els.quickNotifyLabel.textContent = "الإشعارات غير مدعومة";
      els.quickNotifyBtn.disabled = true;
      els.requestBrowserPermBtn.disabled = true;
      els.browserPermDesc.textContent = "هذا المتصفح لا يدعم إشعارات سطح المكتب.";
      return;
    }

    if (perm === "granted") {
      els.quickNotifyBtn.disabled = false;
      els.requestBrowserPermBtn.disabled = false;
      els.quickNotifyLabel.textContent = state.browserNotifyEnabled
        ? "إشعار المتصفح: مفعّل"
        : "إشعار المتصفح: متوقف";
      els.requestBrowserPermBtn.textContent = state.browserNotifyEnabled
        ? "إيقاف إشعارات المتصفح"
        : "تشغيل إشعارات المتصفح";
      els.browserPermDesc.textContent = state.browserNotifyEnabled
        ? "حالة الإذن: مسموح ومفعّل لإرسال تنبيه فوري عند وصول الطلبات."
        : "حالة الإذن: مسموح من المتصفح، وموقوف مؤقتاً من اللوحة.";
    } else if (perm === "denied") {
      els.quickNotifyLabel.textContent = "الإشعارات محظورة";
      els.browserPermDesc.textContent =
        "حالة الإذن: محظور من إعدادات المتصفح. يرجى السماح للإشعارات من شريط العنوان.";
      els.requestBrowserPermBtn.textContent = "محظور من المتصفح";
    } else {
      els.quickNotifyLabel.textContent = "تفعيل إشعارات المتصفح";
      els.requestBrowserPermBtn.textContent = "طلب إذن الإشعارات";
      els.browserPermDesc.textContent = "حالة الإذن: لم يُمنح بعد. اضغط للسماح بإشعارات المتصفح.";
    }
  }

  async function toggleOrRequestBrowserNotifications() {
    const perm = getNotificationPermission();
    if (perm === "unsupported") {
      showToast("متصفحك الحالي لا يدعم إشعارات النظام.", "error");
      return;
    }
    if (perm === "denied") {
      showToast("تم حظر الإشعارات من المتصفح. فعّلها من إعدادات الموقع ثم حدّث الصفحة.", "error");
      return;
    }
    if (perm === "default") {
      const result = await Notification.requestPermission();
      if (result === "granted") {
        state.browserNotifyEnabled = true;
        savePref(STORAGE_KEYS.browserNotifyEnabled, true);
        showToast("تم تفعيل إشعارات المتصفح بنجاح.");
      } else {
        state.browserNotifyEnabled = false;
        savePref(STORAGE_KEYS.browserNotifyEnabled, false);
        showToast("لم تتم الموافقة على إشعارات المتصفح.", "error");
      }
      syncNotificationUI();
      return;
    }

    state.browserNotifyEnabled = !state.browserNotifyEnabled;
    savePref(STORAGE_KEYS.browserNotifyEnabled, state.browserNotifyEnabled);
    syncNotificationUI();
    showToast(state.browserNotifyEnabled ? "تم تفعيل إشعارات المتصفح." : "تم إيقاف إشعارات المتصفح.");
  }

  async function apiFetch(path, options = {}) {
    const headers = new Headers(options.headers || {});
    if (state.adminToken) {
      headers.set("x-admin-token", state.adminToken);
    }
    if (options.body && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }

    const response = await fetch(buildApiUrl(path), {
      ...options,
      headers,
    });

    const payload = await response.json().catch(() => ({}));
    if (response.status === 401 || response.status === 403) {
      if (state.adminToken && path !== "/api/admin/auth") {
        handleSessionExpired(payload?.error || "انتهت صلاحية الجلسة الإدارية أو تم رفض الصلاحية.");
      }
    }

    if (!response.ok || payload?.success === false) {
      throw new Error(payload?.error || `خطأ من الخادم (${response.status})`);
    }

    return payload;
  }

  function handleSessionExpired(reason) {
    logout(reason);
  }

  function startPolling() {
    stopPolling();
    state.pollTimerId = setInterval(() => {
      if (!state.adminToken) return;
      fetchOrders({ silent: true, isPoll: true }).catch(() => {});
    }, POLL_INTERVAL_MS);
  }

  function stopPolling() {
    if (state.pollTimerId) {
      clearInterval(state.pollTimerId);
      state.pollTimerId = null;
    }
  }

  function stopPlayerCountdownTicker() {
    if (state.playerTimerIntervalId) {
      clearInterval(state.playerTimerIntervalId);
      state.playerTimerIntervalId = null;
    }
  }

  function startPlayerCountdownTicker() {
    stopPlayerCountdownTicker();
    state.playerTimerIntervalId = setInterval(() => {
      if (state.activeTab !== "players" || !state.adminToken) return;
      const nodes = els.playerDetailContainer.querySelectorAll("[data-expires-at]");
      const nowMs = Date.now();
      nodes.forEach((node) => {
        const expMs = Number(node.getAttribute("data-expires-at") || 0);
        if (!expMs) return;
        const remaining = expMs - nowMs;
        if (remaining > 0) {
          node.textContent = formatRemainingMs(remaining);
          node.classList.add("active");
          node.classList.remove("expired");
        } else {
          node.textContent = "منتهي";
          node.classList.remove("active");
          node.classList.add("expired");
        }
      });
    }, 1000);
  }

  function logout(authErrorMsg = "") {
    stopPolling();
    stopPlayerCountdownTicker();
    state.adminToken = "";
    state.adminIdentity = "";
    state.orders = [];
    state.counts = { all: 0, pending: 0, approved: 0, rejected: 0 };
    state.knownPendingIds = new Set();
    state.hasLoadedBaseline = false;

    state.players = [];
    state.playersTotalMatched = 0;
    state.playersScannedCount = 0;
    state.playersTruncatedScan = false;
    state.playersQuery = "";
    state.playersLoadedOnce = false;
    state.selectedPlayerId = "";
    state.selectedPlayerDetail = null;
    state.playerDetailLoading = false;
    state.playerDetailError = "";
    if (els.playerSearchInput) els.playerSearchInput.value = "";
    if (els.playersListContainer) els.playersListContainer.textContent = "";
    if (els.playerDetailContainer) els.playerDetailContainer.textContent = "";
    if (els.playersResultMeta) els.playersResultMeta.textContent = "—";

    state.events = [];
    state.grantLogs = [];
    state.eventsLoading = false;
    state.eventsLoadedOnce = false;
    state.submittingGrant = false;
    state.submittingEvent = false;
    state.editingEventId = "";
    if (els.sidebarEventsBadge) {
      els.sidebarEventsBadge.textContent = "0";
      els.sidebarEventsBadge.classList.add("hidden");
    }
    if (els.adminEventsListContainer) els.adminEventsListContainer.textContent = "";
    if (els.adminGrantsLogContainer) els.adminGrantsLogContainer.textContent = "";
    resetEventForm();

    els.passcodeInput.value = "";
    els.newOrderBanner.classList.add("hidden");
    els.dashboardView.classList.add("hidden");
    els.authView.classList.remove("hidden");

    if (authErrorMsg) {
      showAuthError(authErrorMsg);
    } else {
      clearAuthError();
    }
  }

  function switchTab(tabName) {
    state.activeTab = tabName;
    els.navItems.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tabName);
    });

    els.ordersSection.classList.toggle("hidden", tabName !== "orders");
    els.playersSection.classList.toggle("hidden", tabName !== "players");
    if (els.eventsSection) els.eventsSection.classList.toggle("hidden", tabName !== "events");
    els.configSection.classList.toggle("hidden", tabName !== "config");
    els.notificationsSection.classList.toggle("hidden", tabName !== "notifications");

    if (tabName === "orders") {
      stopPlayerCountdownTicker();
      els.topbarTitle.textContent = "طلبات التحويل المباشر";
      els.topbarSubtitle.textContent = "فحص دوري كل 20 ثانية للطلبات الجديدة قيد المراجعة";
    } else if (tabName === "players") {
      els.topbarTitle.textContent = "بحث عن لاعب وملفه الكامل";
      els.topbarSubtitle.textContent = "بيانات اللاعبين من Supabase (موارد، سفن، طاقم، أسلحة، بطاقات، وطلبات تحويل)";
      startPlayerCountdownTicker();
      if (state.adminToken && !state.playersLoadedOnce && !state.playersLoading) {
        fetchPlayers();
      } else {
        renderPlayersList();
        renderPlayerDetail();
      }
    } else if (tabName === "events") {
      stopPlayerCountdownTicker();
      els.topbarTitle.textContent = "الفعاليات والجوائز والهدايا";
      els.topbarSubtitle.textContent = "إرسال جواهر أو ذهب مباشرة للاعبين ونشر فعاليات وجوائز عامة داخل اللعبة";
      if (state.adminToken && !state.eventsLoadedOnce && !state.eventsLoading) {
        fetchEventsAndGrants();
      } else {
        renderAdminEvents();
        renderAdminGrantsLog();
      }
    } else if (tabName === "config") {
      stopPlayerCountdownTicker();
      els.topbarTitle.textContent = "إعدادات الحساب البنكي";
      els.topbarSubtitle.textContent = "تحديث بيانات التحويل الظاهرة للاعبين داخل المتجر";
    } else {
      stopPlayerCountdownTicker();
      els.topbarTitle.textContent = "التنبيهات والإشعارات";
      els.topbarSubtitle.textContent = "إعداد الصوت وإشعارات المتصفح والتكامل الفوري مع Telegram";
    }

    closeMobileSidebar();
  }

  function openMobileSidebar() {
    els.sidebar.classList.add("open");
    els.sidebarBackdrop.classList.remove("hidden");
  }

  function closeMobileSidebar() {
    els.sidebar.classList.remove("open");
    els.sidebarBackdrop.classList.add("hidden");
  }

  function syncFilterButtons() {
    els.filterButtons.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.status === state.statusFilter);
    });
  }

  function updateCountsUI() {
    const c = state.counts;
    els.kpiPending.textContent = String(c.pending);
    els.kpiApproved.textContent = String(c.approved);
    els.kpiRejected.textContent = String(c.rejected);
    els.kpiAll.textContent = String(c.all);
    els.sidebarPendingBadge.textContent = String(c.pending);
    els.filterCountPending.textContent = String(c.pending);
    els.filterCountApproved.textContent = String(c.approved);
    els.filterCountRejected.textContent = String(c.rejected);
    els.filterCountAll.textContent = String(c.all);

    document.title =
      c.pending > 0
        ? `(${c.pending}) طلبات معلقة — إدارة أسطول الظلام`
        : "إدارة طلبات التحويل — أسطول الظلام";
  }

  function createMetaCell(labelText, valueNodeOrText) {
    const cell = document.createElement("div");
    cell.className = "meta-cell";

    const label = document.createElement("span");
    label.className = "meta-cell-label";
    label.textContent = labelText;

    const val = document.createElement("div");
    val.className = "meta-cell-value";
    if (typeof valueNodeOrText === "string") {
      val.textContent = valueNodeOrText;
    } else {
      val.appendChild(valueNodeOrText);
    }

    cell.append(label, val);
    return cell;
  }

  function renderOrders() {
    const query = state.searchQuery.trim().toLowerCase();
    const filtered = state.orders.filter((order) => {
      if (state.statusFilter !== "all" && order.status !== state.statusFilter) {
        return false;
      }
      if (!query) return true;
      const haystack = [
        order.id,
        order.referenceNumber,
        order.normalizedReference,
        order.playerName,
        order.playerEmail,
        order.userId,
        order.packageTitle,
        order.senderName,
        order.proofNote,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });

    els.ordersListContainer.textContent = "";

    if (state.loadingOrders && state.orders.length === 0) {
      const loadingBox = document.createElement("div");
      loadingBox.className = "empty-state";
      loadingBox.textContent = "جاري تحميل طلبات التحويل من الخادم...";
      els.ordersListContainer.appendChild(loadingBox);
      return;
    }

    if (filtered.length === 0) {
      const emptyBox = document.createElement("div");
      emptyBox.className = "empty-state";
      emptyBox.textContent = "لا توجد طلبات مطابقة للتصفية أو البحث الحالي.";
      els.ordersListContainer.appendChild(emptyBox);
      return;
    }

    const fragment = document.createDocumentFragment();

    filtered.forEach((order) => {
      const card = document.createElement("article");
      card.className = "order-card";

      // Header
      const head = document.createElement("div");
      head.className = "order-card-head";

      const titleWrap = document.createElement("div");
      const titleRow = document.createElement("div");
      titleRow.className = "order-title-row";

      const pkgTitle = document.createElement("h4");
      pkgTitle.className = "order-package";
      pkgTitle.textContent = order.packageTitle || order.packageId;

      const statusBadge = document.createElement("span");
      statusBadge.className = `status-badge status-${order.status}`;
      statusBadge.textContent =
        order.status === "pending"
          ? "قيد المراجعة"
          : order.status === "approved"
            ? "معتمد"
            : "مرفوض";

      titleRow.append(pkgTitle, statusBadge);

      const subId = document.createElement("div");
      subId.className = "muted-meta tabular-nums";
      subId.textContent = `${order.id} • ${formatDateTime(order.createdAt)}`;
      titleWrap.append(titleRow, subId);

      const priceBlock = document.createElement("div");
      priceBlock.className = "order-price-block";

      const amountEl = document.createElement("div");
      amountEl.className = "order-amount tabular-nums";
      amountEl.textContent = `${Number(order.amountSar || 0)} ${order.currency || "SAR"}`;

      const rewardEl = document.createElement("div");
      rewardEl.className = "order-reward tabular-nums";
      rewardEl.textContent = order.hasCargoShips
        ? `${Number(order.givesGems || 0).toLocaleString("en-US")} جوهرة + 3 سفن شحن`
        : `${Number(order.givesGems || 0).toLocaleString("en-US")} جوهرة`;

      priceBlock.append(amountEl, rewardEl);
      head.append(titleWrap, priceBlock);

      // Meta grid
      const grid = document.createElement("div");
      grid.className = "order-meta-grid";

      const refContainer = document.createElement("div");
      refContainer.className = "ref-row";
      const hasRef = Boolean(order.referenceNumber && String(order.referenceNumber).trim());
      if (hasRef) {
        const refCode = document.createElement("code");
        refCode.className = "ref-code";
        refCode.dir = "ltr";
        refCode.textContent = order.referenceNumber;

        const copyRefBtn = document.createElement("button");
        copyRefBtn.type = "button";
        copyRefBtn.className = "btn btn-ghost btn-sm";
        copyRefBtn.textContent = "نسخ";
        copyRefBtn.addEventListener("click", () => {
          const valueToCopy = order.referenceNumber || "";
          navigator.clipboard
            ?.writeText(valueToCopy)
            .then(() => showToast(`تم نسخ رقم المرجع: ${valueToCopy}`))
            .catch(() => {});
        });
        refContainer.append(refCode, copyRefBtn);
      } else {
        const noRefSpan = document.createElement("span");
        noRefSpan.className = "muted-meta";
        noRefSpan.textContent = "غير مرفق (راجع صورة الإيصال)";
        refContainer.appendChild(noRefSpan);
      }

      const playerLinkWrap = document.createElement("div");
      if (order.userId) {
        const playerLinkBtn = document.createElement("button");
        playerLinkBtn.type = "button";
        playerLinkBtn.className = "inline-link-btn";
        playerLinkBtn.textContent = order.playerName
          ? `${order.playerName}${order.playerEmail ? ` (${order.playerEmail})` : ""}`
          : order.playerEmail || order.userId;
        playerLinkBtn.title = "فتح الملف الكامل للاعب";
        playerLinkBtn.addEventListener("click", () => {
          openPlayerProfile(order.userId);
        });
        playerLinkWrap.appendChild(playerLinkBtn);
      } else {
        playerLinkWrap.textContent = order.playerName || order.playerEmail || "—";
      }

      const userIdLinkWrap = document.createElement("div");
      if (order.userId) {
        const idBtn = document.createElement("button");
        idBtn.type = "button";
        idBtn.className = "inline-link-btn mono-input";
        idBtn.dir = "ltr";
        idBtn.textContent = order.userId;
        idBtn.title = "فتح ملف اللاعب";
        idBtn.addEventListener("click", () => {
          openPlayerProfile(order.userId);
        });
        userIdLinkWrap.appendChild(idBtn);
      } else {
        userIdLinkWrap.textContent = "—";
      }

      grid.append(
        createMetaCell("اللاعب", playerLinkWrap),
        createMetaCell("معرف اللاعب (User ID)", userIdLinkWrap),
        createMetaCell("اسم المحوّل البنكي", order.senderName || "غير مرفق"),
        createMetaCell("رقم المرجع / العملية", refContainer)
      );

      card.append(head, grid);

      if (order.proofNote) {
        const proofBox = document.createElement("div");
        proofBox.className = "note-box";
        proofBox.textContent = `ملاحظة التحويل: ${order.proofNote}`;
        card.appendChild(proofBox);
      }

      const safeReceiptUrl = sanitizeHttpUrl(order.receiptSignedUrl || order.receiptUrl);
      if (safeReceiptUrl) {
        const receiptBox = document.createElement("div");
        receiptBox.className = "receipt-box";

        const rHead = document.createElement("div");
        rHead.className = "receipt-box-head";

        const rTitle = document.createElement("span");
        rTitle.className = "receipt-box-title";
        rTitle.textContent = "صورة إيصال التحويل المرفقة";

        const rActions = document.createElement("div");
        rActions.className = "receipt-actions";

        const zoomBtn = document.createElement("button");
        zoomBtn.type = "button";
        zoomBtn.className = "btn btn-secondary btn-sm";
        zoomBtn.textContent = "تكبير الصورة";
        zoomBtn.addEventListener("click", () => {
          openReceiptLightbox(safeReceiptUrl, `إيصال التحويل — ${order.referenceNumber || order.id}`);
        });

        const openLink = document.createElement("a");
        openLink.href = safeReceiptUrl;
        openLink.target = "_blank";
        openLink.rel = "noopener noreferrer";
        openLink.className = "btn btn-ghost btn-sm";
        openLink.textContent = "فتح في تبويب جديد";

        rActions.append(zoomBtn, openLink);
        rHead.append(rTitle, rActions);

        const thumbBtn = document.createElement("button");
        thumbBtn.type = "button";
        thumbBtn.className = "receipt-thumb-btn";
        thumbBtn.title = "اضغط لتكبير صورة الإيصال";
        thumbBtn.addEventListener("click", () => {
          openReceiptLightbox(safeReceiptUrl, `إيصال التحويل — ${order.referenceNumber || order.id}`);
        });

        const thumbImg = document.createElement("img");
        thumbImg.src = safeReceiptUrl;
        thumbImg.alt = `إيصال التحويل للطلب ${order.referenceNumber || order.id}`;
        thumbImg.className = "receipt-thumb";
        thumbImg.loading = "lazy";
        thumbImg.addEventListener("error", () => {
          thumbBtn.classList.add("hidden");
          const fallbackMsg = document.createElement("span");
          fallbackMsg.className = "receipt-fallback-msg";
          fallbackMsg.textContent =
            "تعذر عرض معاينة الصورة مباشرة. جرّب زر الفتح في تبويب جديد أو تأكد من إعداد bucket باسم receipts في Supabase.";
          receiptBox.appendChild(fallbackMsg);
        });

        thumbBtn.appendChild(thumbImg);
        receiptBox.append(rHead, thumbBtn);
        card.appendChild(receiptBox);
      } else {
        const noReceipt = document.createElement("div");
        noReceipt.className = "receipt-empty";
        noReceipt.textContent = "صورة الإيصال: لم يُرفق اللاعب صورة إيصال لهذا الطلب.";
        card.appendChild(noReceipt);
      }

      if (order.status === "pending") {
        const isBusy = state.processingIds.has(order.id);
        const actionsRow = document.createElement("div");
        actionsRow.className = "order-actions-row";

        const noteInput = document.createElement("input");
        noteInput.type = "text";
        noteInput.className = "input-control order-note-input";
        noteInput.placeholder = "ملاحظة المراجعة (اختياري للاعتماد أو سبب الرفض)...";
        noteInput.maxLength = 300;
        noteInput.disabled = isBusy;

        const approveBtn = document.createElement("button");
        approveBtn.type = "button";
        approveBtn.className = "btn btn-primary btn-sm";
        approveBtn.textContent = isBusy ? "جاري التنفيذ..." : "اعتماد وإضافة الجواهر";
        approveBtn.disabled = isBusy;
        approveBtn.addEventListener("click", () => {
          handleOrderAction(order.id, "approve", noteInput.value);
        });

        const rejectBtn = document.createElement("button");
        rejectBtn.type = "button";
        rejectBtn.className = "btn btn-danger-outline btn-sm";
        rejectBtn.textContent = "رفض الطلب";
        rejectBtn.disabled = isBusy;
        rejectBtn.addEventListener("click", () => {
          handleOrderAction(order.id, "reject", noteInput.value);
        });

        actionsRow.append(noteInput, approveBtn, rejectBtn);
        card.appendChild(actionsRow);
      } else {
        const reviewBox = document.createElement("div");
        reviewBox.className = "note-box";
        const reviewedDate = formatDateTime(order.reviewedAt);
        const parts = [`تمت المراجعة: ${reviewedDate}`];
        if (order.reviewedBy) parts.push(`بواسطة: ${order.reviewedBy}`);
        if (order.reviewNote) parts.push(`الملاحظة: ${order.reviewNote}`);
        reviewBox.textContent = parts.join(" • ");
        card.appendChild(reviewBox);
      }

      fragment.appendChild(card);
    });

    els.ordersListContainer.appendChild(fragment);
  }

  function showNewOrdersAlert(newlyArrivedOrders) {
    const count = newlyArrivedOrders.length;
    const latest = newlyArrivedOrders[0];
    els.newOrderBannerTitle.textContent =
      count === 1
        ? "وصل طلب تحويل بنكي جديد قيد المراجعة"
        : `وصلت ${count} طلبات تحويل بنكية جديدة قيد المراجعة`;

    els.newOrderBannerDesc.textContent = latest.referenceNumber
      ? `${latest.playerName || "لاعب"} — ${latest.packageTitle} (${latest.amountSar} ${latest.currency}) • مرجع: ${latest.referenceNumber}`
      : `${latest.playerName || "لاعب"} — ${latest.packageTitle} (${latest.amountSar} ${latest.currency})`;
    els.newOrderBanner.classList.remove("hidden");

    playAlertChime();
    triggerBrowserNotification(
      els.newOrderBannerTitle.textContent,
      `${latest.playerName || "لاعب"} • ${latest.packageTitle} (${latest.amountSar} ر.س)`
    );
  }

  async function fetchOrders({ silent = false, isPoll = false } = {}) {
    if (!state.adminToken) return;
    if (!silent) {
      state.loadingOrders = true;
      renderOrders();
    }

    try {
      const data = await apiFetch("/api/admin/transfer-orders?status=all");
      const orders = Array.isArray(data.orders) ? data.orders : [];
      const counts = data.counts || {
        all: orders.length,
        pending: orders.filter((o) => o.status === "pending").length,
        approved: orders.filter((o) => o.status === "approved").length,
        rejected: orders.filter((o) => o.status === "rejected").length,
      };

      const currentPendingOrders = orders.filter((o) => o.status === "pending");
      const currentPendingIds = new Set(currentPendingOrders.map((o) => o.id));

      if (state.hasLoadedBaseline && isPoll) {
        const newlyArrived = currentPendingOrders.filter((o) => !state.knownPendingIds.has(o.id));
        if (newlyArrived.length > 0) {
          showNewOrdersAlert(newlyArrived);
        }
      }

      state.knownPendingIds = currentPendingIds;
      state.hasLoadedBaseline = true;
      state.orders = orders;
      state.counts = counts;
      state.loadingOrders = false;

      const timeStr = new Intl.DateTimeFormat("ar-SA", { timeStyle: "medium" }).format(new Date());
      els.lastPollLabel.textContent = `آخر فحص: ${timeStr}`;

      updateCountsUI();
      renderOrders();
    } catch (err) {
      state.loadingOrders = false;
      if (!silent) {
        showToast(err.message || "تعذر تحميل الطلبات من الخادم.", "error");
        renderOrders();
      }
    }
  }

  async function handleOrderAction(orderId, action, reviewNote) {
    if (state.processingIds.has(orderId)) return;
    state.processingIds.add(orderId);
    renderOrders();

    try {
      const endpoint =
        action === "approve"
          ? `/api/admin/transfer-orders/${encodeURIComponent(orderId)}/approve`
          : `/api/admin/transfer-orders/${encodeURIComponent(orderId)}/reject`;

      const res = await apiFetch(endpoint, {
        method: "POST",
        body: JSON.stringify({ reviewNote: String(reviewNote || "").trim() }),
      });

      showToast(
        res.message ||
          (action === "approve" ? "تم اعتماد الطلب وصرف المكافآت." : "تم رفض الطلب بنجاح.")
      );
      await fetchOrders({ silent: true, isPoll: false });
    } catch (err) {
      showToast(err.message || "تعذر تنفيذ العملية على الطلب.", "error");
    } finally {
      state.processingIds.delete(orderId);
      renderOrders();
    }
  }

  async function loadTransferConfig() {
    try {
      const data = await apiFetch("/api/transfer-config");
      const cfg = data.config || {};
      els.cfgBankName.value = cfg.bankName || "";
      els.cfgAccountHolder.value = cfg.accountHolder || "";
      els.cfgIban.value = cfg.iban || "";
      els.cfgAccountNumber.value = cfg.accountNumber || "";
      els.cfgStcPay.value = cfg.stcPay || "";
      els.cfgInstructions.value = cfg.instructions || "";
      els.configUpdatedLabel.textContent = cfg.updatedAt
        ? `آخر تحديث: ${formatDateTime(cfg.updatedAt)}`
        : "";
    } catch (err) {
      showToast(err.message || "تعذر تحميل بيانات التحويل البنكي.", "error");
    }
  }

  async function handleSaveTransferConfig(event) {
    event.preventDefault();
    els.saveConfigBtn.disabled = true;
    els.saveConfigBtn.textContent = "جاري الحفظ...";

    try {
      const data = await apiFetch("/api/admin/transfer-config", {
        method: "PUT",
        body: JSON.stringify({
          bankName: els.cfgBankName.value,
          accountHolder: els.cfgAccountHolder.value,
          iban: els.cfgIban.value,
          accountNumber: els.cfgAccountNumber.value,
          stcPay: els.cfgStcPay.value,
          instructions: els.cfgInstructions.value,
        }),
      });
      if (data.config?.updatedAt) {
        els.configUpdatedLabel.textContent = `آخر تحديث: ${formatDateTime(data.config.updatedAt)}`;
      }
      showToast(data.message || "تم حفظ بيانات التحويل البنكي بنجاح.");
    } catch (err) {
      showToast(err.message || "تعذر حفظ بيانات التحويل البنكي.", "error");
    } finally {
      els.saveConfigBtn.disabled = false;
      els.saveConfigBtn.textContent = "حفظ بيانات التحويل";
    }
  }

  // ============================================================================
  // Standalone Admin Panel: Players Search & Full Profile View
  // ============================================================================

  function formatNumber(val) {
    const num = Number(val || 0);
    if (!Number.isFinite(num)) return "0";
    return Math.round(num).toLocaleString("en-US");
  }

  function formatRemainingMs(ms) {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const days = Math.floor(totalSec / 86400);
    const hours = Math.floor((totalSec % 86400) / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    const pad = (n) => String(n).padStart(2, "0");
    if (days > 0) {
      return `${days}d ${pad(hours)}:${pad(mins)}:${pad(secs)}`;
    }
    return `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
  }

  function copyToClipboard(text, label) {
    const clean = String(text || "").trim();
    if (!clean) return;
    navigator.clipboard
      ?.writeText(clean)
      .then(() => showToast(`تم نسخ ${label}: ${clean}`))
      .catch(() => {});
  }

  function createAvatarElement(rawAvatar, isLarge = false) {
    const wrap = document.createElement("div");
    wrap.className = isLarge ? "player-avatar-chip player-avatar-chip-lg" : "player-avatar-chip";
    const safeUrl = sanitizeHttpUrl(rawAvatar);
    if (safeUrl) {
      const img = document.createElement("img");
      img.src = safeUrl;
      img.alt = "صورة اللاعب";
      img.loading = "lazy";
      img.addEventListener("error", () => {
        img.remove();
        wrap.textContent = "⚓";
      });
      wrap.appendChild(img);
    } else {
      const text = String(rawAvatar || "⚓").trim();
      wrap.textContent = text.length <= 4 ? text : "⚓";
    }
    return wrap;
  }

  function createBadge(text, variant = "muted") {
    const badge = document.createElement("span");
    badge.className = `player-badge player-badge-${variant}`;
    badge.textContent = text;
    return badge;
  }

  function createPlayerKpiTile(labelText, valueText, noteText, colorClass = "") {
    const tile = document.createElement("div");
    tile.className = "player-kpi-tile";

    const label = document.createElement("span");
    label.className = "kpi-label";
    label.textContent = labelText;

    const val = document.createElement("strong");
    val.className = `kpi-value tabular-nums${colorClass ? ` ${colorClass}` : ""}`;
    val.textContent = valueText;

    tile.append(label, val);
    if (noteText) {
      const note = document.createElement("span");
      note.className = "kpi-note";
      note.textContent = noteText;
      tile.appendChild(note);
    }
    return tile;
  }

  function syncPlayerSortButtons() {
    els.playerSortButtons.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.sort === state.playersSort);
    });
  }

  function createMiniStat(label, valueText) {
    const row = document.createElement("div");
    row.className = "player-row-stat";
    const lbl = document.createElement("span");
    lbl.textContent = label;
    const val = document.createElement("strong");
    val.className = "tabular-nums";
    val.textContent = valueText;
    row.append(lbl, val);
    return row;
  }

  function renderPlayersList() {
    els.playersListContainer.textContent = "";

    if (state.playersLoading) {
      els.playersResultMeta.textContent = "جاري التحميل...";
      const loading = document.createElement("div");
      loading.className = "empty-state";
      loading.textContent = "جاري جلب قائمة اللاعبين من Supabase...";
      els.playersListContainer.appendChild(loading);
      return;
    }

    const totalText = state.playersTruncatedScan
      ? `${state.players.length} من ${state.playersTotalMatched} (أحدث ${state.playersScannedCount})`
      : `${state.players.length} من ${state.playersTotalMatched}`;
    els.playersResultMeta.textContent = totalText;

    if (state.players.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent = state.playersQuery
        ? "لا توجد نتائج مطابقة لهذا المعرّف أو الاسم."
        : "لا يوجد لاعبون لعرضهم حالياً.";
      els.playersListContainer.appendChild(empty);
      return;
    }

    const fragment = document.createDocumentFragment();
    state.players.forEach((player) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `player-row-card${player.id === state.selectedPlayerId ? " active" : ""}`;
      btn.addEventListener("click", () => {
        fetchPlayerDetail(player.id);
      });

      const top = document.createElement("div");
      top.className = "player-row-top";

      const identity = document.createElement("div");
      identity.className = "player-row-identity";
      identity.appendChild(createAvatarElement(player.avatar, false));

      const nameWrap = document.createElement("div");
      nameWrap.className = "player-row-name-wrap";
      const nameEl = document.createElement("div");
      nameEl.className = "player-row-name";
      nameEl.textContent = player.name || "قبطان بدون اسم";
      const idEl = document.createElement("div");
      idEl.className = "player-row-id";
      idEl.dir = "ltr";
      idEl.textContent = player.id;
      nameWrap.append(nameEl, idEl);
      identity.appendChild(nameWrap);

      const lvlEl = document.createElement("span");
      lvlEl.className = "player-row-lvl tabular-nums";
      lvlEl.textContent = `م.${player.level}`;

      top.append(identity, lvlEl);

      const stats = document.createElement("div");
      stats.className = "player-row-stats";
      stats.append(
        createMiniStat("الذهب", formatNumber(player.gold)),
        createMiniStat("الجواهر", formatNumber(player.gems)),
        createMiniStat("الأرباح", formatNumber(player.totalProfits)),
        createMiniStat("سفن/أسلحة", `${player.shipsCount} / ${formatNumber(player.weaponsTotal)}`)
      );

      btn.append(top, stats);
      fragment.appendChild(btn);
    });

    els.playersListContainer.appendChild(fragment);
  }

  function createDetailSectionCard(titleText, badgeText, badgeVariant) {
    const card = document.createElement("article");
    card.className = "player-detail-card";
    const head = document.createElement("div");
    head.className = "detail-section-head";
    const title = document.createElement("h4");
    title.textContent = titleText;
    head.appendChild(title);
    if (badgeText) {
      head.appendChild(createBadge(badgeText, badgeVariant || "muted"));
    }
    card.appendChild(head);
    return card;
  }

  function renderCountChipsSection(titleText, items, emptyText) {
    const totalOwned = items.reduce((sum, item) => sum + Number(item.count || 0), 0);
    const card = createDetailSectionCard(
      titleText,
      `الإجمالي: ${formatNumber(totalOwned)}`,
      totalOwned > 0 ? "ok" : "muted"
    );

    if (!items || items.length === 0) {
      const empty = document.createElement("div");
      empty.className = "detail-empty-note";
      empty.textContent = emptyText;
      card.appendChild(empty);
      return card;
    }

    const grid = document.createElement("div");
    grid.className = "items-chip-grid";
    items.forEach((item) => {
      const tile = document.createElement("div");
      tile.className = `item-stat-tile${item.count <= 0 ? " is-zero" : ""}`;

      const info = document.createElement("div");
      const label = document.createElement("div");
      label.className = "item-stat-label";
      label.textContent = item.label || item.key;
      const sub = document.createElement("div");
      sub.className = "item-stat-sub";
      sub.dir = "ltr";
      sub.textContent = item.key;
      info.append(label, sub);

      const val = document.createElement("div");
      val.className = "item-stat-value tabular-nums";
      val.textContent = formatNumber(item.count);

      tile.append(info, val);
      grid.appendChild(tile);
    });

    card.appendChild(grid);
    return card;
  }

  function renderPlayerDetail() {
    els.playerDetailContainer.textContent = "";

    if (state.playerDetailLoading) {
      const box = document.createElement("div");
      box.className = "empty-state";
      box.textContent = "جاري تحميل الملف الكامل للاعب...";
      els.playerDetailContainer.appendChild(box);
      return;
    }

    if (state.playerDetailError) {
      const box = document.createElement("div");
      box.className = "alert-box alert-error";
      box.textContent = state.playerDetailError;
      els.playerDetailContainer.appendChild(box);
      return;
    }

    const p = state.selectedPlayerDetail;
    if (!p) {
      const box = document.createElement("div");
      box.className = "empty-state";
      box.textContent = "اختر لاعباً من القائمة لعرض ملفه الكامل، أو ابحث بالمعرّف (id) أو الاسم.";
      els.playerDetailContainer.appendChild(box);
      return;
    }

    const fragment = document.createDocumentFragment();

    // 1. Header & Identity Card
    const headerCard = document.createElement("article");
    headerCard.className = "player-detail-card";

    const headerTop = document.createElement("div");
    headerTop.className = "player-detail-header";

    const hero = document.createElement("div");
    hero.className = "player-detail-hero";
    hero.appendChild(createAvatarElement(p.avatar, true));

    const heroText = document.createElement("div");
    const nameEl = document.createElement("h3");
    nameEl.className = "player-detail-name";
    nameEl.textContent = p.name || "قبطان بدون اسم";

    const idRow = document.createElement("div");
    idRow.className = "player-detail-id-row";
    const idCode = document.createElement("code");
    idCode.className = "ref-code";
    idCode.dir = "ltr";
    idCode.textContent = p.id;
    const copyIdBtn = document.createElement("button");
    copyIdBtn.type = "button";
    copyIdBtn.className = "btn btn-ghost btn-sm";
    copyIdBtn.textContent = "نسخ المعرّف";
    copyIdBtn.addEventListener("click", () => copyToClipboard(p.id, "معرّف اللاعب"));
    idRow.append(idCode, copyIdBtn);

    heroText.append(nameEl, idRow);
    hero.appendChild(heroText);

    const statusBadges = document.createElement("div");
    statusBadges.style.display = "flex";
    statusBadges.style.flexWrap = "wrap";
    statusBadges.style.gap = "6px";
    statusBadges.appendChild(createBadge(`مستوى القبطان ${formatNumber(p.level)}`, "info"));
    if (p.portDestroyed) {
      statusBadges.appendChild(createBadge(`الميناء محترق/مدمر (${formatNumber(p.blackDeathHits)})`, "danger"));
    } else {
      statusBadges.appendChild(createBadge("الميناء سليم", "ok"));
    }
    if (p.fishFreshnessFrozen) {
      statusBadges.appendChild(createBadge("السمك مجمّد", "info"));
    }

    const reloadDetailBtn = document.createElement("button");
    reloadDetailBtn.type = "button";
    reloadDetailBtn.className = "btn btn-secondary btn-sm";
    reloadDetailBtn.textContent = "تحديث الملف";
    reloadDetailBtn.addEventListener("click", () => fetchPlayerDetail(p.id));
    statusBadges.appendChild(reloadDetailBtn);

    headerTop.append(hero, statusBadges);

    const metaRow = document.createElement("div");
    metaRow.className = "player-detail-meta";
    const metaItems = [
      `البريد: ${p.email || "—"}`,
      `السيرفر: ${p.server || "—"}`,
      `القبيلة: ${p.tribeName || p.tribeId || "بدون قبيلة"}`,
      `الأصدقاء: ${formatNumber(p.friendsCount)}`,
      `آخر نشاط: ${formatDateTime(p.lastActiveAt)}`,
      `آخر تحديث: ${formatDateTime(p.updatedAt)}`,
    ];
    metaItems.forEach((txt) => {
      const span = document.createElement("span");
      span.textContent = txt;
      metaRow.appendChild(span);
    });

    const kpiGrid = document.createElement("div");
    kpiGrid.className = "player-kpi-grid";
    kpiGrid.append(
      createPlayerKpiTile("الذهب الحالي", formatNumber(p.gold), `سمك بالمخزن: ${formatNumber(p.storedFishTotal)}`, "kpi-amber"),
      createPlayerKpiTile(
        "الرصيد / الجواهر",
        formatNumber(p.gems),
        `جواهر حمراء: ${formatNumber(p.redGems)}`,
        "kpi-emerald"
      ),
      createPlayerKpiTile(
        "مجموع الأرباح",
        formatNumber(p.totalProfits),
        `${p.totalProfitsSourceLabel} • فوز ${p.battleWins} / خسارة ${p.battleLosses}`,
        ""
      ),
      createPlayerKpiTile(
        "مستوى السوق / بيت السمك",
        `مستوى ${formatNumber(p.marketLevel)}`,
        `بيت السفن: مستوى ${formatNumber(p.shipTowerLevel)}`,
        ""
      ),
      createPlayerKpiTile(
        "السفن والغواصات",
        `${formatNumber(p.shipsCount)} سفينة`,
        `عادية ${p.regularShipsCount} • شحن ${p.cargoShipsCount} • غواصات ${p.submarinesCount}`,
        ""
      ),
      createPlayerKpiTile(
        "الأسلحة والبطاقات",
        `${formatNumber(p.weaponsTotal)} / ${formatNumber(p.cardsTotal)}`,
        `سلاح / بطاقة ودرع • عدادات نشطة: ${formatNumber(p.activeTimersCount)}`,
        ""
      )
    );

    const inlineGrantCard = document.createElement("div");
    inlineGrantCard.className = "inline-grant-card";
    const igTitle = document.createElement("h4");
    igTitle.className = "inline-grant-title";
    igTitle.textContent = "إرسال جواهر أو ذهب مباشرة لهذا اللاعب";
    const igForm = document.createElement("form");
    igForm.className = "inline-grant-grid";
    igForm.noValidate = true;

    const makeInlineField = (labelText, inputType, placeholderText, attrs = {}) => {
      const wrap = document.createElement("div");
      wrap.className = "field-group";
      const lbl = document.createElement("label");
      lbl.className = "field-label";
      lbl.textContent = labelText;
      const inp = document.createElement("input");
      inp.type = inputType;
      inp.className = inputType === "number" ? "input-control tabular-nums" : "input-control";
      inp.placeholder = placeholderText;
      Object.entries(attrs).forEach(([k, v]) => inp.setAttribute(k, String(v)));
      wrap.append(lbl, inp);
      return { wrap, inp };
    };

    const goldField = makeInlineField("الذهب", "number", "0", { min: 0, max: 1000000000, step: 1 });
    const gemsField = makeInlineField("الجواهر", "number", "0", { min: 0, max: 100000000, step: 1 });
    const reasonField = makeInlineField("السبب / الرسالة", "text", "هدية من الإدارة", { maxlength: 240 });

    const submitWrap = document.createElement("div");
    submitWrap.className = "field-group";
    const igBtn = document.createElement("button");
    igBtn.type = "submit";
    igBtn.className = "btn btn-primary btn-sm";
    igBtn.textContent = "إرسال المكافأة";
    submitWrap.appendChild(igBtn);

    igForm.append(goldField.wrap, gemsField.wrap, reasonField.wrap, submitWrap);
    igForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      await submitDirectGrant({
        playerId: p.id,
        gold: goldField.inp.value,
        gems: gemsField.inp.value,
        reason: reasonField.inp.value,
        btn: igBtn,
        onDone: async () => {
          goldField.inp.value = "";
          gemsField.inp.value = "";
          reasonField.inp.value = "";
          await fetchPlayerDetail(p.id);
        },
      });
    });

    inlineGrantCard.append(igTitle, igForm);

    headerCard.append(headerTop, metaRow, kpiGrid, inlineGrantCard);
    fragment.appendChild(headerCard);

    // 2. Ships Breakdown
    const shipsCard = createDetailSectionCard(
      "السفن والغواصات (العدد والمستوى)",
      `الإجمالي: ${formatNumber(p.shipsCount)} • أعلى مستوى: ${formatNumber(p.maxShipLevel)}`,
      p.shipsCount > 0 ? "info" : "muted"
    );

    if (!p.ships || p.ships.length === 0) {
      const empty = document.createElement("div");
      empty.className = "detail-empty-note";
      empty.textContent = "لا يمتلك اللاعب أي سفن مسجلة حالياً.";
      shipsCard.appendChild(empty);
    } else {
      const wrap = document.createElement("div");
      wrap.className = "detail-table-wrap";
      const table = document.createElement("table");
      table.className = "detail-table";

      const thead = document.createElement("thead");
      const hRow = document.createElement("tr");
      ["السفينة", "النوع / المستوى", "الحالة", "الطاقة / السعة", "القوة / الدرع", "الطاقم المعيّن"].forEach(
        (col) => {
          const th = document.createElement("th");
          th.textContent = col;
          hRow.appendChild(th);
        }
      );
      thead.appendChild(hRow);

      const tbody = document.createElement("tbody");
      p.ships.forEach((ship) => {
        const tr = document.createElement("tr");

        const tdName = document.createElement("td");
        const strongName = document.createElement("strong");
        strongName.textContent = ship.name || ship.id || "سفينة";
        tdName.appendChild(strongName);
        if (ship.id) {
          const idSub = document.createElement("div");
          idSub.className = "item-stat-sub";
          idSub.dir = "ltr";
          idSub.textContent = ship.id;
          tdName.appendChild(idSub);
        }

        const tdTier = document.createElement("td");
        tdTier.textContent = ship.displayTier;

        const tdStatus = document.createElement("td");
        const statusMap = {
          docked: { label: "راسية", variant: "muted" },
          fishing: { label: "في الصيد", variant: "ok" },
          stealing: { label: "في سرقة", variant: "warn" },
          other: { label: "أخرى", variant: "muted" },
        };
        const sMeta = statusMap[ship.status] || statusMap.other;
        tdStatus.appendChild(createBadge(sMeta.label, sMeta.variant));

        const tdHeart = document.createElement("td");
        tdHeart.className = "tabular-nums";
        tdHeart.textContent = `${formatNumber(ship.heart)} / ${formatNumber(ship.maxHeart || ship.cargo)}`;

        const tdPower = document.createElement("td");
        tdPower.className = "tabular-nums";
        tdPower.textContent = `${formatNumber(ship.power)} / ${formatNumber(ship.armor)}`;

        const tdCrew = document.createElement("td");
        tdCrew.textContent =
          ship.assignedCrew && ship.assignedCrew.length > 0 ? ship.assignedCrew.join("، ") : "—";

        tr.append(tdName, tdTier, tdStatus, tdHeart, tdPower, tdCrew);
        tbody.appendChild(tr);
      });

      table.append(thead, tbody);
      wrap.appendChild(table);
      shipsCard.appendChild(wrap);
    }
    fragment.appendChild(shipsCard);

    // 3. Crew Services & Active Timers
    const crewCard = createDetailSectionCard(
      "الطاقم والعدادات النشطة",
      `نشط الآن: ${formatNumber(p.activeTimersCount)}`,
      p.activeTimersCount > 0 ? "ok" : "muted"
    );

    const timersTitle = document.createElement("div");
    timersTitle.className = "muted-meta";
    timersTitle.textContent = "العدادات والمؤقتات (الطاقم، الترقيات، التجميد، والرحلات الجارية):";
    crewCard.appendChild(timersTitle);

    if (!p.activeTimers || p.activeTimers.length === 0) {
      const empty = document.createElement("div");
      empty.className = "detail-empty-note";
      empty.textContent = "لا توجد عدادات أو مؤقتات نشطة مسجلة حالياً.";
      crewCard.appendChild(empty);
    } else {
      const timersList = document.createElement("div");
      timersList.className = "timers-list";
      const nowMs = Date.now();
      p.activeTimers.forEach((timer) => {
        const isActive = Number(timer.expiresAt) > nowMs;
        const row = document.createElement("div");
        row.className = `timer-row ${isActive ? "is-active" : "is-expired"}`;

        const info = document.createElement("div");
        info.className = "timer-info";
        const lbl = document.createElement("strong");
        lbl.textContent = timer.label;
        const det = document.createElement("span");
        det.textContent = `${timer.detail} • ينتهي: ${formatDateTime(new Date(timer.expiresAt).toISOString())}`;
        info.append(lbl, det);

        const rem = document.createElement("div");
        rem.className = `timer-remaining ${isActive ? "active" : "expired"}`;
        rem.setAttribute("data-expires-at", String(timer.expiresAt));
        rem.textContent = isActive ? formatRemainingMs(timer.expiresAt - nowMs) : "منتهي";

        row.append(info, rem);
        timersList.appendChild(row);
      });
      crewCard.appendChild(timersList);
    }

    if (p.crewServices && p.crewServices.length > 0) {
      const svcLabel = document.createElement("div");
      svcLabel.className = "muted-meta";
      svcLabel.textContent = "خدمات الطاقم:";
      crewCard.appendChild(svcLabel);

      const svcGrid = document.createElement("div");
      svcGrid.className = "items-chip-grid";
      p.crewServices.forEach((svc) => {
        const tile = document.createElement("div");
        tile.className = `item-stat-tile${svc.active ? "" : " is-zero"}`;

        const info = document.createElement("div");
        const lbl = document.createElement("div");
        lbl.className = "item-stat-label";
        lbl.textContent = svc.label || svc.key;
        const sub = document.createElement("div");
        sub.className = "item-stat-sub";
        sub.dir = "ltr";
        sub.textContent = svc.key;
        info.append(lbl, sub);

        const badge =
          svc.count !== null
            ? createBadge(formatNumber(svc.count), svc.count > 0 ? "ok" : "muted")
            : createBadge(svc.active ? "مفعّل" : "غير مفعّل", svc.active ? "ok" : "muted");

        tile.append(info, badge);
        svcGrid.appendChild(tile);
      });
      crewCard.appendChild(svcGrid);
    }

    if (p.crewInventory && p.crewInventory.length > 0) {
      const invLabel = document.createElement("div");
      invLabel.className = "muted-meta";
      invLabel.textContent = "مخزون عناصر الطاقم:";
      crewCard.appendChild(invLabel);

      const invGrid = document.createElement("div");
      invGrid.className = "items-chip-grid";
      p.crewInventory.forEach((item) => {
        const tile = document.createElement("div");
        tile.className = `item-stat-tile${item.count <= 0 ? " is-zero" : ""}`;
        const info = document.createElement("div");
        const lbl = document.createElement("div");
        lbl.className = "item-stat-label";
        lbl.textContent = item.label || item.key;
        const sub = document.createElement("div");
        sub.className = "item-stat-sub";
        sub.dir = "ltr";
        sub.textContent = item.key;
        info.append(lbl, sub);
        const val = document.createElement("div");
        val.className = "item-stat-value tabular-nums";
        val.textContent = formatNumber(item.count);
        tile.append(info, val);
        invGrid.appendChild(tile);
      });
      crewCard.appendChild(invGrid);
    }

    fragment.appendChild(crewCard);

    // 4. Weapons & Cards
    fragment.appendChild(
      renderCountChipsSection("الأسلحة والذخائر", p.weapons || [], "لا يمتلك اللاعب أي أسلحة حالياً.")
    );
    fragment.appendChild(
      renderCountChipsSection(
        "البطاقات والدروع",
        p.cards || [],
        "لا يمتلك اللاعب أي بطاقات أو دروع مسجلة حالياً."
      )
    );

    // 5. Linked Manual Transfer Orders
    const ordersCount = Array.isArray(p.transferOrders) ? p.transferOrders.length : 0;
    const transfersCard = createDetailSectionCard(
      "سجل طلبات التحويل المرتبطة",
      ordersCount > 0
        ? `${ordersCount} طلب • معتمد: ${formatNumber(p.approvedTransfersSar)} ر.س (${formatNumber(p.approvedTransfersGems)} جوهرة)`
        : "لا توجد طلبات",
      p.pendingTransfersCount > 0 ? "warn" : ordersCount > 0 ? "ok" : "muted"
    );

    if (p.transferOrdersError) {
      const errBox = document.createElement("div");
      errBox.className = "alert-box alert-error";
      errBox.textContent = p.transferOrdersError;
      transfersCard.appendChild(errBox);
    } else if (ordersCount === 0) {
      const empty = document.createElement("div");
      empty.className = "detail-empty-note";
      empty.textContent = "لا توجد طلبات تحويل مرتبطة بهذا اللاعب.";
      transfersCard.appendChild(empty);
    } else {
      const wrap = document.createElement("div");
      wrap.className = "detail-table-wrap";
      const table = document.createElement("table");
      table.className = "detail-table";

      const thead = document.createElement("thead");
      const hRow = document.createElement("tr");
      ["التاريخ", "الباقة", "المبلغ / المكافأة", "رقم المرجع", "الحالة", "الإيصال"].forEach((c) => {
        const th = document.createElement("th");
        th.textContent = c;
        hRow.appendChild(th);
      });
      thead.appendChild(hRow);

      const tbody = document.createElement("tbody");
      p.transferOrders.forEach((ord) => {
        const tr = document.createElement("tr");

        const tdDate = document.createElement("td");
        tdDate.className = "tabular-nums";
        tdDate.textContent = formatDateTime(ord.createdAt);

        const tdPkg = document.createElement("td");
        tdPkg.textContent = ord.packageTitle || ord.packageId;

        const tdAmt = document.createElement("td");
        tdAmt.className = "tabular-nums";
        tdAmt.textContent = ord.hasCargoShips
          ? `${ord.amountSar} ${ord.currency} • ${formatNumber(ord.givesGems)} جوهرة + سفن`
          : `${ord.amountSar} ${ord.currency} • ${formatNumber(ord.givesGems)} جوهرة`;

        const tdRef = document.createElement("td");
        tdRef.className = "mono-input";
        tdRef.dir = "ltr";
        tdRef.textContent = ord.referenceNumber || "—";

        const tdStatus = document.createElement("td");
        const statusText =
          ord.status === "pending"
            ? "قيد المراجعة"
            : ord.status === "approved"
              ? "معتمد"
              : "مرفوض";
        const statusVariant =
          ord.status === "pending" ? "warn" : ord.status === "approved" ? "ok" : "danger";
        tdStatus.appendChild(createBadge(statusText, statusVariant));

        const tdReceipt = document.createElement("td");
        const safeUrl = sanitizeHttpUrl(ord.receiptSignedUrl || ord.receiptUrl);
        if (safeUrl) {
          const viewBtn = document.createElement("button");
          viewBtn.type = "button";
          viewBtn.className = "btn btn-ghost btn-sm";
          viewBtn.textContent = "عرض";
          viewBtn.addEventListener("click", () => {
            openReceiptLightbox(safeUrl, `إيصال التحويل — ${ord.referenceNumber || ord.id}`);
          });
          tdReceipt.appendChild(viewBtn);
        } else {
          tdReceipt.textContent = "—";
        }

        tr.append(tdDate, tdPkg, tdAmt, tdRef, tdStatus, tdReceipt);
        tbody.appendChild(tr);
      });

      table.append(thead, tbody);
      wrap.appendChild(table);
      transfersCard.appendChild(wrap);
    }

    fragment.appendChild(transfersCard);
    els.playerDetailContainer.appendChild(fragment);
  }

  async function fetchPlayers() {
    if (!state.adminToken) return;
    state.playersLoading = true;
    renderPlayersList();

    try {
      const params = new URLSearchParams();
      if (state.playersQuery.trim()) {
        params.set("q", state.playersQuery.trim());
      }
      params.set("sort", state.playersSort);
      params.set("limit", "50");

      const data = await apiFetch(`/api/admin/players?${params.toString()}`);
      state.players = Array.isArray(data.players) ? data.players : [];
      state.playersTotalMatched = Number(data.totalMatched || state.players.length);
      state.playersScannedCount = Number(data.scannedCount || state.players.length);
      state.playersTruncatedScan = Boolean(data.truncatedScan);
      state.playersLoadedOnce = true;
      state.playersLoading = false;

      renderPlayersList();
      if (!state.selectedPlayerId && state.players.length > 0 && state.playersQuery.trim()) {
        fetchPlayerDetail(state.players[0].id);
      } else {
        renderPlayerDetail();
      }
    } catch (err) {
      state.playersLoading = false;
      renderPlayersList();
      showToast(err.message || "تعذر البحث في قائمة اللاعبين.", "error");
    }
  }

  async function fetchPlayerDetail(playerId) {
    if (!state.adminToken || !playerId) return;
    state.selectedPlayerId = String(playerId);
    state.playerDetailLoading = true;
    state.playerDetailError = "";
    renderPlayersList();
    renderPlayerDetail();

    try {
      const data = await apiFetch(`/api/admin/players/${encodeURIComponent(state.selectedPlayerId)}`);
      state.selectedPlayerDetail = data.player || null;
      state.playerDetailLoading = false;
      renderPlayerDetail();
    } catch (err) {
      state.selectedPlayerDetail = null;
      state.playerDetailLoading = false;
      state.playerDetailError = err.message || "تعذر تحميل ملف اللاعب من الخادم.";
      renderPlayerDetail();
    }
  }

  function openPlayerProfile(playerId) {
    if (!playerId) return;
    switchTab("players");
    fetchPlayerDetail(playerId);
  }

  // ============================================================================
  // Events, Claimable Rewards & Direct Gold/Gems Grants
  // ============================================================================

  function updateSidebarEventsBadge() {
    if (!els.sidebarEventsBadge) return;
    const activeCount = Array.isArray(state.events)
      ? state.events.filter((ev) => ev && ev.active).length
      : 0;
    els.sidebarEventsBadge.textContent = String(activeCount);
    els.sidebarEventsBadge.classList.toggle("hidden", activeCount <= 0);
  }

  function formatEventTypeLabel(type) {
    if (type === "event") return "فعالية";
    if (type === "announcement") return "إعلان";
    return "جائزة";
  }

  function toDatetimeLocalValue(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function resetEventForm() {
    state.editingEventId = "";
    if (els.eventEditIdInput) els.eventEditIdInput.value = "";
    if (els.eventTitleInput) els.eventTitleInput.value = "";
    if (els.eventTypeSelect) els.eventTypeSelect.value = "reward";
    if (els.eventBadgeInput) els.eventBadgeInput.value = "";
    if (els.eventActiveCheckbox) els.eventActiveCheckbox.checked = true;
    if (els.eventGoldInput) els.eventGoldInput.value = "";
    if (els.eventGemsInput) els.eventGemsInput.value = "";
    if (els.eventStartsAtInput) els.eventStartsAtInput.value = "";
    if (els.eventEndsAtInput) els.eventEndsAtInput.value = "";
    if (els.eventDescInput) els.eventDescInput.value = "";
    if (els.eventFormHeading) els.eventFormHeading.textContent = "إنشاء فعالية أو جائزة جديدة";
    if (els.eventFormModeBadge) {
      els.eventFormModeBadge.textContent = "جديد";
      els.eventFormModeBadge.className = "status-badge status-approved";
    }
    if (els.saveEventBtn) els.saveEventBtn.textContent = "نشر الفعالية / الجائزة";
    if (els.cancelEditEventBtn) els.cancelEditEventBtn.classList.add("hidden");
  }

  function startEditEvent(ev) {
    if (!ev) return;
    state.editingEventId = ev.id;
    if (els.eventEditIdInput) els.eventEditIdInput.value = ev.id;
    if (els.eventTitleInput) els.eventTitleInput.value = ev.title || "";
    if (els.eventTypeSelect) els.eventTypeSelect.value = ev.type || "reward";
    if (els.eventBadgeInput) els.eventBadgeInput.value = ev.badge || "";
    if (els.eventActiveCheckbox) els.eventActiveCheckbox.checked = Boolean(ev.active);
    if (els.eventGoldInput) els.eventGoldInput.value = ev.rewardGold > 0 ? String(ev.rewardGold) : "";
    if (els.eventGemsInput) els.eventGemsInput.value = ev.rewardGems > 0 ? String(ev.rewardGems) : "";
    if (els.eventStartsAtInput) els.eventStartsAtInput.value = toDatetimeLocalValue(ev.startsAt);
    if (els.eventEndsAtInput) els.eventEndsAtInput.value = toDatetimeLocalValue(ev.endsAt);
    if (els.eventDescInput) els.eventDescInput.value = ev.description || "";
    if (els.eventFormHeading) els.eventFormHeading.textContent = `تعديل: ${ev.title || "فعالية"}`;
    if (els.eventFormModeBadge) {
      els.eventFormModeBadge.textContent = "تعديل";
      els.eventFormModeBadge.className = "status-badge status-pending";
    }
    if (els.saveEventBtn) els.saveEventBtn.textContent = "حفظ التعديلات";
    if (els.cancelEditEventBtn) els.cancelEditEventBtn.classList.remove("hidden");
    if (els.adminEventForm) {
      els.adminEventForm.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  async function fetchEventsAndGrants() {
    if (!state.adminToken) return;
    state.eventsLoading = true;
    try {
      const [evRes, logRes] = await Promise.all([
        apiFetch("/api/admin/events"),
        apiFetch("/api/admin/grants"),
      ]);
      state.events = Array.isArray(evRes.events) ? evRes.events : [];
      state.grantLogs = Array.isArray(logRes.logs) ? logRes.logs : [];
      state.eventsLoadedOnce = true;
      updateSidebarEventsBadge();
      renderAdminEvents();
      renderAdminGrantsLog();
    } catch (err) {
      showToast(err.message || "تعذر جلب الفعاليات وسجل الهدايا.", "error");
    } finally {
      state.eventsLoading = false;
    }
  }

  function renderAdminEvents() {
    const container = els.adminEventsListContainer;
    if (!container) return;
    container.textContent = "";

    if (!Array.isArray(state.events) || state.events.length === 0) {
      const empty = document.createElement("div");
      empty.className = "detail-empty-note";
      empty.textContent = "لا توجد فعاليات أو جوائز مسجلة حالياً. أنشئ أول فعالية من النموذج أعلاه.";
      container.appendChild(empty);
      return;
    }

    const fragment = document.createDocumentFragment();
    state.events.forEach((ev) => {
      const card = document.createElement("article");
      card.className = "event-admin-card";

      const head = document.createElement("div");
      head.className = "event-admin-head";

      const titleRow = document.createElement("div");
      titleRow.className = "event-admin-title-row";
      const title = document.createElement("h4");
      title.className = "event-admin-title";
      title.textContent = ev.title || "بدون عنوان";
      titleRow.appendChild(title);
      titleRow.appendChild(createBadge(formatEventTypeLabel(ev.type), "info"));
      if (ev.badge) {
        titleRow.appendChild(createBadge(ev.badge, "muted"));
      }

      const nowMs = Date.now();
      const isExpired = ev.endsAt && Number.isFinite(Date.parse(ev.endsAt)) && nowMs > Date.parse(ev.endsAt);
      if (!ev.active) {
        titleRow.appendChild(createBadge("موقوفة", "muted"));
      } else if (isExpired) {
        titleRow.appendChild(createBadge("منتهية", "danger"));
      } else {
        titleRow.appendChild(createBadge("نشطة", "ok"));
      }

      const claimsBadge = createBadge(`المستلمون: ${formatNumber(ev.claimsCount || 0)}`, "info");
      head.append(titleRow, claimsBadge);
      card.appendChild(head);

      if (ev.description) {
        const desc = document.createElement("p");
        desc.className = "event-admin-desc";
        desc.textContent = ev.description;
        card.appendChild(desc);
      }

      const meta = document.createElement("div");
      meta.className = "event-admin-meta";
      const metaParts = [];
      if (ev.rewardGold > 0) metaParts.push(`مكافأة الذهب: ${formatNumber(ev.rewardGold)}`);
      if (ev.rewardGems > 0) metaParts.push(`مكافأة الجواهر: ${formatNumber(ev.rewardGems)}`);
      if (ev.rewardGold <= 0 && ev.rewardGems <= 0) metaParts.push("بدون مكافأة موارد (عرض/إعلان)");
      if (ev.startsAt) metaParts.push(`تبدأ: ${formatDateTime(ev.startsAt)}`);
      if (ev.endsAt) metaParts.push(`تنتهي: ${formatDateTime(ev.endsAt)}`);
      metaParts.push(`أُضيفت: ${formatDateTime(ev.createdAt)}`);
      metaParts.forEach((txt) => {
        const span = document.createElement("span");
        span.textContent = txt;
        meta.appendChild(span);
      });
      card.appendChild(meta);

      const actions = document.createElement("div");
      actions.className = "event-admin-actions";

      const toggleBtn = document.createElement("button");
      toggleBtn.type = "button";
      toggleBtn.className = "btn btn-secondary btn-sm";
      toggleBtn.textContent = ev.active ? "إيقاف مؤقت" : "تفعيل";
      toggleBtn.addEventListener("click", () => handleToggleEventActive(ev));

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "btn btn-secondary btn-sm";
      editBtn.textContent = "تعديل";
      editBtn.addEventListener("click", () => startEditEvent(ev));

      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "btn btn-ghost btn-sm";
      deleteBtn.textContent = "حذف";
      deleteBtn.style.color = "#fca5a5";
      deleteBtn.addEventListener("click", () => handleDeleteEvent(ev));

      actions.append(toggleBtn, editBtn, deleteBtn);
      card.appendChild(actions);
      fragment.appendChild(card);
    });

    container.appendChild(fragment);
  }

  function renderAdminGrantsLog() {
    const container = els.adminGrantsLogContainer;
    if (!container) return;
    container.textContent = "";

    if (!Array.isArray(state.grantLogs) || state.grantLogs.length === 0) {
      const empty = document.createElement("div");
      empty.className = "detail-empty-note";
      empty.textContent = "لم تُنفّذ أي عمليات إرسال مباشر للذهب أو الجواهر بعد.";
      container.appendChild(empty);
      return;
    }

    const wrap = document.createElement("div");
    wrap.className = "detail-table-wrap";
    const table = document.createElement("table");
    table.className = "detail-table";

    const thead = document.createElement("thead");
    const hRow = document.createElement("tr");
    ["التاريخ", "اللاعب", "الذهب المضاف", "الجواهر المضافة", "الرصيد الجديد", "السبب"].forEach((col) => {
      const th = document.createElement("th");
      th.textContent = col;
      hRow.appendChild(th);
    });
    thead.appendChild(hRow);

    const tbody = document.createElement("tbody");
    state.grantLogs.forEach((log) => {
      const tr = document.createElement("tr");

      const tdDate = document.createElement("td");
      tdDate.textContent = formatDateTime(log.createdAt);

      const tdPlayer = document.createElement("td");
      const nameSpan = document.createElement("strong");
      nameSpan.textContent = log.playerName || log.playerEmail || log.playerId || "—";
      const br = document.createElement("br");
      const idSpan = document.createElement("code");
      idSpan.className = "ref-code";
      idSpan.dir = "ltr";
      idSpan.textContent = log.playerId || "";
      tdPlayer.append(nameSpan, br, idSpan);

      const tdGold = document.createElement("td");
      tdGold.className = "tabular-nums";
      tdGold.textContent = log.goldAdded > 0 ? `+${formatNumber(log.goldAdded)}` : "—";

      const tdGems = document.createElement("td");
      tdGems.className = "tabular-nums";
      tdGems.textContent = log.gemsAdded > 0 ? `+${formatNumber(log.gemsAdded)}` : "—";

      const tdAfter = document.createElement("td");
      tdAfter.className = "tabular-nums";
      tdAfter.textContent = `ذهب: ${formatNumber(log.newGold)} | جواهر: ${formatNumber(log.newGems)}`;

      const tdReason = document.createElement("td");
      tdReason.textContent = log.reason || "—";

      tr.append(tdDate, tdPlayer, tdGold, tdGems, tdAfter, tdReason);
      tbody.appendChild(tr);
    });

    table.append(thead, tbody);
    wrap.appendChild(table);
    container.appendChild(wrap);
  }

  async function submitDirectGrant({ playerId, gold, gems, reason, btn, onDone }) {
    const cleanPlayerId = String(playerId || "").trim();
    const goldVal = Math.max(0, Math.floor(Number(gold) || 0));
    const gemsVal = Math.max(0, Math.floor(Number(gems) || 0));
    const reasonVal = String(reason || "").trim();

    if (!cleanPlayerId) {
      showToast("يرجى إدخال معرّف اللاعب أولاً.", "error");
      return;
    }
    if (goldVal <= 0 && gemsVal <= 0) {
      showToast("أدخل كمية ذهب أو جواهر أكبر من صفر.", "error");
      return;
    }
    if (state.submittingGrant) return;

    state.submittingGrant = true;
    const prevLabel = btn ? btn.textContent : "";
    if (btn) {
      btn.disabled = true;
      btn.textContent = "جاري الإرسال...";
    }

    try {
      const res = await apiFetch(`/api/admin/players/${encodeURIComponent(cleanPlayerId)}/grant`, {
        method: "POST",
        body: JSON.stringify({
          gold: goldVal,
          gems: gemsVal,
          reason: reasonVal,
        }),
      });
      if (res.grant) {
        state.grantLogs = [res.grant, ...state.grantLogs].slice(0, 120);
        renderAdminGrantsLog();
      }
      showToast(res.message || "تم إرسال المكافأة لحساب اللاعب بنجاح.");
      if (typeof onDone === "function") {
        await onDone(res);
      }
    } catch (err) {
      showToast(err.message || "تعذر إرسال المكافأة للاعب.", "error");
    } finally {
      state.submittingGrant = false;
      if (btn) {
        btn.disabled = false;
        btn.textContent = prevLabel;
      }
    }
  }

  async function handleSaveEvent(e) {
    e.preventDefault();
    if (state.submittingEvent) return;

    const title = (els.eventTitleInput?.value || "").trim();
    if (!title) {
      showToast("يرجى كتابة عنوان الفعالية أو الجائزة.", "error");
      return;
    }

    const payload = {
      title,
      type: els.eventTypeSelect?.value || "reward",
      badge: (els.eventBadgeInput?.value || "").trim(),
      active: Boolean(els.eventActiveCheckbox?.checked),
      rewardGold: Math.max(0, Math.floor(Number(els.eventGoldInput?.value) || 0)),
      rewardGems: Math.max(0, Math.floor(Number(els.eventGemsInput?.value) || 0)),
      startsAt: els.eventStartsAtInput?.value ? new Date(els.eventStartsAtInput.value).toISOString() : null,
      endsAt: els.eventEndsAtInput?.value ? new Date(els.eventEndsAtInput.value).toISOString() : null,
      description: (els.eventDescInput?.value || "").trim(),
    };

    const editingId = state.editingEventId;
    state.submittingEvent = true;
    if (els.saveEventBtn) {
      els.saveEventBtn.disabled = true;
      els.saveEventBtn.textContent = "جاري الحفظ...";
    }

    try {
      const url = editingId
        ? `/api/admin/events/${encodeURIComponent(editingId)}`
        : "/api/admin/events";
      const method = editingId ? "PUT" : "POST";
      const res = await apiFetch(url, {
        method,
        body: JSON.stringify(payload),
      });
      if (Array.isArray(res.events)) {
        state.events = res.events;
      } else {
        await fetchEventsAndGrants();
      }
      updateSidebarEventsBadge();
      renderAdminEvents();
      resetEventForm();
      showToast(res.message || (editingId ? "تم تحديث الفعالية بنجاح." : "تم نشر الفعالية بنجاح."));
    } catch (err) {
      showToast(err.message || "تعذر حفظ الفعالية.", "error");
    } finally {
      state.submittingEvent = false;
      if (els.saveEventBtn) {
        els.saveEventBtn.disabled = false;
        els.saveEventBtn.textContent = state.editingEventId ? "حفظ التعديلات" : "نشر الفعالية / الجائزة";
      }
    }
  }

  async function handleToggleEventActive(ev) {
    try {
      const res = await apiFetch(`/api/admin/events/${encodeURIComponent(ev.id)}`, {
        method: "PUT",
        body: JSON.stringify({ active: !ev.active }),
      });
      if (Array.isArray(res.events)) {
        state.events = res.events;
        updateSidebarEventsBadge();
        renderAdminEvents();
      } else {
        await fetchEventsAndGrants();
      }
      showToast(!ev.active ? "تم تفعيل الفعالية." : "تم إيقاف الفعالية مؤقتاً.");
    } catch (err) {
      showToast(err.message || "تعذر تغيير حالة الفعالية.", "error");
    }
  }

  async function handleDeleteEvent(ev) {
    try {
      const res = await apiFetch(`/api/admin/events/${encodeURIComponent(ev.id)}`, {
        method: "DELETE",
      });
      if (Array.isArray(res.events)) {
        state.events = res.events;
      } else {
        state.events = state.events.filter((item) => item.id !== ev.id);
      }
      if (state.editingEventId === ev.id) {
        resetEventForm();
      }
      updateSidebarEventsBadge();
      renderAdminEvents();
      showToast(res.message || "تم حذف الفعالية بنجاح.");
    } catch (err) {
      showToast(err.message || "تعذر حذف الفعالية.", "error");
    }
  }

  async function handleLoginSubmit(event) {
    event.preventDefault();
    clearAuthError();
    unlockAudioContext();

    let normalizedBase = "";
    try {
      normalizedBase = normalizeApiBaseUrl(els.apiBaseInput.value);
    } catch (err) {
      showAuthError(err.message);
      return;
    }

    const passcode = els.passcodeInput.value.trim();
    if (!passcode) {
      showAuthError("يرجى إدخال رمز الدخول الإداري.");
      return;
    }

    state.apiBaseUrl = normalizedBase;
    els.loginSubmitBtn.disabled = true;
    els.loginSubmitBtn.textContent = "جاري التحقق...";

    try {
      const authData = await apiFetch("/api/admin/auth", {
        method: "POST",
        body: JSON.stringify({ passcode }),
      });

      if (!authData.adminToken) {
        throw new Error("لم يرجع الخادم رمز جلسة إدارية صالحاً.");
      }

      state.adminToken = authData.adminToken;
      state.adminIdentity = authData.identity || "admin_passcode";

      // Verify /api/admin/me explicitly
      const me = await apiFetch("/api/admin/me");
      if (!me.isAdmin) {
        state.adminToken = "";
        throw new Error("فشل التحقق من صلاحية الإدارة من الخادم.");
      }

      savePref(STORAGE_KEYS.apiBaseUrl, normalizedBase);
      els.passcodeInput.value = "";
      els.connectedOriginLabel.textContent = normalizedBase || window.location.origin;

      els.authView.classList.add("hidden");
      els.dashboardView.classList.remove("hidden");

      syncNotificationUI();
      await Promise.all([
        fetchOrders({ silent: false, isPoll: false }),
        loadTransferConfig(),
        fetchEventsAndGrants(),
      ]);
      startPolling();
    } catch (err) {
      state.adminToken = "";
      showAuthError(err.message || "تعذر الاتصال بالخادم أو رمز الإدارة غير صحيح.");
    } finally {
      els.loginSubmitBtn.disabled = false;
      els.loginSubmitBtn.textContent = "دخول إلى لوحة المراجعة";
    }
  }

  function init() {
    // Prefill API Base URL from localStorage or config.js
    let savedBase = "";
    try {
      savedBase = localStorage.getItem(STORAGE_KEYS.apiBaseUrl) || "";
    } catch {
      savedBase = "";
    }
    const initialBase = savedBase || String(CONFIG.apiBaseUrl || "").trim();
    els.apiBaseInput.value = initialBase;

    els.loginForm.addEventListener("submit", handleLoginSubmit);
    els.logoutBtn.addEventListener("click", () => logout(""));

    els.navItems.forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    els.mobileMenuBtn.addEventListener("click", openMobileSidebar);
    els.sidebarBackdrop.addEventListener("click", closeMobileSidebar);

    els.filterButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.statusFilter = btn.dataset.status || "pending";
        syncFilterButtons();
        renderOrders();
      });
    });

    els.orderSearchInput.addEventListener("input", (e) => {
      state.searchQuery = e.target.value || "";
      renderOrders();
    });

    els.manualRefreshBtn.addEventListener("click", async () => {
      unlockAudioContext();
      els.manualRefreshBtn.disabled = true;
      els.manualRefreshBtn.textContent = "جاري التحديث...";
      if (state.activeTab === "players") {
        await fetchPlayers();
        if (state.selectedPlayerId) {
          await fetchPlayerDetail(state.selectedPlayerId);
        }
      } else if (state.activeTab === "events") {
        await fetchEventsAndGrants();
      } else {
        await fetchOrders({ silent: false, isPoll: true });
      }
      els.manualRefreshBtn.disabled = false;
      els.manualRefreshBtn.textContent = "تحديث الآن";
    });

    if (els.playerSearchForm) {
      els.playerSearchForm.addEventListener("submit", (e) => {
        e.preventDefault();
        state.playersQuery = (els.playerSearchInput.value || "").trim();
        fetchPlayers();
      });
    }

    if (els.playerClearBtn) {
      els.playerClearBtn.addEventListener("click", () => {
        els.playerSearchInput.value = "";
        state.playersQuery = "";
        state.selectedPlayerId = "";
        state.selectedPlayerDetail = null;
        state.playerDetailError = "";
        fetchPlayers();
      });
    }

    els.playerSortButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.playersSort = btn.dataset.sort || "gold";
        syncPlayerSortButtons();
        fetchPlayers();
      });
    });

    const toggleSound = () => {
      unlockAudioContext();
      state.soundEnabled = !state.soundEnabled;
      savePref(STORAGE_KEYS.soundEnabled, state.soundEnabled);
      syncNotificationUI();
      if (state.soundEnabled) {
        playAlertChime();
      }
    };

    els.quickSoundBtn.addEventListener("click", toggleSound);
    els.toggleSoundSettingBtn.addEventListener("click", toggleSound);
    els.quickNotifyBtn.addEventListener("click", toggleOrRequestBrowserNotifications);
    els.requestBrowserPermBtn.addEventListener("click", toggleOrRequestBrowserNotifications);

    els.testAlertBtn.addEventListener("click", () => {
      unlockAudioContext();
      playAlertChime();
      if (state.browserNotifyEnabled && getNotificationPermission() === "granted") {
        triggerBrowserNotification(
          "اختبار تنبيه — أسطول الظلام",
          "هذا إشعار تجريبي للتأكد من عمل التنبيهات الفورية عند وصول طلب جديد."
        );
      }
      els.newOrderBannerTitle.textContent = "تنبيه تجريبي: نظام الإشعارات يعمل بنجاح";
      els.newOrderBannerDesc.textContent =
        "سيظهر هذا الشريط مع تنبيه صوتي (وإشعار متصفح إذا تم السماح به) عند وصول أي طلب جديد.";
      els.newOrderBanner.classList.remove("hidden");
    });

    els.jumpToPendingBtn.addEventListener("click", () => {
      switchTab("orders");
      state.statusFilter = "pending";
      syncFilterButtons();
      renderOrders();
      els.newOrderBanner.classList.add("hidden");
    });

    els.dismissBannerBtn.addEventListener("click", () => {
      els.newOrderBanner.classList.add("hidden");
    });

    els.transferConfigForm.addEventListener("submit", handleSaveTransferConfig);
    els.reloadConfigBtn.addEventListener("click", loadTransferConfig);

    if (els.directGrantForm) {
      els.directGrantForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        await submitDirectGrant({
          playerId: els.grantPlayerIdInput?.value || "",
          gold: els.grantGoldInput?.value || 0,
          gems: els.grantGemsInput?.value || 0,
          reason: els.grantReasonInput?.value || "",
          btn: els.sendDirectGrantBtn,
          onDone: () => {
            if (els.grantGoldInput) els.grantGoldInput.value = "";
            if (els.grantGemsInput) els.grantGemsInput.value = "";
            if (els.grantReasonInput) els.grantReasonInput.value = "";
          },
        });
      });
    }

    if (els.adminEventForm) {
      els.adminEventForm.addEventListener("submit", handleSaveEvent);
    }
    if (els.cancelEditEventBtn) {
      els.cancelEditEventBtn.addEventListener("click", resetEventForm);
    }
    if (els.reloadEventsBtn) {
      els.reloadEventsBtn.addEventListener("click", fetchEventsAndGrants);
    }

    els.lightboxCloseBtn.addEventListener("click", closeReceiptLightbox);
    els.receiptLightbox.addEventListener("click", (e) => {
      if (e.target === els.receiptLightbox) {
        closeReceiptLightbox();
      }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !els.receiptLightbox.classList.contains("hidden")) {
        closeReceiptLightbox();
      }
    });

    syncNotificationUI();
  }

  init();
})();
