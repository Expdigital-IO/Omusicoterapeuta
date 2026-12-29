"""Compoe e gera a musica de fundo do site (src/assets/som-ambiente.mp3).

Musica original, sintetizada aqui do zero: sem samples nem gravacoes de terceiros, entao pode
tocar num site que vende. Violao de nylon, piano de feltro e uma cama de som quente, em re maior.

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
hz = lambda m: 440.0 * 2 ** ((m - 69) / 12)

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
    """Piano de feltro: ataque macio, poucos harmonicos, duas cordas quase iguais."""
    f = hz(m); dur = 7.0; n = int(dur * SR); t = np.arange(n) / SR; out = np.zeros(n)
    tau = 2.6 * 2 ** ((60 - m) / 18)
    for k in range(1, 11):
        fk = k * f * np.sqrt(1 + 3e-4 * k * k)
        if fk > 5000: break
        amp = k ** -1.25 * np.exp(-(k - 1) * (.62 - .22 * vel)) * (.35 + abs(np.sin(np.pi * k / 7.3)))
        env = .72 * np.exp(-t * (1 + .55 * k) / tau * 1.6) + .28 * np.exp(-t * (1 + .3 * k) / tau * .45)
        for c in (-.35, .4):
            out += amp * env * np.sin(2 * np.pi * fk * 2 ** (c / 1200) * t + rng.uniform(0, .6))
    felt = np.convolve(rng.standard_normal(int(.09 * SR)), np.hanning(260), "same")
    out[:len(felt)] += felt / np.abs(felt).max() * .10 * np.exp(-np.arange(len(felt)) / SR / .02)
    return out * rise(n, .012) * fall(n, 1.2) * vel

def nylon(m, vel):
    """Violao de nylon dedilhado perto da boca: harmonicos altos somem rapido."""
    f = hz(m); dur = 5.0; n = int(dur * SR); t = np.arange(n) / SR; out = np.zeros(n)
    tau = 1.9 * 2 ** ((55 - m) / 24)
    for k in range(1, 15):
        fk = k * f * np.sqrt(1 + 6e-5 * k * k)
        if fk > 5500: break
        amp = np.sin(np.pi * k * .27) / k ** 1.35 * np.exp(-(k - 1) * .16)
        out += amp * np.exp(-t * (1 + .42 * (k - 1)) / tau) * np.sin(2 * np.pi * fk * t)
    return out * rise(n, .005) * fall(n, .8) * vel

def pad(m, dur):
    """Cama de som: varias vozes levemente desafinadas que entram e saem devagar."""
    f = hz(m); n = int(dur * SR); t = np.arange(n) / SR; out = np.zeros((2, n))
    for v in range(6):
        c = rng.uniform(-7, 7); a = rng.uniform(0, 2 * np.pi); side = v / 5
        drift = 1 + .0009 * np.sin(2 * np.pi * rng.uniform(.08, .2) * t + a)
        ph = 2 * np.pi * np.cumsum(f * 2 ** (c / 1200) * drift) / SR
        tone = sum(k ** -2.1 * np.sin(k * ph + rng.uniform(0, 6.28)) for k in range(1, 7) if k * f < 2600)
        breath = 1 + .18 * np.sin(2 * np.pi * rng.uniform(.05, .13) * t + a)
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
    [(0, 0), (2, 1), (3, 2), (5, 3), (7, 4), (9, 2), (11, 3), (14, 1)],
    [(0, 0), (2, 2), (4, 3), (5, 1), (8, 4), (10, 3), (13, 2)],
    [(0, 0), (3, 1), (4, 2), (6, 4), (8, 3), (11, 2), (12, 1), (15, 3)],
]
# melodia do piano: (acorde, tempo, nota, forca). Bastante silencio entre as frases.
TUNE = [
    (0, 2, 69, .62), (0, 3, 74, .60), (0, 4, 76, .72), (1, 0, 78, .58), (1, 1, 76, .50), (1, 2, 74, .60),
    (1, 5, 71, .46), (2, 2, 73, .52), (2, 3, 74, .56), (2, 4, 78, .66), (3, 0, 76, .56), (3, 3, 73, .50), (3, 4, 71, .52),
    (4, 2, 69, .52), (4, 3, 74, .58), (4, 4, 81, .56), (4, 6, 78, .52), (5, 0, 76, .50), (5, 2, 74, .58), (5, 5, 71, .46),
    (6, 1, 71, .48), (6, 2, 74, .54), (6, 4, 78, .60), (6, 5, 76, .52), (7, 1, 74, .50), (7, 4, 71, .46), (7, 5, 69, .42),
]

dry, wet = np.zeros((2, N)), np.zeros((2, N))
for i, (bass, chord, arp) in enumerate(SONG):
    at = i * CHORD * BEAT
    for m in chord:
        p = pad(m, CHORD * BEAT + 4.4)
        for ch in (0, 1):
            idx = (int((at - 1.2) * SR) + np.arange(p.shape[1])) % N
            np.add.at(dry[ch], idx, p[ch] * .019); np.add.at(wet[ch], idx, p[ch] * .021)
    n = int((CHORD * BEAT + 3) * SR); t = np.arange(n) / SR; f = hz(bass)
    low = (np.sin(2 * np.pi * f * t) + .35 * np.sin(4 * np.pi * f * t) + .10 * np.sin(6 * np.pi * f * t)) * rise(n, 1.4) * fall(n, 3.4)
    put(dry, low, at - .3, 0, .050)
    for pos, k in PICK[i % 3]:
        when = at + pos * BEAT / 2 + rng.normal(0, .011); vel = rng.uniform(.62, .85) * (1.12 if pos == 0 else 1)
        s = nylon(arp[k], vel); put(dry, s, when, -.32, .150); put(wet, s, when, -.45, .085)
for c, b, m, vel in TUNE:
    when = (c * CHORD + b) * BEAT + rng.normal(.012, .010)
    s = piano(m, vel); put(dry, s, when, .22, .165); put(wet, s, when, .35, .150)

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
    X *= 1 / np.sqrt(1 + (F / 5200) ** 4) * (F ** 2 / (F ** 2 + 38 ** 2))   # sem brilho nem subgrave
    X *= 1 - .22 * np.exp(-((np.log2(np.maximum(F, 1) / 260)) ** 2) / .5)    # tira o "abafado" em 260 Hz
    mix[ch] = np.fft.irfft(X, N)
mid, side = (mix[0] + mix[1]) / 2, (mix[0] - mix[1]) / 2                  # estereo contido: soa igual no celular (mono)
mix = np.stack([mid + .6 * side, mid - .6 * side])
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
