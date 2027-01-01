# Records every Spanish phrase in the app with an open Latin American voice (Piper, es_MX), checks each one by listening back, and packs them by lesson.
import json, os, sys, re, subprocess, unicodedata, wave, difflib, numpy as np
from piper import PiperVoice, SynthesisConfig
from faster_whisper import WhisperModel
here = os.path.dirname(os.path.abspath(__file__)); out = os.path.join(here, 'out'); os.makedirs(out, exist_ok=True)
V = {n: PiperVoice.load(f'/tmp/v/{n}.onnx') for n in ('es_MX-claude-high', 'es_MX-ald-medium')}
W = WhisperModel('small', device='cpu', compute_type='int8'); W2 = None
flat = lambda t: re.sub(r'[^a-z0-9 ]', '', unicodedata.normalize('NFD', t.lower()).encode('ascii', 'ignore').decode()).strip()
def say(voice, text, slow, noise):
    p = '/tmp/a.wav'
    with wave.open(p, 'wb') as w: V[voice].synthesize_wav(text, w, syn_config=SynthesisConfig(length_scale=1.55 if slow else 1.1, noise_scale=noise, noise_w_scale=.6))
    with wave.open(p) as w: sr = w.getframerate(); x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
    f = int(sr * .02); e = np.array([np.sqrt(np.mean(x[i:i + f] ** 2)) for i in range(0, max(1, len(x) - f), f)]); on = np.where(e > max(.006, e.max() * .03))[0]
    if len(on): x = x[max(0, on[0] * f - int(sr * .06)):min(len(x), (on[-1] + 1) * f + int(sr * .16))]
    loud = e[e > e.max() * .25]; x = x * (.2 / max(1e-4, float(np.sqrt(np.mean(loud ** 2))))); x = np.tanh(x * 1.1) * .92
    n = int(sr * .012); r = np.linspace(0, 1, n); x[:n] *= r; x[-n:] *= r[::-1]
    return np.concatenate([np.zeros(int(sr * .05), np.float32), x.astype(np.float32)]), sr
def hear(x, sr, m):
    y = np.interp(np.arange(0, len(x), sr / 16000), np.arange(len(x)), x).astype(np.float32); y = np.concatenate([np.zeros(8000, np.float32), y, np.zeros(8000, np.float32)])
    return ' '.join(s.text for s in m.transcribe(y, language='es', beam_size=5, condition_on_previous_text=False)[0]).strip()
sim = lambda a, b: difflib.SequenceMatcher(None, flat(a).replace(' ', ''), flat(b).replace(' ', '')).ratio()
def mp3(x, sr):
    return subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '48k', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', '-'], input=x.astype('<f4').tobytes(), capture_output=True, check=True).stdout
P = json.load(open(os.path.join(here, 'phrases.json'))); idx = {}; rep = []
part, of = (int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv) > 2 else (0, 1)
for li, L in enumerate(P):
    if li % of != part: continue
    blob = b''
    for key, text in L:
        t = text if re.search(r'[.!?]$', text) else text + '.'; row = []
        for slow in (0, 1):
            best = None
            for voice, noise in (('es_MX-claude-high', .5), ('es_MX-claude-high', .3), ('es_MX-claude-high', .667), ('es_MX-ald-medium', .5), ('es_MX-ald-medium', .3)):
                x, sr = say(voice, t, slow, noise); h = hear(x, sr, W); s = sim(h, text)
                if s < .9:
                    if W2 is None: W2 = WhisperModel('medium', device='cpu', compute_type='int8')
                    h2 = hear(x, sr, W2); s2 = sim(h2, text)
                    if s2 > s: h, s = h2, s2
                if best is None or s > best[0] + .04: best = (s, voice, x, sr, h)
                if best[0] >= .9: break
            s, voice, x, sr, h = best; m = mp3(x, sr); row += [len(blob), len(m)]; blob += m
            rep.append([li, slow, round(s, 2), voice, round(len(x) / sr, 2), round(float(np.sqrt(np.mean(x ** 2))), 3), text, h])
        idx[key] = [li] + row
    open(os.path.join(out, f'voz-{li:02d}.mp3'), 'wb').write(blob); print(li, len(blob), flush=True)
json.dump(idx, open(os.path.join(out, f'index-{part}.json'), 'w'), ensure_ascii=False, separators=(',', ':')); json.dump(rep, open(os.path.join(out, f'report-{part}.json'), 'w'), ensure_ascii=False)
