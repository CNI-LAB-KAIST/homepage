#!/usr/bin/env python3
"""
News 페이지 갱신 스크립트
-------------------------
data/CNI_News.xlsx 의 '시트1'을 읽어 news.html 의 카드 목록과
index.html(홈) 아래쪽 News 목록을 다시 만듭니다.

엑셀 열 구성 (4행이 머리글, 5행부터 데이터):
    A Date | B Title | C Event | D People | E Type | F Photo 1 | G Photo 2

  · Date  : 2026.11.30 형식. 화면에는 최신순으로 자동 정렬됩니다.
  · Title : 카드 제목.  "이름: 수상명" 형식을 권장합니다.
  · Event : 학회나 행사 이름. 제목 아래 작은 줄에 들어갑니다.
  · People: 참여자 전원. Title 에 이미 다 들어 있으면 비워도 됩니다.
  · Type  : Award / Conference / Lab 중 하나.
  · Photo : assets/img/news/ 안의 파일 이름. 두 장까지 들어갑니다.
            비워 두면 날짜로 시작하는 파일(2026-11-30_*.jpg)을 자동으로 찾고,
            그것도 없으면 CNI 로고 기본 이미지(_default.jpg)가 들어갑니다.

사진 파일 이름 규칙 (권장):
    2026-11-30_khbm-best-poster.jpg      첫 번째 사진
    2026-11-30_khbm-best-poster-2.jpg    두 번째 사진

사용법 (homepage 폴더에서):
    python tools/update_news.py

실행 후 GitHub Desktop에서 Commit & Push 해야 사이트에 반영됩니다.
필요한 것: Python 3 + openpyxl  (설치: pip install openpyxl)
"""
import html
import re
import sys
from pathlib import Path

try:
    import openpyxl
except ImportError:
    sys.exit("openpyxl이 필요합니다.  pip install openpyxl  을 먼저 실행하세요.")

ROOT = Path(__file__).resolve().parent.parent
XLSX = ROOT / "data" / "CNI_News.xlsx"
NEWS = ROOT / "news.html"
HOME = ROOT / "index.html"
IMGDIR = ROOT / "assets" / "img" / "news"
SHEET = "시트1"
HOME_COUNT = 4          # 홈 화면에 보여줄 최신 소식 개수
DEFAULT_IMG = "_default.jpg"

ARROW = ('<svg aria-hidden="true" viewBox="0 0 18 18">'
         '<path d="M3 9h12M10.5 4.5 15 9l-4.5 4.5"/></svg>')


def esc(s):
    return html.escape(s, quote=False)


def read_rows():
    if not XLSX.exists():
        sys.exit(f"엑셀 파일을 찾을 수 없습니다: {XLSX}")
    wb = openpyxl.load_workbook(XLSX, data_only=True)
    if SHEET not in wb.sheetnames:
        sys.exit(f"'{SHEET}' 시트가 없습니다. 현재 시트: {wb.sheetnames}")
    ws = wb[SHEET]
    rows = []
    for raw in ws.iter_rows(min_row=5, max_col=7, values_only=True):
        vals = []
        for v in raw:
            if v is None:
                vals.append("")
            elif hasattr(v, "strftime"):          # 날짜 칸을 날짜 서식으로 입력한 경우
                vals.append(v.strftime("%Y.%m.%d"))
            else:
                vals.append(str(v).strip())
        date, title, ev, people, typ, p1, p2 = vals
        if not date or not title:
            continue
        if not re.match(r"^\d{4}\.\d{2}\.\d{2}$", date):
            sys.exit(f"Date 형식이 잘못되었습니다: '{date}' (2026.11.30 형식이어야 합니다)")
        rows.append(dict(date=date, title=title, ev=ev, people=people,
                         typ=(typ or "Award"), photos=[p for p in (p1, p2) if p]))
    if not rows:
        sys.exit("엑셀에 소식이 하나도 없습니다.")
    rows.sort(key=lambda r: r["date"], reverse=True)
    return rows


