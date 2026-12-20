/**
 * 楊梅高中最近 30 天最新消息資料服務模組
 * - 優先載入預先擷取之 ./data/news_30days.json（秒開、支援離線 PWA 與 GitHub Pages）
 * - 支援瀏覽器端「即時連線同步」：透過直連或公開 CORS 代理向楊梅高中 iSchool 介面重抓最近 30 天最新消息
 */

const YMHS_BASE = "https://www.ymhs.tyc.edu.tw";
const LIST_API = `${YMHS_BASE}/ischool/widget/site_news/news_query_json.php`;
const PUBLIC_SHOW_URL = `${YMHS_BASE}/ischool/public/news_view/show.php`;

const WIDGET_LATEST = {
  uid: "WID_221_2_cb433ea5c913a429e1cb34bda18d5c1a783fd5b6",
  boardKey: "latest_news",
  boardName: "消息公佈欄",
};

const WIDGET_HONOR = {
  uid: "WID_221_2_49784cb6e6ebb319808a2b373903ebf671f235c4",
  boardKey: "honor_roll",
  boardName: "榮譽榜",
};

// 校園六大 3D 建築館舍定義與對應關鍵字
export const CAMPUS_ZONES = [
  {
    id: "gate_transport",
    name: "校門警衛室與高獅路專車候車區",
    shortName: "校門與專車區",
    subtitle: "學生專車業務・交通安全・校安中心",
    color: "#f59e0b",
    badgeIcon: "🚌",
    position: [0, 0, 38],
    cameraPos: [18, 15, 58],
    lookAt: [0, 3, 36],
    keywords: ["學生專車", "交通", "教官", "校安", "警衛", "專車"],
    description: "位於桃園市楊梅區高獅路 5 號正門，設有電動伸縮校門、警衛室與智慧 LED 專車候車亭，即時輪播各路線學生專車票價與發車動態。",
  },
  {
    id: "admin_center",
    name: "梅岡行政大樓與中央數位看板",
    shortName: "梅岡行政大樓",
    subtitle: "校長室・教務處・試務組・總務處",
    color: "#38bdf8",
    badgeIcon: "🏛️",
    position: [0, 0, 6],
    cameraPos: [22, 18, 28],
    lookAt: [0, 5, 6],
    keywords: ["校長", "教務", "試務", "教學", "註冊", "設備", "實驗", "總務", "出納", "庶務", "文書", "人事", "會計", "主計"],
    description: "校園核心行政樞紐，前方廣場設有升旗台、中央噴水池與巨型 3D LED 最新消息電視牆，匯集期末考程、多元選修編班與各項重要校務公告。",
  },
  {
    id: "student_health",
    name: "學務活動館與健康促進中心",
    shortName: "學務與健康館",
    subtitle: "學務處・活動組・訓育組・衛生組・健康中心",
    color: "#34d399",
    badgeIcon: "🌿",
    position: [-28, 0, 8],
    cameraPos: [-46, 17, 28],
    lookAt: [-28, 4, 8],
    keywords: ["學務", "活動", "訓育", "生輔", "衛生", "健康", "社團", "反霸凌", "午餐", "環保"],
    description: "負責社團活動、大學營隊轉知、桃園之光表揚、「梅高日常」校園生活平台與師生健康衛教宣導，館外設有社團展演舞台與醫療十字呼吸燈標誌。",
  },
  {
    id: "library_counseling",
    name: "圖書資訊鐘樓與生涯輔導中心",
    shortName: "圖書與輔導館",
    subtitle: "圖書館・輔導室・生涯規劃・自主學習",
    color: "#c084fc",
    badgeIcon: "📚",
    position: [28, 0, 8],
    cameraPos: [48, 18, 28],
    lookAt: [28, 5, 8],
    keywords: ["圖書", "資訊媒體", "讀者", "輔導", "生涯", "特教", "資源班", "自主學習", "註冊組", "升學"],
    description: "結合玻璃帷幕閱覽室、報時鐘樓與梅花庭園，提供學長姐科系經驗導航講座、大學申請入學輔導、數位知識庫與自主學習空間。",
  },
  {
    id: "tech_workshop",
    name: "科技實習工場與創客研發大樓",
    shortName: "科技實習大樓",
    subtitle: "實習處・電子科・資訊科・AI 創客工坊",
    color: "#fb7185",
    badgeIcon: "🤖",
    position: [-26, 0, -22],
    cameraPos: [-45, 18, -4],
    lookAt: [-26, 5, -22],
    keywords: ["實習", "就業", "電子", "資訊科", "創客", "技藝", "檢定", "設備組", "實驗研究組", "AI", "科技"],
    description: "楊梅高中兼具普通科與專業群科特色，館內外展示自動運轉的多關節工業機械手臂、屋頂氣象通訊雷達與 AI 空間設計創客成果。",
  },
  {
    id: "sports_honor",
    name: "綜合體育館・運動場與榮譽廣場",
    shortName: "體育館與榮譽榜",
    subtitle: "體育組・PU 田徑場・籃球場・梅高榮譽榜",
    color: "#facc15",
    badgeIcon: "🏆",
    position: [22, 0, -24],
    cameraPos: [44, 20, -4],
    lookAt: [20, 3, -24],
    keywords: ["體育", "運動", "榮譽", "代表隊", "田徑", "籃球"],
    description: "擁有標準紅藍 PU 跑道、戶外籃球場與旋轉金色榮譽獎盃紀念碑，展現梅高學子於全國競賽、升學榜單與體育賽事的亮眼榮耀。",
  },
];

