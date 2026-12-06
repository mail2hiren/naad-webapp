# Naad demo video

A 4-minute product film built from the **real app** (mock mode, fictional demo
hospital), with an American narrator and the clinic conversations voiced in
Hindi. Everything is generated on this Mac at $0: no paid voices, no stock
music, no screen-recording app.

| Piece | What it is |
|---|---|
| `script.json` | Every spoken line: who says it, the words, the on-screen caption. Narrator lines are English; conversation lines are Devanagari (voiced) with English captions. |
| `tts.py` | Narrator (and fallback Hindi) voices with **Kokoro** (open-source, Apache-2.0), voice `am_michael`. |
| `tts_parler.py` | Conversation voices with **Indic Parler-TTS** (AI4Bharat, Apache-2.0): doctor Rohit, patient Aman, receptionist Divya, physio Rani, Rohan Karan. |
| `music.py` | The music bed, synthesised in code (no licence needed). |
| `scenes/*.html` | Animated title pages (hook, title, clinic, safety, call to action, phone frame), styled like the brochure. |
| `record.mjs` | Drives the app with Playwright and records it frame by frame (Chrome screencast). It is the conductor: each line is "said" at a logged time, and conversation lines step the app's demo clock so each line appears on screen as it is spoken. Camera moves are logged and applied in post. |
| `build.mjs` | Frames to 30 fps video, crossfades, camera zooms, the subtitle band, the voice and music mix, loudness to -16 LUFS. Output: `build/naad-demo.mp4` and a poster. |

## Run it

One-time tools (outside the repo, in `~/naad-video-tools`):

```bash
brew install ffmpeg uv git-lfs
cd ~/naad-video-tools
uv python install 3.12
uv venv -p 3.12 --managed-python venv && uv pip install -p venv/bin/python kokoro-onnx soundfile numpy scipy
curl -LO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx
curl -LO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin
uv venv -p 3.12 --managed-python parler && uv pip install -p parler/bin/python "git+https://github.com/huggingface/parler-tts.git" soundfile numpy
parler/bin/hf auth login   # after accepting the terms at huggingface.co/ai4bharat/indic-parler-tts
```

(Homebrew's own Python 3.12 is broken on this macOS (pyexpat), hence uv's
managed Python.)

Then, from the repo root, with the mock app running (`VITE_USE_MOCK=1 npm run dev`):

```bash
~/naad-video-tools/venv/bin/python marketing/demo-video/tts.py
~/naad-video-tools/parler/bin/python marketing/demo-video/tts_parler.py
~/naad-video-tools/venv/bin/python marketing/demo-video/music.py 420
node marketing/demo-video/record.mjs          # or: record.mjs consult facts
node marketing/demo-video/build.mjs
```

`record.mjs` replays the whole app story every time (the demo data lives in
the page), recording only the scenes you name. After changing a line in
`script.json`, re-run the voice step, then record and build: timing follows
the new audio automatically.

## Rules for the script

The video is sales material for doctors, so every claim must be true of the
product today. It shows only what the app really does (the screens are the
real app; nothing is mocked up except the title pages), the patients and
staff are fictional and the end card says so, and it says the voices are
AI-generated. Before adding a claim (pricing, certifications, outcomes, time
saved), check it with the owner.
