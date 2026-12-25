import './style.css';
import { SoundEngine } from './game/audio';
import { GameEngine } from './game/engine';
import { CyberRenderer } from './game/renderer';
import { loadSave } from './game/save';
import { GameUI } from './game/ui';

function bootstrap(): void {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
  if (!canvas) throw new Error('Missing #game-canvas');

  const save = loadSave();
  const sound = new SoundEngine();
  sound.configure(
    save.audio.sfxEnabled,
    save.audio.sfxVolume,
    save.audio.bgmEnabled,
    save.audio.bgmVolume
  );

  // Unlock Web Audio immediately on any first user gesture
  const unlockAudio = () => sound.unlock();
  window.addEventListener('pointerdown', unlockAudio, { passive: true });
  window.addEventListener('keydown', unlockAudio, { passive: true });

  let ui: GameUI | null = null;

  const engine = new GameEngine(save, sound, {
    onLevelUp: (options) => ui?.showLevelUp(options),
    onChestOpen: (rewards) => ui?.showChest(rewards),
    onBanner: (text, color) => ui?.showBanner(text, color),
    onVictory: () => ui?.showEndScreen(true),
    onGameOver: () => ui?.showEndScreen(false),
    onHudUpdate: () => ui?.updateHud(),
  });

  const renderer = new CyberRenderer(canvas);
  const size = renderer.resize();
  engine.setViewport(size.width, size.height);

  ui = new GameUI(engine, save, sound);

  window.addEventListener('resize', () => {
    const next = renderer.resize();
    engine.setViewport(next.width, next.height);
  });

  window.addEventListener('keydown', (e) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) {
      ui?.handleShortcut(e.code);
    }
    engine.setKey(e.code, true);
  });

  window.addEventListener('keyup', (e) => {
    engine.setKey(e.code, false);
  });

  window.addEventListener('blur', () => {
    engine.clearKeys();
  });

  window.addEventListener('mousemove', (e) => {
    engine.setMouseScreen(e.clientX, e.clientY);
  });

  // Left click on canvas = Dash, Right click on canvas = EMP Nova
  canvas.addEventListener('mousedown', (e) => {
    sound.unlock();
    if (e.button === 0 || e.button === 2) {
      engine.setMouseScreen(e.clientX, e.clientY);
      engine.handleCanvasMouseDown(e.button);
    }
  });

  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
  });

  let lastTime = performance.now();
  const loop = (now: number) => {
    const dt = (now - lastTime) / 1000;
    lastTime = now;
    engine.update(dt);
    renderer.render(engine, now / 1000);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

bootstrap();
