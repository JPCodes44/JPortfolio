# /// script
# requires-python = ">=3.12"
# dependencies = ["yt-dlp", "ddgs"]
# ///
"""Gather reference media for refs/ from open sources.

Reads refs/queries.toml, then for each topic writes:
  refs/<topic>.md               links grouped by media type
  refs/data/<topic>.json        raw results
  refs/images/<topic>/          freely licensed Wikimedia Commons images + ATTRIBUTION.md
  refs/images/<topic>/web/      image-search results (any licence): local only, gitignored, never committed

Commons images are committed. Web image-search results (album art, artworks) are saved locally for the
moodboard but gitignored, so copyrighted images never land in the public repo; the .md links their source.

Usage: uv run scripts/gather_refs.py [topic ...]
"""

import html
import json
import re
import sys
import time
import tomllib
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REFS = ROOT / "refs"
UA = {"User-Agent": "JPortfolio-refs/0.1 (personal moodboard script; python-urllib)"}
FAILED: list[str] = []  # image downloads a host refused: summarised at the end, not printed one by one
FREE_LICENSE = re.compile(r"^(cc0|cc[- ]by|public domain|pd)", re.I)
IMAGE_EXT = (".jpg", ".jpeg", ".png", ".webp")
PER_QUERY = 5


def get(url: str, raw: bool = False, image: bool = False):
    url = urllib.parse.quote(url, safe=":/?&=%#+,;@!$'()*[]~")  # image URLs may contain non-ASCII
    req = urllib.request.Request(url, headers=UA)
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                body = r.read()
                return body if raw else json.loads(body) if b"{" in body[:2] else body.decode()
        except Exception as e:
            code = getattr(e, "code", None)
            if attempt == 2 or code in (403, 404, 406, 410):  # a refusal won't change on retry
                if image:
                    FAILED.append(f"{url[:90]}: {e}")
                else:
                    print(f"  ! {url[:90]}: {e}")
                return None
            time.sleep(15 * (attempt + 1) if getattr(e, "code", None) == 429 else 2)
        finally:
            if "wiki" in url:  # Wikimedia rate-limits bursts
                time.sleep(1)


def q(s: str) -> str:
    return urllib.parse.quote(s)


def strip_tags(s: str) -> str:
    return html.unescape(re.sub(r"<[^>]+>", "", s)).strip()


def relevant(query: str, *texts: str) -> bool:
    """True if any meaningful query word (or, for Japanese, the whole query) appears in the texts."""
    hay = " ".join(texts).lower()
    if not query.isascii():
        return any(part in hay for part in re.split(r"[\s()（）]+", query.lower()) if len(part) >= 2)
    words = [w for w in re.findall(r"[a-z0-9]+", query.lower()) if len(w) >= 4 or any(c.isdigit() for c in w)]
    return any(w in hay for w in words)


# ---------- sources ----------


def web(query: str) -> list[dict]:
    """Articles: Hacker News stories (links to outside write-ups) + Wikipedia full-text search.

    Non-ASCII queries search Japanese Wikipedia. (DuckDuckGo blocks scripts with a bot check.)
    """
    out = []
    hn = get(f"https://hn.algolia.com/api/v1/search?query={q(query)}&tags=story&hitsPerPage={PER_QUERY}")
    for h in (hn or {}).get("hits", []):
        if h.get("url") and relevant(query, h["title"]):
            out.append({"title": h["title"], "url": h["url"], "note": f"via Hacker News, {h.get('points', 0)} points"})
    lang = "en" if query.isascii() else "ja"
    w = get(
        f"https://{lang}.wikipedia.org/w/api.php?action=query&list=search&format=json"
        f"&srsearch={q(query)}&srlimit=3"
    )
    for rank, r in enumerate(((w or {}).get("query") or {}).get("search", [])):
        if rank and not relevant(query, r["title"]):
            continue
        out.append(
            {
                "title": r["title"],
                "url": f"https://{lang}.wikipedia.org/wiki/{q(r['title'].replace(' ', '_'))}",
                "note": f"{lang}.wikipedia: " + strip_tags(r.get("snippet", ""))[:200],
            }
        )
    return out


