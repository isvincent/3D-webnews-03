/**
 * 桃園市立楊梅高級中等學校 — 最近 30 天最新消息 3D 智慧校園主控制器
 * 負責：
 * 1. 載入最近 30 天最新消息資料、即時篩選檢索、官網同步重抓、JSON/CSV 匯出
 * 2. 連接 Three.js 3D 場景、Tone.js 互動音訊引擎與 UI 儀表板
 * 3. 自動導覽（六大館舍巡禮 & 最新消息逐則播報）與手動導覽（「回到全景」平滑飛行）
 * 4. 即時繪製 2D 校園動態方位雷達小地圖與 30 天趨勢統計圖表
 * 5. RWD 行動裝置抽屜面板切換與 PWA 安裝 / Service Worker 註冊
 */

import {
  CAMPUS_ZONES,
  getZoneById,
  loadStaticNewsData,
  fetchLiveYmhsNews30Days,
} from "./news-service.js";
import { CampusScene3D, CAMPUS_CHARACTERS } from "./scene3d.js";
import { CampusAudioEngine } from "./audio.js";

class Ymhs3DCampusApp {
  constructor() {
    this.data = null;
    this.filteredItems = [];
    this.selectedNewsId = null;
    this.selectedZoneId = "all";
    this.selectedCategory = "all";
    this.selectedUnit = "all";
    this.searchKeyword = "";
    this.sortBy = "date";

    this.scene3d = null;
    this.audio = new CampusAudioEngine();

    // 自動導覽狀態機
    this.tourActive = false;
    this.tourPaused = false;
    this.tourMode = "zones"; // "zones" | "news"
    this.tourStepIndex = 0;
    this.tourElapsedMs = 0;
    this.tourStepDurationMs = 7000;
    this.tourTimer = null;

    // PWA 安裝事件暫存
    this.deferredInstallPrompt = null;
  }

  async start() {
    this._setLoadProgress(25, "正在建構楊梅高中 3D 梅岡校園建築與人物…");

    this.scene3d = new CampusScene3D({
      container: document.getElementById("stage"),
      labelsContainer: document.getElementById("labels"),
      onSelectZone: (zoneId, opts) => this._handleSceneSelectZone(zoneId, opts),
      onSelectCharacter: (charCfg) => this._handleSceneSelectCharacter(charCfg),
      onSelectBillboardNews: (item) => this.openNewsDetail(item),
      onUserCameraInteract: () => this._handleManualCameraTouch(),
    });

    this._setLoadProgress(65, "正在讀取最近 30 天最新消息資料…");
    try {
      this.data = await loadStaticNewsData();
    } catch (err) {
      console.error(err);
      this.data = {
        school: { name: "桃園市立楊梅高級中等學校", website: "https://www.ymhs.tyc.edu.tw/home" },
        meta: { windowDays: 30, startDate: "", endDate: "" },
        stats: { totalCount: 0, pinnedCount: 0, totalClicks: 0, unitBreakdown: [], categoryBreakdown: [], zoneBreakdown: {}, dailySeries: [] },
        items: [],
      };
    }

    this._setLoadProgress(90, "正在啟動動態雷達與數據視覺化儀表板…");
    this._bindUiEvents();
    this._renderNpcAndRigPanel();
    this._applyDataToUi();
    this._startTelemetryAndRadarLoop();
    this._registerPwa();

    this._setLoadProgress(100, "準備就緒！");
    window.setTimeout(() => {
      document.getElementById("loading-screen")?.classList.add("is-hidden");
    }, 320);
  }

  _setLoadProgress(pct, text) {
    const bar = document.getElementById("loader-bar-fill");
    const lbl = document.getElementById("loader-text");
    if (bar) bar.style.width = `${pct}%`;
    if (lbl && text) lbl.textContent = text;
  }

