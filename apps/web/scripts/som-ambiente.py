"""Compoe e gera a musica de fundo do site (src/assets/som-ambiente.mp3).

Musica original, sintetizada aqui do zero: sem samples nem gravacoes de terceiros, entao pode
tocar num site que vende. Uma cama de som quente na frente, com piano de feltro e violao bem macios por
cima, em do maior. Tudo no registro medio-grave, com ataques lentos e sem agudos.

Tudo e somado em um circulo de LOOP segundos (caudas e reverb do fim caem no comeco), por isso a
repeticao nao tem emenda. O arquivo leva PAD segundos a mais em cada ponta; o player repete so o
miolo (ver components/ambient-sound.tsx).

Uso: python3 scripts/som-ambiente.py   (precisa de numpy e ffmpeg)
"""
import subprocess, wave
from pathlib import Path
import numpy as np

SR, BEAT, CHORD = 44100, 1.25, 8          # 48 bpm, cada acorde dura 8 tempos = 10 s
LOOP, PAD = 80, 1
N = SR * LOOP
rng = np.random.default_rng(7)
DOWN = 2                                 # as notas abaixo estao em re; tudo soa 2 semitons mais grave
hz = lambda m: 440.0 * 2 ** ((m - DOWN - 69) / 12)

def put(bus, mono, at, pan, gain=1.0):
    """Soma um som no circulo, com volta ao comeco e posicao no estereo (-1 a 1)."""
    i = (int(at * SR) + np.arange(len(mono))) % N
    a = (pan + 1) * np.pi / 4
    np.add.at(bus[0], i, mono * gain * np.cos(a))
    np.add.at(bus[1], i, mono * gain * np.sin(a))

def rise(n, sec):
    k = min(n, int(sec * SR)); e = np.ones(n); e[:k] = .5 - .5 * np.cos(np.pi * np.arange(k) / k); return e

def fall(n, sec):
    return rise(n, sec)[::-1]

def piano(m, vel):
    """Piano de feltro: a nota aparece em vez de bater, com poucos harmonicos e duas cordas quase iguais."""
    f = hz(m); dur = 7.0; n = int(dur * SR); t = np.arange(n) / SR; out = np.zeros(n)
    tau = 2.6 * 2 ** ((60 - m) / 18)
    for k in range(1, 11):
        fk = k * f * np.sqrt(1 + 3e-4 * k * k)
        if fk > 5000: break
        amp = k ** -1.6 * np.exp(-(k - 1) * (.95 - .20 * vel)) * (.35 + abs(np.sin(np.pi * k / 7.3)))
        env = .72 * np.exp(-t * (1 + .55 * k) / tau * 1.6) + .28 * np.exp(-t * (1 + .3 * k) / tau * .45)
        for c in (-.35, .4):
            out += amp * env * np.sin(2 * np.pi * fk * 2 ** (c / 1200) * t + rng.uniform(0, .6))
    return out * rise(n, .055) * fall(n, 1.6) * vel

def nylon(m, vel):
    """Violao de nylon tocado com a polpa do dedo, quase so o corpo da nota."""
    f = hz(m); dur = 5.0; n = int(dur * SR); t = np.arange(n) / SR; out = np.zeros(n)
    tau = 1.9 * 2 ** ((55 - m) / 24)
    for k in range(1, 15):
        fk = k * f * np.sqrt(1 + 6e-5 * k * k)
        if fk > 5500: break
        amp = np.sin(np.pi * k * .27) / k ** 1.7 * np.exp(-(k - 1) * .42)
        out += amp * np.exp(-t * (1 + .42 * (k - 1)) / tau) * np.sin(2 * np.pi * fk * t)
    return out * rise(n, .030) * fall(n, 1.4) * vel

def pad(m, dur):
    """Cama de som: uma voz firme no centro e quatro bem fracas em volta, que entram e saem devagar."""
    f = hz(m); n = int(dur * SR); t = np.arange(n) / SR; out = np.zeros((2, n))
    for v in range(5):
        c = (0, -5, 5, -3, 3)[v]; a = rng.uniform(0, 2 * np.pi); side = (.5, 0, 1, .8, .2)[v]; level = 1.7 if v == 0 else .3
        drift = 1 + .0009 * np.sin(2 * np.pi * rng.uniform(.08, .2) * t + a)
        ph = 2 * np.pi * np.cumsum(f * 2 ** (c / 1200) * drift) / SR
        tone = sum(k ** -2.5 * np.sin(k * ph + rng.uniform(0, 6.28)) for k in range(1, 6) if k * f < 1500)
        breath = level * (1 + .10 * np.sin(2 * np.pi * rng.uniform(.05, .13) * t + a))
        out[0] += tone * breath * np.cos(side * np.pi / 2); out[1] += tone * breath * np.sin(side * np.pi / 2)
    return out * rise(n, 3.6) * fall(n, 4.4)