def search(query: str) -> list[dict]:
    """General web search (Bing/Google/Yahoo through the ddgs package)."""
    from ddgs import DDGS

    # Engines fail intermittently: back off and try other engines before giving up.
    hits = []
    for wait, backend in [(0, "bing, google, yahoo"), (3, "yahoo, google"), (8, "google, bing")]:
        time.sleep(wait)
        try:
            hits = DDGS().text(query, max_results=PER_QUERY, backend=backend)
            break
        except Exception:
            continue
    else:
        print(f"  ! search {query}: no results after 3 tries (engines busy; re-run later)")
        return []
    return [{"title": h["title"], "url": h["href"], "note": (h.get("body") or "")[:200]} for h in hits]


def images(query: str, dest: Path) -> list[dict]:
    """Image search (Bing through ddgs). Saves files to dest (gitignored); returns source links."""
    from ddgs import DDGS

    try:
        hits = DDGS().images(query, max_results=PER_QUERY + 3, backend="bing")
    except Exception as e:
        print(f"  ! images {query}: {e}")
        return []
    dest.mkdir(parents=True, exist_ok=True)
    out = []
    for h in hits:
        src = h.get("image") or ""
        ext = Path(urllib.parse.urlparse(src).path).suffix.lower()
        ext = ext if ext in IMAGE_EXT else ".jpg"
        slug = re.sub(r"[^a-z0-9]+", "-", (h.get("title") or "image").lower()).strip("-")[:50] or "image"
        file = dest / f"{slug}{ext}"
        if slug in SKIP_EXACT or any(word in slug for word in SKIP):
            continue
        if not file.exists():
            data = get(src, raw=True, image=True)
            if not data or len(data) < 8000 or data[:1] == b"<":  # skip errors, HTML, tiny icons
                continue
            file.write_bytes(data)
        size = f"{h['width']}x{h['height']}" if h.get("width") else ""
        out.append({"title": h.get("title") or file.name, "url": h.get("url") or src, "note": size, "file": f"web/{file.name}"})
        if len(out) >= PER_QUERY:
            break
    return out


def papers(query: str) -> list[dict]:
    d = get(f"https://api.openalex.org/works?search={q(query)}&per-page={PER_QUERY}&sort=relevance_score:desc")
    out = []
    for w in (d or {}).get("results", []):
        url = (w.get("primary_location") or {}).get("landing_page_url") or w.get("doi") or w["id"]
        out.append({"title": w.get("title") or "untitled", "url": url, "note": f"{w.get('publication_year')} · cited {w.get('cited_by_count', 0)}x"})
    return out


def youtube(query: str) -> list[dict]:
    from yt_dlp import YoutubeDL

    opts = {"quiet": True, "extract_flat": True, "skip_download": True, "no_warnings": True}
    try:
        with YoutubeDL(opts) as ydl:
            info = ydl.extract_info(f"ytsearch{PER_QUERY}:{query}", download=False)
    except Exception as e:
        print(f"  ! youtube {query}: {e}")
        return []
    out = []
    for e in info.get("entries") or []:
        dur = e.get("duration")
        out.append(
            {
                "title": e.get("title"),
                "url": f"https://www.youtube.com/watch?v={e.get('id')}",
                "note": " · ".join(
                    x
                    for x in [
                        e.get("channel") or e.get("uploader"),
                        f"{int(dur) // 60}:{int(dur) % 60:02d}" if dur else None,
                        f"{e['view_count']:,} views" if e.get("view_count") else None,
                    ]
                    if x
                ),
            }
        )
    return out


def wikipedia(title: str) -> list[dict]:
    d = get(f"https://en.wikipedia.org/api/rest_v1/page/summary/{q(title.replace(' ', '_'))}")
    if not isinstance(d, dict) or "extract" not in d:
        return []
    return [
        {
            "title": d.get("title", title),
            "url": d["content_urls"]["desktop"]["page"],
            "note": d["extract"][:300],
        }
    ]


