"""Renders every line of script.json to build/audio/<id>.wav with Kokoro (free,
open-source, runs locally) and writes build/audio/manifest.json with each
line's duration. Re-renders only lines whose text/voice changed.

Run with the Kokoro env (see README):  <venv>/bin/python tts.py [--voice am_fenrir]
"""
import hashlib, json, os, sys
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

HERE = os.path.dirname(os.path.abspath(__file__))
TOOLS = os.environ.get("KOKORO_DIR", os.path.expanduser("~/naad-video-tools"))
OUT = os.path.join(HERE, "build", "audio")
os.makedirs(OUT, exist_ok=True)

script = json.load(open(os.path.join(HERE, "script.json")))
voices = script["voices"]
if "--voice" in sys.argv:  # try another narrator voice without editing the script
    voices["narrator"]["voice"] = sys.argv[sys.argv.index("--voice") + 1]

k = Kokoro(os.path.join(TOOLS, "kokoro-v1.0.onnx"), os.path.join(TOOLS, "voices-v1.0.bin"))
man_path = os.path.join(OUT, "manifest.json")
manifest = json.load(open(man_path)) if os.path.exists(man_path) else {}

for line in script["lines"]:
    v = voices[line["who"]]
    key = hashlib.sha1(json.dumps([line["text"], v], ensure_ascii=False).encode()).hexdigest()[:12]
    wav = os.path.join(OUT, f"{line['id']}.wav")
    if manifest.get(line["id"], {}).get("key") == key and os.path.exists(wav):
        continue
    if "parler" in v and str(manifest.get(line["id"], {}).get("key", "")).startswith("parler-"):
        continue  # rendered by tts_parler.py (natural Hindi); keep it
    samples, sr = k.create(line["text"], voice=v["voice"], speed=v["speed"], lang=v["lang"])
    # Trim leading/trailing near-silence so timing is exact, keep 40 ms of air.
    loud = np.where(np.abs(samples) > 0.01)[0]
    if len(loud):
        a, b = max(0, loud[0] - int(0.04 * sr)), min(len(samples), loud[-1] + int(0.04 * sr))
        samples = samples[a:b]
    sf.write(wav, samples, sr)
    manifest[line["id"]] = {
        "key": key, "who": line["who"], "dur": round(len(samples) / sr, 3),
        "caption": line.get("caption", line["text"]), "label": v.get("label"),
    }
    print(f"{line['id']:8s} {manifest[line['id']]['dur']:6.2f}s  {line['who']}")

json.dump(manifest, open(man_path, "w"), ensure_ascii=False, indent=1)
total = sum(m["dur"] for m in manifest.values())
print(f"{len(manifest)} lines, {total:.1f}s of speech")
