import { getExhaustAnchors } from '../data/exhaustAnchors.js?v=nos-review-1';

export const NOS_FRAME_SECONDS = 0.1;
export const NOS_FADE_SECONDS = 0.14;
const IGNITION_SECONDS = 0.18;
const FRAME_W = 40;
const FRAME_H = 16;
const FRAME_COUNT = 8;
const TEXTURE = 'nosExhaustPixelAtlasV2';

// The three visual levels match the existing 35 / 50 / 75 hp workshop shots.
// Nonstandard/legacy power maps to the nearest authored tier. Bottle size,
// remaining shots and difficulty must never choose the flame appearance.
export function getNosFlameLevel(powerHp) {
  const hp = Number(powerHp);
  if (!Number.isFinite(hp) || hp <= 0) return 0;
  return hp < 42.5 ? 1 : hp < 62.5 ? 2 : 3;
}

const STYLES = {
  1: { lengthScale: .75, widthScale: .85, burst: .18, burstWidth: .08,
    lengths: [32, 34, 32, 33, 34, 32, 33, 32], wobble: .8, edge: .4, brightness: .95,
    palette: ['#4653a5', '#4278de', '#50b8fa', '#a0dfff', '#edf9ff'] },
  // Level 2 deliberately preserves R830's original frame art and scale.
  2: { lengthScale: 1, widthScale: 1, burst: .28, burstWidth: .13,
    lengths: [31, 35, 29, 33, 36, 30, 34, 32], wobble: 1.5, edge: .8, brightness: .91,
    palette: ['#4937a5', '#426df4', '#45b9ff', '#a0edff', '#f1fcff'] },
  3: { lengthScale: 1.35, widthScale: 1.2, burst: .40, burstWidth: .19,
    lengths: [30, 36, 28, 34, 37, 29, 36, 32], wobble: 2.2, edge: 1.3, brightness: .87,
    palette: ['#923cd2', '#6556ff', '#48c4ff', '#b6efff', '#ffffff'] },
};

const frameName = (level, frame) => level + ':' + frame;

// One tiny atlas shared across all races. Build once, never allocate particles,
// textures or Graphics commands while racing. The rightmost pixel is the
// outlet, so changing flame length never moves the ignition point.
export function ensureNosExhaustTexture(scene) {
  if (scene.textures.exists(TEXTURE)) return TEXTURE;
  // All 24 frames occupy a single 320×48 atlas (60 KiB RGBA).
  const texture = scene.textures.createCanvas(TEXTURE, FRAME_W * FRAME_COUNT, FRAME_H * 3);
  const ctx = texture.getContext();
  for (let level = 1; level <= 3; level++) {
    const style = STYLES[level];
    const [violet, blue, cyan, pale, white] = style.palette;
    const row = (level - 1) * FRAME_H;
    for (let frame = 0; frame < FRAME_COUNT; frame++) {
      const root = (frame + 1) * FRAME_W - 1;
      const length = style.lengths[frame];
      const pixel = (d, y, color) => {
        ctx.fillStyle = color;
        ctx.fillRect(root - d, row + y, 1, 1);
      };
      // Same anchored, stepped flame silhouette, with tier-specific turbulence.
      for (let d = 0; d < length; d++) {
        const q = d / (length - 1);
        const center = 8 + Math.round(Math.sin(d * .43 + frame * 1.8) * q * style.wobble);
        const profile = (2.1 + Math.sin(Math.PI * q) * 4.6) * (1 - q * .93);
        const edge = Math.round(profile + Math.sin(d * 1.3 + frame * 2.2) * style.edge);
        const half = Math.min(6, Math.max(0, edge));
        for (let yy = Math.max(1, center - half); yy <= Math.min(14, center + half); yy++) {
          const dist = Math.abs(yy - center);
          let color = violet;
          if (dist < half || (half === 0 && q < .94)) color = blue;
          if (dist <= Math.max(0, half - 2) && q < .86) color = cyan;
          if (dist <= Math.max(0, half - 3) && q < .69) color = pale;
          if (dist <= (d < 7 ? 1 : 0) && q < (level === 3 ? .54 : .43)) color = white;
          pixel(d, yy, color);
        }
      }
      // Tier-specific baked sparks; no dynamic particles or random calls.
      if (level === 1 ? frame === 4 : frame % 3 === 1) {
        pixel(Math.min(39, length + 2), 5 + frame % 4, '#836ae9');
        if (level > 1) pixel(length - 5, 13, '#67d0ff');
      }
      if (level === 3 && frame % 2 === 0) {
        pixel(Math.min(39, length + 1), 3, '#ba76f1');
        pixel(length - 8, 14, '#72baff');
        pixel(length - 3, 11, '#a0edff');
      }
      texture.add(frameName(level, frame), 0, frame * FRAME_W, row, FRAME_W, FRAME_H);
    }
  }
  texture.refresh();
  // Per texture only; do not affect car/HUD filtering. Phaser NEAREST = 1.
  texture.setFilter(1);
  return TEXTURE;
}