export function getZoneById(zoneId) {
  return CAMPUS_ZONES.find((z) => z.id === zoneId) || CAMPUS_ZONES[1];
}

export function classifyZone(unitName = "", title = "", boardKey = "latest_news", category = "") {
  if (boardKey === "honor_roll") return "sports_honor";
  const text = `${unitName} ${category} ${title}`;
  const priorityOrder = [
    "gate_transport",
    "tech_workshop",
    "library_counseling",
    "sports_honor",
    "student_health",
    "admin_center",
  ];
  for (const zid of priorityOrder) {
    const zone = CAMPUS_ZONES.find((z) => z.id === zid);
    if (zone && zone.keywords.some((kw) => text.includes(kw))) {
      return zone.id;
    }
  }
  return "admin_center";
}

function formatYMD(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function computeStats(items, startDateStr, endDateStr) {
  const unitCounts = {};
  const catCounts = {};
  const zoneBreakdown = {};
  const dateCounts = {};
  let totalClicks = 0;
  let pinnedCount = 0;

  for (const z of CAMPUS_ZONES) {
    zoneBreakdown[z.id] = 0;
  }

  for (const it of items) {
    const u = it.unit || "校務行政";
    const c = it.category || "最新消息";
    const z = it.zoneId || "admin_center";
    unitCounts[u] = (unitCounts[u] || 0) + 1;
    catCounts[c] = (catCounts[c] || 0) + 1;
    zoneBreakdown[z] = (zoneBreakdown[z] || 0) + 1;
    dateCounts[it.date] = (dateCounts[it.date] || 0) + 1;
    totalClicks += Number(it.clicks || 0);
    if (it.isPinned) pinnedCount += 1;
  }

  const dailySeries = [];
  const start = new Date(`${startDateStr}T00:00:00`);
  const end = new Date(`${endDateStr}T00:00:00`);
  if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && start <= end) {
    for (let cur = new Date(start); cur <= end; cur.setDate(cur.getDate() + 1)) {
      const ds = formatYMD(cur);
      dailySeries.push({ date: ds, count: dateCounts[ds] || 0 });
    }
  }

  return {
    totalCount: items.length,
    pinnedCount,
    totalClicks,
    unitBreakdown: Object.entries(unitCounts)
      .sort((a, b) => b[1] - a[1])
      .map(([unit, count]) => ({ unit, count })),
    categoryBreakdown: Object.entries(catCounts)
      .sort((a, b) => b[1] - a[1])
      .map(([category, count]) => ({ category, count })),
    zoneBreakdown,
    dailySeries,
  };
}

/**
 * 載入本地（或 GitHub Actions 自動更新）的最近 30 天最新消息 JSON
 */
export async function loadStaticNewsData() {
  const cacheBust = `?t=${Math.floor(Date.now() / 60000)}`;
  const resp = await fetch(`./data/news_30days.json${cacheBust}`);
  if (!resp.ok) {
    throw new Error(`無法載入本地最新消息資料（HTTP ${resp.status}）`);
  }
  const data = await resp.json();
  // 確保每筆都有 zoneId 與統計完整性
  if (Array.isArray(data.items)) {
    for (const item of data.items) {
      if (!item.zoneId) {
        item.zoneId = classifyZone(item.unit, item.title, item.boardKey);
      }
    }
    data.stats = computeStats(data.items, data.meta?.startDate, data.meta?.endDate);
  }
  return data;
}

/**
 * 嘗試從瀏覽器端即時向楊梅高中官網重抓最近 30 天公告列表
 * 由於楊梅高中官網未開放跨網域 CORS Header，此函式會依序嘗試直連與安全公開 CORS 轉發器；
 * 若在受限網路環境下失敗，將優雅保留現有已擷取之完整 30 天資料並回報狀態。
 */
