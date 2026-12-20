#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
桃園市立楊梅高級中等學校（https://www.ymhs.tyc.edu.tw/）
最近 30 天最新消息自動擷取程式

功能特色：
1. 直接對接楊梅高中 iSchool「消息公佈欄（最新消息）」與「榮譽榜」JSON 介面。
2. 正確處理「置頂公告（top=1）」與一般公告排序邏輯，完整收集最近 N 天（預設 30 天）內的所有公告。
3. 逐篇讀取單篇公告詳細內文（HTML 解碼與純文字摘要提取）及附件完整下載網址。
4. 自動依據發佈單位與關鍵字對應至 3D 校園場景中的建築館舍區域，輸出結構化 JSON 與 CSV。
"""

from __future__ import annotations

import argparse
import csv
import html
import json
import re
import ssl
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

BASE_URL = "https://www.ymhs.tyc.edu.tw"
LIST_API_URL = f"{BASE_URL}/ischool/widget/site_news/news_query_json.php"
CONTENT_API_URL = f"{BASE_URL}/ischool/widget/site_news/news_query_json_content.php"
PUBLIC_VIEW_URL = f"{BASE_URL}/ischool/public/news_view/show.php"
ATTACH_BASE_URL = f"{BASE_URL}/ischool/news/attached"

# 楊梅高中首頁最新消息區塊與榮譽榜區塊之 Widget UID
WIDGETS = {
    "latest_news": {
        "uid": "WID_221_2_cb433ea5c913a429e1cb34bda18d5c1a783fd5b6",
        "board_name": "消息公佈欄",
    },
    "honor_roll": {
        "uid": "WID_221_2_49784cb6e6ebb319808a2b373903ebf671f235c4",
        "board_name": "榮譽榜",
    },
}

TW_TZ = timezone(timedelta(hours=8))

# 發佈單位對應 3D 校園場景館舍區域
ZONE_MAPPING_RULES: list[tuple[str, list[str]]] = [
    ("gate_transport", ["學生專車", "交通", "教官", "校安", "警衛", "專車"]),
    ("tech_workshop", ["實習", "就業", "電子", "資訊科", "創客", "技藝", "檢定", "設備組", "實驗研究組", "AI", "科技"]),
    ("library_counseling", ["圖書", "資訊媒體", "讀者", "輔導", "生涯", "特教", "資源班", "自主學習", "註冊組", "升學"]),
    ("sports_honor", ["體育", "運動", "榮譽", "代表隊", "田徑", "籃球"]),
    ("student_health", ["學務", "活動", "訓育", "生輔", "衛生", "健康", "社團", "反霸凌", "午餐", "環保"]),
    ("admin_center", ["校長", "教務", "試務", "教學", "總務", "出納", "庶務", "文書", "人事", "會計", "主計"]),
]


def classify_campus_zone(unit_name: str, title: str, board_key: str) -> str:
    """根據發佈單位、標題與看板類型分配至 3D 校園對應建築"""
    if board_key == "honor_roll":
        return "sports_honor"
    combined = f"{unit_name} {title}"
    for zone_id, keywords in ZONE_MAPPING_RULES:
        for kw in keywords:
            if kw in combined:
                return zone_id
    return "admin_center"


def strip_html_to_text(raw_html: str) -> str:
    """將 HTML 標籤清除並壓縮空白，產生乾淨的繁體中文純文字摘要"""
    if not raw_html:
        return ""
    cleaned = re.sub(r"<(script|style)[^>]*>.*?</\1>", " ", raw_html, flags=re.I | re.S)
    cleaned = re.sub(r"<br\s*/?>", "\n", cleaned, flags=re.I)
    cleaned = re.sub(r"</(p|div|tr|li|h[1-6])>", "\n", cleaned, flags=re.I)
    cleaned = re.sub(r"<[^>]+>", " ", cleaned)
    cleaned = html.unescape(cleaned)
    lines = [re.sub(r"[ \t\u3000]+", " ", ln).strip() for ln in cleaned.splitlines()]
    lines = [ln for ln in lines if ln]
    return "\n".join(lines)


def create_ssl_context() -> ssl.SSLContext:
    ctx = ssl.create_default_context()
    return ctx


def http_request(url: str, data: dict[str, str] | None = None, timeout: int = 20) -> str:
    """發送 HTTP GET / POST 請求並回傳 UTF-8 字串"""
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) YMHS-3DCampus-Fetcher/1.0",
        "Accept": "application/json, text/javascript, */*; q=0.01",
        "Referer": f"{BASE_URL}/home",
    }
    encoded_data = None
    if data is not None:
        encoded_data = urllib.parse.urlencode(data).encode("utf-8")
        headers["Content-Type"] = "application/x-www-form-urlencoded; charset=UTF-8"

    req = urllib.request.Request(url, data=encoded_data, headers=headers)
    with urllib.request.urlopen(req, timeout=timeout, context=create_ssl_context()) as resp:
        return resp.read().decode("utf-8", errors="replace")


def parse_date(date_str: str) -> datetime | None:
    """解析 YYYY/MM/DD 或 YYYY-MM-DD HH:MM:SS 日期格式"""
    if not date_str:
        return None
    s = date_str.strip()
    for fmt in ("%Y/%m/%d", "%Y-%m-%d %H:%M:%S", "%Y-%m-%d"):
        try:
            dt = datetime.strptime(s, fmt)
            return dt.replace(tzinfo=TW_TZ)
        except ValueError:
            continue
    m = re.match(r"(\d{4})[/-](\d{1,2})[/-](\d{1,2})", s)
    if m:
        return datetime(int(m.group(1)), int(m.group(2)), int(m.group(3)), tzinfo=TW_TZ)
    return None


def fetch_board_recent_list(
    uid: str,
    board_key: str,
    board_name: str,
    cutoff_date: datetime,
    now_date: datetime,
    max_pages: int = 15,
    page_size: int = 40,
) -> list[dict[str, Any]]:
    """分頁擷取指定看板在 cutoff_date 之後的所有最新消息"""
    collected: dict[str, dict[str, Any]] = {}

    for page in range(max_pages):
        payload = {
            "field": "time",
            "order": "DESC",
            "pageNum": str(page),
            "maxRows": str(page_size),
            "keyword": "",
            "uid": uid,
            "tf": "1",
            "auth_type": "user",
        }
        raw = http_request(LIST_API_URL, data=payload)
        arr = json.loads(raw)
        if not isinstance(arr, list) or len(arr) <= 1:
            break

        meta = arr[0]
        total_pages = int(meta.get("totalPages", 1) or 1)
        rows = arr[1:]
        if not rows:
            break

        oldest_non_pinned_dt: datetime | None = None

        for row in rows:
            news_id = str(row.get("newsId", "")).strip()
            if not news_id:
                continue
            dt = parse_date(str(row.get("time", "")))
            if dt is None:
                continue

            is_top = int(row.get("top", 0) or 0) == 1
            if not is_top:
                if oldest_non_pinned_dt is None or dt < oldest_non_pinned_dt:
                    oldest_non_pinned_dt = dt

            # 篩選最近 N 天（包含當日，以日期零時起算）
            if cutoff_date <= dt <= (now_date + timedelta(days=1)):
                unit_name = str(row.get("unit_name", "")).strip() or "校務行政"
                attr_name = str(row.get("attr_name", "")).strip() or "最新消息"
                title = html.unescape(str(row.get("title", "")).strip())
                content_type = str(row.get("content_type", "content")).strip()
                raw_link = str(row.get("content", "")).strip()

                external_url = raw_link if (content_type == "url" and raw_link.startswith("http")) else ""
                official_url = external_url or f"{PUBLIC_VIEW_URL}?nid={news_id}"

                collected[news_id] = {
                    "newsId": news_id,
                    "boardKey": board_key,
                    "boardName": board_name,
                    "widgetUid": uid,
                    "date": dt.strftime("%Y-%m-%d"),
                    "publishedAt": dt.strftime("%Y-%m-%d"),
                    "isPinned": is_top,
                    "category": attr_name,
                    "unit": unit_name,
                    "issuerName": str(row.get("name", "")).strip() or unit_name,
                    "clicks": int(str(row.get("clicks", "0")).strip() or 0),
                    "title": title,
                    "contentType": content_type,
                    "url": official_url,
                    "detailPageUrl": f"{PUBLIC_VIEW_URL}?nid={news_id}",
                    "externalUrl": external_url,
                    "zoneId": classify_campus_zone(unit_name, title, board_key),
                    "summary": "",
                    "attachments": [],
                }

        # 當非置頂項目的最舊日期已經早於截止日期，後續分頁不會再有更新的一般公告
        if oldest_non_pinned_dt is not None and oldest_non_pinned_dt < cutoff_date:
            break
        if page + 1 >= total_pages:
            break
        time.sleep(0.15)

    return list(collected.values())


def fetch_single_detail(item: dict[str, Any]) -> dict[str, Any]:
    """擷取單篇公告詳細時間、內文摘要與附件清單"""
    if item.get("contentType") == "url" and item.get("externalUrl"):
        item["summary"] = f"本則為外部連結公告，發佈單位：{item['unit']}。點擊「開啟原始公告」可前往目標網站檢視完整活動或報名資訊（{item['externalUrl']}）。"
        return item

    params = urllib.parse.urlencode({
        "nid": item["newsId"],
        "dir": "0",
        "uid": item["widgetUid"],
    })
    url = f"{CONTENT_API_URL}?{params}"
    try:
        raw = http_request(url, data=None, timeout=15)
        arr = json.loads(raw)
        if not isinstance(arr, list) or not arr:
            return item
        detail = arr[0]
        if int(detail.get("rcode", 0) or 0) != 200:
            item["summary"] = "此公告需校內權限或登入後始可檢視完整內文，請點擊原始公告連結前往楊梅高中官網查詢。"
            return item

        exact_time = str(detail.get("time", "")).strip()
        if exact_time:
            item["publishedAt"] = exact_time

        encoded_content = str(detail.get("content", "") or "")
        try:
            decoded_html = urllib.parse.unquote(encoded_content)
        except Exception:
            decoded_html = encoded_content

        plain_text = strip_html_to_text(decoded_html)
        if plain_text:
            item["summary"] = plain_text[:420] + ("…" if len(plain_text) > 420 else "")
        else:
            item["summary"] = f"由 {item['unit']} 發佈之校園{item['category']}，請參閱附件或點擊原始連結查看完整圖文。"

        # 解析附件清單
        attached_raw = detail.get("attachedfile", "")
        attachments: list[dict[str, str]] = []
        if attached_raw:
            try:
                parsed_files = json.loads(attached_raw) if isinstance(attached_raw, str) else attached_raw
                if isinstance(parsed_files, list):
                    for entry in parsed_files:
                        fname = ""
                        if isinstance(entry, str):
                            fname = entry.strip()
                        elif isinstance(entry, list) and entry:
                            fname = str(entry[-1]).strip()
                        elif isinstance(entry, dict):
                            fname = str(entry.get("name") or entry.get("file") or "").strip()
                        if fname:
                            safe_name = urllib.parse.quote(fname).replace("%20", "+")
                            attachments.append({
                                "name": fname,
                                "url": f"{ATTACH_BASE_URL}/{item['newsId']}/{safe_name}",
                            })
            except Exception:
                pass
        item["attachments"] = attachments
    except Exception as exc:
        item["summary"] = f"由 {item['unit']} 發佈之公告（詳細內文連線略過：{exc}）。"
    return item


def build_statistics(items: list[dict[str, Any]], start_dt: datetime, end_dt: datetime) -> dict[str, Any]:
    """彙整最近 30 天統計指標供 3D 儀表板使用"""
    unit_counter = Counter(it["unit"] for it in items)
    cat_counter = Counter(it["category"] for it in items)
    zone_counter = Counter(it["zoneId"] for it in items)
    date_counter = Counter(it["date"] for it in items)

    # 產生連續每日序列
    daily_series = []
    cur = start_dt
    while cur <= end_dt:
        d_str = cur.strftime("%Y-%m-%d")
        daily_series.append({"date": d_str, "count": date_counter.get(d_str, 0)})
        cur += timedelta(days=1)

    total_clicks = sum(int(it.get("clicks", 0)) for it in items)
    pinned_count = sum(1 for it in items if it.get("isPinned"))

    return {
        "totalCount": len(items),
        "pinnedCount": pinned_count,
        "totalClicks": total_clicks,
        "unitBreakdown": [{"unit": k, "count": v} for k, v in unit_counter.most_common()],
        "categoryBreakdown": [{"category": k, "count": v} for k, v in cat_counter.most_common()],
        "zoneBreakdown": dict(zone_counter),
        "dailySeries": daily_series,
    }


def save_csv(items: list[dict[str, Any]], csv_path: Path) -> None:
    """額外輸出 UTF-8 BOM CSV 檔案，方便以 Excel 開啟檢視"""
    csv_path.parent.mkdir(parents=True, exist_ok=True)
    fields = ["newsId", "date", "publishedAt", "boardName", "category", "unit", "isPinned", "clicks", "zoneId", "title", "url", "summary"]
    with csv_path.open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=fields)
        writer.writeheader()
        for it in items:
            row = {k: it.get(k, "") for k in fields}
            row["summary"] = str(row["summary"]).replace("\n", " ")
            writer.writerow(row)


def main() -> int:
    parser = argparse.ArgumentParser(description="擷取桃園市立楊梅高中最近 N 天最新消息")
    parser.add_argument("--days", type=int, default=30, help="擷取最近天數（預設：30）")
    parser.add_argument("--include-honor", action="store_true", default=True, help="同時納入榮譽榜近 N 天公告")
    parser.add_argument("--output", type=str, default="data/news_30days.json", help="輸出 JSON 路徑")
    parser.add_argument("--csv", type=str, default="data/news_30days.csv", help="輸出 CSV 路徑")
    parser.add_argument("--workers", type=int, default=6, help="擷取單篇內文之執行緒數")
    args = parser.parse_args()

    now_tw = datetime.now(TW_TZ)
    today_start = datetime(now_tw.year, now_tw.month, now_tw.day, tzinfo=TW_TZ)
    cutoff_dt = today_start - timedelta(days=max(1, args.days - 1))

    print(f"[梅高最新消息擷取器] 目標網址：{BASE_URL}")
    print(f"[梅高最新消息擷取器] 擷取區間：{cutoff_dt.strftime('%Y-%m-%d')} 至 {today_start.strftime('%Y-%m-%d')}（最近 {args.days} 天）")

    all_items_map: dict[str, dict[str, Any]] = {}

    # 1. 擷取消息公佈欄（主最新消息區塊）
    news_cfg = WIDGETS["latest_news"]
    latest_items = fetch_board_recent_list(
        uid=news_cfg["uid"],
        board_key="latest_news",
        board_name=news_cfg["board_name"],
        cutoff_date=cutoff_dt,
        now_date=today_start,
    )
    print(f"  -> 消息公佈欄符合最近 {args.days} 天共 {len(latest_items)} 則")
    for it in latest_items:
        all_items_map[it["newsId"]] = it

    # 2. 擷取榮譽榜近 30 天消息（若未重複則一併收入並標記榮譽榜）
    if args.include_honor:
        honor_cfg = WIDGETS["honor_roll"]
        honor_items = fetch_board_recent_list(
            uid=honor_cfg["uid"],
            board_key="honor_roll",
            board_name=honor_cfg["board_name"],
            cutoff_date=cutoff_dt,
            now_date=today_start,
        )
        added_honor = 0
        for it in honor_items:
            if it["newsId"] not in all_items_map:
                all_items_map[it["newsId"]] = it
                added_honor += 1
        print(f"  -> 榮譽榜額外新增最近 {args.days} 天共 {added_honor} 則")

    items = list(all_items_map.values())

    # 3. 平行擷取每則最新消息的詳細內文摘要與附件
    print(f"[梅高最新消息擷取器] 正在讀取 {len(items)} 則公告之詳細內文與附件...")
    with ThreadPoolExecutor(max_workers=max(1, args.workers)) as pool:
        futures = [pool.submit(fetch_single_detail, it) for it in items]
        completed = 0
        for fut in as_completed(futures):
            fut.result()
            completed += 1
            if completed % 15 == 0 or completed == len(items):
                print(f"  -> 已完成 {completed}/{len(items)} 則內文解析")

    # 依發佈時間新到舊排序（同日則依 newsId 降冪）
    items.sort(key=lambda x: (x.get("publishedAt", x["date"]), int(x["newsId"])), reverse=True)

    stats = build_statistics(items, cutoff_dt, today_start)

    output_payload = {
        "school": {
            "name": "桃園市立楊梅高級中等學校",
            "shortName": "楊梅高中",
            "motto": "梅岡精神・公誠勤樸",
            "website": f"{BASE_URL}/home",
            "address": "桃園市楊梅區高獅路 5 號",
            "phone": "(03)478-9618",
            "coordinates": {"lat": 24.9158, "lng": 121.1557},
        },
        "meta": {
            "generatedAt": now_tw.isoformat(timespec="seconds"),
            "windowDays": args.days,
            "startDate": cutoff_dt.strftime("%Y-%m-%d"),
            "endDate": today_start.strftime("%Y-%m-%d"),
            "sourceWidgets": WIDGETS,
        },
        "stats": stats,
        "items": items,
    }

    root_dir = Path(__file__).resolve().parent.parent
    out_json = root_dir / args.output if not Path(args.output).is_absolute() else Path(args.output)
    out_json.parent.mkdir(parents=True, exist_ok=True)
    out_json.write_text(json.dumps(output_payload, ensure_ascii=False, indent=2), encoding="utf-8")

    out_csv = root_dir / args.csv if not Path(args.csv).is_absolute() else Path(args.csv)
    save_csv(items, out_csv)

    print(f"[梅高最新消息擷取器] 完成！已輸出：")
    print(f"  JSON: {out_json}（共 {len(items)} 則公告）")
    print(f"  CSV : {out_csv}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
