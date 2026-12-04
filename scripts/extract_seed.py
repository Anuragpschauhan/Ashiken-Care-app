"""One-off: pull SEED_EXERCISES + VIDEO_LINKS out of the old single-file app,
write photos to public/exercise-images/<id>.jpg and data to src/data/."""
import json, re, sys, base64, pathlib
src = pathlib.Path(sys.argv[1]).read_text(encoding="utf-8")
root = pathlib.Path(sys.argv[2])
def grab(name):
    m = re.search(r"^const " + name + r" = (.*);\s*$", src, re.M)
    return json.loads(m.group(1))
ex = grab("SEED_EXERCISES"); links = grab("VIDEO_LINKS")
imgdir = root / "public/exercise-images"; imgdir.mkdir(parents=True, exist_ok=True)
n = 0
for e in ex:
    if not e.get("videoUrl") and links.get(e["id"]): e["videoUrl"] = links[e["id"]]
    img = e.get("image")
    if img and img.startswith("data:image"):
        head, b64 = img.split(",", 1)
        ext = "jpg" if "jpeg" in head else head.split("/")[1].split(";")[0]
        (imgdir / f"{e['id']}.{ext}").write_bytes(base64.b64decode(b64))
        e["image"] = f"exercise-images/{e['id']}.{ext}"; n += 1
(root / "src/data/seedExercises.json").write_text(json.dumps(ex, ensure_ascii=False, indent=0))
print(len(ex), "exercises,", n, "images,", sum(1 for e in ex if e.get("videoUrl")), "with video")
