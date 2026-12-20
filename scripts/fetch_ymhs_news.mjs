#!/usr/bin/env node
/**
 * 桃園市立楊梅高級中等學校（https://www.ymhs.tyc.edu.tw/）
 * 最近 30 天最新消息擷取程式（Node.js 18+ 原生 fetch 版本，零外部套件依賴）
 *
 * 執行方式：
 *   node scripts/fetch_ymhs_news.mjs --days=30
 */

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");

const BASE_URL = "https://www.ymhs.tyc.edu.tw";
const LIST_API_URL = `${BASE_URL}/ischool/widget/site_news/news_query_json.php`;
const CONTENT_API_URL = `${BASE_URL}/ischool/widget/site_news/news_query_json_content.php`;
const PUBLIC_VIEW_URL = `${BASE_URL}/ischool/public/news_view/show.php`;
const ATTACH_BASE_URL = `${BASE_URL}/ischool/news/attached`;

const WIDGETS = {
  latest_news: {
    uid: "WID_221_2_cb433ea5c913a429e1cb34bda18d5c1a783fd5b6",
    board_name: "消息公佈欄",
  },
  honor_roll: {
    uid: "WID_221_2_49784cb6e6ebb319808a2b373903ebf671f235c4",
    board_name: "榮譽榜",
  },
};

const ZONE_MAPPING_RULES = [
  ["gate_transport", ["學生專車", "交通", "教官", "校安", "警衛", "專車"]],
  ["tech_workshop", ["實習", "就業", "電子", "資訊科", "創客", "技藝", "檢定", "設備組", "實驗研究組", "AI", "科技"]],
  ["library_counseling", ["圖書", "資訊媒體", "讀者", "輔導", "生涯", "特教", "資源班", "自主學習", "註冊組", "升學"]],
  ["sports_honor", ["體育", "運動", "榮譽", "代表隊", "田徑", "籃球"]],
  ["student_health", ["學務", "活動", "訓育", "生輔", "衛生", "健康", "社團", "反霸凌", "午餐", "環保"]],
  ["admin_center", ["校長", "教務", "試務", "教學", "總務", "出納", "庶務", "文書", "人事", "會計", "主計"]],
];

function classifyCampusZone(unitName, title, boardKey) {
  if (boardKey === "honor_roll") return "sports_honor";
  const combined = `${unitName} ${title}`;
  for (const [zoneId, keywords] of ZONE_MAPPING_RULES) {
    if (keywords.some((kw) => combined.includes(kw))) return zoneId;
  }
  return "admin_center";
}