export async function fetchLiveYmhsNews30Days(days = 30, existingItems = []) {
  const existingMap = new Map(existingItems.map((it) => [String(it.newsId), it]));
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const cutoff = new Date(today);
  cutoff.setDate(today.getDate() - (days - 1));

  const startDate = formatYMD(cutoff);
  const endDate = formatYMD(today);

  async function postViaProxy(formParams) {
    const bodyStr = new URLSearchParams(formParams).toString();
    const attempts = [
      () =>
        fetch(LIST_API, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8" },
          body: bodyStr,
        }),
      () =>
        fetch(`https://corsproxy.io/?${encodeURIComponent(LIST_API)}`, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8" },
          body: bodyStr,
        }),
    ];

    let lastErr = null;
    for (const run of attempts) {
      try {
        const res = await run();
        if (!res.ok) continue;
        const json = await res.json();
        if (Array.isArray(json) && json.length > 0) return json;
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr || new Error("跨網域即時連線受限");
  }

  async function crawlWidget(widget) {
    const collected = [];
    for (let page = 0; page < 8; page++) {
      const arr = await postViaProxy({
        field: "time",
        order: "DESC",
        pageNum: String(page),
        maxRows: "40",
        keyword: "",
        uid: widget.uid,
        tf: "1",
        auth_type: "user",
      });
      if (arr.length <= 1) break;
      const totalPages = Number(arr[0]?.totalPages || 1);
      const rows = arr.slice(1);
      let oldestNonPinned = null;

      for (const row of rows) {
        const newsId = String(row.newsId || "").trim();
        const dateStr = String(row.time || "").trim().replace(/\//g, "-").slice(0, 10);
        if (!newsId || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) continue;
        const isPinned = Number(row.top || 0) === 1;
        if (!isPinned && (!oldestNonPinned || dateStr < oldestNonPinned)) {
          oldestNonPinned = dateStr;
        }
        if (dateStr >= startDate && dateStr <= endDate) {
          const prev = existingMap.get(newsId);
          const unit = String(row.unit_name || "").trim() || "校務行政";
          const category = String(row.attr_name || "").trim() || "最新消息";
          const title = String(row.title || "").trim();
          const contentType = String(row.content_type || "content").trim();
          const rawLink = String(row.content || "").trim();
          const externalUrl = contentType === "url" && rawLink.startsWith("http") ? rawLink : "";

          collected.push({
            newsId,
            boardKey: widget.boardKey,
            boardName: widget.boardName,
            widgetUid: widget.uid,
            date: dateStr,
            publishedAt: prev?.publishedAt || dateStr,
            isPinned,
            category,
            unit,
            issuerName: String(row.name || "").trim() || unit,
            clicks: Number(row.clicks || 0),
            title,
            contentType,
            url: externalUrl || `${PUBLIC_SHOW_URL}?nid=${newsId}`,
            detailPageUrl: `${PUBLIC_SHOW_URL}?nid=${newsId}`,
            externalUrl,
            zoneId: classifyZone(unit, title, widget.boardKey),
            summary:
              prev?.summary ||
              (externalUrl
                ? `外部活動連結公告（${unit}），點擊開啟原始公告查看詳情。`
                : `即時自楊梅高中${widget.boardName}同步之${category}（發佈單位：${unit}），點擊下方按鈕可開啟學校官方公告頁面。`),
            attachments: prev?.attachments || [],
          });
        }
      }
      if (oldestNonPinned && oldestNonPinned < startDate) break;
      if (page + 1 >= totalPages) break;
    }
    return collected;
  }

  const latestList = await crawlWidget(WIDGET_LATEST);
  let honorList = [];
  try {
    honorList = await crawlWidget(WIDGET_HONOR);
  } catch {
    // 榮譽榜若失敗不影響主消息公佈欄
  }

  const merged = new Map();
  for (const it of [...latestList, ...honorList]) {
    if (!merged.has(it.newsId)) merged.set(it.newsId, it);
  }
  const items = [...merged.values()].sort(
    (a, b) => b.publishedAt.localeCompare(a.publishedAt) || Number(b.newsId) - Number(a.newsId)
  );

  return {
    school: {
      name: "桃園市立楊梅高級中等學校",
      shortName: "楊梅高中",
      motto: "梅岡精神・公誠勤樸",
      website: `${YMHS_BASE}/home`,
      address: "桃園市楊梅區高獅路 5 號",
      phone: "(03)478-9618",
      coordinates: { lat: 24.9158, lng: 121.1557 },
    },
    meta: {
      generatedAt: new Date().toISOString(),
      windowDays: days,
      startDate,
      endDate,
      liveSynced: true,
    },
    stats: computeStats(items, startDate, endDate),
    items,
  };
}
