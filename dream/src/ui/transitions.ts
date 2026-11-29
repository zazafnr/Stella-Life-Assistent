// Einschlafen und Aufwachen: weiße Blende über der Website, Augenlider, Unschärfe.

export const ease = {
  inOut: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  out: (t: number) => 1 - Math.pow(1 - t, 3),
  in: (t: number) => t * t * t,
  sine: (t: number) => 0.5 - Math.cos(t * Math.PI) / 2,
};

export function tween(ms: number, fn: (t: number) => void, curve: (t: number) => number = ease.inOut): Promise<void> {
  return new Promise((done) => {
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / ms);
      fn(curve(t));
      if (t < 1) requestAnimationFrame(step); else done();
    };
    requestAnimationFrame(step);
  });
}

export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Augenlider: 0 = geschlossen, 1 = ganz offen. Gezeichnet als dunkle Fläche mit weich ausgeschnittener Ellipse. */
export class Lids {
  private ctx: CanvasRenderingContext2D;
  open = 0;
  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
    this.resize();
  }
  resize() {
    if (innerWidth < 2 || innerHeight < 2) return;
    const dpr = Math.min(devicePixelRatio, 1.5);
    this.canvas.width = Math.round(innerWidth * dpr);
    this.canvas.height = Math.round(innerHeight * dpr);
    this.draw(this.open);
  }
  draw(o: number) {
    this.open = o;
    const { width: w, height: h } = this.canvas;
    const c = this.ctx;
    c.clearRect(0, 0, w, h);
    if (o >= 0.999) return;
    // warm-dunkel, wie Licht durch geschlossene Lider
    const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.7);
    g.addColorStop(0, `rgba(58,22,18,1)`);
    g.addColorStop(1, `rgba(14,6,6,1)`);
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    if (o <= 0.001) return;
    // Ellipse aus dem Dunkel schneiden, Rand weich
    c.globalCompositeOperation = 'destination-out';
    const ry = Math.max(1, o * h * 0.85);
    const rx = w * (0.55 + o * 0.45);
    c.save();
    c.translate(w / 2, h / 2);
    c.scale(1, ry / rx);
    const soft = c.createRadialGradient(0, 0, rx * 0.55, 0, 0, rx);
    soft.addColorStop(0, 'rgba(0,0,0,1)');
    soft.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = soft;
    c.beginPath();
    c.arc(0, 0, rx, 0, Math.PI * 2);
    c.fill();
    c.restore();
    c.globalCompositeOperation = 'source-over';
  }
}

/** Die Website hinter dem Traum weichzeichnen und aufhellen (beim Einschlafen). `bright` = wie stark sie dabei heller wird. */
export function blurPage(amount: number, bright = 0.6) {
  for (const el of Array.from(document.body.children) as HTMLElement[]) {
    if (el.id === 'dream-root' || el.tagName === 'SCRIPT') continue;
    el.style.filter = amount > 0 ? `blur(${(amount * 14).toFixed(1)}px) brightness(${(1 + amount * bright).toFixed(2)})` : '';
    el.style.transition = 'none';
  }
}
