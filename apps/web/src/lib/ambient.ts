// Musica de fundo do site. O arquivo e gerado por scripts/som-ambiente.py (musica original).
const SRC = new URL("../assets/som-ambiente.mp3", import.meta.url).href;

const PAD = 1;            // segundos de sobra em cada ponta do arquivo
const LOOP = 80;          // miolo que repete sem emenda
const VOLUME = 0.08;      // so um fundo: por volta de -40 LUFS (um video comum fica em -14)
const PULSE = 0.3;        // o volume respira entre 70% e 100%
const PULSE_SECONDS = 10; // uma respiracao calma; tambem e a duracao de cada acorde

/** Toca a musica em volta, com entrada gradual. O navegador pode segurar o som ate o primeiro clique ou toque. */
export class Ambient {
  private ctx: AudioContext | null = null;
  private fade: GainNode | null = null;
  private loading: Promise<void> | null = null;
  private wanted = false;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(private onChange: (playing: boolean) => void) {}

  /** Chamar dentro de um clique ou toque libera o som quando o navegador o segurou. */
  play() {
    this.wanted = true;
    clearTimeout(this.timer);
    try { this.ctx ??= this.open(); } catch { return; }
    if (this.ctx.state === "running") void this.sound();
    else this.ctx.resume().catch(() => { /* ainda sem clique: tenta de novo no proximo */ });
  }

  pause() {
    this.wanted = false;
    this.onChange(false);
    if (!this.ctx) return;
    this.ramp(0, 0.8);
    this.timer = setTimeout(() => { if (!this.wanted) void this.ctx?.suspend().catch(() => {}); }, 900);
  }

  private open() {
    // No iPhone, "ambient" respeita a chave do silencioso e nao interrompe a musica que a pessoa ja ouve.
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (session) session.type = "ambient";
    const ctx = new AudioContext({ latencyHint: "playback" });
    ctx.onstatechange = () => {
      if (ctx.state === "running") { if (this.wanted) void this.sound(); }
      else this.onChange(false);
    };
    return ctx;
  }

  private async sound() {
    this.onChange(true);
    try { await (this.loading ??= this.load(this.ctx!)); }
    catch { this.loading = null; this.wanted = false; this.onChange(false); return; }
    if (this.wanted) this.ramp(VOLUME, 8);
  }

  /** So baixa o arquivo quando o som vai mesmo tocar. */
  private async load(ctx: AudioContext) {
    const res = await fetch(SRC);
    if (!res.ok) throw new Error(`som ${res.status}`);
    const buffer = await ctx.decodeAudioData(await res.arrayBuffer());

    const fade = ctx.createGain(); fade.gain.value = 0;
    const pulse = ctx.createGain(); pulse.gain.value = 1 - PULSE / 2;
    const depth = ctx.createGain(); depth.gain.value = PULSE / 2;
    const breath = ctx.createOscillator(); breath.frequency.value = 1 / PULSE_SECONDS;
    breath.connect(depth).connect(pulse.gain);

    const music = ctx.createBufferSource();
    music.buffer = buffer; music.loop = true; music.loopStart = PAD; music.loopEnd = PAD + LOOP;
    music.connect(pulse).connect(fade).connect(ctx.destination);

    const at = ctx.currentTime + 0.05;
    breath.start(at); music.start(at, PAD);
    this.fade = fade;
  }

  private ramp(to: number, seconds: number) {
    if (!this.ctx || !this.fade) return;
    const { gain } = this.fade, now = this.ctx.currentTime, from = gain.value;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(from, now);
    gain.linearRampToValueAtTime(to, now + seconds);
  }
}
