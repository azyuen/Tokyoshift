import {
  getControlSettings,
  CONTROL_REFERENCE,
} from '../input/ControlSettings.js?v=20261007-r422';

export default class RaceHUD {
  constructor(scene, options = {}) {
    this.scene = scene;

    // Race and Dyno deliberately consume the same canonical HUD placement.
    // No scene may supply its own x/y/scale override.
    const settings = getControlSettings();
    const placement = options.kidsMode ? { dy: 40 } : settings?.layout?.hud || {};
    const viewportYOffset =
      Number(scene.scale?.height || CONTROL_REFERENCE.height) -
      Number(CONTROL_REFERENCE.height);
    this.scale = 0.47 * Number(placement.scale || 1);
    this.x = 780 + Number(placement.dx || 0);
    this.y = 675 + Number(placement.dy || 0) + viewportYOffset;
    this.statusY = 452 + Number(placement.dy || 0) + viewportYOffset;
    this.sourceW = 1473;
    this.sourceH = 452;
    this.hasTurbo = Boolean(options.hasTurbo);
    this.hasNitrous = Boolean(options.hasNitrous);
    this.showGear = options.showGear !== false;

    this.cluster = scene.add.image(this.x, this.y, 'hudCluster')
      .setOrigin(0.5, 1)
      .setScale(this.scale)
      .setDepth(39)
      .setScrollFactor(0);

    // The auxiliary face is static; only the needles and telemetry redraw.
    this.auxFace = scene.add.graphics().setDepth(39.5).setScrollFactor(0);
    this.g = scene.add.graphics().setDepth(40).setScrollFactor(0);

    this.status = scene.add.text(this.x, this.statusY, '', {
      fontFamily: '"Silkscreen", monospace', fontSize: '11px', color: '#fff0b8'
    }).setOrigin(0.5).setDepth(43).setScrollFactor(0);

    this.gearBack = scene.add.rectangle(0, 0, 72, 58, 0x000000, 0)
      .setStrokeStyle(0, 0x000000, 0)
      .setDepth(42)
      .setScrollFactor(0);

    this.gearText = scene.add.text(0, 0, 'N', {
      fontFamily: '"Rajdhani", monospace', fontSize: '26px', color: '#f7f7f2', fontStyle: '700'
    }).setOrigin(0.5).setDepth(43).setScrollFactor(0);

    this.speedText = scene.add.text(0, 0, '0', {
      fontFamily: '"Rajdhani", monospace', fontSize: '16px', color: '#dff6ff', fontStyle: '700'
    }).setOrigin(0.5).setDepth(43).setScrollFactor(0);

    this.auxLabels = [];
    this.drawAuxFace();

    this.layoutText();
  }

  sourcePoint(px, py) {
    const left = this.cluster.x - (this.sourceW * this.scale) / 2;
    const top = this.cluster.y - this.sourceH * this.scale;
    return { x: left + px * this.scale, y: top + py * this.scale };
  }

  drawAuxFace() {
    const face = this.auxFace;
    const scale = this.scale;
    if (this.hasTurbo) {
      // The source cluster already has BOOST printed on it. Hide that word
      // only, retaining its original numbered pressure scale and units.
      const label = this.sourcePoint(1019, 268);
      face.fillStyle(0x15191e, 1).fillRect(label.x, label.y, 60 * scale, 17 * scale);
      return;
    }

    // Replace the complete pressure scale on naturally aspirated builds,
    // including its numbers, units and red zone, while retaining the bezel.
    // The source dial has a flattened bottom edge; follow it rather than
    // drawing a smaller translucent circle over the old pressure markings.
    face.fillStyle(0x15191e, 1).beginPath();
    for (let i = 0; i <= 64; i++) {
      const a = i * Math.PI * 2 / 64;
      const p = this.sourcePoint(1048 + 101 * Math.cos(a),
        Math.min(401, 309 + 100 * Math.sin(a)));
      if (i === 0) face.moveTo(p.x, p.y);
      else face.lineTo(p.x, p.y);
    }
    face.closePath().fillPath();

    const aux = this.sourcePoint(1048, 313);
    for (let i = 0; i <= 20; i++) {
      const major = i % 5 === 0;
      const a = Phaser.Math.DegToRad(145 + 250 * i / 20);
      const inner = (major ? 82 : 88) * scale;
      const outer = 94 * scale;
      face.lineStyle((major ? 3 : 1.5) * scale, 0xe4e9ee, 0.95).beginPath()
        .moveTo(aux.x + Math.cos(a) * inner, aux.y + Math.sin(a) * inner)
        .lineTo(aux.x + Math.cos(a) * outer, aux.y + Math.sin(a) * outer)
        .strokePath();
    }

    const addLabel = (px, py, value, size) => {
      const p = this.sourcePoint(px, py);
      this.auxLabels.push(this.scene.add.text(p.x, p.y, value, {
        fontFamily: '"Rajdhani", monospace',
        fontSize: `${size * scale}px`,
        fontStyle: '700',
        color: '#e4e9ee',
      }).setOrigin(0.5).setDepth(43).setScrollFactor(0));
    };
    for (const value of [0, 50, 100]) {
      const a = Phaser.Math.DegToRad(145 + 250 * value / 100);
      addLabel(1048 + Math.cos(a) * 64, 313 + Math.sin(a) * 64, String(value), 18);
    }
    addLabel(1048, 380, 'THR %', 16);
  }