  showToast(msg) {
    const el = document.getElementById("toast-msg");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("is-shown");
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.remove("is-shown"), 2800);
  }

  /**
   * 將載入或重新同步後的 30 天資料渲染至所有儀表板與 3D 場景
   */
  _applyDataToUi() {
    const items = this.data?.items || [];
    const stats = this.data?.stats || {};
    const meta = this.data?.meta || {};

    // 更新頂部區間與 KPI
    const rangeEl = document.getElementById("meta-date-range");
    if (rangeEl) {
      rangeEl.textContent = `${meta.startDate || ""} ～ ${meta.endDate || ""}（近 ${meta.windowDays || 30} 天）`;
    }

    document.getElementById("kpi-total").textContent = stats.totalCount ?? items.length;
    document.getElementById("kpi-pinned").textContent = stats.pinnedCount ?? 0;
    document.getElementById("kpi-clicks").textContent = (stats.totalClicks ?? 0).toLocaleString("zh-TW");
    document.getElementById("kpi-units").textContent = (stats.unitBreakdown || []).length;

    // 更新六大館舍膠囊按鈕
    this._renderZoneChips(stats.zoneBreakdown || {});

    // 更新類別與處室下拉選單
    this._populateFilterSelects(stats);

    // 注入 3D 場景看板與信標
    this.scene3d.updateNewsData(items, stats.zoneBreakdown || {});

    // 執行篩選並渲染消息清單
    this._filterAndRenderList();

    // 渲染右側統計圖表與熱門排行
    this._renderAnalyticsCharts();
  }

  _renderZoneChips(zoneBreakdown) {
    const box = document.getElementById("zone-chips");
    if (!box) return;
    const total = this.data?.items?.length || 0;

    let html = `
      <button type="button" class="zone-chip ${this.selectedZoneId === "all" ? "is-active" : ""}" data-zone="all">
        🌏 全校 (${total})
      </button>
    `;
    for (const z of CAMPUS_ZONES) {
      const cnt = zoneBreakdown[z.id] ?? 0;
      const active = this.selectedZoneId === z.id ? "is-active" : "";
      html += `
        <button type="button" class="zone-chip ${active}" data-zone="${z.id}">
          ${z.badgeIcon} ${z.shortName} (${cnt})
        </button>
      `;
    }
    box.innerHTML = html;

    box.querySelectorAll("[data-zone]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const zid = btn.getAttribute("data-zone");
        this.audio.playClick();
        this.selectZoneFilter(zid, true);
      });
    });
  }

  _populateFilterSelects(stats) {
    const catSel = document.getElementById("filter-category");
    const unitSel = document.getElementById("filter-unit");

    if (catSel) {
      const prev = this.selectedCategory;
      let opts = `<option value="all">全部類別</option><option value="pinned">📌 僅看置頂</option>`;
      for (const c of stats.categoryBreakdown || []) {
        opts += `<option value="${c.category}">${c.category} (${c.count})</option>`;
      }
      catSel.innerHTML = opts;
      catSel.value = [...catSel.options].some((o) => o.value === prev) ? prev : "all";
    }

    if (unitSel) {
      const prev = this.selectedUnit;
      let opts = `<option value="all">全部發佈單位</option>`;
      for (const u of stats.unitBreakdown || []) {
        opts += `<option value="${u.unit}">${u.unit} (${u.count})</option>`;
      }
      unitSel.innerHTML = opts;
      unitSel.value = [...unitSel.options].some((o) => o.value === prev) ? prev : "all";
    }
  }

  selectZoneFilter(zoneId, flyCamera = true) {
    this.selectedZoneId = zoneId;
    document.querySelectorAll("#zone-chips [data-zone]").forEach((el) => {
      el.classList.toggle("is-active", el.getAttribute("data-zone") === zoneId);
    });
    this._filterAndRenderList();

    if (flyCamera) {
      if (zoneId === "all") {
        this.scene3d.resetToPanorama();
      } else {
        this.scene3d.focusZone(zoneId);
        this.audio.playFocusZone(zoneId);
      }
    }
  }

  _filterAndRenderList() {
    const all = this.data?.items || [];
    const kw = this.searchKeyword.trim().toLowerCase();

    this.filteredItems = all.filter((it) => {
      if (this.selectedZoneId !== "all" && it.zoneId !== this.selectedZoneId) return false;
      if (this.selectedCategory === "pinned" && !it.isPinned) return false;
      if (this.selectedCategory !== "all" && this.selectedCategory !== "pinned" && it.category !== this.selectedCategory) {
        return false;
      }
      if (this.selectedUnit !== "all" && it.unit !== this.selectedUnit) return false;
      if (kw) {
        const hay = `${it.title} ${it.unit} ${it.category} ${it.summary || ""}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });

    if (this.sortBy === "clicks") {
      this.filteredItems.sort((a, b) => (b.clicks || 0) - (a.clicks || 0));
    } else if (this.sortBy === "pinned") {
      this.filteredItems.sort(
        (a, b) => Number(b.isPinned) - Number(a.isPinned) || b.publishedAt.localeCompare(a.publishedAt)
      );
    } else {
      this.filteredItems.sort(
        (a, b) => b.publishedAt.localeCompare(a.publishedAt) || Number(b.newsId) - Number(a.newsId)
      );
    }

    const listEl = document.getElementById("news-list");
    const countLabel = document.getElementById("filtered-count");
    if (countLabel) countLabel.textContent = `顯示 ${this.filteredItems.length} 則`;
    if (!listEl) return;

    if (this.filteredItems.length === 0) {
      listEl.innerHTML = `<div class="dash-widget" style="text-align:center;color:#94a3b8;">找不到符合篩選條件的最新消息，請重設搜尋關鍵字或處室條件。</div>`;
      return;
    }

    listEl.innerHTML = this.filteredItems
      .map((it) => {
        const zone = getZoneById(it.zoneId);
        const selectedCls = this.selectedNewsId === it.newsId ? "is-selected" : "";
        const attachTag = it.attachments?.length ? `<span>📎 附件 ${it.attachments.length}</span>` : "";
        return `
          <article class="news-card ${selectedCls}" style="--card-color:${zone.color}" data-news-id="${it.newsId}">
            <div class="nc-top">
              <div class="nc-badges">
                ${it.isPinned ? `<span class="badge badge-pin">置頂</span>` : ""}
                <span class="badge badge-unit">${this._escape(it.unit)}</span>
                <span class="badge badge-cat">${this._escape(it.category)}</span>
              </div>
              <span class="nc-date">${it.date}</span>
            </div>
            <h3 class="nc-title">${this._escape(it.title)}</h3>
            <div class="nc-foot">
              <span>${zone.badgeIcon} ${zone.shortName}</span>
              <span>👁️ ${it.clicks} ${attachTag}</span>
            </div>
          </article>
        `;
      })
      .join("");

    listEl.querySelectorAll("[data-news-id]").forEach((card) => {
      card.addEventListener("click", () => {
        const nid = card.getAttribute("data-news-id");
        const target = this.filteredItems.find((x) => x.newsId === nid);
        if (target) {
          this.selectedNewsId = nid;
          this.scene3d.focusZone(target.zoneId);
          this.audio.playFocusZone(target.zoneId);
          this.openNewsDetail(target);
          this._filterAndRenderList();
        }
      });
    });
  }

  /**
   * 開啟單篇最新消息完整摘要與附件對話視窗
   */
  openNewsDetail(item) {
    const modal = document.getElementById("news-modal");
    if (!modal || !item) return;

    const zone = getZoneById(item.zoneId);
    document.getElementById("modal-badges").innerHTML = `
      ${item.isPinned ? `<span class="badge badge-pin">📌 置頂公告</span>` : ""}
      <span class="badge badge-unit">${this._escape(item.unit)}</span>
      <span class="badge badge-cat">${this._escape(item.category)}</span>
      <span class="badge badge-cat">${zone.badgeIcon} ${zone.name}</span>
    `;
    document.getElementById("modal-title").textContent = item.title;
    document.getElementById("modal-meta").textContent = `發佈時間：${item.publishedAt || item.date} ｜ 發佈者：${item.issuerName || item.unit} ｜ 點閱數：${item.clicks} 次 ｜ 編號：#${item.newsId}`;
    document.getElementById("modal-summary").textContent =
      item.summary || "請點擊下方按鈕開啟楊梅高中官方原始公告頁面檢視完整內容。";

    const attachWrap = document.getElementById("modal-attachments-wrap");
    const attachList = document.getElementById("modal-attachments");
    if (item.attachments && item.attachments.length > 0) {
      attachWrap.style.display = "block";
      attachList.innerHTML = item.attachments
        .map(
          (att) =>
            `<a class="attach-link" href="${att.url}" target="_blank" rel="noopener noreferrer">📄 ${this._escape(att.name)}</a>`
        )
        .join("");
    } else {
      attachWrap.style.display = "none";
      attachList.innerHTML = "";
    }

    const linkBtn = document.getElementById("modal-origin-link");
    linkBtn.href = item.url || item.detailPageUrl;

    const flyBtn = document.getElementById("modal-fly-btn");
    flyBtn.onclick = () => {
      modal.classList.remove("is-open");
      this.scene3d.focusZone(item.zoneId);
      this.audio.playFocusZone(item.zoneId);
    };

    modal.classList.add("is-open");
  }

  /**
   * 處理從 3D 空間直接點擊建築或人物的回呼
   */
  _handleSceneSelectZone(zoneId, opts = {}) {
    document.getElementById("npc-dialog")?.classList.remove("is-open");
    if (opts.triggerBell) {
      this.audio.playSchoolChime();
      this.showToast("🔔 敲響梅岡圖書鐘樓西敏寺校鐘！");
    } else {
      this.audio.playFocusZone(zoneId);
    }
    this.selectZoneFilter(zoneId, false);
    const zone = getZoneById(zoneId);
    if (!opts.triggerBell) {
      this.showToast(`${zone.badgeIcon} 已聚焦：${zone.name}`);
    }
  }

  _handleSceneSelectCharacter(charCfg) {
    this.audio.playCharacterGreet(charCfg.id.length);
    const dialog = document.getElementById("npc-dialog");
    if (!dialog) return;

    const zone = getZoneById(charCfg.zoneId);
    document.getElementById("npcd-speaker").textContent = `🧑‍🏫 ${charCfg.name}`;
    document.getElementById("npcd-role").textContent = `${charCfg.role}（${zone.shortName}）`;
    document.getElementById("npcd-text").textContent = charCfg.greeting;

    // 挑出該角色負責館舍最新的 2 則真實公告供一鍵點擊閱讀
    const related = (this.data?.items || []).filter((x) => x.zoneId === charCfg.zoneId).slice(0, 2);
    const newsBox = document.getElementById("npcd-news");
    newsBox.innerHTML = related
      .map(
        (it) => `
        <button type="button" class="hud-btn" style="justify-content:flex-start;text-align:left;width:100%;overflow:hidden;" data-npc-news="${it.newsId}">
          <span style="color:#fbbf24;flex-shrink:0;">[${it.date.slice(5)}]</span>
          <span style="overflow:hidden;text-overflow:ellipsis;">${this._escape(it.title)}</span>
        </button>
      `
      )
      .join("");

    newsBox.querySelectorAll("[data-npc-news]").forEach((b) => {
      b.addEventListener("click", () => {
        const item = (this.data?.items || []).find((x) => x.newsId === b.getAttribute("data-npc-news"));
        if (item) this.openNewsDetail(item);
      });
    });

    const summonBtn = document.getElementById("npcd-action-btn");
    if (charCfg.id === "char_driver") {
      summonBtn.textContent = "🚌 召喚專車進站停靠";
      summonBtn.onclick = () => {
        this.scene3d.summonSchoolBus();
        this.audio.playBusHorn();
        this.showToast("🚌 梅高學生專車正駛入高獅路候車亭！");
      };
    } else {
      summonBtn.textContent = `${zone.badgeIcon} 查看本館全部公告`;
      summonBtn.onclick = () => {
        dialog.classList.remove("is-open");
        this.selectZoneFilter(charCfg.zoneId, true);
      };
    }

    dialog.classList.add("is-open");
  }

  /**
   * 自動導覽系統（支援「六大館舍巡禮」與「最近 30 天最新消息逐則播報」）
   */
  startAutoTour(mode = "zones") {
    this.tourMode = mode;
    this.tourActive = true;
    this.tourPaused = false;
    this.tourStepIndex = 0;
    this.tourElapsedMs = 0;

    document.getElementById("npc-dialog")?.classList.remove("is-open");
    document.getElementById("tour-dock")?.classList.add("is-visible");
    document.getElementById("btn-auto-tour")?.classList.add("is-active");

    this._runTourStep();
    clearInterval(this.tourTimer);
    this.tourTimer = window.setInterval(() => {
      if (!this.tourActive || this.tourPaused) return;
      this.tourElapsedMs += 100;
      const pct = Math.min(100, (this.tourElapsedMs / this.tourStepDurationMs) * 100);
      const bar = document.getElementById("tour-progress-fill");
      if (bar) bar.style.width = `${pct}%`;

      if (this.tourElapsedMs >= this.tourStepDurationMs) {
        this.nextTourStep();
      }
    }, 100);
  }

  stopAutoTour() {
    this.tourActive = false;
    this.tourPaused = false;
    clearInterval(this.tourTimer);
    this.tourTimer = null;
    document.getElementById("tour-dock")?.classList.remove("is-visible");
    document.getElementById("btn-auto-tour")?.classList.remove("is-active");
  }

  togglePauseTour() {
    if (!this.tourActive) return;
    this.tourPaused = !this.tourPaused;
    const btn = document.getElementById("tour-pause-btn");
    if (btn) btn.textContent = this.tourPaused ? "▶️ 繼續導覽" : "⏸️ 暫停";
  }

  nextTourStep(delta = 1) {
    if (!this.tourActive) return;
    const list = this._getTourSequence();
    if (!list.length) return;
    this.tourStepIndex = (this.tourStepIndex + delta + list.length) % list.length;
    this.tourElapsedMs = 0;
    this._runTourStep();
  }

  _getTourSequence() {
    if (this.tourMode === "news") {
      const pool = this.filteredItems.length > 0 ? this.filteredItems : this.data?.items || [];
      return pool.slice(0, 30);
    }
    return CAMPUS_ZONES;
  }

  _runTourStep() {
    const seq = this._getTourSequence();
    if (!seq.length) return;
    const idx = this.tourStepIndex % seq.length;
    const tagEl = document.getElementById("tour-tag");
    const titleEl = document.getElementById("tour-title");
    const descEl = document.getElementById("tour-desc");
    const openBtn = document.getElementById("tour-detail-btn");

    if (this.tourMode === "zones") {
      const zone = seq[idx];
      this.scene3d.focusZone(zone.id, 1.4);
      this.audio.playFocusZone(zone.id);
      const cnt = this.data?.stats?.zoneBreakdown?.[zone.id] ?? 0;
      const topNews = (this.data?.items || []).find((x) => x.zoneId === zone.id);

      tagEl.textContent = `🏛️ 校園六大館舍自動巡禮（第 ${idx + 1} / ${seq.length} 站）・近 30 天 ${cnt} 則公告`;
      titleEl.textContent = `${zone.badgeIcon} ${zone.name}`;
      descEl.textContent = topNews
        ? `最新重點：[${topNews.date}] ${topNews.title}（${zone.description}）`
        : zone.description;
      openBtn.textContent = "篩選本館公告";
      openBtn.onclick = () => this.selectZoneFilter(zone.id, false);
    } else {
      const item = seq[idx];
      const zone = getZoneById(item.zoneId);
      this.scene3d.focusZone(zone.id, 1.3);
      this.audio.playFocusZone(zone.id);

      tagEl.textContent = `📰 最近 30 天最新消息導覽（第 ${idx + 1} / ${seq.length} 則）・${zone.badgeIcon} ${zone.shortName}`;
      titleEl.textContent = `[${item.date}・${item.unit}] ${item.title}`;
      descEl.textContent = item.summary || `發佈單位：${item.unit} ｜ 點閱數：${item.clicks}`;
      openBtn.textContent = "閱讀完整公告";
      openBtn.onclick = () => {
        this.tourPaused = true;
        document.getElementById("tour-pause-btn").textContent = "▶️ 繼續導覽";
        this.openNewsDetail(item);
      };
    }
  }

  _handleManualCameraTouch() {
    if (this.tourActive && !this.tourPaused) {
      this.tourPaused = true;
      const btn = document.getElementById("tour-pause-btn");
      if (btn) btn.textContent = "▶️ 繼續導覽";
      this.showToast("✋ 已切換為手動視角探索，可隨時點擊「繼續導覽」或「回到全景」");
    }
  }

  /**
   * 渲染右側「30 天統計視覺化圖表與熱門點閱榜」
   */
  _renderAnalyticsCharts() {
    const stats = this.data?.stats || {};

    // 1. 30 天每日公告熱度柱狀圖
    const canvas = document.getElementById("daily-chart-canvas");
    if (canvas) {
      const ctx = canvas.getContext("2d");
      const W = (canvas.width = 320);
      const H = (canvas.height = 115);
      ctx.clearRect(0, 0, W, H);

      const series = stats.dailySeries || [];
      const maxVal = Math.max(1, ...series.map((d) => d.count));
      const padL = 24;
      const padB = 20;
      const chartW = W - padL - 8;
      const chartH = H - padB - 12;

      ctx.strokeStyle = "rgba(148,163,184,0.18)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padL, 10);
      ctx.lineTo(padL, 10 + chartH);
      ctx.lineTo(W - 6, 10 + chartH);
      ctx.stroke();

      ctx.fillStyle = "#94a3b8";
      ctx.font = "10px sans-serif";
      ctx.fillText(String(maxVal), 2, 16);
      ctx.fillText("0", 10, 10 + chartH);

      if (series.length > 0) {
        const step = chartW / series.length;
        const barW = Math.max(3, step - 2.5);
        series.forEach((pt, idx) => {
          const bh = (pt.count / maxVal) * chartH;
          const x = padL + idx * step + 1;
          const y = 10 + chartH - bh;
          const grad = ctx.createLinearGradient(0, y, 0, 10 + chartH);
          grad.addColorStop(0, "#38bdf8");
          grad.addColorStop(1, "#1d4ed8");
          ctx.fillStyle = pt.count > 0 ? grad : "rgba(148,163,184,0.12)";
          ctx.fillRect(x, pt.count > 0 ? y : 10 + chartH - 2, barW, pt.count > 0 ? bh : 2);

          if (idx === 0 || idx === Math.floor(series.length / 2) || idx === series.length - 1) {
            ctx.fillStyle = "#94a3b8";
            ctx.fillText(pt.date.slice(5), Math.min(W - 34, x), H - 4);
          }
        });
      }
    }

    // 2. 前八大發佈處室橫向長條表
    const unitBarsEl = document.getElementById("unit-bars");
    if (unitBarsEl) {
      const topUnits = (stats.unitBreakdown || []).slice(0, 8);
      const maxU = Math.max(1, topUnits[0]?.count || 1);
      unitBarsEl.innerHTML = topUnits
        .map(
          (u) => `
          <div class="ubar-row">
            <span class="ubar-name" title="${this._escape(u.unit)}">${this._escape(u.unit)}</span>
            <div class="ubar-track"><div class="ubar-fill" style="width:${((u.count / maxU) * 100).toFixed(1)}%"></div></div>
            <span class="ubar-val">${u.count}</span>
          </div>
        `
        )
        .join("");
    }

    // 3. 熱門點閱排行 Top 5
    const hotBox = document.getElementById("hot-news-list");
    if (hotBox) {
      const topClicks = [...(this.data?.items || [])]
        .sort((a, b) => (b.clicks || 0) - (a.clicks || 0))
        .slice(0, 5);
      hotBox.innerHTML = topClicks
        .map(
          (it, idx) => `
          <div class="npc-item" data-hot-id="${it.newsId}">
            <span class="npc-avatar" style="background:rgba(245,158,11,0.2);color:#fbbf24;font-weight:800;">${idx + 1}</span>
            <div class="npc-info">
              <div class="npc-name" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${this._escape(it.title)}</div>
              <div class="npc-role">${this._escape(it.unit)} ｜ ${it.date} ｜ 👁️ ${it.clicks} 點閱</div>
            </div>
          </div>
        `
        )
        .join("");

      hotBox.querySelectorAll("[data-hot-id]").forEach((row) => {
        row.addEventListener("click", () => {
          const item = (this.data?.items || []).find((x) => x.newsId === row.getAttribute("data-hot-id"));
          if (item) {
            this.scene3d.focusZone(item.zoneId);
            this.audio.playFocusZone(item.zoneId);
            this.openNewsDetail(item);
          }
        });
      });
    }
  }

  /**
   * 渲染右側「7 位師生角色互動卡與動態設施操控台」
   */
  _renderNpcAndRigPanel() {
    const npcBox = document.getElementById("npc-list");
    if (!npcBox) return;

    npcBox.innerHTML = CAMPUS_CHARACTERS.map((ch) => {
      const zone = getZoneById(ch.zoneId);
      return `
        <div class="npc-item" data-char-id="${ch.id}">
          <span class="npc-avatar" style="background:${ch.shirtColor}33;border:1px solid ${ch.shirtColor};">${zone.badgeIcon}</span>
          <div class="npc-info">
            <div class="npc-name">${ch.name}</div>
            <div class="npc-role">${ch.role}</div>
          </div>
          <span style="font-size:12px;color:#fde047;">互動 ➔</span>
        </div>
      `;
    }).join("");

    npcBox.querySelectorAll("[data-char-id]").forEach((el) => {
      el.addEventListener("click", () => {
        const cid = el.getAttribute("data-char-id");
        this.scene3d.interactWithCharacter(cid, true);
      });
    });
  }

  /**
   * 即時更新 2D 校園動態雷達小地圖、台灣數位時鐘與 WebGL 遙測錶盤
   */
  _startTelemetryAndRadarLoop() {
    const radarCanvas = document.getElementById("radar-canvas");
    const rCtx = radarCanvas?.getContext("2d");

    // 支援點擊 2D 雷達小地圖直接飛行至最近的館舍！
    if (radarCanvas) {
      radarCanvas.addEventListener("click", (e) => {
        const rect = radarCanvas.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / rect.width;
        const nz = (e.clientY - rect.top) / rect.height;
        const worldX = (nx - 0.5) * 114;
        const worldZ = (nz - 0.5) * 96 + 4;

        let bestZone = CAMPUS_ZONES[0];
        let bestDist = Infinity;
        for (const z of CAMPUS_ZONES) {
          const d = Math.hypot(worldX - z.position[0], worldZ - z.position[2]);
          if (d < bestDist) {
            bestDist = d;
            bestZone = z;
          }
        }
        this.selectZoneFilter(bestZone.id, true);
      });
    }

    const tick = () => {
      // 更新時間與 WebGL 遙測數據
      const now = new Date();
      const clockEl = document.getElementById("hud-clock");
      if (clockEl) {
        clockEl.textContent = now.toLocaleTimeString("zh-TW", { hour12: false });
      }

      const fpsEl = document.getElementById("tele-fps");
      const triEl = document.getElementById("tele-tris");
      const altEl = document.getElementById("tele-alt");
      if (fpsEl) fpsEl.textContent = `${this.scene3d.fps} FPS`;
      if (triEl) triEl.textContent = `${(this.scene3d.triangleCount / 1000).toFixed(1)}k`;
      if (altEl) altEl.textContent = `${this.scene3d.camera.position.y.toFixed(0)}m`;

      // 繪製 2D 動態雷達小地圖
      if (rCtx && radarCanvas) {
        const W = radarCanvas.width;
        const H = radarCanvas.height;
        const snap = this.scene3d.getRadarSnapshot();
        const toMap = (wx, wz) => [
          ((wx / 114) + 0.5) * W,
          (((wz - 4) / 96) + 0.5) * H,
        ];

        rCtx.fillStyle = "#06101e";
        rCtx.fillRect(0, 0, W, H);

        // 雷達同心圓與十字格線
        rCtx.strokeStyle = "rgba(56, 189, 248, 0.14)";
        rCtx.lineWidth = 1;
        for (const rad of [38, 76, 114]) {
          rCtx.beginPath();
          rCtx.arc(W / 2, H / 2, rad, 0, Math.PI * 2);
          rCtx.stroke();
        }
        rCtx.beginPath();
        rCtx.moveTo(W / 2, 0);
        rCtx.lineTo(W / 2, H);
        rCtx.moveTo(0, H / 2);
        rCtx.lineTo(W, H / 2);
        rCtx.stroke();

        // 高獅路道路帶
        const [, roadY] = toMap(0, 47.5);
        rCtx.fillStyle = "rgba(148, 163, 184, 0.18)";
        rCtx.fillRect(0, roadY - 9, W, 18);

        // 鏡頭視角扇形錐
        const [cx, cy] = toMap(snap.cameraX, snap.cameraZ);
        const [tx, ty] = toMap(snap.targetX, snap.targetZ);
        const lookAng = Math.atan2(ty - cy, tx - cx);
        rCtx.fillStyle = "rgba(56, 189, 248, 0.18)";
        rCtx.beginPath();
        rCtx.moveTo(cx, cy);
        rCtx.arc(cx, cy, 52, lookAng - 0.42, lookAng + 0.42);
        rCtx.closePath();
        rCtx.fill();

        // 六大建築館舍節點
        for (const z of CAMPUS_ZONES) {
          const [zx, zz] = toMap(z.position[0], z.position[2]);
          rCtx.fillStyle = z.color;
          rCtx.beginPath();
          rCtx.arc(zx, zz, snap.activeZoneId === z.id ? 7.5 : 5.2, 0, Math.PI * 2);
          rCtx.fill();
          rCtx.fillStyle = "#e2e8f0";
          rCtx.font = "bold 10px 'Microsoft JhengHei', sans-serif";
          rCtx.fillText(z.shortName.slice(0, 4), zx - 18, zz - 9);
        }

        // 動態移動載具光點：學生專車、無人機、田徑跑者
        const [bx, bz] = toMap(snap.busX, snap.busZ);
        rCtx.fillStyle = "#fbbf24";
        rCtx.fillRect(bx - 6, bz - 3, 12, 6);

        const [dx, dz] = toMap(snap.droneX, snap.droneZ);
        rCtx.fillStyle = "#34d399";
        rCtx.beginPath();
        rCtx.arc(dx, dz, 3.8, 0, Math.PI * 2);
        rCtx.fill();

        const [rx, rz] = toMap(snap.runnerX, snap.runnerZ);
        rCtx.fillStyle = "#f472b6";
        rCtx.beginPath();
        rCtx.arc(rx, rz, 3.4, 0, Math.PI * 2);
        rCtx.fill();

        // 攝影機原點
        rCtx.fillStyle = "#ffffff";
        rCtx.beginPath();
        rCtx.arc(cx, cy, 3.8, 0, Math.PI * 2);
        rCtx.fill();
      }

      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  _bindUiEvents() {
    // 1. 回到全景按鈕
    document.getElementById("btn-panorama")?.addEventListener("click", () => {
      this.stopAutoTour();
      document.getElementById("npc-dialog")?.classList.remove("is-open");
      this.audio.playClick();
      this.selectZoneFilter("all", true);
      this.showToast("🌏 已回到楊梅高中 3D 全景鳥瞰視角");
    });

    // 2. 自動導覽按鈕（六大館舍巡禮 / 30 天消息導覽）
    document.getElementById("btn-auto-tour")?.addEventListener("click", () => {
      this.audio.playClick();
      if (this.tourActive) {
        this.stopAutoTour();
        this.showToast("⏹️ 已結束自動導覽");
      } else {
        this.startAutoTour("zones");
        this.showToast("🎬 開始「梅岡六大館舍與最新消息」自動巡禮！");
      }
    });

    document.getElementById("btn-news-tour")?.addEventListener("click", () => {
      this.audio.playClick();
      this.startAutoTour("news");
      this.showToast("📰 開始逐則播報最近 30 天最新消息導覽！");
    });

    document.getElementById("tour-prev-btn")?.addEventListener("click", () => this.nextTourStep(-1));
    document.getElementById("tour-next-btn")?.addEventListener("click", () => this.nextTourStep(1));
    document.getElementById("tour-pause-btn")?.addEventListener("click", () => this.togglePauseTour());
    document.getElementById("tour-stop-btn")?.addEventListener("click", () => this.stopAutoTour());

    // 3. 四時段光影切換
    document.querySelectorAll("[data-light]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mode = btn.getAttribute("data-light");
        this.audio.playClick();
        document.querySelectorAll("[data-light]").forEach((b) => b.classList.toggle("is-active", b === btn));
        this.scene3d.setLightingMode(mode);
      });
    });

    // 4. Tone.js 音效切換與收合左右面板
    const audioBtn = document.getElementById("btn-audio");
    audioBtn?.addEventListener("click", async () => {
      const on = await this.audio.toggle();
      audioBtn.classList.toggle("is-active", on);
      audioBtn.textContent = on ? "🔊 校園音效：開" : "🔇 音效：關";
      this.showToast(on ? "🎵 已開啟 Tone.js 梅岡環境音景與互動音效" : "🔇 已將音訊靜音");
    });

    document.getElementById("btn-toggle-ui")?.addEventListener("click", () => {
      document.body.classList.toggle("panels-collapsed");
      this.audio.playClick();
    });

    // 5. 搜尋、類別、單位與排序篩選
    document.getElementById("search-input")?.addEventListener("input", (e) => {
      this.searchKeyword = e.target.value;
      this._filterAndRenderList();
    });

    document.getElementById("filter-category")?.addEventListener("change", (e) => {
      this.selectedCategory = e.target.value;
      this._filterAndRenderList();
    });

    document.getElementById("filter-unit")?.addEventListener("change", (e) => {
      this.selectedUnit = e.target.value;
      this._filterAndRenderList();
    });

    document.getElementById("sort-select")?.addEventListener("change", (e) => {
      this.sortBy = e.target.value;
      this._filterAndRenderList();
    });

    // 6. 即時重抓最近 30 天官網最新消息 & 匯出 JSON
    const syncBtn = document.getElementById("btn-live-sync");
    syncBtn?.addEventListener("click", async () => {
      syncBtn.disabled = true;
      const oldText = syncBtn.textContent;
      syncBtn.textContent = "⏳ 同步中…";
      try {
        const fresh = await fetchLiveYmhsNews30Days(30, this.data?.items || []);
        this.data = fresh;
        this._applyDataToUi();
        this.showToast(`✅ 已成功自楊梅高中官網同步最近 30 天共 ${fresh.items.length} 則最新消息！`);
      } catch {
        this.showToast("ℹ️ 瀏覽器跨網域限制，目前已顯示擷取程式更新之完整 30 天最新消息（可執行 scripts/fetch_ymhs_news.py 更新）");
      } finally {
        syncBtn.disabled = false;
        syncBtn.textContent = oldText;
      }
    });

    document.getElementById("btn-export-json")?.addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(this.data, null, 2)], { type: "application/json;charset=utf-8" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `ymhs_news_30days_${this.data?.meta?.endDate || "export"}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
      this.showToast("📥 已匯出最近 30 天最新消息 JSON 檔案");
    });

    // 7. 右側多維度儀表板分頁切換
    document.querySelectorAll("[data-rtab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tab = btn.getAttribute("data-rtab");
        this.audio.playClick();
        document.querySelectorAll("[data-rtab]").forEach((b) => b.classList.toggle("is-active", b === btn));
        document.querySelectorAll("[data-rpane]").forEach((p) => {
          p.classList.toggle("is-active", p.getAttribute("data-rpane") === tab);
        });
      });
    });

    // 8. 動態設施實體控制按鈕
    document.getElementById("btn-ring-bell")?.addEventListener("click", () => {
      this.scene3d.ringSchoolBell();
      this.scene3d.focusZone("library_counseling");
      this.audio.playSchoolChime();
      this.showToast("🔔 梅岡圖書鐘樓敲響經典西敏寺上下課鐘聲！");
    });

    document.getElementById("btn-summon-bus")?.addEventListener("click", () => {
      this.scene3d.summonSchoolBus();
      this.scene3d.focusZone("gate_transport");
      this.audio.playBusHorn();
      this.showToast("🚌 學生專車正減速停靠高獅路智慧候車亭，伸縮校門已開啟！");
    });

    document.getElementById("sim-speed-slider")?.addEventListener("input", (e) => {
      const val = parseFloat(e.target.value);
      this.scene3d.simSpeed = val;
      document.getElementById("sim-speed-val").textContent = `${val.toFixed(1)}x`;
    });

    // 9. 彈窗與對話卡關閉事件
    document.getElementById("modal-close-btn")?.addEventListener("click", () => {
      document.getElementById("news-modal")?.classList.remove("is-open");
    });
    document.getElementById("news-modal")?.addEventListener("click", (e) => {
      if (e.target.id === "news-modal") e.currentTarget.classList.remove("is-open");
    });
    document.getElementById("npcd-close-btn")?.addEventListener("click", () => {
      document.getElementById("npc-dialog")?.classList.remove("is-open");
    });

    // 10. 手機 / 平板底部 RWD 分頁導航列
    document.querySelectorAll("[data-mdock]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.getAttribute("data-mdock");
        this.audio.playClick();
        document.querySelectorAll("[data-mdock]").forEach((b) => b.classList.toggle("is-active", b === btn));

        const leftP = document.getElementById("panel-left");
        const rightP = document.getElementById("panel-right");

        if (target === "scene") {
          leftP?.classList.remove("mobile-active");
          rightP?.classList.remove("mobile-active");
        } else if (target === "news") {
          leftP?.classList.add("mobile-active");
          rightP?.classList.remove("mobile-active");
        } else if (target === "radar") {
          leftP?.classList.remove("mobile-active");
          rightP?.classList.add("mobile-active");
          document.querySelector('[data-rtab="radar"]')?.click();
        } else if (target === "npc") {
          leftP?.classList.remove("mobile-active");
          rightP?.classList.add("mobile-active");
          document.querySelector('[data-rtab="npc"]')?.click();
        }
      });
    });
  }

  /**
   * 註冊 Service Worker 與 PWA 安裝提示按鈕
   */
  _registerPwa() {
    if ("serviceWorker" in navigator) {
      window.addEventListener("load", () => {
        navigator.serviceWorker.register("./sw.js").catch((err) => {
          console.warn("Service Worker 註冊略過：", err);
        });
      });
    }

    const installBtn = document.getElementById("btn-pwa-install");
    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      this.deferredInstallPrompt = e;
      if (installBtn) installBtn.style.display = "inline-flex";
    });

    installBtn?.addEventListener("click", async () => {
      if (!this.deferredInstallPrompt) return;
      this.deferredInstallPrompt.prompt();
      await this.deferredInstallPrompt.userChoice;
      this.deferredInstallPrompt = null;
      installBtn.style.display = "none";
    });
  }

  _escape(str = "") {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
}

window.addEventListener("DOMContentLoaded", () => {
  const app = new Ymhs3DCampusApp();
  app.start();
});
