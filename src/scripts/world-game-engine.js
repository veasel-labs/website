/**
 * Veasel World — Real-Time 2D Isometric Game Physics & NPC Behavior Engine
 *
 * Powers interactive playable maps in WorldGallery:
 *  - Smooth steering physics (velocity, acceleration, damping, arrival deceleration)
 *  - Boids separation so NPCs never stack on top of each other
 *  - Per-room walkable bounds + obstacle AABB push-out
 *  - 2.5D depth sorting (z-index by y-coordinate)
 *  - Gravity-driven hop physics (jumpZ / jumpVz + shadow scaling)
 *  - Click-anywhere-on-floor to command selected NPC + isometric ripple FX
 *  - Optional WASD / Arrow keyboard control + Spacebar jump when map has focus
 *  - Station-specific gravity particles (forge sparks, studio glyphs, creative notes/frames, fireflies)
 *  - Contextual NPC-to-NPC banter encounters
 *  - Full prefers-reduced-motion: reduce compliance
 */

const ROOM_OBSTACLES = {
  openworld: [
    // Central river canal north of Compass Mosaic Plaza
    { x1: 42, y1: 28, x2: 49, y2: 40 },
    // Central river canal south of Compass Mosaic Plaza
    { x1: 43, y1: 60, x2: 56, y2: 73 },
  ],
  village: [
    // River bottom-left curve
    { x1: 12, y1: 72, x2: 34, y2: 88 },
    // Observatory tower base
    { x1: 40, y1: 22, x2: 50, y2: 39 },
  ],
  studio: [
    // Central strategy table
    { x1: 44, y1: 47, x2: 56, y2: 59 },
  ],
  forge: [
    // Master Anvil center block
    { x1: 45, y1: 54, x2: 54, y2: 63 },
    // Quench basin water
    { x1: 68, y1: 66, x2: 84, y2: 80 },
  ],
  creative: [
    // Glass vocal booth center divider pillar
    { x1: 47, y1: 30, x2: 53, y2: 43 },
    // Lower center dividing wall between Design Workbench and Social Broadcast Deck
    { x1: 47, y1: 59, x2: 52, y2: 78 },
  ],
};

const ROOM_BANTER = {
  openworld: [
    ["Compass Plaza clear?", "All 4 districts synced ✓"],
    ["SQLite WAL healthy?", "Zero .ai-workspace needed"],
    ["Worktree ready?", "Crossing to Refinery Forge"],
  ],
  village: [
    ["Worktree clean?", "Shadow checkpoint saved ✓"],
    ["Repo map fresh?", "16 files indexed in 4 ms"],
    ["Sandbox armed?", "Bubblewrap fail-closed ✓"],
  ],
  studio: [
    ["ADR locked?", "Task graph dispatched ✓"],
    ["Spec gate green?", "Zero regressions found"],
    ["Diffs ready?", "Queued for FIFO merge"],
  ],
  forge: [
    ["138 V suites?", "All green · 0 warnings ✓"],
    ["FIFO slot open?", "Rebasing cleanly now"],
    ["O_CLOEXEC audit?", "ACLs & digests verified"],
  ],
  creative: [
    ["4K cut locked?", "Color grade synced ✓"],
    ["Audio at -14 LUFS?", "Vocal booth mastered ✓"],
    ["Launch reel ready?", "Queued for human review"],
  ],
};

const ROLE_EMOTES = {
  architect: "✦",
  implementer: "⚡",
  reviewer: "✓",
  security: "🛡",
};

const CREATIVE_EMOTES = {
  architect: "🎬",
  implementer: "🎞",
  reviewer: "📣",
  security: "♫",
};

const GRAVITY = 440; // px/s^2 for vertical hop
const MAX_SPEED = 11.5; // % of map per second
const MANUAL_SPEED = 16.5; // % of map per second under WASD
const ACCEL = 38;
const DAMPING = 0.86;
const SEPARATION_RADIUS = 8.2;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function resolveObstacles(x, y, obstacles) {
  let nx = x;
  let ny = y;
  for (const box of obstacles) {
    if (nx > box.x1 && nx < box.x2 && ny > box.y1 && ny < box.y2) {
      const dl = Math.abs(nx - box.x1);
      const dr = Math.abs(box.x2 - nx);
      const dt = Math.abs(ny - box.y1);
      const db = Math.abs(box.y2 - ny);
      const m = Math.min(dl, dr, dt, db);
      if (m === dl) nx = box.x1;
      else if (m === dr) nx = box.x2;
      else if (m === dt) ny = box.y1;
      else ny = box.y2;
    }
  }
  return [nx, ny];
}

