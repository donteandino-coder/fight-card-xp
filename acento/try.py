# A few sample lines in a Puerto Rican and a Venezuelan accent, from open recordings that volunteers made for building voices:
# Crowdsourced Puerto Rico / Venezuelan Spanish (openslr.org/74 and /75, Google, CC BY-SA 4.0).
import csv, glob, json, os, re, sys, time, zipfile, io, subprocess, collections, unicodedata, difflib, numpy as np, soundfile as sf
engine = sys.argv[1]; out = '/tmp/out'; os.makedirs(out, exist_ok=True)
SAY = ['¡Hola, campeón! ¿Me oyes bien? Vamos a practicar español.', 'Estoy cansado pero contento.', 'Las habichuelas.', 'Tengo los brazos cansados.', 'Vamos a saltar la cuerda.', 'Gracias, estaba muy rico.']
SETS = {'pr': ('74', 'es_pr_female.zip', 'line_index_female.tsv', ['prf']), 've': ('75', 'es_ve_male.zip', 'line_index_male.tsv', ['vem'])}
def refs(k):
    n, z, t, _ = SETS[k]
    for f in (z, t):
        if not os.path.exists('/tmp/' + k + f):
            for h in ('openslr.trmal.net', 'openslr.elda.org', 'openslr.magicdatatech.com', 'www.openslr.org'):
                if subprocess.run(['curl', '-fsSL', '--retry', '2', '-o', '/tmp/' + k + f, f'https://{h}/resources/{n}/{f}']).returncode == 0: break
    T = {r[0].strip(): r[-1].strip() for r in csv.reader(open('/tmp/' + k + t, encoding='utf8'), delimiter='\t') if r}; Z = zipfile.ZipFile('/tmp/' + k + z); S = collections.defaultdict(list)
    for i in Z.namelist():
        b = os.path.basename(i)[:-4]
        if b in T: S['_'.join(b.split('_')[:2])].append((i, T[b]))
    R = []
    for s, L in sorted(S.items(), key=lambda x: -len(x[1]))[:6]:
        best = None
        for i, tx in L[:60]:
            x, sr = sf.read(io.BytesIO(Z.read(i)), dtype='float32'); d = len(x) / sr
            if x.ndim > 1: x = x[:, 0]
            if not 5 <= d <= 10: continue
            f = sr // 50; e = np.array([np.sqrt(np.mean(x[a:a + f] ** 2)) for a in range(0, len(x) - f, f)]); q = np.percentile(e, 90) / max(1e-5, np.percentile(e, 8))
            if best is None or q > best[0]: best = (q, x, sr, tx)
        if best: R.append((s, len(L)) + best)
    R.sort(key=lambda r: -r[2]); print(k, [(r[0], r[1], round(float(r[2]))) for r in R], flush=True); return R[:2]
import torch; torch.manual_seed(7); torch.set_num_threads(os.cpu_count())
if engine == 'qwen':
    from qwen_tts import Qwen3TTSModel
    M = Qwen3TTSModel.from_pretrained('Qwen/Qwen3-TTS-12Hz-0.6B-Base', device_map='cpu', dtype=torch.float32)
    def gen(text, ref, tx): w, sr = M.generate_voice_clone(text=text, language='Spanish', ref_audio=ref, ref_text=tx); return np.asarray(w[0], np.float32), sr
else:
    _l = torch.load; torch.load = lambda *a, **k: _l(*a, **{**k, 'map_location': 'cpu'})  # the files were saved on a graphics card
    from chatterbox.mtl_tts import ChatterboxMultilingualTTS
    M = ChatterboxMultilingualTTS.from_pretrained(device=torch.device('cpu'))
    def gen(text, ref, tx): return M.generate(text, language_id='es', audio_prompt_path=ref, cfg_weight=.5, exaggeration=.5).squeeze().cpu().numpy().astype(np.float32), M.sr
from faster_whisper import WhisperModel
W = WhisperModel('small', device='cpu', compute_type='int8'); rep = []
for k in SETS:
    for n, (s, c, q, x, sr, tx) in enumerate(refs(k)):
        ref = f'/tmp/{k}{n}.wav'; sf.write(ref, x / max(abs(x)) * .8, sr); sf.write(f'{out}/real-{k}{n}.wav', x / max(abs(x)) * .8, sr); parts = []
        for t in SAY:
            t0 = time.time()
            try: y, r = gen(t, ref, tx)
            except Exception as e: rep.append([engine, k, n, t, 'ERR ' + repr(e)[:200]]); print(rep[-1], flush=True); continue
            dt = time.time() - t0; y = y / max(1e-4, np.abs(y).max()) * .85; z = np.interp(np.arange(0, len(y), r / 16000), np.arange(len(y)), y).astype(np.float32); h = ' '.join(g.text for g in W.transcribe(z, language='es')[0]).strip()
            rep.append([engine, k, n, s, t, h, round(dt), round(len(y) / r, 1)]); print(rep[-1], flush=True); parts += [y, np.zeros(int(r * .7), np.float32)]
        if parts: sf.write('/tmp/b.wav', np.concatenate(parts), r); subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', '/tmp/b.wav', '-b:a', '96k', f'{out}/{engine}-{k}{n}.mp3'])
json.dump(rep, open(f'{out}/{engine}.json', 'w'), ensure_ascii=False, indent=0)