function stripHtml(rawHtml = "") {
  return rawHtml
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|tr|li|h[1-6])>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .split(/\r?\n/)
    .map((line) => line.replace(/[ \t\u3000]+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

function formatDateYMD(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

async function fetchBoardList(uid, boardKey, boardName, cutoffStr, endStr) {
  const collected = new Map();
  for (let page = 0; page < 15; page++) {
    const body = new URLSearchParams({
      field: "time",
      order: "DESC",
      pageNum: String(page),
      maxRows: "40",
      keyword: "",
      uid,
      tf: "1",
      auth_type: "user",
    });
    const res = await fetch(LIST_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
        "User-Agent": "YMHS-3DCampus-NodeFetcher/1.0",
      },
      body,
    });
    const arr = await res.json();
    if (!Array.isArray(arr) || arr.length <= 1) break;

    const totalPages = Number(arr[0]?.totalPages || 1);
    const rows = arr.slice(1);
    let oldestNonPinned = null;

    for (const row of rows) {
      const newsId = String(row.newsId || "").trim();
      const dateNormalized = String(row.time || "").trim().replace(/\//g, "-").slice(0, 10);
      if (!newsId || !/^\d{4}-\d{2}-\d{2}$/.test(dateNormalized)) continue;

      const isPinned = Number(row.top || 0) === 1;
      if (!isPinned && (!oldestNonPinned || dateNormalized < oldestNonPinned)) {
        oldestNonPinned = dateNormalized;
      }

      if (dateNormalized >= cutoffStr && dateNormalized <= endStr) {
        const unit = String(row.unit_name || "").trim() || "校務行政";
        const category = String(row.attr_name || "").trim() || "最新消息";
        const title = String(row.title || "").trim();
        const contentType = String(row.content_type || "content").trim();
        const rawContent = String(row.content || "").trim();
        const externalUrl = contentType === "url" && rawContent.startsWith("http") ? rawContent : "";

        collected.set(newsId, {
          newsId,
          boardKey,
          boardName,
          widgetUid: uid,
          date: dateNormalized,
          publishedAt: dateNormalized,
          isPinned,
          category,
          unit,
          issuerName: String(row.name || "").trim() || unit,
          clicks: Number(row.clicks || 0),
          title,
          contentType,
          url: externalUrl || `${PUBLIC_VIEW_URL}?nid=${newsId}`,
          detailPageUrl: `${PUBLIC_VIEW_URL}?nid=${newsId}`,
          externalUrl,
          zoneId: classifyCampusZone(unit, title, boardKey),
          summary: "",
          attachments: [],
        });
      }
    }

    if (oldestNonPinned && oldestNonPinned < cutoffStr) break;
    if (page + 1 >= totalPages) break;
  }
  return [...collected.values()];
}

async function enrichDetail(item) {
  if (item.contentType === "url" && item.externalUrl) {
    item.summary = `本則為外部連結公告，發佈單位：${item.unit}。點擊「開啟原始公告」可前往目標網站檢視完整活動或報名資訊（${item.externalUrl}）。`;
    return item;
  }
  try {
    const qs = new URLSearchParams({ nid: item.newsId, dir: "0", uid: item.widgetUid });
    const res = await fetch(`${CONTENT_API_URL}?${qs}`);
    const arr = await res.json();
    const detail = Array.isArray(arr) ? arr[0] : null;
    if (!detail || Number(detail.rcode) !== 200) {
      item.summary = "此公告需校內權限或登入後始可檢視完整內文，請點擊原始公告連結前往楊梅高中官網查詢。";
      return item;
    }
    if (detail.time) item.publishedAt = String(detail.time).trim();
    let decoded = String(detail.content || "");
    try {
      decoded = decodeURIComponent(decoded);
    } catch {}
    const text = stripHtml(decoded);
    item.summary = text ? (text.length > 420 ? `${text.slice(0, 420)}…` : text) : `由 ${item.unit} 發佈之校園${item.category}。`;

    if (detail.attachedfile) {
      const parsed = typeof detail.attachedfile === "string" ? JSON.parse(detail.attachedfile) : detail.attachedfile;
      if (Array.isArray(parsed)) {
        item.attachments = parsed
          .map((entry) => (typeof entry === "string" ? entry : Array.isArray(entry) ? entry.at(-1) : entry?.name || ""))
          .filter(Boolean)
          .map((fname) => ({
            name: fname,
            url: `${ATTACH_BASE_URL}/${item.newsId}/${encodeURIComponent(fname).replace(/%20/g, "+")}`,
          }));
      }
    }
  } catch {
    item.summary = `由 ${item.unit} 發佈之校園公告。`;
  }
  return item;
}

async function main() {
  const daysArg = process.argv.find((a) => a.startsWith("--days="));
  const days = daysArg ? Math.max(1, Number(daysArg.split("=")[1]) || 30) : 30;

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const cutoff = new Date(today);
  cutoff.setDate(today.getDate() - (days - 1));

  const cutoffStr = formatDateYMD(cutoff);
  const endStr = formatDateYMD(today);

  console.log(`[梅高最新消息 Node 擷取器] 擷取區間：${cutoffStr} ~ ${endStr}（最近 ${days} 天）`);

  const latest = await fetchBoardList(WIDGETS.latest_news.uid, "latest_news", WIDGETS.latest_news.board_name, cutoffStr, endStr);
  const honor = await fetchBoardList(WIDGETS.honor_roll.uid, "honor_roll", WIDGETS.honor_roll.board_name, cutoffStr, endStr);

  const merged = new Map();
  for (const it of [...latest, ...honor]) {
    if (!merged.has(it.newsId)) merged.set(it.newsId, it);
  }
  const items = [...merged.values()];

  for (let i = 0; i < items.length; i += 6) {
    await Promise.all(items.slice(i, i + 6).map((it) => enrichDetail(it)));
  }

  items.sort((a, b) => (b.publishedAt.localeCompare(a.publishedAt) || Number(b.newsId) - Number(a.newsId)));

  const outPath = path.join(ROOT_DIR, "data", "news_30days.json");
  await fs.mkdir(path.dirname(outPath), { recursive: true });

  const unitCounts = {};
  const catCounts = {};
  const zoneBreakdown = {};
  const dateCounts = {};
  let totalClicks = 0;
  let pinnedCount = 0;

  for (const it of items) {
    unitCounts[it.unit] = (unitCounts[it.unit] || 0) + 1;
    catCounts[it.category] = (catCounts[it.category] || 0) + 1;
    zoneBreakdown[it.zoneId] = (zoneBreakdown[it.zoneId] || 0) + 1;
    dateCounts[it.date] = (dateCounts[it.date] || 0) + 1;
    totalClicks += it.clicks;
    if (it.isPinned) pinnedCount++;
  }

  const dailySeries = [];
  for (let d = new Date(cutoff); d <= today; d.setDate(d.getDate() + 1)) {
    const ds = formatDateYMD(d);
    dailySeries.push({ date: ds, count: dateCounts[ds] || 0 });
  }

  const payload = {
    school: {
      name: "桃園市立楊梅高級中等學校",
      shortName: "楊梅高中",
      motto: "梅岡精神・公誠勤樸",
      website: `${BASE_URL}/home`,
      address: "桃園市楊梅區高獅路 5 號",
      phone: "(03)478-9618",
      coordinates: { lat: 24.9158, lng: 121.1557 },
    },
    meta: {
      generatedAt: new Date().toISOString(),
      windowDays: days,
      startDate: cutoffStr,
      endDate: endStr,
      sourceWidgets: WIDGETS,
    },
    stats: {
      totalCount: items.length,
      pinnedCount,
      totalClicks,
      unitBreakdown: Object.entries(unitCounts).sort((a, b) => b[1] - a[1]).map(([unit, count]) => ({ unit, count })),
      categoryBreakdown: Object.entries(catCounts).sort((a, b) => b[1] - a[1]).map(([category, count]) => ({ category, count })),
      zoneBreakdown,
      dailySeries,
    },
    items,
  };

  await fs.writeFile(outPath, JSON.stringify(payload, null, 2), "utf-8");
  console.log(`[梅高最新消息 Node 擷取器] 已寫入 ${outPath}（共 ${items.length} 則公告）`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