def arena(query: str) -> list[dict]:
    d = get(f"https://api.are.na/v2/search/channels?q={q(query)}&per={PER_QUERY}")
    out = []
    for c in (d or {}).get("channels", []):
        if (c.get("length") or 0) < 5 or not relevant(query, c["title"]):
            continue
        user = (c.get("user") or {}).get("slug", "")
        out.append(
            {
                "title": c["title"],
                "url": f"https://www.are.na/{user}/{c['slug']}",
                "note": f"{c['length']} blocks by {(c.get('user') or {}).get('full_name', user)}",
            }
        )
    return out


def archive(query: str) -> list[dict]:
    d = get(
        "https://archive.org/advancedsearch.php?"
        f"q={q(query)}&fl[]=identifier&fl[]=title&fl[]=mediatype&fl[]=year&rows={PER_QUERY}&output=json"
    )
    docs = (d or {}).get("response", {}).get("docs", [])
    docs = [x for x in docs if relevant(query, str(x.get("title", "")))]
    return [
        {
            "title": x.get("title", x["identifier"]),
            "url": f"https://archive.org/details/{x['identifier']}",
            "note": " · ".join(str(v) for v in [x.get("mediatype"), x.get("year")] if v),
        }
        for x in docs
    ]


def musicbrainz(artist: str) -> list[dict]:
    d = get(f"https://musicbrainz.org/ws/2/artist/?query={q(chr(34) + artist + chr(34))}&fmt=json&limit=1")
    time.sleep(1.1)
    artists = (d or {}).get("artists") or []
    if not artists:
        return []
    aid = artists[0]["id"]
    rg = get(f"https://musicbrainz.org/ws/2/release-group?artist={aid}&type=album&fmt=json&limit=100")
    time.sleep(1.1)
    groups = sorted(
        (rg or {}).get("release-groups", []), key=lambda g: g.get("first-release-date") or ""
    )
    return [
        {
            "title": g["title"],
            "url": f"https://musicbrainz.org/release-group/{g['id']}",
            "note": f"{artists[0]['name']} · {(g.get('first-release-date') or '?')[:4]}",
        }
        for g in groups
    ]


def commons(query: str, dest: Path, credits: list[str], skip: list[str]) -> list[dict]:
    d = get(
        "https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search"
        f"&gsrsearch={q(query)}&gsrnamespace=6&gsrlimit=12&prop=imageinfo"
        "&iiprop=url|extmetadata|mime&iiurlwidth=1280"
    )
    pages = sorted(((d or {}).get("query") or {}).get("pages", {}).values(), key=lambda p: p.get("index", 0))
    out = []
    for p in pages:
        info = (p.get("imageinfo") or [{}])[0]
        meta = info.get("extmetadata", {})
        lic = strip_tags(meta.get("LicenseShortName", {}).get("value", ""))
        name = p["title"].removeprefix("File:")
        if any(word in name.lower() for word in skip):
            continue
        if not FREE_LICENSE.match(lic) or not name.lower().endswith(IMAGE_EXT):
            continue
        src = (info.get("thumburl") or info.get("url") or "").split("?")[0]
        slug = re.sub(r"[^a-z0-9]+", "-", Path(name).stem.lower()).strip("-")[:60]
        file = dest / f"{slug}{Path(urllib.parse.urlparse(src).path).suffix.lower()}"
        if not file.exists():
            data = get(src, raw=True)
            if not data:
                continue
            file.write_bytes(data)
            time.sleep(0.5)
        author = strip_tags(meta.get("Artist", {}).get("value", "unknown"))[:80]
        page = info.get("descriptionurl", "")
        credits.append(f"- `{file.name}`: {author}, {lic}. Source: {page}")
        out.append({"title": name, "url": page, "note": f"{author} · {lic}", "file": file.name})
        if len(out) >= 3:
            break
    return out


# ---------- output ----------

