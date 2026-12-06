"""Renders the conversation lines (voices with a "parler" entry in script.json)
with AI4Bharat's Indic Parler-TTS: natural Hindi from named Indian speakers.
Updates build/audio/manifest.json like tts.py. Needs the parler env and
Hugging Face access to ai4bharat/indic-parler-tts (see README).

  <parler venv>/bin/python tts_parler.py [--only c1,c3] [--takes 3]

With --takes N it renders N takes of each line (build/audio/takes/) and keeps
take 1; pick another by copying it over build/audio/<id>.wav."""
import hashlib, json, os, sys
import numpy as np
import soundfile as sf
import torch
from parler_tts import ParlerTTSForConditionalGeneration
from transformers import AutoTokenizer

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "build", "audio")
os.makedirs(os.path.join(OUT, "takes"), exist_ok=True)
script = json.load(open(os.path.join(HERE, "script.json")))
voices = script["voices"]
only = set(sys.argv[sys.argv.index("--only") + 1].split(",")) if "--only" in sys.argv else None
takes = int(sys.argv[sys.argv.index("--takes") + 1]) if "--takes" in sys.argv else 1

dev = "mps" if torch.backends.mps.is_available() else "cpu"
name = "ai4bharat/indic-parler-tts"
model = ParlerTTSForConditionalGeneration.from_pretrained(name).to(dev)
tok = AutoTokenizer.from_pretrained(name)
desc_tok = AutoTokenizer.from_pretrained(model.config.text_encoder._name_or_path)
sr = model.config.sampling_rate

man_path = os.path.join(OUT, "manifest.json")
manifest = json.load(open(man_path)) if os.path.exists(man_path) else {}

for line in script["lines"]:
    v = voices[line["who"]]
    if "parler" not in v or (only and line["id"] not in only):
        continue
    key = "parler-" + hashlib.sha1(json.dumps([line["text"], v["parler"]], ensure_ascii=False).encode()).hexdigest()[:12]
    wav = os.path.join(OUT, f"{line['id']}.wav")
    if not only and manifest.get(line["id"], {}).get("key") == key and os.path.exists(wav):
        continue
    d = desc_tok(v["parler"]["description"], return_tensors="pt").to(dev)
    p = tok(line["text"], return_tensors="pt").to(dev)
    best = None
    for k in range(takes):
        torch.manual_seed(1000 + k)
        with torch.no_grad():
            audio = model.generate(input_ids=d.input_ids, attention_mask=d.attention_mask,
                                   prompt_input_ids=p.input_ids, prompt_attention_mask=p.attention_mask)
        s = audio.cpu().numpy().squeeze().astype(np.float32)
        loud = np.where(np.abs(s) > 0.02)[0]
        if len(loud):
            s = s[max(0, loud[0] - int(0.05 * sr)): min(len(s), loud[-1] + int(0.08 * sr))]
        s = s / (np.max(np.abs(s)) + 1e-9) * 0.89
        sf.write(os.path.join(OUT, "takes", f"{line['id']}-{k + 1}.wav"), s, sr)
        if best is None:
            best = s
    sf.write(wav, best, sr)
    manifest[line["id"]] = {"key": key, "who": line["who"], "dur": round(len(best) / sr, 3),
                            "caption": line.get("caption", line["text"]), "label": v.get("label")}
    print(f"{line['id']:6s} {manifest[line['id']]['dur']:6.2f}s  {line['who']}", flush=True)
    json.dump(manifest, open(man_path, "w"), ensure_ascii=False, indent=1)
print("done")
