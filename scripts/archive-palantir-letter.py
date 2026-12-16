"""One-time documentary archive. Existing verified local copies are never replaced."""
import json
import pathlib
import subprocess
import hashlib

root = pathlib.Path(__file__).resolve().parents[1]
article = "https://www.thenerve.news/p/clive-lewis-tom-watson-palentir-letter-labour-conference-citizens-event"
ids = ["edd57c8a-5ae9-4958-b643-ba64f1959b94", "62256bd0-738a-4bc7-a4d1-04bd6540665f", "db4aef9d-de11-428d-aaf3-ffcae3cf16d4"]
labels = ["Appointment, parliamentary leave and reasons for writing.", "Responses to criticism of NHS, defence, Gaza and policing work.", "Closing remarks and Tom Watson's signature."]
transcripts = [
    "Letter from Palantir Technologies to Clive Lewis MP, 26 September 2026. Watson explains his new role, his leave of absence from the House of Lords and his stated restrictions on parliamentary participation.",
    "Watson disputes criticism of Palantir, counts almost 130 interventions since 2020 and around 50 in the preceding year, and discusses NHS, defence, Gaza and policing contracts.",
    "Watson concludes by defending UK employment, disputing alleged inaccuracies and offering to meet. Signed Tom Watson, Senior Vice President, Palantir Technologies UK Limited."
]

def jpeg_dimensions(data):
    if not data.startswith(b"\xff\xd8"):
        raise ValueError("Not a JPEG")
    i = 2
    while i < len(data):
        if data[i] != 255:
            raise ValueError("Invalid JPEG marker")
        while i < len(data) and data[i] == 255:
            i += 1
        marker = data[i]
        i += 1
        if marker in (0xD8, 0xD9) or 0xD0 <= marker <= 0xD7:
            continue
        length = int.from_bytes(data[i:i+2], "big")
        if marker in (0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF):
            height = int.from_bytes(data[i+3:i+5], "big")
            width = int.from_bytes(data[i+5:i+7], "big")
            if width < 500 or height < 500 or not data.endswith(b"\xff\xd9"):
                raise ValueError("Image too small or incomplete")
            return width, height
        if length < 2:
            raise ValueError("Invalid JPEG segment")
        i += length
    raise ValueError("JPEG dimensions not found")

profiles = [root / "data/profiles" / (name + ".json") for name in ("clive-lewis", "tom-watson")]
source = json.loads(profiles[0].read_text())
exhibits = []
for n, asset in enumerate(ids, 1):
    filename = f"palantir-letter-2026-09-26-page-{n}.jpg"
    target = root / "public/images" / filename
    if not target.exists():
        original = f"https://media.beehiiv.com/uploads/asset/file/{asset}/TW_letter_{n}.jpg"
        published = next(s["url"] for s in source["sources"] if s["id"] == ("letter-one", "letter-two", "letter-three")[n-1])
        converted = f"https://media.beehiiv.com/cdn-cgi/image/format=jpeg/uploads/asset/file/{asset}/TW_letter_{n}.jpg"
        for url in (original, published, converted):
            try:
                data = subprocess.check_output(["curl", "--fail", "--silent", "--show-error", "--location", "--retry", "2", "--max-time", "40", "--proto", "=https", "-H", "Accept: image/jpeg", url])
                jpeg_dimensions(data)
                target.write_bytes(data)
                break
            except (subprocess.CalledProcessError, ValueError) as exc:
                print(f"Could not retrieve page {n} from {url}: {exc}")
        else:
            raise RuntimeError(f"Unable to archive page {n}; no profile changes committed.")
    data = target.read_bytes()
    width, height = jpeg_dimensions(data)
    print(f"{filename}: {width}x{height}; SHA-256 {hashlib.sha256(data).hexdigest()}")
    exhibits.append({
        "src": "/images/" + filename, "width": width, "height": height,
        "after_section": "correspondence",
        "alt": f"Page {n} of the letter from Tom Watson to Clive Lewis dated 26 September 2026. {labels[n-1]}",
        "caption": f"Exhibit {n} of 3. Palantir letter dated 26 September 2026, reproduced by Carole Cadwalladr in The Nerve on 29 September 2026. Locally archived copy; reproduction is not forensic authentication.",
        "transcript": transcripts[n-1]
    })

for path in profiles:
    p = json.loads(path.read_text())
    p["status_note"] = "Reviewed 16 December 2026. The supplied screenshots were read and the three images published by The Nerve have been archived locally. The letter has not been independently authenticated."
    section = next(s for s in p["sections"] if s["id"] == "correspondence")
    section["intro"] = "The three-page letter is the central exhibit. All three published document images are embedded below and stored in the Independent Tribunal repository, independently of the original image host."
    para = section["entries"][0]["paragraphs"][0]
    para["text"] = "Page 1 sets out the appointment and leave arrangements. Page 2 responds to criticism, quantifies interventions and advances Palantir’s case. Page 3 closes with an invitation to discuss the issues and the signature. View the locally archived page one, page two, page three or the complete published article."
    para["links"] = [{"text": label, "url": exhibit["src"]} for label, exhibit in zip(("page one", "page two", "page three"), exhibits)] + [{"text": "complete published article", "url": article}]
    p["artworks"] = [a for a in p.get("artworks", []) if not a["src"].startswith("/images/palantir-letter-2026-09-26-page-")] + exhibits
    path.write_text(json.dumps(p, ensure_ascii=False, indent=2) + "\n")
