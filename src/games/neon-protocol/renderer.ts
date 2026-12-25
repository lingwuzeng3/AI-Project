import { CHARACTERS } from './data';
import { GameEngine } from './engine';
import { Enemy, Pickup, Projectile } from './types';

export class CyberRenderer {
  private ctx: CanvasRenderingContext2D;
  private dpr = 1;
  private width = 1280;
  private height = 720;

  constructor(private canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.ctx = ctx;
    this.resize();
  }

  public resize(): { width: number; height: number } {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    return { width: this.width, height: this.height };
  }

  public render(engine: GameEngine, nowSec: number): void {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    // Clean deep tactical dark slate background
    ctx.fillStyle = '#050811';
    ctx.fillRect(0, 0, w, h);

    const shakeX =
      engine.shakeTime > 0 ? (Math.random() - 0.5) * 2 * engine.shakeIntensity : 0;
    const shakeY =
      engine.shakeTime > 0 ? (Math.random() - 0.5) * 2 * engine.shakeIntensity : 0;

    const camX = engine.mode === 'title' ? nowSec * 30 : engine.player.x;
    const camY = engine.mode === 'title' ? nowSec * 18 : engine.player.y;

    ctx.save();
    ctx.translate(w / 2 - camX + shakeX, h / 2 - camY + shakeY);

    this.drawCyberGrid(camX, camY, w, h);

    if (engine.mode === 'title') {
      this.drawTitleAmbient(camX, camY, nowSec);
      ctx.restore();
      return;
    }

    // Void trails (subtle under entities)
    for (const vt of engine.voidTrails) {
      const alpha = Math.max(0, vt.life / vt.maxLife) * 0.32;
      ctx.save();
      ctx.globalAlpha = alpha;
      const grad = ctx.createRadialGradient(vt.x, vt.y, 2, vt.x, vt.y, vt.radius);
      grad.addColorStop(0, '#ffd23f');
      grad.addColorStop(1, 'rgba(255, 210, 63, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(vt.x, vt.y, vt.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // EMP Aura
    if (engine.empAuraRadius > 0) {
      this.drawEmpAura(engine);
    }

    // Risk Shrines (interactive map beacons)
    for (const shrine of engine.shrines) {
      this.drawShrine(shrine, nowSec);
    }

    // Orbital Strike Hazard Zones (red filling danger circles)
    for (const hz of engine.hazards) {
      const progress = 1 - Math.max(0, hz.timer / hz.maxTimer);
      ctx.save();
      ctx.strokeStyle = '#ff2442';
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.65;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(hz.x, hz.y, hz.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Inner expanding fill showing detonation timing
      ctx.fillStyle = `rgba(255, 36, 66, ${0.14 + progress * 0.28})`;
      ctx.beginPath();
      ctx.arc(hz.x, hz.y, hz.radius * progress, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#ff8fa3';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(hz.x, hz.y, hz.radius * progress, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Pickups
    for (const item of engine.pickups) {
      if (Math.abs(item.x - camX) > w * 0.65 || Math.abs(item.y - camY) > h * 0.65) continue;
      this.drawPickup(item, nowSec);
    }

    // Shockwaves
    for (const sw of engine.shockwaves) {
      const alpha = Math.max(0, sw.life / sw.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha * 0.72;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = sw.lineWidth;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Telegraph warning lines (sniper & charger)
    for (const tg of engine.telegraphs) {
      ctx.save();
      ctx.strokeStyle = tg.color;
      ctx.globalAlpha = 0.35 + tg.progress * 0.6;
      ctx.lineWidth = 1.5 + tg.progress * 2.5;
      ctx.setLineDash([10, 6]);
      ctx.beginPath();
      ctx.moveTo(tg.x1, tg.y1);
      ctx.lineTo(tg.x2, tg.y2);
      ctx.stroke();
      ctx.restore();
    }

    // Friendly projectiles (drawn BEFORE enemies & enemy bullets so danger stays crisp!)
    for (const proj of engine.projectiles) {
      if (proj.fromPlayer) this.drawFriendlyProjectile(proj);
    }

    // Chain lightning arcs
    for (const arc of engine.arcs) {
      this.drawLightningArc(arc.points, arc.color, arc.life / arc.maxLife, arc.width);
    }

    // Orbital blades
    for (const blade of engine.getOrbitalBlades()) {
      this.drawOrbitalBlade(blade);
    }

    // Enemies
    for (const enemy of engine.enemies) {
      if (Math.abs(enemy.x - camX) > w * 0.65 + enemy.radius || Math.abs(enemy.y - camY) > h * 0.65 + enemy.radius) {
        continue;
      }
      this.drawEnemy(enemy, nowSec);
    }

    // Player & afterimages
    this.drawPlayer(engine, nowSec);

    // ENEMY PROJECTILES drawn ON TOP of everything with high-contrast crimson ring + core!
    for (const proj of engine.projectiles) {
      if (!proj.fromPlayer) this.drawEnemyProjectile(proj, nowSec);
    }

    // Particles
    for (const pt of engine.particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife) * 0.85;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      ctx.restore();
    }

    // Floating damage numbers
    for (const ft of engine.floatingTexts) {
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `800 ${ft.size}px "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#04060d';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    // Off-screen chest & boss indicators
    this.drawOffscreenIndicators(engine, camX, camY, w, h);

    ctx.restore();

    // Manual aim reticle (screen space)
    if (engine.manualAim && engine.mode === 'playing') {
      this.drawAimReticle(engine.mouseScreenX, engine.mouseScreenY, nowSec);
    }

    // Low-HP red vignette
    if (engine.mode === 'playing' && engine.player.hp / engine.player.maxHp < 0.32) {
      const pulse = 0.22 + Math.sin(nowSec * 8) * 0.1;
      const grad = ctx.createRadialGradient(
        w / 2,
        h / 2,
        Math.min(w, h) * 0.25,
        w / 2,
        h / 2,
        Math.max(w, h) * 0.7
      );
      grad.addColorStop(0, 'rgba(255, 36, 66, 0)');
      grad.addColorStop(1, `rgba(255, 36, 66, ${pulse})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }
  }

  private drawCyberGrid(camX: number, camY: number, w: number, h: number): void {
    const ctx = this.ctx;
    const gridSize = 68;
    const majorEvery = 4;

    const startX = Math.floor((camX - w / 2) / gridSize) * gridSize - gridSize;
    const endX = camX + w / 2 + gridSize;
    const startY = Math.floor((camY - h / 2) / gridSize) * gridSize - gridSize;
    const endY = camY + h / 2 + gridSize;

    ctx.lineWidth = 1;
    for (let x = startX; x <= endX; x += gridSize) {
      const isMajor = Math.round(x / gridSize) % majorEvery === 0;
      ctx.strokeStyle = isMajor ? 'rgba(56, 98, 148, 0.22)' : 'rgba(28, 44, 72, 0.16)';
      ctx.beginPath();
      ctx.moveTo(x, startY);
      ctx.lineTo(x, endY);
      ctx.stroke();
    }

    for (let y = startY; y <= endY; y += gridSize) {
      const isMajor = Math.round(y / gridSize) % majorEvery === 0;
      ctx.strokeStyle = isMajor ? 'rgba(56, 98, 148, 0.22)' : 'rgba(28, 44, 72, 0.16)';
      ctx.beginPath();
      ctx.moveTo(startX, y);
      ctx.lineTo(endX, y);
      ctx.stroke();
    }
  }

  private drawTitleAmbient(camX: number, camY: number, nowSec: number): void {
    const ctx = this.ctx;
    for (let i = 0; i < 14; i++) {
      const ang = nowSec * 0.22 + i * 1.1;
      const dist = 160 + (i % 5) * 90;
      const x = camX + Math.cos(ang) * dist;
      const y = camY + Math.sin(ang * 1.3) * dist * 0.6;
      const color = i % 3 === 0 ? '#00e5ff' : i % 3 === 1 ? '#ff2442' : '#38bdf8';
      ctx.save();
      ctx.globalAlpha = 0.24;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, 3.5 + (i % 3) * 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawEmpAura(engine: GameEngine): void {
    const ctx = this.ctx;
    const p = engine.player;
    const r = engine.empAuraRadius;
    const color = engine.empEvolved ? '#ffd23f' : '#00e5ff';

    ctx.save();
    const grad = ctx.createRadialGradient(p.x, p.y, r * 0.3, p.x, p.y, r);
    grad.addColorStop(0, 'rgba(0, 229, 255, 0.01)');
    grad.addColorStop(0.85, engine.empEvolved ? 'rgba(255, 210, 63, 0.08)' : 'rgba(0, 229, 255, 0.07)');
    grad.addColorStop(1, engine.empEvolved ? 'rgba(255, 210, 63, 0.22)' : 'rgba(0, 229, 255, 0.18)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = engine.empEvolved ? 2.2 : 1.5;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, engine.empPulsePhase * 0.25, engine.empPulsePhase * 0.25 + Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawPlayer(engine: GameEngine, nowSec: number): void {
    const ctx = this.ctx;
    const p = engine.player;
    const ch = CHARACTERS[engine.charId];

    // Matrix Overclock golden overdrive aura
    if (p.overclockActiveTimer > 0) {
      ctx.save();
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.55 + Math.sin(nowSec * 14) * 0.25;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 14 + Math.sin(nowSec * 10) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Dash afterimages
    for (const img of p.afterimages) {
      ctx.save();
      ctx.translate(img.x, img.y);
      ctx.rotate(img.angle);
      ctx.globalAlpha = img.alpha * 0.45;
      ctx.fillStyle = '#00e5ff';
      this.tracePlayerShape(ch.shape, p.radius);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    if (p.invulnTimer > 0 && Math.floor(nowSec * 22) % 2 === 0 && p.dashTimer <= 0) {
      ctx.globalAlpha = 0.45;
    }

    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);

    ctx.shadowBlur = 18;
    ctx.shadowColor = p.hitFlash > 0.2 ? '#ffffff' : ch.color;
    ctx.fillStyle = p.hitFlash > 0.2 ? '#ffffff' : '#091526';
    ctx.strokeStyle = p.hitFlash > 0.2 ? '#ffffff' : ch.color;
    ctx.lineWidth = 3;

    this.tracePlayerShape(ch.shape, p.radius);
    ctx.fill();
    ctx.stroke();

    // Crisp bright white center core for unmistakable player focus
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(3, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private tracePlayerShape(shape: 'diamond' | 'triangle' | 'hexagon' | 'octagon', r: number): void {
    const ctx = this.ctx;
    ctx.beginPath();
    if (shape === 'diamond') {
      ctx.moveTo(r * 1.25, 0);
      ctx.lineTo(0, r * 0.9);
      ctx.lineTo(-r * 1.05, 0);
      ctx.lineTo(0, -r * 0.9);
      ctx.closePath();
    } else if (shape === 'triangle') {
      ctx.moveTo(r * 1.3, 0);
      ctx.lineTo(-r, r * 0.95);
      ctx.lineTo(-r * 0.55, 0);
      ctx.lineTo(-r, -r * 0.95);
      ctx.closePath();
    } else {
      const sides = shape === 'hexagon' ? 6 : 8;
      for (let i = 0; i < sides; i++) {
        const a = (Math.PI * 2 * i) / sides;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    }
  }

  private drawEnemy(e: Enemy, nowSec: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(e.x, e.y);

    // Elite / Boss outer halo
    if (e.isBoss || e.isElite) {
      ctx.save();
      ctx.strokeStyle = e.isBoss ? '#ff2442' : '#ffd23f';
      ctx.globalAlpha = 0.55 + Math.sin(nowSec * 6) * 0.25;
      ctx.lineWidth = e.isBoss ? 3 : 2;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Warden speed-boost aura
    if (e.kind === 'warden') {
      ctx.save();
      ctx.strokeStyle = '#ff2442';
      ctx.globalAlpha = 0.22;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, 200, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Bomber proximity pulse ring
    if (e.kind === 'bomber') {
      ctx.save();
      ctx.strokeStyle = '#ff7a00';
      ctx.globalAlpha = 0.28 + Math.sin(nowSec * 14) * 0.2;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.rotate(e.isBoss ? nowSec * 1.1 : e.angle);
    const fill = e.hitFlash > 0.15 ? '#ffffff' : '#1c0810';
    const stroke = e.hitFlash > 0.15 ? '#ffffff' : e.color;

    ctx.shadowBlur = e.isBoss ? 22 : e.isElite ? 14 : 6;
    ctx.shadowColor = stroke;
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = e.isBoss ? 3.5 : 2.2;

    const r = e.radius;
    ctx.beginPath();
    if (e.kind === 'drone' || e.kind === 'miniSplitter') {
      ctx.moveTo(r, 0);
      ctx.lineTo(-r * 0.85, r * 0.8);
      ctx.lineTo(-r * 0.85, -r * 0.8);
      ctx.closePath();
    } else if (e.kind === 'dart' || e.kind === 'charger') {
      ctx.moveTo(r * 1.2, 0);
      ctx.lineTo(-r * 0.9, r * 0.75);
      ctx.lineTo(-r * 0.4, 0);
      ctx.lineTo(-r * 0.9, -r * 0.75);
      ctx.closePath();
    } else if (e.kind === 'tank') {
      ctx.rect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7);
    } else if (e.kind === 'bomber') {
      ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2);
    } else if (e.kind === 'sniper') {
      ctx.moveTo(r * 1.4, 0);
      ctx.lineTo(0, r * 0.65);
      ctx.lineTo(-r, 0);
      ctx.lineTo(0, -r * 0.65);
      ctx.closePath();
    } else if (e.kind === 'shooter' || e.kind === 'splitter') {
      const sides = e.kind === 'shooter' ? 5 : 6;
      for (let i = 0; i < sides; i++) {
        const a = (Math.PI * 2 * i) / sides;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
    } else {
      const pts = e.kind === 'omegaBoss' ? 12 : 8;
      for (let i = 0; i < pts; i++) {
        const a = (Math.PI * 2 * i) / pts;
        const rad = i % 2 === 0 ? r : r * 0.68;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = e.accent;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(2.5, r * 0.25), 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    if (!e.isBoss && e.isElite && e.hp < e.maxHp) {
      const bw = e.radius * 2.2;
      const bh = 4;
      const bx = e.x - bw / 2;
      const by = e.y - e.radius - 14;
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = '#ffd23f';
      ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), bh);
    }
  }

  private drawOrbitalBlade(blade: { x: number; y: number; radius: number; color: string; evolved: boolean; angle: number }): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(blade.x, blade.y);
    ctx.rotate(blade.angle * 3.5);
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = blade.color;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;

    const r = blade.radius;
    ctx.beginPath();
    const teeth = blade.evolved ? 6 : 4;
    for (let i = 0; i < teeth * 2; i++) {
      const a = (Math.PI * 2 * i) / (teeth * 2);
      const rad = i % 2 === 0 ? r : r * 0.45;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawFriendlyProjectile(p: Projectile): void {
    const ctx = this.ctx;

    // Subtle cool trail so player projectiles don't clutter screen
    if (p.trail.length > 1) {
      ctx.save();
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1.5, p.radius * 0.5);
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.22;
      ctx.beginPath();
      ctx.moveTo(p.trail[0].x, p.trail[0].y);
      for (let i = 1; i < p.trail.length; i++) {
        ctx.lineTo(p.trail[i].x, p.trail[i].y);
      }
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.globalAlpha = 0.82;

    if (p.kind === 'pulse' || p.kind === 'rail') {
      const len = p.kind === 'rail' ? p.radius * 3.4 : p.radius * 2.2;
      ctx.fillStyle = '#e0faff';
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-len / 2, -p.radius * 0.48, len, p.radius * 0.96, p.radius);
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'seeker' || p.kind === 'torpedo') {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(p.radius * 1.4, 0);
      ctx.lineTo(-p.radius, p.radius * 0.72);
      ctx.lineTo(-p.radius * 0.4, 0);
      ctx.lineTo(-p.radius, -p.radius * 0.72);
      ctx.closePath();
      ctx.fill();
    } else if (p.kind === 'chakram' || p.kind === 'voidDisc') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.kind === 'voidDisc' ? 4 : 3;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 0.55, 0, Math.PI * 1.3);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawEnemyProjectile(p: Projectile, nowSec: number): void {
    const ctx = this.ctx;
    const pulse = 1 + Math.sin(nowSec * 18 + p.id) * 0.12;

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);

    if (p.kind === 'enemyFastBolt') {
      // High-visibility crimson sniper bolt
      ctx.shadowBlur = 18;
      ctx.shadowColor = '#ff2442';
      ctx.fillStyle = '#ff2442';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-p.radius * 2.6, -p.radius * 0.65, p.radius * 5.2, p.radius * 1.3, p.radius);
      ctx.fill();
      ctx.stroke();
    } else {
      // Unmistakable Danger Orb: outer crimson halo + thick red ring + dark core + white center dot
      ctx.scale(pulse, pulse);
      ctx.shadowBlur = 16;
      ctx.shadowColor = '#ff2442';

      // Outer danger ring
      ctx.fillStyle = '#29030b';
      ctx.strokeStyle = '#ff2442';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Inner bright danger dot
      ctx.fillStyle = '#ffccd5';
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 0.38, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawLightningArc(
    points: Array<{ x: number; y: number }>,
    color: string,
    alpha: number,
    width: number
  ): void {
    if (points.length < 2) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha) * 0.85;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      const prev = points[i - 1];
      const curr = points[i];
      const midX = (prev.x + curr.x) / 2 + (Math.random() - 0.5) * 22;
      const midY = (prev.y + curr.y) / 2 + (Math.random() - 0.5) * 22;
      ctx.lineTo(midX, midY);
      ctx.lineTo(curr.x, curr.y);
    }
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1, width * 0.35);
    ctx.stroke();
    ctx.restore();
  }

  private drawPickup(item: Pickup, nowSec: number): void {
    const ctx = this.ctx;
    const bob = Math.sin(item.bobPhase) * 2.5;
    ctx.save();
    ctx.translate(item.x, item.y + bob);

    if (item.kind === 'xp' || item.kind === 'xpLarge') {
      const r = item.kind === 'xpLarge' ? 6.5 : 4.5;
      const color = item.kind === 'xpLarge' ? '#22ffaa' : '#38bdf8';
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.8, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r * 0.8, 0);
      ctx.closePath();
      ctx.fill();
    } else if (item.kind === 'shard') {
      ctx.fillStyle = '#ffd23f';
      ctx.shadowBlur = 10;
      ctx.shadowColor = '#ffd23f';
      ctx.beginPath();
      ctx.moveTo(0, -7.5);
      ctx.lineTo(5.5, 0);
      ctx.lineTo(0, 7.5);
      ctx.lineTo(-5.5, 0);
      ctx.closePath();
      ctx.fill();
    } else if (item.kind === 'heal') {
      ctx.fillStyle = '#22ffaa';
      ctx.shadowBlur = 10;
      ctx.shadowColor = '#22ffaa';
      ctx.fillRect(-3, -8, 6, 16);
      ctx.fillRect(-8, -3, 16, 6);
    } else if (item.kind === 'magnet') {
      ctx.strokeStyle = '#00e5ff';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (item.kind === 'chest') {
      const pulse = 1 + Math.sin(nowSec * 7) * 0.1;
      ctx.scale(pulse, pulse);
      ctx.shadowBlur = 20;
      ctx.shadowColor = '#ffd23f';
      ctx.fillStyle = '#241804';
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-14, -12, 28, 24, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffd23f';
      ctx.fillRect(-14, -2, 28, 4);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawOffscreenIndicators(
    engine: GameEngine,
    camX: number,
    camY: number,
    w: number,
    h: number
  ): void {
    const targets: Array<{ x: number; y: number; color: string }> = [];
    for (const item of engine.pickups) {
      if (item.kind === 'chest') targets.push({ x: item.x, y: item.y, color: '#ffd23f' });
    }
    for (const shrine of engine.shrines) {
      targets.push({ x: shrine.x, y: shrine.y, color: shrine.color });
    }
    if (engine.activeBoss && engine.activeBoss.hp > 0) {
      targets.push({ x: engine.activeBoss.x, y: engine.activeBoss.y, color: '#ff2442' });
    }

    const padX = w / 2 - 42;
    const padY = h / 2 - 64;
    for (const t of targets) {
      const dx = t.x - camX;
      const dy = t.y - camY;
      if (Math.abs(dx) < padX && Math.abs(dy) < padY) continue;
      const ang = Math.atan2(dy, dx);
      const scale = Math.min(padX / Math.max(1, Math.abs(dx)), padY / Math.max(1, Math.abs(dy)));
      const ix = camX + dx * scale;
      const iy = camY + dy * scale;

      const ctx = this.ctx;
      ctx.save();
      ctx.translate(ix, iy);
      ctx.rotate(ang);
      ctx.fillStyle = t.color;
      ctx.shadowBlur = 12;
      ctx.shadowColor = t.color;
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(-8, 7);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-8, -7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  private drawShrine(shrine: { x: number; y: number; radius: number; progress: number; label: string; desc: string; color: string }, nowSec: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(shrine.x, shrine.y);

    // Outer beacon ring
    ctx.strokeStyle = shrine.color;
    ctx.globalAlpha = 0.45 + Math.sin(nowSec * 5) * 0.2;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, shrine.radius, nowSec * 0.6, nowSec * 0.6 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Fill progress arc
    if (shrine.progress > 0) {
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, shrine.radius - 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * shrine.progress);
      ctx.stroke();
    }

    // Center diamond icon
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = shrine.color;
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(10, 0);
    ctx.lineTo(0, 12);
    ctx.lineTo(-10, 0);
    ctx.closePath();
    ctx.fill();

    // Label
    ctx.font = '800 12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = shrine.color;
    ctx.fillText(shrine.label, 0, -shrine.radius - 18);
    ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#dbeafe';
    ctx.fillText(shrine.desc, 0, -shrine.radius - 5);

    ctx.restore();
  }

  private drawAimReticle(x: number, y: number, nowSec: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(nowSec * 1.5);
    ctx.strokeStyle = '#00e5ff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.lineTo(-8, 0);
    ctx.moveTo(8, 0);
    ctx.lineTo(18, 0);
    ctx.moveTo(0, -18);
    ctx.lineTo(0, -8);
    ctx.moveTo(0, 8);
    ctx.lineTo(0, 18);
    ctx.stroke();
    ctx.restore();
  }
}
