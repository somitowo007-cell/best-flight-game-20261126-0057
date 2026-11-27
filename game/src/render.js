// Drawing only: the world's state and the current screen in, pixels out. A chase
// view over rolling fields: sky, sun and mountain ridges, perspective ground with
// a river and trees, golden rings, fuel cans, storm cells and the runway, the
// aircraft in frame banking with the pilot, and a lit instrument HUD (compass
// tape, altitude and speed tapes, fuel and hull bars, artificial horizon).

import { FIELD, FONT, PALETTE, RUNWAY } from './config.js';
import { terrainHeight } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const FOCAL = 700;
const PANEL = { width: 640, top: 150, line: 34, bottom: 76 };

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/** Deterministic hash noise for trees and clouds, stable as the world scrolls. */
function hash(n) {
  let x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `600 ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function horizonY(state) {
    return FIELD.height * 0.46 + state.plane.pitch * 5;
  }

  /** Project a world point (dist, lat, alt) to screen; null when behind us. */
  function project(state, dist, lat, alt) {
    const ahead = dist - state.plane.dist;
    if (ahead < -40) return null;
    const scale = FOCAL / (FOCAL + Math.max(0, ahead));
    const x = FIELD.width / 2 + (lat - state.plane.lat) * scale * 1.6;
    const y = horizonY(state) - (alt - state.plane.alt) * scale * 0.5;
    return { x, y, scale, ahead };
  }

  /** Screen y of a ground point `ahead` metres in front: bottom of the screen
   *  under the plane, rising to the horizon far away. Higher flight flattens it. */
  function groundY(state, ahead) {
    const horizon = horizonY(state);
    const t = Math.max(0, ahead) / (Math.max(0, ahead) + FOCAL);
    const power = 0.55 + clamp(state.plane.alt / 4200, 0, 1) * 0.5;
    return FIELD.height - (FIELD.height - horizon) * Math.pow(t, power);
  }

  /** Screen x of a ground point at lateral offset `lat`, `ahead` metres out. */
  function groundX(state, ahead, lat) {
    const scale = FOCAL / (FOCAL + Math.max(0, ahead));
    return FIELD.width / 2 + (lat - state.plane.lat) * scale * 1.6;
  }

  function drawSky(state) {
    const horizon = horizonY(state);
    const gradient = context.createLinearGradient(0, 0, 0, horizon + 60);
    gradient.addColorStop(0, PALETTE.skyTop);
    gradient.addColorStop(0.6, PALETTE.skyMid);
    gradient.addColorStop(1, PALETTE.skyLow);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, horizon + 60);
    // Sun with a soft halo.
    context.fillStyle = 'rgba(255, 243, 176, 0.35)';
    context.beginPath();
    context.arc(FIELD.width * 0.78, 92, 58, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.sun;
    context.beginPath();
    context.arc(FIELD.width * 0.78, 92, 34, 0, Math.PI * 2);
    context.fill();
    // Drifting clouds.
    context.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 7; i += 1) {
      const cx = ((hash(i * 3.7) * 1600 - state.plane.dist * 0.02 * (i + 1)) % 1600 + 1600) % 1600 - 160;
      const cy = 50 + hash(i * 9.1) * 150;
      const s = 0.7 + hash(i * 5.3) * 0.9;
      context.beginPath();
      context.ellipse(cx, cy, 62 * s, 17 * s, 0, 0, Math.PI * 2);
      context.ellipse(cx + 34 * s, cy + 4, 42 * s, 13 * s, 0, 0, Math.PI * 2);
      context.fill();
    }
    // Two mountain ridges on the horizon.
    for (const [color, amp, base] of [
      [PALETTE.mountainFar, 46, 0],
      [PALETTE.mountainNear, 30, 6],
    ]) {
      context.fillStyle = color;
      context.beginPath();
      context.moveTo(0, horizon + 4);
      for (let x = 0; x <= FIELD.width; x += 32) {
        const n = hash(Math.floor(x / 32) * 1.7 + base * 13 + Math.floor(state.plane.heading / 30));
        context.lineTo(x, horizon - n * amp + base);
      }
      context.lineTo(FIELD.width, horizon + 4);
      context.closePath();
      context.fill();
    }
  }

  function drawGround(state) {
    const plane = state.plane;
    // Perspective field strips from far to near, checkerboarded sideways.
    for (let d = 4200; d > 0; d -= 150) {
      const scaleNear = FOCAL / (FOCAL + d - 150);
      const yFar = groundY(state, d);
      const yNear = groundY(state, d - 150);
      const row = Math.floor((plane.dist + d) / 300);
      const cols = 9;
      const colWidth = FIELD.width / cols;
      const shift = -plane.lat * 0.12 * scaleNear;
      for (let c = -1; c < cols + 1; c += 1) {
        const even = (row + c) % 2 === 0;
        context.fillStyle = even ? PALETTE.fieldA : row % 5 === 0 ? PALETTE.fieldC : PALETTE.fieldB;
        context.fillRect(c * colWidth + shift, yFar, colWidth + 1, yNear - yFar + 1);
      }
    }
    // The river: a sine ribbon winding through the fields, stroked per segment
    // so its width follows the perspective.
    context.strokeStyle = PALETTE.river;
    context.lineCap = 'round';
    let prev = null;
    for (let d = 4200; d >= 0; d -= 200) {
      const riverLat = Math.sin((plane.dist + d) * 0.0009) * 380;
      const point = { x: groundX(state, d, riverLat), y: groundY(state, d) };
      if (prev) {
        const scale = FOCAL / (FOCAL + d);
        context.lineWidth = Math.min(40, Math.max(2, 70 * scale));
        context.beginPath();
        context.moveTo(prev.x, prev.y);
        context.lineTo(point.x, point.y);
        context.stroke();
      }
      prev = point;
    }
    // Trees scattered by segment hash, standing on the ground plane.
    context.fillStyle = '#2e6b34';
    const baseSeg = Math.floor(plane.dist / 220);
    for (let s = baseSeg; s < baseSeg + 22; s += 1) {
      for (let t = 0; t < 3; t += 1) {
        const dist = s * 220 + hash(s * 7 + t) * 200;
        const ahead = dist - plane.dist;
        if (ahead < 30 || ahead > 4200) continue;
        const lat = (hash(s * 13 + t * 3) - 0.5) * 1300;
        const scale = FOCAL / (FOCAL + ahead);
        const x = groundX(state, ahead, lat);
        const y = groundY(state, ahead);
        const h = 52 * scale + 3;
        context.beginPath();
        context.moveTo(x, y - h);
        context.lineTo(x - h * 0.32, y);
        context.lineTo(x + h * 0.32, y);
        context.closePath();
        context.fill();
      }
    }
  }

  function drawRunway(state) {
    const start = state.runwayStart;
    const end = start + RUNWAY.length;
    if (state.plane.dist > end + 200 || state.plane.dist < start - 4500) return;
    const corner = (dist, lat) => {
      const ahead = dist - state.plane.dist;
      return { x: groundX(state, ahead, lat), y: groundY(state, ahead), scale: FOCAL / (FOCAL + Math.max(0, ahead)) };
    };
    const corners = [corner(start, -46), corner(start, 46), corner(end, 46), corner(end, -46)];
    context.fillStyle = PALETTE.runway;
    context.beginPath();
    context.moveTo(corners[0].x, corners[0].y);
    for (let i = 1; i < 4; i += 1) context.lineTo(corners[i].x, corners[i].y);
    context.closePath();
    context.fill();
    context.strokeStyle = PALETTE.runwayLine;
    context.lineWidth = 2;
    context.stroke();
    // Threshold bar across the near end.
    context.lineWidth = Math.max(2, 10 * corners[0].scale);
    context.beginPath();
    context.moveTo(corners[0].x, corners[0].y);
    context.lineTo(corners[1].x, corners[1].y);
    context.stroke();
    // Threshold bars and centreline dashes.
    context.strokeStyle = PALETTE.runwayLine;
    for (let d = start + 60; d < end; d += 160) {
      const a = corner(d, 0);
      const b = corner(d + 70, 0);
      context.lineWidth = Math.max(1, 7 * a.scale);
      context.beginPath();
      context.moveTo(a.x, a.y);
      context.lineTo(b.x, b.y);
      context.stroke();
    }
    // Approach lights either side of the threshold.
    context.fillStyle = '#ffd166';
    for (const lat of [-64, 64]) {
      const p = corner(start, lat);
      context.beginPath();
      context.arc(p.x, p.y, Math.max(2, 7 * p.scale), 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawCourse(state) {
    // Storm cells: dark puffs with a lightning tick.
    for (const storm of state.storms) {
      const p = project(state, storm.dist, storm.lat, storm.alt);
      if (!p || p.ahead > 4200) continue;
      const r = storm.radius * p.scale * 1.6;
      context.fillStyle = storm.hit ? 'rgba(90,101,119,0.35)' : 'rgba(90,101,119,0.85)';
      context.beginPath();
      context.ellipse(p.x, p.y, r, r * 0.55, 0, 0, Math.PI * 2);
      context.ellipse(p.x - r * 0.5, p.y + r * 0.12, r * 0.6, r * 0.4, 0, 0, Math.PI * 2);
      context.fill();
      if (!storm.hit) {
        context.strokeStyle = '#ffd166';
        context.lineWidth = Math.max(1, 3 * p.scale);
        context.beginPath();
        context.moveTo(p.x, p.y + r * 0.2);
        context.lineTo(p.x - r * 0.14, p.y + r * 0.55);
        context.lineTo(p.x + r * 0.06, p.y + r * 0.55);
        context.lineTo(p.x - r * 0.1, p.y + r * 0.9);
        context.stroke();
      }
    }
    // Fuel cans: red jerrycans with a white cross.
    for (const can of state.cans) {
      if (can.taken) continue;
      const p = project(state, can.dist, can.lat, can.alt);
      if (!p || p.ahead > 4200) continue;
      const s = Math.max(4, 26 * p.scale);
      context.fillStyle = PALETTE.can;
      context.fillRect(p.x - s / 2, p.y - s / 2, s, s * 1.15);
      context.strokeStyle = '#ffffff';
      context.lineWidth = Math.max(1, s * 0.12);
      context.beginPath();
      context.moveTo(p.x - s * 0.3, p.y - s * 0.2);
      context.lineTo(p.x + s * 0.3, p.y + s * 0.35);
      context.moveTo(p.x + s * 0.3, p.y - s * 0.2);
      context.lineTo(p.x - s * 0.3, p.y + s * 0.35);
      context.stroke();
    }
    // Golden rings, next one brightest with a pulsing halo.
    let nextSeen = false;
    for (const ring of state.rings) {
      const p = project(state, ring.dist, ring.lat, ring.alt);
      if (!p || p.ahead > 4500) continue;
      const r = Math.max(3, ring.radius * p.scale * 1.6);
      const isNext = !ring.passed && !nextSeen;
      if (!ring.passed) nextSeen = true;
      if (isNext) {
        const pulse = 1 + Math.sin(state.elapsed * 4) * 0.05;
        context.strokeStyle = 'rgba(255,183,3,0.35)';
        context.lineWidth = Math.max(2, r * 0.22);
        context.beginPath();
        context.arc(p.x, p.y, r * pulse, 0, Math.PI * 2);
        context.stroke();
      }
      context.strokeStyle = ring.hit ? PALETTE.good : ring.passed ? 'rgba(255,183,3,0.3)' : PALETTE.ring;
      context.lineWidth = Math.max(2, r * 0.13);
      context.beginPath();
      context.arc(p.x, p.y, r, 0, Math.PI * 2);
      context.stroke();
      context.strokeStyle = ring.hit ? 'rgba(123,228,149,0.5)' : 'rgba(255,224,138,0.55)';
      context.lineWidth = Math.max(1, r * 0.05);
      context.beginPath();
      context.arc(p.x, p.y, r * 0.86, 0, Math.PI * 2);
      context.stroke();
    }
  }

  function drawPlane(state) {
    const plane = state.plane;
    const bob = Math.sin(state.elapsed * 2.1) * 4;
    const x = FIELD.width / 2 - plane.bank * 0.7;
    const y = FIELD.height - 148 + bob + plane.pitch * 1.2;
    const shakeX = state.shake > 0 ? Math.sin(state.elapsed * 60) * 5 * state.shake : 0;
    context.save();
    context.translate(x + shakeX, y);
    context.rotate((-plane.bank * Math.PI) / 180 * 0.55);
    // Wings.
    context.fillStyle = PALETTE.planeTrim;
    context.beginPath();
    context.moveTo(-118, 14);
    context.lineTo(-30, -2);
    context.lineTo(30, -2);
    context.lineTo(118, 14);
    context.lineTo(104, 26);
    context.lineTo(-104, 26);
    context.closePath();
    context.fill();
    // Fuselage.
    context.fillStyle = PALETTE.planeBody;
    context.beginPath();
    context.ellipse(0, 6, 34, 58, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.planeDark;
    context.beginPath();
    context.ellipse(0, 52, 22, 12, 0, 0, Math.PI * 2);
    context.fill();
    // Tail fin and stabiliser.
    context.fillStyle = PALETTE.planeTrim;
    context.beginPath();
    context.moveTo(-6, 44);
    context.lineTo(0, 78);
    context.lineTo(6, 44);
    context.closePath();
    context.fill();
    context.fillRect(-42, 58, 84, 9);
    // Canopy.
    context.fillStyle = PALETTE.canopy;
    context.beginPath();
    context.ellipse(0, -14, 17, 26, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255,255,255,0.55)';
    context.beginPath();
    context.ellipse(-5, -22, 6, 12, -0.3, 0, Math.PI * 2);
    context.fill();
    // Propeller: blurred disc plus two blades at the nose.
    context.fillStyle = 'rgba(43,52,64,0.25)';
    context.beginPath();
    context.ellipse(0, -52, 52, 9, 0, 0, Math.PI * 2);
    context.fill();
    const blade = state.elapsed * 40;
    context.strokeStyle = PALETTE.planeDark;
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(Math.cos(blade) * 48, -52 + Math.sin(blade) * 4);
    context.lineTo(-Math.cos(blade) * 48, -52 - Math.sin(blade) * 4);
    context.stroke();
    context.restore();
  }

  function panel(x, y, w, h) {
    context.fillStyle = PALETTE.hudPanel;
    context.fillRect(x, y, w, h);
    context.strokeStyle = 'rgba(255,255,255,0.35)';
    context.lineWidth = 1;
    context.strokeRect(x, y, w, h);
  }

  function drawCompass(state) {
    const w = 340;
    const x = (FIELD.width - w) / 2;
    panel(x, 14, w, 44);
    const heading = state.plane.heading;
    context.textBaseline = 'middle';
    // Ticks at absolute headings every 10 degrees within 65 degrees of current.
    const firstTick = Math.ceil((heading - 65) / 10) * 10;
    for (let tick = firstTick; tick <= heading + 65; tick += 10) {
      const value = ((tick % 360) + 360) % 360;
      const offset = ((tick - heading + 540) % 360) - 180;
      const tx = FIELD.width / 2 + offset * 2.6;
      if (tx < x + 8 || tx > x + w - 8) continue;
      if (value % 30 === 0) {
        const label = value === 0 ? 'N' : value === 90 ? 'E' : value === 180 ? 'S' : value === 270 ? 'W' : String(value / 10);
        text(label, tx, 36, 15, PALETTE.hudText, 'center');
      } else {
        context.fillStyle = PALETTE.hudDim;
        context.fillRect(tx, 28, 1.5, 8);
      }
    }
    context.fillStyle = PALETTE.ring;
    context.beginPath();
    context.moveTo(FIELD.width / 2 - 6, 14);
    context.lineTo(FIELD.width / 2 + 6, 14);
    context.lineTo(FIELD.width / 2, 24);
    context.closePath();
    context.fill();
    text(`${String(Math.round(heading)).padStart(3, '0')}°`, FIELD.width / 2, 70, 16, PALETTE.hudText, 'center');
  }

  function drawTape(x, y, title, value, unit, min, max, format) {
    panel(x, y, 108, 150);
    context.textBaseline = 'top';
    text(title, x + 54, y + 8, 13, PALETTE.hudDim, 'center');
    text(format(value), x + 54, y + 26, 27, PALETTE.hudText, 'center');
    text(unit, x + 54, y + 56, 12, PALETTE.hudDim, 'center');
    const frac = clamp((value - min) / (max - min), 0, 1);
    context.fillStyle = 'rgba(255,255,255,0.18)';
    context.fillRect(x + 14, y + 82, 80, 8);
    context.fillStyle = PALETTE.ring;
    context.fillRect(x + 14, y + 82, 80 * frac, 8);
    for (let i = 0; i <= 4; i += 1) {
      context.fillStyle = PALETTE.hudDim;
      context.fillRect(x + 14 + i * 20, y + 94, 1, 6);
    }
  }

  function drawBar(x, y, label, value, color) {
    context.textBaseline = 'middle';
    text(label, x, y, 14, PALETTE.hudText, 'left');
    context.fillStyle = 'rgba(255,255,255,0.18)';
    context.fillRect(x + 52, y - 7, 150, 14);
    context.fillStyle = value < 25 ? PALETTE.bad : value < 45 ? PALETTE.warn : color;
    context.fillRect(x + 52, y - 7, 150 * clamp(value / 100, 0, 1), 14);
    text(String(Math.round(value)), x + 210, y, 14, PALETTE.hudText, 'left');
  }

  function drawHorizon(state) {
    const cx = FIELD.width - 118;
    const cy = FIELD.height - 108;
    const r = 62;
    context.save();
    context.beginPath();
    context.arc(cx, cy, r, 0, Math.PI * 2);
    context.clip();
    context.translate(cx, cy);
    context.rotate((-state.plane.bank * Math.PI) / 180);
    const pitchOffset = state.plane.pitch * 1.6;
    context.fillStyle = '#3a7bd5';
    context.fillRect(-r * 1.6, -r * 1.6 + pitchOffset, r * 3.2, r * 1.6);
    context.fillStyle = '#7a5c2e';
    context.fillRect(-r * 1.6, pitchOffset, r * 3.2, r * 1.6);
    context.strokeStyle = '#ffffff';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(-r * 1.6, pitchOffset);
    context.lineTo(r * 1.6, pitchOffset);
    context.stroke();
    context.restore();
    context.strokeStyle = 'rgba(255,255,255,0.7)';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(cx, cy, r, 0, Math.PI * 2);
    context.stroke();
    // Fixed aircraft symbol.
    context.strokeStyle = PALETTE.ring;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(cx - 26, cy);
    context.lineTo(cx - 8, cy);
    context.lineTo(cx, cy + 6);
    context.lineTo(cx + 8, cy);
    context.lineTo(cx + 26, cy);
    context.stroke();
  }

  function drawHud(state, next) {
    drawCompass(state);
    drawTape(16, 84, 'ALT', state.plane.alt, 'feet', 0, 4200, (v) => String(Math.round(v)));
    drawTape(FIELD.width - 124, 84, 'SPD', state.plane.speed, 'knots', 0, 240, (v) => String(Math.round(v)));
    context.textBaseline = 'top';
    text(`VS ${state.plane.vspeed >= 0 ? '+' : ''}${Math.round(state.plane.vspeed)} f/s`, 70, 242, 13, PALETTE.hudDim, 'center');
    text(`THR ${Math.round(state.plane.throttle * 100)}%`, FIELD.width - 70, 242, 13, PALETTE.hudDim, 'center');
    // Score and mission, top left under the altitude tape.
    panel(16, 14, 230, 60);
    text(`Score ${state.score}`, 28, 20, 20, PALETTE.hudText, 'left');
    text(`Rings ${state.ringsHit}/${state.ringsTotal}${state.combo > 1 ? `  Combo x${state.combo}` : ''}`, 28, 46, 15, PALETTE.ring, 'left');
    text(state.mission.name, FIELD.width - 16, 20, 16, PALETTE.hudText, 'right');
    // Fuel and hull, bottom left.
    panel(16, FIELD.height - 96, 250, 80);
    drawBar(28, FIELD.height - 72, 'FUEL', state.fuel, PALETTE.good);
    drawBar(28, FIELD.height - 40, 'HULL', state.hull, PALETTE.canopy);
    drawHorizon(state);
    // Next-ring guidance arrow when the ring is off-screen.
    if (next) {
      const p = project(state, next.dist, next.lat, next.alt);
      if (p && (p.x < 40 || p.x > FIELD.width - 40 || p.y < 60 || p.y > FIELD.height - 40)) {
        const ax = clamp(p.x, 50, FIELD.width - 50);
        const ay = clamp(p.y, 90, FIELD.height - 80);
        context.fillStyle = PALETTE.ring;
        context.save();
        context.translate(ax, ay);
        context.rotate(Math.atan2(p.y - ay, p.x - ax));
        context.beginPath();
        context.moveTo(16, 0);
        context.lineTo(-10, -9);
        context.lineTo(-10, 9);
        context.closePath();
        context.fill();
        context.restore();
      }
      if (p) {
        text(`Ring ${Math.max(0, Math.round(p.ahead))} m`, FIELD.width / 2, 86, 15, PALETTE.ring, 'center');
      }
    }
    if (state.phase === 'land') {
      const toRunway = Math.max(0, Math.round(state.runwayStart - state.plane.dist));
      text(`Runway ${toRunway} m — land below ${RUNWAY.maxTouchSpeed} kt`, FIELD.width / 2, 86, 16, PALETTE.good, 'center');
    }
    // Warnings.
    const ground = terrainHeight(state.plane.dist, state.plane.lat);
    context.textBaseline = 'middle';
    if (state.fuel < 20 && state.fuel > 0) text('LOW FUEL', FIELD.width / 2, 118, 20, PALETTE.warn, 'center');
    if (state.fuel <= 0) text('FUEL EMPTY — GLIDE!', FIELD.width / 2, 118, 20, PALETTE.bad, 'center');
    if (state.plane.alt < ground + 260 && state.phase !== 'land') text('TERRAIN', FIELD.width / 2, 146, 20, PALETTE.bad, 'center');
    // Mission message.
    if (state.messageTime > 0 && state.message) {
      context.textBaseline = 'middle';
      text(state.message, FIELD.width / 2, FIELD.height - 190, 21, PALETTE.hudText, 'center');
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.ring;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 82, 44, PALETTE.hudText, 'center');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + PANEL.top + i * PANEL.line, 20, PALETTE.hudDim, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 22, PALETTE.ring, 'center');
  }

  /** Paint one frame: world, aircraft, HUD, then a panel for the screen. */
  function draw(state, screen, best, next) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = '#0b1626';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(state);
    drawGround(state);
    drawRunway(state);
    drawCourse(state);
    drawPlane(state);
    drawHud(state, next);
    if (screen === SCREEN_TITLE) {
      drawPanel('Sky Courier: Ring Run', [
        'Fly through golden rings. Watch fuel and hull.',
        'Arrows or A/D bank, Up/Down climb and dive, W/S throttle.',
        'Mouse or touch steers too. P pauses, M mutes.',
        `Best score ${best}`,
      ], 'Press Space or click to fly');
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The sky will wait for you.'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      drawPanel('Sortie over', [
        state.landingGrade || 'The courier went down.',
        `Score ${state.score}   Rings ${state.ringsHit}/${state.ringsTotal}`,
        `Best score ${best}`,
      ], 'Press Space or click to fly again');
    } else if (screen === SCREEN_WIN) {
      drawPanel('Delivered!', [
        state.landingGrade || 'Home safe.',
        `Final score ${state.score}`,
        `Best score ${best}`,
      ], 'Press Space or click to fly again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
