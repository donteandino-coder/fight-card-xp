# The Spanish voice for the whole course. Puerto Rican woman for every phrase, a Venezuelan man for the words only Venezuela uses.
# Built from open recordings made for this purpose: Crowdsourced Puerto Rico / Venezuelan Spanish (openslr.org/74 and /75, Google, CC BY-SA 4.0). Spoken by Qwen3-TTS (Apache 2.0).
import csv, io, json, os, re, subprocess, sys, time, zipfile, collections, unicodedata, difflib, numpy as np, soundfile as sf, torch
part, of = int(sys.argv[1]), int(sys.argv[2]); here = os.path.dirname(os.path.abspath(__file__)); out = '/tmp/out'; os.makedirs(out, exist_ok=True)
torch.set_num_threads(os.cpu_count())
SETS = {'pr': ('74', 'es_pr_female.zip', 'line_index_female.tsv'), 've': ('75', 'es_ve_male.zip', 'line_index_male.tsv')}
VE = ['Un chamo.', '¡Qué chévere!', 'Las caraotas.', 'La buseta.', 'Una torta.', 'Las cotufas.', 'Un cambur.']
def ref(k):
    n, z, t = SETS[k]
    for f in (z, t):
        for h in ('openslr.trmal.net', 'openslr.elda.org', 'openslr.magicdatatech.com', 'www.openslr.org'):
            if subprocess.run(['curl', '-fsSL', '--retry', '3', '-o', '/tmp/' + k + f, f'https://{h}/resources/{n}/{f}']).returncode == 0: break
    T = {r[0].strip(): r[-1].strip() for r in csv.reader(open('/tmp/' + k + t, encoding='utf8'), delimiter='\t') if r}; Z = zipfile.ZipFile('/tmp/' + k + z); S = collections.defaultdict(list); R = []
    for i in Z.namelist():
        b = os.path.basename(i)[:-4]
        if b in T: S['_'.join(b.split('_')[:2])].append((i, T[b]))
    for s, L in sorted(S.items(), key=lambda x: -len(x[1]))[:6]:
        best = None
        for i, tx in L[:60]:
            x, sr = sf.read(io.BytesIO(Z.read(i)), dtype='float32'); d = len(x) / sr
            if x.ndim > 1: x = x[:, 0]
            if not 5 <= d <= 10: continue
            f = sr // 50; e = np.array([np.sqrt(np.mean(x[a:a + f] ** 2)) for a in range(0, len(x) - f, f)]); q = np.percentile(e, 90) / max(1e-5, np.percentile(e, 8))
            if best is None or q > best[0]: best = (q, x, sr, tx)
        if best: R.append((s,) + best)
    R.sort(key=lambda r: -r[1]); s, q, x, sr, tx = R[0]; p = f'/tmp/ref-{k}.wav'; sf.write(p, x / max(abs(x)) * .8, sr); print('voice', k, s, flush=True); return p, tx
from qwen_tts import Qwen3TTSModel
M = Qwen3TTSModel.from_pretrained('Qwen/Qwen3-TTS-12Hz-0.6B-Base', device_map='cpu', dtype=torch.float32); voice = {}
def gen(k, text):
    if k not in voice: p, tx = ref(k); voice[k] = M.create_voice_clone_prompt(ref_audio=p, ref_text=tx)
    w, sr = M.generate_voice_clone(text=text, language='Spanish', voice_clone_prompt=voice[k], max_new_tokens=int(30 + len(text) * 2.2)); return np.asarray(w[0], np.float32), sr