def find_photos(row):
    """Photo 칸이 비어 있으면 날짜로 시작하는 파일을 찾아 준다."""
    if row["photos"]:
        return row["photos"]
    prefix = row["date"].replace(".", "-")
    found = sorted(p.name for p in IMGDIR.glob(prefix + "*")
                   if p.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"})
    return found[:2]


def card(row, missing):
    photos = find_photos(row)
    for p in photos:
        if not (IMGDIR / p).exists():
            missing.append(p)
    if not photos:
        photos = [DEFAULT_IMG]
    cls = "news-thumb news-thumb--" + ("award" if row["typ"].lower().startswith("award") else "photo")
    if len(photos) > 1:
        cls += " news-thumb--2up"
    cls += " has-img"
    alt = esc(re.sub(r"\s+", " ", row["title"]))
    imgs = "".join('<img src="assets/img/news/%s" alt="%s" loading="lazy">'
                   % (html.escape(p, quote=True), alt) for p in photos)

    body = ['<div class="news-meta"><span class="date">%s</span></div>' % esc(row["date"]),
            "<h3>%s</h3>" % esc(row["title"])]
    if row["ev"]:
        body.append('<p class="ev">%s</p>' % esc(row["ev"]))
    # 제목에 이미 이름이 다 들어 있으면 People 줄은 생략
    if row["people"] and row["people"] not in row["title"]:
        body.append('<p class="who">%s</p>' % esc(row["people"]))

    return ('<article class="news-card" data-news-year="%s">'
            '<div class="%s">%s</div>'
            '<div class="bd">%s</div></article>'
            % (row["date"][:4], cls, imgs, "".join(body)))


def home_row(row):
    who = row["people"] or row["title"].split(":")[0]
    return ('<a class="news-row" href="news.html">\n'
            '<span class="date">%s</span>\n'
            '<span class="t">%s</span><span class="who">%s</span>%s\n</a>'
            % (esc(row["date"]), esc(row["title"]), esc(who), ARROW))


def replace_block(text, start_marker, end_marker, new_inner, what):
    try:
        i = text.index(start_marker)
        j = text.index(end_marker, i)
    except ValueError:
        sys.exit(f"{what} 영역을 찾지 못했습니다. 수동으로 확인하세요.")
    return text[:i] + start_marker + new_inner + text[j:]


def main():
    rows = read_rows()
    missing = []

    cards = "".join(card(r, missing) for r in rows)
    t = NEWS.read_text(encoding="utf-8")
    t = replace_block(t, '<div class="news-grid">', "</div>\n</div>\n</section>",
                      cards, "news.html의 카드 목록")
    if t.count("<div") != t.count("</div>"):
        sys.exit("news.html 태그 짝이 맞지 않아 저장하지 않았습니다.")
    NEWS.write_text(t, encoding="utf-8")

    h = HOME.read_text(encoding="utf-8")
    rowsel = "".join(home_row(r) for r in rows[:HOME_COUNT])
    h = replace_block(h, '<div class="news-rows">', "</div>\n</div>\n</section>",
                      rowsel, "index.html의 News 목록")
    if h.count("<div") != h.count("</div>"):
        sys.exit("index.html 태그 짝이 맞지 않아 저장하지 않았습니다.")
    HOME.write_text(h, encoding="utf-8")

    years = sorted({r["date"][:4] for r in rows}, reverse=True)
    print(f"완료: 소식 {len(rows)}건을 News 페이지에 넣었습니다.")
    print(f"      홈 화면에는 최신 {min(HOME_COUNT, len(rows))}건이 올라갑니다.")
    print(f"      연도 버튼: {', '.join(years)}")
    if missing:
        print("\n주의: 아래 사진 파일을 assets/img/news/ 에서 찾지 못했습니다.")
        for p in sorted(set(missing)):
            print("   -", p)
        print("      파일 이름을 확인하거나 해당 폴더에 넣어 주세요.")
    print("\nGitHub Desktop에서 Commit & Push 하면 반영됩니다.")


if __name__ == "__main__":
    main()
