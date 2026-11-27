// The screenshot scenes behind ?shot=cover|ring|landing|end. Each one plays the
// real rules forward from a fresh world, steered by a simple autopilot that
// banks and pitches toward the next ring (or the runway centreline on final),
// so the frame is what a short flight really looks like and the same seed
// always gives the same frame.

import { PLANE, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const COVER_SECONDS = 6;
const RING_SECONDS = 22;
const LANDING_LIMIT_SECONDS = 240;
const END_LIMIT_SECONDS = 600;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/** Steer toward a target (lat, alt) with proportional bank and pitch. */
function steerTo(state, targetLat, targetAlt, targetSpeed) {
  const plane = state.plane;
  const bank = clamp((targetLat - plane.lat) / 160, -1, 1);
  const pitch = clamp((targetAlt - plane.alt) / 500, -1, 1);
  const throttle = targetSpeed > plane.speed + 8 ? 1 : targetSpeed < plane.speed - 8 ? -1 : 0;
  return { bank, pitch, throttle };
}

/** The autopilot: next ring while flying, runway centreline on final. */
function autopilot(world) {
  const state = world.state;
  if (state.phase === 'land') {
    const toRunway = Math.max(0, state.runwayStart - state.plane.dist);
    const targetAlt = clamp(toRunway * 0.14, 60, 900);
    return steerTo(state, 0, targetAlt, 100);
  }
  const ring = world.nextRing();
  if (!ring) return steerTo(state, 0, PLANE.startAlt, PLANE.cruiseSpeed);
  return steerTo(state, ring.lat, ring.alt, PLANE.cruiseSpeed);
}

/**
 * Set `world` to the named scene (cover, title, ring, landing or end; any other
 * name is cover) and return the screen to draw over it and the best score.
 * The cover is a gameplay frame: mid-flight, ring ahead, instruments lit.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name === 'cover' || name === 'ring') {
    for (let i = 0; i < RING_SECONDS / STEP; i += 1) {
      world.step(STEP, autopilot(world), false);
      if (state.over) break;
    }
    return { screen: SCREEN_PLAY, best: state.score };
  }
  if (name === 'landing') {
    world.startMission(2);
    state.fuel = 70;
    for (let i = 0; i < LANDING_LIMIT_SECONDS / STEP; i += 1) {
      world.step(STEP, autopilot(world), false);
      if (state.phase === 'land' && state.runwayStart - state.plane.dist < 520) break;
      if (state.over) break;
    }
    return { screen: state.won ? SCREEN_WIN : SCREEN_PLAY, best: state.score };
  }
  if (name === 'end') {
    // A careless pilot: full throttle, no steering, until the sortie ends.
    for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
      world.step(STEP, { bank: 0.35, pitch: -0.4, throttle: 1 }, false);
      if (state.over) break;
    }
    if (!state.over) {
      state.hull = 0;
      state.over = true;
      state.landingGrade = 'The courier went down.';
    }
    return { screen: SCREEN_OVER, best: state.score };
  }
  for (let i = 0; i < COVER_SECONDS / STEP; i += 1) {
    world.step(STEP, { bank: 0, pitch: 0, throttle: 0 }, true);
  }
  // Pose the title backdrop mid-bank toward the first ring so it reads as flight.
  state.plane.bank = 18;
  state.plane.heading = 104;
  return { screen: SCREEN_TITLE, best: 0 };
}