from faster_whisper import WhisperModel
W = [WhisperModel('small', device='cpu', compute_type='int8'), None]
NUM = {'100': 'cien', '10': 'diez', '20': 'veinte', '8': 'ocho', '5': 'cinco', '2': 'dos', '3': 'tres', '7': 'siete', '9': 'nueve', '7:30': 'siete y media'}
flat = lambda t: re.sub(r'[^a-z]', '', unicodedata.normalize('NFD', re.sub(r'\d+(:\d+)?', lambda m: NUM.get(m.group(0), m.group(0)), t.lower())).encode('ascii', 'ignore').decode())
# b/v, s/z/c, ll/y and a silent h sound the same, so the check treats them the same
snd = lambda t: re.sub(r'(.)\1+', r'\1', flat(t).replace('ch', '#').replace('h', '').replace('v', 'b').replace('z', 's').replace('ce', 'se').replace('ci', 'si').replace('ll', 'y').replace('qu', 'k').replace('c', 'k').replace('#', 'ch'))
sim = lambda a, b: difflib.SequenceMatcher(None, snd(a), snd(b)).ratio()
def hear(x, sr, n):
    if W[n] is None: W[n] = WhisperModel('medium', device='cpu', compute_type='int8')
    y = np.interp(np.arange(0, len(x), sr / 16000), np.arange(len(x)), x).astype(np.float32); y = np.concatenate([np.zeros(8000, np.float32), y, np.zeros(8000, np.float32)])
    return ' '.join(s.text for s in W[n].transcribe(y, language='es', beam_size=5, condition_on_previous_text=False)[0]).strip()
def tidy(x, sr):
    f = int(sr * .02); e = np.array([np.sqrt(np.mean(x[i:i + f] ** 2)) for i in range(0, max(1, len(x) - f), f)]); on = np.where(e > max(.004, e.max() * .03))[0]
    if len(on): x = x[max(0, on[0] * f - int(sr * .06)):min(len(x), (on[-1] + 1) * f + int(sr * .16))]
    loud = e[e > e.max() * .25]; x = np.tanh(x * (.2 / max(1e-4, float(np.sqrt(np.mean(loud ** 2))))) * 1.1) * .92; n = int(sr * .012); r = np.linspace(0, 1, n); x[:n] *= r; x[-n:] *= r[::-1]
    return np.concatenate([np.zeros(int(sr * .05), np.float32), x.astype(np.float32)])
def mp3(x, sr, slow): return subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-'] + (['-af', 'atempo=0.72'] if slow else []) + ['-c:a', 'libmp3lame', '-b:a', '48k', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', '-'], input=x.astype('<f4').tobytes(), capture_output=True, check=True).stdout
P = json.load(open(os.path.join(here, 'phrases.json'))); clean = lambda t: re.sub(r'\s+', ' ', re.sub(r'[¿?¡!.,;]', '', t)).strip()
JOBS = [(li, 'pr', k, t) for li, L in enumerate(P) for k, t in L] + [(len(P), 've', clean(t), t) for t in VE]; rep = []
JOBS = [j for n, j in enumerate(JOBS) if n % of == part]; t00 = time.time()
for li, who, key, text in JOBS:
    t = text[0].upper() + text[1:] if text[0].isalpha() else text; t = t if re.search(r'[.!?]$', t) else t + '.'; best = None; short = len(key) < 14
    for a in range(7 if short else 5):
        torch.manual_seed(100 + a * 17 + len(key))
        try: y, sr = gen(who, t)
        except Exception as e: print('ERR', key, repr(e)[:200], flush=True); continue
        x = tidy(y, sr); d = len(x) / sr; h = hear(x, sr, 0); s = sim(h, text)
        if s < .93: h2 = hear(x, sr, 1); s2 = sim(h2, text); h, s = (h2, s2) if s2 > s else (h, s)
        if d > .9 + len(key) * .13: s -= .25
        if d < .22 + len(key) * .035: s -= .2
        if best is None or s > best[0]: best = (s, x, sr, h, d, a)
        if s >= .93: break
    if not best: continue
    s, x, sr, h, d, a = best; n = f'{li:02d}-{len(rep)}-{part}'; open(f'{out}/{n}.n', 'wb').write(mp3(x, sr, 0)); open(f'{out}/{n}.s', 'wb').write(mp3(x, sr, 1)); rep.append([li, who, key, text, n, round(s, 2), h, round(d, 2), a]); print(rep[-1], round(time.time() - t00), flush=True)
    json.dump(rep, open(f'{out}/report-{part}.json', 'w'), ensure_ascii=False)