export function createNosExhaust(scene, body, visual, depth, shotPowerHp = 0) {
  const level = getNosFlameLevel(shotPowerHp);
  if (!level) return null;
  const anchors = getExhaustAnchors(visual);
  if (!anchors.length) return null;
  const key = ensureNosExhaustTexture(scene);
  return {
    level, style: STYLES[level], active: false, age: 0, fade: 0, lastFrame: -1,
    outlets: anchors.map(([x, y, size = 1, angle = 0]) => ({
      x, y, size, angle,
      image: scene.add.image(0, 0, key, frameName(level, 0)).setOrigin(1, .5)
        // Rear flame sits behind body, side-facing outlet sits in front.
        .setDepth(depth + (angle ? 1.06 : .8))
        .setVisible(false),
    })),
  };
}

// The live body transform (including right/bottom or centre origin, render
// offsets, camera-relative movement and lane perspective) is authoritative.
export function exhaustWorldPoint(body, x, y) {
  const sourceX = body.flipX ? body.width - x : x;
  const sourceY = body.flipY ? body.height - y : y;
  return {
    x: body.x + (sourceX - body.width * body.originX) * body.scaleX,
    y: body.y + (sourceY - body.height * body.originY) * body.scaleY,
  };
}

export function hideNosExhaust(effect) {
  if (!effect) return;
  effect.active = false;
  effect.age = 0;
  effect.fade = 0;
  effect.lastFrame = -1;
  for (const outlet of effect.outlets) outlet.image.setVisible(false);
}

export function updateNosExhaust(effect, body, active, dt) {
  if (!effect) return;
  if (!body.visible) { hideNosExhaust(effect); return; }
  const step = Math.max(0, Number(dt) || 0);
  if (active) {
    if (!effect.active) effect.age = 0;
    else effect.age += step;
    effect.fade = NOS_FADE_SECONDS;
  } else {
    effect.fade = Math.max(0, effect.fade - step);
  }
  effect.active = Boolean(active);
  if (effect.fade <= 0) {
    if (effect.lastFrame !== -1) hideNosExhaust(effect);
    return;
  }
  const frame = Math.floor(effect.age / NOS_FRAME_SECONDS + 1e-8) % FRAME_COUNT;
  const ignition = active ? Math.max(0, 1 - effect.age / IGNITION_SECONDS) : 0;
  const fade = effect.fade / NOS_FADE_SECONDS;
  const style = effect.style;
  const bodyScale = Math.abs(body.scaleX) * body.width / FRAME_W * .106;
  for (let i = 0; i < effect.outlets.length; i++) {
    const outlet = effect.outlets[i];
    const image = outlet.image;
    const point = exhaustWorldPoint(body, outlet.x, outlet.y);
    if (effect.lastFrame !== frame) image.setFrame(frameName(effect.level, (frame + i * 3) % FRAME_COUNT));
    const scale = bodyScale * outlet.size;
    image.setPosition(point.x, point.y)
      .setFlipX(Boolean(body.flipX))
      .setRotation(body.flipX ? -outlet.angle : outlet.angle)
      .setScale(scale * style.lengthScale * (1 + style.burst * ignition) * (.3 + .7 * fade),
        scale * style.widthScale * (.78 + style.burstWidth * ignition) * (.55 + .45 * fade))
      .setAlpha(fade * (frame % 3 === 0 ? style.brightness : 1))
      .setVisible(true);
    // When mirrored, flip also changes which edge contains the outlet.
    image.setOrigin(body.flipX ? 0 : 1, .5);
  }
  effect.lastFrame = frame;
}
