// The game's rules and state, with no drawing and no browser in it: the flight
// model (bank, pitch, throttle, heading, altitude), the course of rings, fuel
// cans and storm cells, terrain height, scoring, missions and the final landing.
// step() advances one fixed step and returns what happened as bit flags.

import { FUEL, HULL, MISSIONS, PLANE, RING, RUNWAY } from './config.js';
import { range } from './random.js';

export const EVENT_RING = 1;
export const EVENT_MISS = 2;
export const EVENT_CAN = 4;
export const EVENT_HIT = 8;
export const EVENT_MISSION = 16;
export const EVENT_LANDED = 32;
export const EVENT_OVER = 64;
export const EVENT_WIN = 128;

const KNOTS_TO_MS = 0.514444;
const COURSE_LEAD = 1200; // metres before the first ring

/** Rolling terrain height in feet: hills the pilot must stay above. */
export function terrainHeight(dist, lat) {
  const hills =
    Math.sin(dist * 0.00045) * 260 +
    Math.sin(dist * 0.0016 + lat * 0.002) * 150 +
    Math.cos(lat * 0.004 + dist * 0.0002) * 90;
  return Math.max(0, 320 + hills);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function createWorld(random) {
  const plane = {
    dist: 0,
    lat: 0,
    alt: PLANE.startAlt,
    speed: PLANE.cruiseSpeed,
    heading: 90,
    bank: 0,
    pitch: 0,
    throttle: 0.55,
    vspeed: 0,
  };
  const state = {
    plane,
    rings: [],
    cans: [],
    storms: [],
    missionIndex: 0,
    mission: MISSIONS[0],
    ringsHit: 0,
    ringsTotal: MISSIONS[0].rings,
    score: 0,
    combo: 0,
    fuel: FUEL.capacity,
    hull: HULL.capacity,
    elapsed: 0,
    missionTime: 0,
    phase: 'fly', // 'fly' | 'land' | 'done'
    runwayStart: 0,
    message: '',
    messageTime: 0,
    shake: 0,
    scrapeCooldown: 0,
    over: false,
    won: false,
    landingGrade: '',
  };

  function buildCourse(mission) {
    state.rings = [];
    state.cans = [];
    state.storms = [];
    let dist = COURSE_LEAD;
    let lat = 0;
    let alt = PLANE.startAlt;
    for (let i = 0; i < mission.rings; i += 1) {
      lat = clamp(lat + range(random, -260, 260), -420, 420);
      alt = clamp(alt + range(random, -420, 420), 1000, 2600);
      state.rings.push({ dist, lat, alt, radius: mission.ringRadius, hit: false, passed: false });
      dist += mission.spacing * range(random, 0.85, 1.2);
    }
    const courseEnd = dist;
    for (let i = 0; i < mission.cans; i += 1) {
      state.cans.push({
        dist: range(random, COURSE_LEAD, courseEnd),
        lat: range(random, -380, 380),
        alt: range(random, 1000, 2400),
        taken: false,
      });
    }
    for (let i = 0; i < mission.hazards; i += 1) {
      state.storms.push({
        dist: range(random, COURSE_LEAD + 300, courseEnd),
        lat: range(random, -420, 420),
        alt: range(random, 950, 2600),
        radius: range(random, 130, 200),
        hit: false,
      });
    }
    state.runwayStart = courseEnd + 500;
  }

  function startMission(index) {
    state.missionIndex = index;
    state.mission = MISSIONS[index];
    state.ringsTotal = state.mission.rings;
    state.ringsHit = 0;
    state.combo = 0;
    state.missionTime = 0;
    state.phase = 'fly';
    plane.dist = 0;
    plane.lat = 0;
    plane.alt = PLANE.startAlt;
    plane.speed = PLANE.cruiseSpeed;
    plane.heading = 90;
    plane.bank = 0;
    plane.pitch = 0;
    plane.throttle = 0.55;
    plane.vspeed = 0;
    buildCourse(state.mission);
    say(`${state.mission.name} — ${state.mission.brief}`);
  }

  function say(text) {
    state.message = text;
    state.messageTime = 4;
  }

  function reset() {
    state.score = 0;
    state.fuel = FUEL.capacity;
    state.hull = HULL.capacity;
    state.elapsed = 0;
    state.over = false;
    state.won = false;
    state.landingGrade = '';
    state.shake = 0;
    startMission(0);
  }

  /** The next ring the pilot has not reached yet, or null. */
  function nextRing() {
    for (const ring of state.rings) {
      if (!ring.passed) return ring;
    }
    return null;
  }

  function finishMission(events) {
    const timeBonus = Math.max(0, 300 - Math.floor(state.missionTime)) * 2;
    state.score += timeBonus;
    if (state.missionIndex + 1 < MISSIONS.length) {
      state.fuel = Math.min(FUEL.capacity, state.fuel + 45);
      state.hull = Math.min(HULL.capacity, state.hull + 30);
      startMission(state.missionIndex + 1);
      return events | EVENT_MISSION;
    }
    state.won = true;
    state.over = true;
    state.phase = 'done';
    return events | EVENT_WIN;
  }

  /**
   * One fixed step. `controls` is { bank, pitch, throttle } each in -1..1
   * (throttle -1..1 nudges the throttle lever). With `harmless` set (the title
   * screen's backdrop) the plane cruises straight and nothing can hurt it.
   */
  function step(dt, controls, harmless) {
    let events = 0;
    if (state.over) return events;
    state.elapsed += dt;
    state.missionTime += dt;
    if (state.messageTime > 0) state.messageTime -= dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2.2);
    if (state.scrapeCooldown > 0) state.scrapeCooldown -= dt;

    const bankIn = harmless ? 0 : controls.bank;
    const pitchIn = harmless ? 0 : controls.pitch;
    const throttleIn = harmless ? 0 : controls.throttle;

    // Throttle lever and speed chase each other; empty tanks mean a glide.
    plane.throttle = clamp(plane.throttle + throttleIn * dt * 0.8, 0, 1);
    const hasFuel = state.fuel > 0;
    const targetSpeed = hasFuel
      ? PLANE.minSpeed + plane.throttle * (PLANE.maxSpeed - PLANE.minSpeed)
      : PLANE.minSpeed * 0.8;
    plane.speed += clamp(targetSpeed - plane.speed, -30 * dt, 22 * dt);

    // Bank turns the plane and drifts it sideways; pitch climbs or dives.
    const targetBank = bankIn * PLANE.maxBank;
    plane.bank += clamp(targetBank - plane.bank, -PLANE.bankRate * dt, PLANE.bankRate * dt);
    plane.heading = (plane.heading + plane.bank * PLANE.turnRate * dt + 360) % 360;
    plane.lat = clamp(plane.lat + plane.bank * PLANE.latRate * dt * (plane.speed / PLANE.cruiseSpeed), -700, 700);

    const targetPitch = pitchIn * PLANE.maxPitch;
    plane.pitch += clamp(targetPitch - plane.pitch, -60 * dt, 60 * dt);
    const climb = plane.pitch * PLANE.climbRate * (plane.speed / PLANE.cruiseSpeed);
    const sink = hasFuel ? 0 : 260; // feet per second of glide sink with dry tanks
    plane.vspeed = climb - sink * 0.35;
    plane.alt = clamp(plane.alt + plane.vspeed * dt, 0, PLANE.maxAlt);

    plane.dist += plane.speed * KNOTS_TO_MS * dt;

    if (harmless) {
      plane.alt = PLANE.startAlt + Math.sin(state.elapsed * 0.4) * 120;
      return events;
    }

    // Fuel burn follows the throttle.
    const burn = FUEL.burnIdle + plane.throttle * (FUEL.burnFull - FUEL.burnIdle);
    state.fuel = Math.max(0, state.fuel - burn * dt);

    // Terrain: scrape damage and a forced climb out. The airfield is a flat
    // plateau: on final approach the ground falls away to runway level.
    let ground = terrainHeight(plane.dist, plane.lat);
    if (state.phase === 'land' && plane.dist > state.runwayStart - 1200) ground = 0;
    const onRunway =
      state.phase === 'land' && plane.dist >= state.runwayStart && plane.dist <= state.runwayStart + RUNWAY.length;
    if (!onRunway && plane.alt < ground + 40) {
      plane.alt = ground + 40;
      if (plane.vspeed < -60 && state.scrapeCooldown <= 0) {
        state.hull -= HULL.scrapeDamage;
        state.scrapeCooldown = 1;
        state.shake = 1;
        say('Terrain scrape! Climb!');
        events |= EVENT_HIT;
      }
    }

    // Rings: crossing the ring plane close to its centre scores.
    for (const ring of state.rings) {
      if (ring.passed || plane.dist < ring.dist) continue;
      ring.passed = true;
      const dLat = plane.lat - ring.lat;
      const dAlt = (plane.alt - ring.alt) * 0.45; // feet feel wider than metres
      if (Math.hypot(dLat, dAlt) <= ring.radius) {
        ring.hit = true;
        state.ringsHit += 1;
        state.combo = Math.min(RING.comboCap, state.combo + 1);
        state.score += RING.points + (state.combo - 1) * RING.comboStep;
        state.fuel = Math.min(FUEL.capacity, state.fuel + RING.fuelBonus);
        events |= EVENT_RING;
      } else {
        state.combo = 0;
        events |= EVENT_MISS;
      }
    }

    // Fuel cans are collected by flying close past them.
    for (const can of state.cans) {
      if (can.taken) continue;
      const near =
        Math.abs(plane.dist - can.dist) < 60 &&
        Math.abs(plane.lat - can.lat) < 90 &&
        Math.abs(plane.alt - can.alt) < 260;
      if (near) {
        can.taken = true;
        state.fuel = Math.min(FUEL.capacity, state.fuel + FUEL.canAmount);
        state.score += 25;
        say('Fuel +34');
        events |= EVENT_CAN;
      }
    }

    // Storm cells damage the hull once each.
    for (const storm of state.storms) {
      if (storm.hit) continue;
      const near =
        Math.abs(plane.dist - storm.dist) < 70 &&
        Math.hypot(plane.lat - storm.lat, (plane.alt - storm.alt) * 0.45) < storm.radius;
      if (near) {
        storm.hit = true;
        state.hull -= HULL.hazardDamage;
        state.shake = 1.4;
        say('Storm cell! Hull damage!');
        events |= EVENT_HIT;
      }
    }

    // Mission flow: rings done -> next sortie, or the landing phase.
    if (state.phase === 'fly' && state.rings.every((ring) => ring.passed)) {
      if (state.mission.landing) {
        state.phase = 'land';
        say('Rings done — land on the runway ahead. Slow, low, centred!');
        events |= EVENT_MISSION;
      } else {
        events = finishMission(events);
      }
    }

    // The landing itself: touch down inside the runway, slow and gentle.
    if (state.phase === 'land' && plane.dist >= state.runwayStart) {
      const pastEnd = plane.dist > state.runwayStart + RUNWAY.length;
      if (plane.alt <= RUNWAY.maxTouchAlt || pastEnd) {
        const centred = Math.abs(plane.lat) <= RUNWAY.halfWidth;
        const slow = plane.speed <= RUNWAY.maxTouchSpeed;
        const gentle = plane.vspeed > -320;
        if (centred && slow && gentle && !pastEnd) {
          const smoothness = Math.max(0, 400 - Math.abs(plane.vspeed));
          state.score += 500 + Math.floor(smoothness);
          state.landingGrade =
            Math.abs(plane.vspeed) < 120 ? 'Greased it!' : Math.abs(plane.vspeed) < 220 ? 'Firm but fine.' : 'Rough arrival.';
          say(`Touchdown! ${state.landingGrade}`);
          events |= EVENT_LANDED;
          events = finishMission(events);
        } else if (!harmless) {
          state.hull = 0;
          state.landingGrade = pastEnd
            ? 'Ran off the end of the runway.'
            : !centred
              ? 'Off the runway centreline.'
              : !slow
                ? 'Too fast at touchdown.'
                : 'Came down too hard.';
        }
      }
    }

    if (state.hull <= 0) {
      state.hull = 0;
      state.over = true;
      events |= EVENT_OVER;
    }
    if (state.fuel <= 0 && plane.alt <= ground + 45 && !onRunway) {
      state.over = true;
      state.landingGrade = 'Out of fuel — forced down in a field.';
      events |= EVENT_OVER;
    }
    return events;
  }

  reset();
  return { state, reset, step, nextRing, startMission };
}