# (baixo, cama, notas do dedilhado): Dmaj9 Gmaj9 Bm11 Aadd9 | D/F# Gmaj7 Em9 A9sus4 -> volta ao Dmaj9
SONG = [
    (38, (57, 61, 64, 66), (50, 57, 61, 64, 66)),
    (43, (59, 62, 66, 69), (55, 59, 62, 66, 69)),
    (35, (57, 62, 64, 66), (47, 54, 57, 62, 64)),
    (45, (57, 61, 64, 71), (52, 57, 59, 61, 64)),
    (42, (57, 62, 64, 66), (54, 57, 62, 64, 69)),
    (43, (59, 62, 66, 69), (55, 59, 62, 66, 67)),
    (40, (55, 59, 62, 66), (52, 55, 59, 62, 66)),
    (45, (55, 59, 62, 64), (57, 59, 62, 64, 67)),
]
# colcheias do dedilhado: (posicao em 16, indice da nota). Alterna para nao soar mecanico.
PICK = [
    [(0, 0), (3, 1), (6, 2), (9, 3), (12, 2)],
    [(0, 0), (4, 2), (7, 1), (10, 3)],
    [(0, 0), (3, 1), (5, 2), (8, 3), (13, 1)],
]
# melodia do piano: (acorde, tempo, nota, forca). Poucas notas, em passos curtos, com muito silencio.
TUNE = [
    (0, 2, 69, .50), (0, 4, 74, .52), (1, 0, 74, .40), (1, 2, 71, .46),
    (2, 2, 69, .44), (2, 4, 74, .50), (3, 1, 73, .36), (3, 4, 71, .44),
    (4, 2, 69, .46), (4, 4, 76, .48), (5, 0, 74, .46), (5, 3, 71, .44),
    (6, 2, 71, .44), (6, 4, 74, .46), (7, 2, 71, .42), (7, 5, 69, .40),
]

dry, wet = np.zeros((2, N)), np.zeros((2, N))
for i, (bass, chord, arp) in enumerate(SONG):
    at = i * CHORD * BEAT
    for m in chord:
        p = pad(m, CHORD * BEAT + 4.4)
        for ch in (0, 1):
            idx = (int((at - 1.2) * SR) + np.arange(p.shape[1])) % N
            np.add.at(dry[ch], idx, p[ch] * .034); np.add.at(wet[ch], idx, p[ch] * .034)
    n = int((CHORD * BEAT + 3) * SR); t = np.arange(n) / SR; f = hz(bass)
    low = (np.sin(2 * np.pi * f * t) + .35 * np.sin(4 * np.pi * f * t) + .10 * np.sin(6 * np.pi * f * t)) * rise(n, 1.4) * fall(n, 3.4)
    put(dry, low, at - .3, 0, .050)
    for pos, k in PICK[i % 3]:
        when = at + pos * BEAT / 2 + rng.normal(0, .011); vel = rng.uniform(.62, .80)
        s = nylon(arp[k], vel); put(dry, s, when, -.25, .085); put(wet, s, when, -.40, .100)
for c, b, m, vel in TUNE:
    when = (c * CHORD + b) * BEAT + rng.normal(.012, .010)
    s = piano(m, vel); put(dry, s, when, .15, .100); put(wet, s, when, .30, .150)

# Reverb de sala grande e macia, em convolucao circular; agudos morrem primeiro.
F = np.fft.rfftfreq(N, 1 / SR)
def tail(seed):
    r = np.random.default_rng(seed); n = int(5 * SR); t = np.arange(n) / SR; out = np.zeros(N)
    spec = np.fft.rfft(r.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR)
    for lo, hi, rt in ((120, 500, 4.2), (500, 1500, 3.4), (1500, 3500, 2.2), (3500, 6500, 1.1)):
        band = np.fft.irfft(spec * ((f >= lo) & (f < hi)), n)
        out[:n] += band * 10 ** (-3 * t / rt)
    out = np.roll(out * rise(N, .03), int(.028 * SR))
    return np.fft.rfft(out / np.sqrt((out ** 2).sum()))
mix = np.empty((2, N))
for ch in (0, 1):
    X = np.fft.rfft(dry[ch]) + .85 * np.fft.rfft(wet[ch]) * tail(11 + ch)
    X *= 1 / np.sqrt(1 + (F / 1800) ** 4) * (F ** 2 / (F ** 2 + 38 ** 2))   # sem brilho nem subgrave
    X *= 1 - .25 * np.exp(-((np.log2(np.maximum(F, 1) / 230)) ** 2) / .6)    # macio sem ficar embolado
    mix[ch] = np.fft.irfft(X, N)
mid, side = (mix[0] + mix[1]) / 2, (mix[0] - mix[1]) / 2                  # estereo contido: soa igual no celular (mono)
mix = np.stack([mid + .6 * side, mid - .6 * side])
# Nivel parejo: um ganho bem lento segura os trechos mais cheios, para nenhum saltar do fundo.
slow = np.exp(-.5 * (F * 2 * np.pi * 1.2) ** 2)                            # janela de ~3 s, circular
power = np.fft.irfft(np.fft.rfft((mix ** 2).mean(0)) * slow, N).clip(1e-12)
mix *= (power / power.mean()) ** -.35
mix *= .5 / np.abs(mix).max()
mix = np.tanh(mix * 1.15) / 1.15

full = np.concatenate([mix[:, -PAD * SR:], mix, mix[:, :PAD * SR]], axis=1)
wav, out = Path("/tmp/som-ambiente.wav"), Path(__file__).resolve().parent.parent / "src/assets/som-ambiente.mp3"
with wave.open(str(wav), "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((full.T * 32767 + rng.uniform(-.5, .5, full.T.shape)).round().astype("<i2").tobytes())
subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", wav, "-af", "volume=0dB", "-c:a", "libmp3lame", "-b:a", "80k",
                "-metadata", "title=Som ambiente", "-metadata", "artist=O Musico Terapeuta", out], check=True)
print(out, out.stat().st_size // 1024, "KB")