SECTIONS = [
    ("youtube", "Video", youtube),
    ("search", "Web search", search),
    ("web", "Articles & web", web),
    ("wikipedia", "Wikipedia", wikipedia),
    ("arena", "Moodboards (Are.na)", arena),
    ("papers", "Papers (OpenAlex)", papers),
    ("archive", "Internet Archive", archive),
    ("musicbrainz", "Discography (MusicBrainz)", musicbrainz),
]


def gather(slug: str, topic: dict) -> None:
    print(f"== {slug}")
    results: dict[str, list[dict]] = {}
    for key, _, fn in SECTIONS:
        seen: set[str] = set()
        items = []
        for query in topic.get(key, []):
            print(f"  {key}: {query}")
            for item in fn(query):
                if item["url"] not in seen:
                    seen.add(item["url"])
                    items.append(item)
        results[key] = items

    img_dir = REFS / "images" / slug
    img_dir.mkdir(parents=True, exist_ok=True)
    credits: list[str] = []
    results["commons"] = []
    for query in topic.get("commons", []):
        print(f"  commons: {query}")
        results["commons"] += commons(query, img_dir, credits, SKIP)
    if credits:
        (img_dir / "ATTRIBUTION.md").write_text(
            f"# Image credits: {topic['title']}\n\nAll from Wikimedia Commons under free licenses.\n\n"
            + "\n".join(dict.fromkeys(credits))
            + "\n"
        )

    results["images"] = []
    seen_files: set[str] = set()
    for query in topic.get("images", []):
        print(f"  images: {query}")
        for item in images(query, img_dir / "web"):
            if item["file"] not in seen_files:
                seen_files.add(item["file"])
                item["query"] = query
                results["images"].append(item)

    (REFS / "data").mkdir(exist_ok=True)
    (REFS / "data" / f"{slug}.json").write_text(json.dumps(results, ensure_ascii=False, indent=2))

    md = [f"# {topic['title']}", "", f"Generated by `scripts/gather_refs.py` on {time.strftime('%Y-%m-%d')}.", ""]
    for key, label, _ in SECTIONS:
        if results[key]:
            md += [f"## {label}", ""]
            md += [f"- [{i['title']}]({i['url']})" + (f": {i['note']}" if i["note"] else "") for i in results[key]]
            md.append("")
    if results["commons"]:
        md += ["## Images (local, freely licensed)", ""]
        md += [f"![{i['title']}](images/{slug}/{i['file']})" for i in results["commons"]]
        md += ["", f"Credits: [images/{slug}/ATTRIBUTION.md](images/{slug}/ATTRIBUTION.md)", ""]
    if results["images"]:
        md += ["## Image search (local only, gitignored: run the script to fetch)", ""]
        for query in dict.fromkeys(i["query"] for i in results["images"]):
            md += [f"### {query}", ""]
            md += [f"[![{i['title']}](images/{slug}/{i['file']})]({i['url']})" for i in results["images"] if i["query"] == query]
            md.append("")
    (REFS / f"{slug}.md").write_text("\n".join(md))
    counts = ", ".join(f"{k}={len(v)}" for k, v in results.items())
    print(f"  -> refs/{slug}.md ({counts})")


SKIP: list[str] = []
SKIP_EXACT: set[str] = set()


def main() -> None:
    sys.stdout.reconfigure(line_buffering=True)  # keep progress and warnings in order
    topics = tomllib.loads((REFS / "queries.toml").read_text())
    skip = topics.pop("skip_images", {})
    SKIP.extend(w.lower() for w in skip.get("words", []))
    SKIP_EXACT.update(w.lower() for w in skip.get("exact", []))
    wanted = [a.strip(" .,;:'\"") for a in sys.argv[1:]] or list(topics)
    unknown = [w for w in wanted if w not in topics]
    if unknown:
        sys.exit(f"Unknown topic: {', '.join(unknown)}. Topics in refs/queries.toml: {', '.join(topics)}")
    for slug in wanted:
        gather(slug, topics[slug])
    if FAILED:
        print(f"\n{len(FAILED)} image hosts refused downloads (skipped; later results took their place).")


if __name__ == "__main__":
    main()
