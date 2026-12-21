# Downloads Diane's public-domain books from Project Gutenberg and keeps only the book's own text.
# Usage: python3 fetch-gutenberg.py   (writes <file>.txt next to this script and updates books.json)
import json, re, sys, time, urllib.request, pathlib
here = pathlib.Path(__file__).parent
BOOKS = [
  # (gutenberg id, file, title, author, edition)
  (621,   "james-varieties",          "The Varieties of Religious Experience", "William James", "1902"),
  (3600,  "montaigne-essays",         "Essays of Michel de Montaigne", "Michel de Montaigne", "Charles Cotton translation, W. C. Hazlitt edition"),
  (8120,  "teresa-life",              "The Life of St. Teresa of Jesus", "Teresa of Ávila", "David Lewis translation, 1870"),
  (61724, "rumi-mesnevi",             "The Mesnevi, Book I", "Rumi", "James W. Redhouse translation, 1881"),
  (54824, "blavatsky-secret-1",       "The Secret Doctrine, Vol. 1", "Helena Blavatsky", "1888 edition, in Gutenberg\'s four-volume printing"),
  (54488, "blavatsky-secret-2",       "The Secret Doctrine, Vol. 2", "Helena Blavatsky", "1888 edition, in Gutenberg\'s four-volume printing"),
  (56880, "blavatsky-secret-3",       "The Secret Doctrine, Vol. 3", "Helena Blavatsky", "1888 edition, in Gutenberg\'s four-volume printing"),
  (61626, "blavatsky-secret-4",       "The Secret Doctrine, Vol. 4", "Helena Blavatsky", "1888 edition, in Gutenberg\'s four-volume printing"),
  (68705, "blavatsky-isis-1",         "Isis Unveiled, Vol. 1: Science", "Helena Blavatsky", "1877"),
  (75871, "blavatsky-isis-2",         "Isis Unveiled, Vol. 2: Theology", "Helena Blavatsky", "1877"),
  (14209, "kybalion",                 "The Kybalion", "Three Initiates", "1908"),
  (59709, "zhuangzi",                 "Chuang Tzu: Mystic, Moralist, and Social Reformer", "Zhuangzi", "Herbert A. Giles translation, 1889"),
  (926,   "miller-dreams",            "Ten Thousand Dreams Interpreted", "Gustavus Hindman Miller", "1901"),
  (16244, "nasreddin-turkish-jester", "The Turkish Jester, or The Pleasantries of Cogia Nasr Eddin Effendi", "Nasreddin Hodja (tales)", "George Borrow translation, 1884"),
  (5173,  "nukariya-zen",             "The Religion of the Samurai: A Study of Zen Philosophy and Discipline", "Kaiten Nukariya", "1913"),
  (70850, "ptolemy-tetrabiblos",      "Tetrabiblos", "Claudius Ptolemy", "J. M. Ashmand translation, 1822"),
  (46963, "sepharial-horoscope",      "Astrology: How to Make and Read Your Own Horoscope", "Sepharial", "1920"),
  (1650,  "burgoyne-light-of-egypt",  "The Light of Egypt, or The Science of the Soul and the Stars, Vol. 2", "Thomas H. Burgoyne (with Belle M. Wagner)", "Vol. 2, 1900; the only volume on Gutenberg"),
]

def clean(raw: str) -> str:
    s = raw.replace("\r\n", "\n")
    a = re.search(r"\*\*\* ?START OF (THE|THIS) PROJECT GUTENBERG EBOOK[^\n]*\n", s)
    b = re.search(r"\*\*\* ?END OF (THE|THIS) PROJECT GUTENBERG EBOOK", s)
    if not a or not b: raise ValueError("Gutenberg markers not found")
    body = s[a.end():b.start()].strip().split("\n")
    # Drop the volunteers' production credits at the top (names, emails, scanning notes).
    credit = re.compile(r"produced by|transcribed from|scanned by|email|e-mail|@|distributed proofread|pgdp\.net|ver\.\d", re.I)
    head = [l for l in body[:25] if not credit.search(l)]
    return "\n".join(head + body[25:]).strip() + "\n"

meta = []
for gid, file, title, author, edition in BOOKS:
    out = here / f"{file}.txt"
    if not out.exists() or "--clean" in sys.argv:
        url = f"https://www.gutenberg.org/cache/epub/{gid}/pg{gid}.txt"
        raw = urllib.request.urlopen(url, timeout=120).read().decode("utf-8", "replace")
        out.write_text(clean(raw), encoding="utf-8")
        time.sleep(2)  # be polite to Gutenberg
    print(f"{out.stat().st_size // 1024:>6} KB  {title}")
    meta.append({"file": out.name, "title": title, "author": author, "edition": edition,
                 "origin": f"Project Gutenberg #{gid}", "license": "public_domain"})
(here / "books.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
