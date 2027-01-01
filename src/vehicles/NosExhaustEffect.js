import { getExhaustAnchors } from '../data/exhaustAnchors.js?v=nos-review-1';

export const NOS_FRAME_SECONDS = 0.1;
export const NOS_FADE_SECONDS = 0.14;
const IGNITION_SECONDS = 0.18;
const FRAME_W = 40;
const FRAME_H = 16;
const FRAME_COUNT = 8;
const TEXTURE = 'nosExhaustPixelAtlasV1';

// One tiny atlas shared across all races. Build once, never allocate particles,
// textures or Graphics commands while racing. The rightmost pixel is the
// outlet, so changing flame length never moves the ignition point.
export function ensureNosExhaustTexture(scene) {
  if (scene.textures.exists(TEXTURE)) return TEXTURE;
  const texture = scene.textures.createCanvas(TEXTURE, FRAME_W * FRAME_COUNT, FRAME_H);
  const ctx = texture.getContext();
  const lengths = [31, 35, 29, 33, 36, 30, 34, 32];
  for (let frame = 0; frame < FRAME_COUNT; frame++) {
    const root = (frame + 1) * FRAME_W - 1;
    const length = lengths[frame];
    const pixel = (d, y, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(root - d, y, 1, 1);
    };
    // Hand-shaped stepped envelope with a broad, turbulent middle and narrow
    // outlet. Different layers have different lengths and irregular edges.
    for (let d = 0; d < length; d++) {
      const q = d / (length - 1);
      const center = 8 + Math.round(Math.sin(d * .43 + frame * 1.8) * q * 1.5);
      const profile = (2.1 + Math.sin(Math.PI * q) * 4.6) * (1 - q * .93);
      const edge = Math.round(profile + Math.sin(d * 1.3 + frame * 2.2) * .8);
      const half = Math.min(6, Math.max(0, edge));
      for (let yy = Math.max(1, center - half); yy <= Math.min(14, center + half); yy++) {
        const dist = Math.abs(yy - center);
        let color = '#4937a5';
        if (dist < half || (half === 0 && q < .94)) color = '#426df4';
        if (dist <= Math.max(0, half - 2) && q < .86) color = '#45b9ff';
        if (dist <= Math.max(0, half - 3) && q < .69) color = '#a0edff';
        if (dist <= (d < 7 ? 1 : 0) && q < .43) color = '#f1fcff';
        pixel(d, yy, color);
      }
    }
    // Sparse sparks drawn into selected frames: no runaway emitter or RNG.
    if (frame % 3 === 1) {
      pixel(Math.min(39, length + 2), 5 + frame % 4, '#836ae9');
      pixel(length - 5, 13, '#67d0ff');
    }
    texture.add(String(frame), 0, frame * FRAME_W, 0, FRAME_W, FRAME_H);
  }
  texture.refresh();
  // Per texture only; do not affect car/HUD filtering. Phaser NEAREST = 1.
  texture.setFilter(1);
  return TEXTURE;
}

export function createNosExhaust(scene, body, visual, depth) {
  const anchors = getExhaustAnchors(visual);
  if (!anchors.length) return null;
  const key = ensureNosExhaustTexture(scene);
  return {
    active: false, age: 0, fade: 0, lastFrame: -1,
    outlets: anchors.map(([x, y, size = 1, angle = 0]) => ({
      x, y, size, angle,
      image: scene.add.image(0, 0, key, '0').setOrigin(1, .5)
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
  const bodyScale = Math.abs(body.scaleX) * body.width / FRAME_W * .106;
  for (let i = 0; i < effect.outlets.length; i++) {
    const outlet = effect.outlets[i];
    const image = outlet.image;
    const point = exhaustWorldPoint(body, outlet.x, outlet.y);
    if (effect.lastFrame !== frame) image.setFrame(String((frame + i * 3) % FRAME_COUNT));
    const scale = bodyScale * outlet.size;
    image.setPosition(point.x, point.y)
      .setFlipX(Boolean(body.flipX))
      .setRotation(body.flipX ? -outlet.angle : outlet.angle)
      .setScale(scale * (1 + .28 * ignition) * (.3 + .7 * fade),
        scale * (.78 + .13 * ignition) * (.55 + .45 * fade))
      .setAlpha(fade * (frame % 3 === 0 ? .91 : 1))
      .setVisible(true);
    // When mirrored, flip also changes which edge contains the outlet.
    image.setOrigin(body.flipX ? 0 : 1, .5);
  }
  effect.lastFrame = frame;
}