  layoutText() {
    const gear = this.sourcePoint(1260, 229);
    const speed = this.sourcePoint(723, 352);
    this.gearBack.setPosition(gear.x, gear.y);
    this.gearText.setPosition(gear.x, gear.y);
    this.gearBack.setVisible(this.showGear);
    this.gearText.setVisible(this.showGear);
    this.speedText.setPosition(speed.x, speed.y);
  }

  drawNeedle(center, fraction, lengthPx, startDeg, endDeg, color = 0xf7f7f2, width = 3) {
    const a = Phaser.Math.DegToRad(startDeg + (endDeg - startDeg) * Phaser.Math.Clamp(fraction, 0, 1));
    this.g.lineStyle(width, color, 0.98)
      .beginPath()
      .moveTo(center.x, center.y)
      .lineTo(center.x + Math.cos(a) * lengthPx, center.y + Math.sin(a) * lengthPx)
      .strokePath();
    this.g.fillStyle(0x111820, 1).fillCircle(center.x, center.y, 5);
  }

  update(t, raceStatus) {
    const g = this.g;
    g.clear();

    const tach = this.sourcePoint(337, 278);
    const speed = this.sourcePoint(723, 267);
    const aux = this.sourcePoint(1048, 313);

    this.drawNeedle(tach, t.rpm / 8500, 105 * this.scale, 145, 375, t.rpm > 7900 ? 0xff665a : 0xf7f7f2, 3);
    this.drawNeedle(speed, t.speedKmh / 180, 121 * this.scale, 140, 383, 0xf7f7f2, 3);

    if (this.hasTurbo) {
      this.drawNeedle(aux, (t.boostBar + 1.0) / 3.0, 75 * this.scale, 151, 393, 0xf7f7f2, 3);
    } else {
      this.drawNeedle(aux, Number(t.throttle) || 0, 75 * this.scale, 145, 395, 0xf7f7f2, 3);
    }

    if (this.hasNitrous) {
      const nosStart = this.sourcePoint(1262, 354);
      const segW = 20 * this.scale;
      const segH = 36 * this.scale;
      const segGap = 7 * this.scale;
      const totalShots = Phaser.Math.Clamp(Math.round(Number(t.nosShotsTotal || 0)), 0, 3);
      const visibleShots = Phaser.Math.Clamp(
        Math.round(Number(t.nosShotsVisible ?? totalShots)),
        0,
        totalShots
      );
      const activeIndex = t.nosActive ? visibleShots - 1 : -1;
      const shotFraction = Phaser.Math.Clamp(Number(t.nosShotFraction || 0), 0, 1);

      for (let i = 0; i < visibleShots; i++) {
        let visible = true;
        if (i === activeIndex && shotFraction <= 0.35) {
          const periodMs = shotFraction <= 0.15 ? 70 : 140;
          visible = Math.floor(Number(this.scene.time?.now || 0) / periodMs) % 2 === 0;
        }
        if (!visible) continue;
        g.fillStyle(0x4cc8ff, i === activeIndex ? 1 : 0.92)
          .fillRoundedRect(nosStart.x + i * (segW + segGap), nosStart.y, segW, segH, 2);
      }
    }

    if (t.wheelspin) {
      // Keep the yellow wheelspin warning inside the dash's traction icon.
      // The original 170x48 highlight was too broad and sat to the left.
      const tr = this.sourcePoint(1213, 300);
      g.fillStyle(0xffa928, 0.24).fillRoundedRect(tr.x, tr.y, 152 * this.scale, 36 * this.scale, 3);
      g.lineStyle(1.5, 0xffa928, 0.85).strokeRoundedRect(tr.x, tr.y, 152 * this.scale, 36 * this.scale, 3);
    }

    this.status.setText(raceStatus);
    const gearValue = Number(t.gear || 0);
    this.gearText.setText(gearValue === 0 ? 'N' : String(gearValue));
    this.gearText.setVisible(this.showGear);
    this.gearBack.setVisible(this.showGear);
    this.speedText.setText(String(Math.round(t.speedKmh)));
  }

  hide() {
    [this.cluster, this.auxFace, this.g, this.status, this.gearBack,
      this.gearText, this.speedText, ...this.auxLabels].forEach(obj => obj?.setVisible(false));
  }

  destroy() {
    [
      this.cluster,
      this.auxFace,
      this.g,
      this.status,
      this.gearBack,
      this.gearText,
      this.speedText,
      ...this.auxLabels,
    ].forEach(obj => {
      try { obj?.destroy?.(); } catch (e) {}
    });
  }
}