export function mountWorldGameEngine(gallery, options = {}) {
  if (!gallery || typeof window === "undefined") return () => {};
  const panels = Array.from(gallery.querySelectorAll("[data-world-panel]"));
  if (panels.length === 0) return () => {};

  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const onAgentSelect =
    typeof options.onAgentSelect === "function" ? options.onAgentSelect : null;

  const rooms = new Map();
  const keysDown = new Set();
  let activePanel = panels.find((p) => !p.hidden) || panels[0];
  let selectedAgentId = null;
  let rafId = 0;
  let lastTime = 0;
  let isVisible = true;
  let disposed = false;

  const parseJson = (el, attr, fallback) => {
    const raw = el.getAttribute(attr);
    if (!raw) return fallback;
    try {
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  };

  for (const panel of panels) {
    const sceneId = panel.getAttribute("data-world-panel") || "village";
    const wrap = panel.querySelector("[data-world-canvas]");
    if (!wrap) continue;

    // Create dedicated physics FX canvas (ripples, footsteps, sparks, emotes)
    let fxCanvas = wrap.querySelector(".world-physics-fx");
    if (!fxCanvas) {
      fxCanvas = document.createElement("canvas");
      fxCanvas.className = "world-physics-fx";
      fxCanvas.setAttribute("aria-hidden", "true");
      wrap.appendChild(fxCanvas);
    }
    // Defense-in-depth inline overlay styles so canvas never enters normal flow
    // (Astro scoped CSS selectors do not match dynamically appended elements).
    fxCanvas.style.position = "absolute";
    fxCanvas.style.inset = "0";
    fxCanvas.style.width = "100%";
    fxCanvas.style.height = "100%";
    fxCanvas.style.pointerEvents = "none";
    fxCanvas.style.zIndex = "8";

    const bounds = parseJson(panel, "data-scene-bounds", {
      minX: 18,
      maxX: 82,
      minY: 36,
      maxY: 84,
    });
    const obstacles = ROOM_OBSTACLES[sceneId] || [];
    const tokens = Array.from(panel.querySelectorAll("[data-agent-token]"));

    const npcs = tokens.map((token, idx) => {
      const id = token.getAttribute("data-agent-token") || `npc-${idx}`;
      const name = token.getAttribute("data-agent-name") || id;
      const waypoints = parseJson(token, "data-waypoints", []);
      const startX =
        parseFloat(token.style.left) ||
        (waypoints[0] ? waypoints[0].x : 50 + idx * 5);
      const startY =
        parseFloat(token.style.top) ||
        (waypoints[0] ? waypoints[0].y : 55 + idx * 3);

      // Remove sluggish CSS left/top transition so 60fps physics drives position smoothly
      token.classList.add("is-physics-driven");

      return {
        id,
        name,
        token,
        avatarWrap: token.querySelector(".world-agent-avatar-wrap"),
        shadowEl: token.querySelector(".world-agent-shadow"),
        bubbleText: token.querySelector(".world-agent-bubble-text"),
        waypoints,
        wpIndex: 0,
        x: clamp(startX, bounds.minX, bounds.maxX),
        y: clamp(startY, bounds.minY, bounds.maxY),
        vx: 0,
        vy: 0,
        targetX: clamp(startX, bounds.minX, bounds.maxX),
        targetY: clamp(startY, bounds.minY, bounds.maxY),
        facing: token.getAttribute("data-facing") || "right",
        state: token.getAttribute("data-npc-state") || "working",
        stateTimer: 1.8 + idx * 1.15,
        jumpZ: 0,
        jumpVz: 0,
        dustTimer: 0,
        sparkTimer: 0.4 + idx * 0.25,
        banterCooldown: 4 + idx * 2,
        banterTimer: 0,
        baseActivity:
          token.getAttribute("data-agent-activity") ||
          (waypoints[0] && waypoints[0].activity) ||
          "",
        baseLocation:
          token.getAttribute("data-agent-location") ||
          (waypoints[0] && waypoints[0].location) ||
          "",
        manualOrder: false,
      };
    });

    const roomState = {
      sceneId,
      panel,
      wrap,
      fxCanvas,
      fxCtx: fxCanvas.getContext ? fxCanvas.getContext("2d") : null,
      bounds,
      obstacles,
      npcs,
      particles: [],
      ripples: [],
      emotes: [],
      width: 1,
      height: 1,
      dpr: 1,
    };

    // Click floor to command selected (or nearest) NPC to walk there!
    const handleWrapClick = (ev) => {
      if (motionQuery.matches) return;
      const target = ev.target;
      if (
        target instanceof Element &&
        (target.closest("[data-agent-token]") ||
          target.closest("[data-station-pin]") ||
          target.closest("button"))
      ) {
        return;
      }
      const rect = wrap.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const rawX = ((ev.clientX - rect.left) / rect.width) * 100;
      const rawY = ((ev.clientY - rect.top) / rect.height) * 100;
      const [tx, ty] = resolveObstacles(
        clamp(rawX, bounds.minX, bounds.maxX),
        clamp(rawY, bounds.minY, bounds.maxY),
        obstacles,
      );

      // Pick selected NPC or nearest NPC in this room
      let chosen = npcs.find((n) => n.id === selectedAgentId);
      if (!chosen && npcs.length > 0) {
        chosen = npcs.reduce((best, n) => {
          const dBest = Math.hypot(best.x - tx, best.y - ty);
          const dCur = Math.hypot(n.x - tx, n.y - ty);
          return dCur < dBest ? n : best;
        }, npcs[0]);
      }
      if (!chosen) return;

      selectedAgentId = chosen.id;
      chosen.targetX = tx;
      chosen.targetY = ty;
      chosen.state = "walk";
      chosen.manualOrder = true;
      chosen.stateTimer = 4.5;
      chosen.token.setAttribute("data-npc-state", "walk");
      if (chosen.bubbleText) {
        chosen.bubbleText.textContent = "Moving to waypoint…";
      }

      // Isometric ground ripple
      roomState.ripples.push({
        x: tx,
        y: ty,
        age: 0,
        maxAge: 0.72,
        color: sceneId === "creative" ? "#f59e0b" : "#3ef0a8",
      });

      // Tiny excitement hop
      if (chosen.jumpZ === 0) {
        chosen.jumpVz = 105;
      }

      if (onAgentSelect) onAgentSelect(chosen.id, panel);
    };

    wrap.addEventListener("click", handleWrapClick);
    roomState.handleWrapClick = handleWrapClick;

    // Click NPC -> physical hop + floating emote + select!
    for (const npc of npcs) {
      const handleNpcClick = () => {
        selectedAgentId = npc.id;
        if (!motionQuery.matches) {
          npc.jumpVz = 165;
          const glyph =
            sceneId === "creative"
              ? CREATIVE_EMOTES[npc.id] || "✦"
              : ROLE_EMOTES[npc.id] || "✦";
          roomState.emotes.push({
            x: npc.x,
            y: npc.y - 7,
            text: glyph,
            age: 0,
            maxAge: 1.05,
          });
          // Burst of cheerful particles
          for (let i = 0; i < 6; i++) {
            const ang = (Math.PI * 2 * i) / 6 + Math.random() * 0.4;
            roomState.particles.push({
              x: npc.x,
              y: npc.y - 2,
              vx: Math.cos(ang) * (5 + Math.random() * 6),
              vy: Math.sin(ang) * (3 + Math.random() * 4) - 9,
              gravity: 28,
              floorY: npc.y + 1,
              size: 2.2 + Math.random() * 1.4,
              color: sceneId === "creative" ? "#fbbf24" : "#3ef0a8",
              age: 0,
              maxAge: 0.55 + Math.random() * 0.25,
            });
          }
        }
      };
      npc.token.addEventListener("click", handleNpcClick);
      npc.handleNpcClick = handleNpcClick;
    }

    // Click station pin -> send selected NPC to that station!
    const pins = Array.from(panel.querySelectorAll("[data-station-pin]"));
    roomState.pinHandlers = [];
    for (const pin of pins) {
      const handler = () => {
        if (motionQuery.matches) return;
        const px = parseFloat(pin.style.left) || 50;
        const py = parseFloat(pin.style.top) || 55;
        const [tx, ty] = resolveObstacles(
          clamp(px, bounds.minX, bounds.maxX),
          clamp(py + 6, bounds.minY, bounds.maxY),
          obstacles,
        );
        const chosen = npcs.find((n) => n.id === selectedAgentId) || npcs[0];
        if (!chosen) return;
        chosen.targetX = tx;
        chosen.targetY = ty;
        chosen.state = "walk";
        chosen.manualOrder = true;
        chosen.stateTimer = 4.5;
        chosen.token.setAttribute("data-npc-state", "walk");
        roomState.ripples.push({
          x: tx,
          y: ty,
          age: 0,
          maxAge: 0.72,
          color: "#f59e0b",
        });
      };
      pin.addEventListener("click", handler);
      roomState.pinHandlers.push([pin, handler]);
    }

    rooms.set(panel, roomState);
  }

  // Sync FX canvas dimensions
  const syncCanvasSize = (room) => {
    const rect = room.wrap.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (room.fxCanvas.width !== w || room.fxCanvas.height !== h) {
      room.fxCanvas.width = w;
      room.fxCanvas.height = h;
    }
    room.width = rect.width;
    room.height = rect.height;
    room.dpr = dpr;
  };

  // Optional WASD / Arrow controls when user is interacting inside WorldGallery
  const handleKeyDown = (ev) => {
    if (motionQuery.matches) return;
    const activeEl = document.activeElement;
    if (
      activeEl &&
      (activeEl.tagName === "INPUT" ||
        activeEl.tagName === "TEXTAREA" ||
        activeEl.isContentEditable)
    ) {
      return;
    }
    if (!gallery.contains(activeEl)) return;
    const key = ev.key.toLowerCase();
    if (
      [
        "w",
        "a",
        "s",
        "d",
        "arrowup",
        "arrowdown",
        "arrowleft",
        "arrowright",
      ].includes(key)
    ) {
      keysDown.add(key);
      ev.preventDefault();
    } else if (key === " ") {
      const room = rooms.get(activePanel);
      const npc =
        room &&
        (room.npcs.find((n) => n.id === selectedAgentId) || room.npcs[0]);
      if (npc && npc.jumpZ === 0) {
        npc.jumpVz = 175;
        ev.preventDefault();
      }
    }
  };

  const handleKeyUp = (ev) => {
    keysDown.delete(ev.key.toLowerCase());
  };

  window.addEventListener("keydown", handleKeyDown);
  window.addEventListener("keyup", handleKeyUp);

  const spawnStationParticle = (room, npc) => {
    const palette =
      room.sceneId === "forge"
        ? ["#fbbf24", "#f97316", "#fde68a"]
        : room.sceneId === "creative"
          ? ["#f59e0b", "#3ef0a8", "#f472b6", "#38bdf8"]
          : room.sceneId === "studio"
            ? ["#38bdf8", "#3ef0a8", "#a78bfa"]
            : ["#fbbf24", "#3ef0a8", "#93c5fd"];
    const color = palette[Math.floor(Math.random() * palette.length)];
    const isForge = room.sceneId === "forge";
    room.particles.push({
      x: npc.x + (Math.random() - 0.5) * 2.2,
      y: npc.y - 3.5,
      vx: (Math.random() - 0.5) * (isForge ? 14 : 6),
      vy: isForge ? -(10 + Math.random() * 10) : -(5 + Math.random() * 6),
      gravity: isForge ? 36 : 4,
      floorY: npc.y + 0.5,
      size: isForge ? 2.1 : 2.6,
      color,
      age: 0,
      maxAge: isForge ? 0.65 + Math.random() * 0.35 : 1.0 + Math.random() * 0.5,
    });
  };

  const stepRoom = (room, dt) => {
    const { npcs, bounds, obstacles, sceneId } = room;

    // 1. Update each NPC physics + AI behavior
    for (let i = 0; i < npcs.length; i++) {
      const npc = npcs[i];
      npc.banterCooldown = Math.max(0, npc.banterCooldown - dt);

      // Manual WASD control if this NPC is selected and keys are pressed
      const isManual =
        (npc.id === selectedAgentId || (!selectedAgentId && i === 0)) &&
        keysDown.size > 0;

      if (isManual) {
        let ix = 0;
        let iy = 0;
        if (keysDown.has("a") || keysDown.has("arrowleft")) ix -= 1;
        if (keysDown.has("d") || keysDown.has("arrowright")) ix += 1;
        if (keysDown.has("w") || keysDown.has("arrowup")) iy -= 1;
        if (keysDown.has("s") || keysDown.has("arrowdown")) iy += 1;
        const len = Math.hypot(ix, iy) || 1;
        npc.vx += (ix / len) * ACCEL * 1.4 * dt;
        npc.vy += (iy / len) * ACCEL * 1.4 * dt;
        const spd = Math.hypot(npc.vx, npc.vy);
        if (spd > MANUAL_SPEED) {
          npc.vx = (npc.vx / spd) * MANUAL_SPEED;
          npc.vy = (npc.vy / spd) * MANUAL_SPEED;
        }
        npc.targetX = npc.x;
        npc.targetY = npc.y;
        npc.state = "walk";
        npc.manualOrder = true;
        npc.stateTimer = 2.5;
        npc.token.setAttribute("data-npc-state", "walk");
      } else if (npc.banterTimer > 0) {
        npc.banterTimer -= dt;
        npc.vx *= Math.pow(DAMPING, dt * 60);
        npc.vy *= Math.pow(DAMPING, dt * 60);
        if (npc.banterTimer <= 0) {
          npc.state = "working";
          npc.token.setAttribute("data-npc-state", "working");
          if (npc.bubbleText) npc.bubbleText.textContent = npc.baseActivity;
        }
      } else {
        // Autonomous steering towards target
        const dx = npc.targetX - npc.x;
        const dy = npc.targetY - npc.y;
        const dist = Math.hypot(dx, dy);

        if (npc.state === "walk" && dist > 1.1) {
          const desiredSpeed = Math.min(MAX_SPEED, dist * 3.2);
          const dvx = (dx / dist) * desiredSpeed;
          const dvy = (dy / dist) * desiredSpeed;
          npc.vx += (dvx - npc.vx) * Math.min(1, 7.5 * dt);
          npc.vy += (dvy - npc.vy) * Math.min(1, 7.5 * dt);
        } else {
          // Arrived or working/idle
          npc.vx *= Math.pow(DAMPING, dt * 60);
          npc.vy *= Math.pow(DAMPING, dt * 60);

          if (npc.state === "walk") {
            npc.state = "working";
            npc.stateTimer = npc.manualOrder ? 4.8 : 3.4 + Math.random() * 2.8;
            npc.manualOrder = false;
            npc.token.setAttribute("data-npc-state", "working");
            const wp = npc.waypoints[npc.wpIndex];
            if (wp && npc.bubbleText) {
              npc.baseActivity = wp.activity;
              npc.baseLocation = wp.location;
              npc.bubbleText.textContent = wp.activity;
            }
          } else {
            npc.stateTimer -= dt;
            if (npc.stateTimer <= 0 && npc.waypoints.length > 1) {
              npc.wpIndex = (npc.wpIndex + 1) % npc.waypoints.length;
              const nextWp = npc.waypoints[npc.wpIndex];
              const [tx, ty] = resolveObstacles(
                clamp(nextWp.x, bounds.minX, bounds.maxX),
                clamp(nextWp.y, bounds.minY, bounds.maxY),
                obstacles,
              );
              npc.targetX = tx;
              npc.targetY = ty;
              npc.state = "walk";
              npc.token.setAttribute("data-npc-state", "walk");
              if (npc.bubbleText) {
                npc.bubbleText.textContent = `Walking → ${nextWp.location}`;
              }
            }
          }
        }
      }

      // Boids separation force from other NPCs
      for (let j = 0; j < npcs.length; j++) {
        if (i === j) continue;
        const other = npcs[j];
        const sx = npc.x - other.x;
        const sy = npc.y - other.y;
        const sdist = Math.hypot(sx, sy);
        if (sdist > 0.01 && sdist < SEPARATION_RADIUS) {
          const push = ((SEPARATION_RADIUS - sdist) / SEPARATION_RADIUS) * 18;
          npc.vx += (sx / sdist) * push * dt;
          npc.vy += (sy / sdist) * push * dt;

          // Spontaneous social banter when passing close!
          if (
            sdist < 9.5 &&
            npc.banterCooldown <= 0 &&
            other.banterCooldown <= 0 &&
            npc.banterTimer <= 0 &&
            other.banterTimer <= 0 &&
            Math.random() < 0.025
          ) {
            const lines = ROOM_BANTER[sceneId] || ROOM_BANTER.village;
            const pair = lines[Math.floor(Math.random() * lines.length)];
            npc.banterTimer = 2.6;
            other.banterTimer = 2.6;
            npc.banterCooldown = 14;
            other.banterCooldown = 14;
            npc.facing = other.x >= npc.x ? "right" : "left";
            other.facing = npc.x >= other.x ? "right" : "left";
            npc.token.setAttribute("data-facing", npc.facing);
            other.token.setAttribute("data-facing", other.facing);
            if (npc.bubbleText) npc.bubbleText.textContent = pair[0];
            if (other.bubbleText) other.bubbleText.textContent = pair[1];
            room.emotes.push({
              x: (npc.x + other.x) * 0.5,
              y: Math.min(npc.y, other.y) - 8,
              text: "💬",
              age: 0,
              maxAge: 1.2,
            });
          }
        }
      }

      // Integrate position + obstacle push-out
      const nextX = clamp(npc.x + npc.vx * dt, bounds.minX, bounds.maxX);
      const nextY = clamp(npc.y + npc.vy * dt, bounds.minY, bounds.maxY);
      const [rx, ry] = resolveObstacles(nextX, nextY, obstacles);
      npc.x = rx;
      npc.y = ry;

      // Facing direction from horizontal velocity
      if (npc.vx > 0.65 && npc.facing !== "right") {
        npc.facing = "right";
        npc.token.setAttribute("data-facing", "right");
      } else if (npc.vx < -0.65 && npc.facing !== "left") {
        npc.facing = "left";
        npc.token.setAttribute("data-facing", "left");
      }

      // Gravity hop integration
      if (npc.jumpZ > 0 || npc.jumpVz !== 0) {
        npc.jumpZ += npc.jumpVz * dt;
        npc.jumpVz -= GRAVITY * dt;
        if (npc.jumpZ <= 0) {
          npc.jumpZ = 0;
          npc.jumpVz = 0;
          // Tiny landing dust puff
          for (let d = 0; d < 3; d++) {
            room.particles.push({
              x: npc.x + (Math.random() - 0.5) * 2,
              y: npc.y + 0.5,
              vx: (Math.random() - 0.5) * 5,
              vy: -(1.5 + Math.random() * 2),
              gravity: 8,
              floorY: npc.y + 1,
              size: 2.0,
              color: "rgba(237, 241, 238, 0.55)",
              age: 0,
              maxAge: 0.4,
            });
          }
        }
      }

      // Footstep dust when walking
      const moveSpeed = Math.hypot(npc.vx, npc.vy);
      if (moveSpeed > 2.2) {
        npc.dustTimer -= dt;
        if (npc.dustTimer <= 0) {
          npc.dustTimer = 0.26;
          room.particles.push({
            x: npc.x,
            y: npc.y + 0.6,
            vx: -npc.vx * 0.15 + (Math.random() - 0.5) * 2,
            vy: -1.4,
            gravity: 5,
            floorY: npc.y + 1,
            size: 1.8,
            color: "rgba(229, 154, 60, 0.42)",
            age: 0,
            maxAge: 0.45,
          });
        }
      }

      // Working station particles
      if (npc.state === "working") {
        npc.sparkTimer -= dt;
        if (npc.sparkTimer <= 0) {
          npc.sparkTimer = 0.55 + Math.random() * 0.65;
          spawnStationParticle(room, npc);
        }
      }

      // Commit DOM transforms + 2.5D depth sort
      npc.token.style.left = `${npc.x.toFixed(2)}%`;
      npc.token.style.top = `${npc.y.toFixed(2)}%`;
      npc.token.style.zIndex = String(Math.round(12 + npc.y));
      if (npc.avatarWrap) {
        npc.avatarWrap.style.setProperty(
          "--npc-jump-y",
          `${(-npc.jumpZ).toFixed(1)}px`,
        );
      }
      if (npc.shadowEl) {
        const s = Math.max(0.55, 1 - npc.jumpZ / 48);
        npc.shadowEl.style.transform = `translateX(-50%) scale(${s.toFixed(2)})`;
      }
    }

    // 2. Step & render physics particles, isometric ripples, and emotes
    syncCanvasSize(room);
    const ctx = room.fxCtx;
    if (!ctx) return;

    ctx.setTransform(room.dpr, 0, 0, room.dpr, 0, 0);
    ctx.clearRect(0, 0, room.width, room.height);

    // Isometric ground ripples
    for (let i = room.ripples.length - 1; i >= 0; i--) {
      const r = room.ripples[i];
      r.age += dt;
      if (r.age >= r.maxAge) {
        room.ripples.splice(i, 1);
        continue;
      }
      const t = r.age / r.maxAge;
      const px = (r.x / 100) * room.width;
      const py = (r.y / 100) * room.height;
      ctx.save();
      ctx.globalAlpha = (1 - t) * 0.85;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(px, py, 8 + t * 28, 4 + t * 14, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Gravity-driven particles with floor bounce
    for (let i = room.particles.length - 1; i >= 0; i--) {
      const p = room.particles[i];
      p.age += dt;
      if (p.age >= p.maxAge) {
        room.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y > p.floorY && p.vy > 0) {
        p.y = p.floorY;
        p.vy *= -0.45;
        p.vx *= 0.72;
      }
      const alpha = Math.max(0, 1 - p.age / p.maxAge);
      const px = (p.x / 100) * room.width;
      const py = (p.y / 100) * room.height;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(px, py, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Floating emotes
    for (let i = room.emotes.length - 1; i >= 0; i--) {
      const e = room.emotes[i];
      e.age += dt;
      if (e.age >= e.maxAge) {
        room.emotes.splice(i, 1);
        continue;
      }
      const t = e.age / e.maxAge;
      const px = (e.x / 100) * room.width;
      const py = (e.y / 100) * room.height - t * 24;
      ctx.save();
      ctx.globalAlpha =
        Math.sin(Math.min(1, t * 1.4) * Math.PI * 0.5) * (1 - t * 0.85);
      ctx.font = "600 15px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(e.text, px, py);
      ctx.restore();
    }
  };

  const tick = (now) => {
    if (disposed || motionQuery.matches || !isVisible || document.hidden) {
      rafId = 0;
      return;
    }
    const dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 0.016;
    lastTime = now;

    // Locate currently visible panel
    const visiblePanel = panels.find((p) => !p.hidden);
    if (visiblePanel) {
      activePanel = visiblePanel;
      const room = rooms.get(visiblePanel);
      if (room) stepRoom(room, dt);
    }

    rafId = window.requestAnimationFrame(tick);
  };

  const ensureRunning = () => {
    if (
      disposed ||
      motionQuery.matches ||
      !isVisible ||
      document.hidden ||
      rafId
    ) {
      return;
    }
    lastTime = 0;
    rafId = window.requestAnimationFrame(tick);
  };

  // Pause when scrolled offscreen
  let io = null;
  if ("IntersectionObserver" in window) {
    io = new IntersectionObserver(
      (entries) => {
        isVisible = entries.some((e) => e.isIntersecting);
        if (isVisible) ensureRunning();
      },
      { threshold: 0.05 },
    );
    io.observe(gallery);
  }

  const handleVis = () => {
    if (!document.hidden) ensureRunning();
  };
  document.addEventListener("visibilitychange", handleVis);

  const handleMotionChange = () => {
    if (motionQuery.matches && rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    } else if (!motionQuery.matches) {
      ensureRunning();
    }
  };
  motionQuery.addEventListener("change", handleMotionChange);

  if (!motionQuery.matches) {
    ensureRunning();
  }

  return () => {
    disposed = true;
    if (rafId) window.cancelAnimationFrame(rafId);
    if (io) io.disconnect();
    window.removeEventListener("keydown", handleKeyDown);
    window.removeEventListener("keyup", handleKeyUp);
    document.removeEventListener("visibilitychange", handleVis);
    motionQuery.removeEventListener("change", handleMotionChange);
    for (const room of rooms.values()) {
      room.wrap.removeEventListener("click", room.handleWrapClick);
      for (const npc of room.npcs) {
        npc.token.removeEventListener("click", npc.handleNpcClick);
      }
      for (const [pin, handler] of room.pinHandlers) {
        pin.removeEventListener("click", handler);
      }
    }
  };
}
