/**
 * Lazy atmospheric particle & 2.5D parallax overlay for Veasel World.
 * Runs a single shared RAF loop only for the visible scene panel while
 * #world is in the viewport, the tab is visible, and reduced motion is off.
 */

const PARALLAX_MAX_PX = 6;
const PARALLAX_PARTICLE_DEPTH = 1.6;
const DPR_CAP = 1.75;

/**
 * @typedef {"openworld" | "village" | "studio" | "forge" | "creative"} SceneId
 */

/**
 * @param {number} min
 * @param {number} max
 */
function rand(min, max) {
  return min + Math.random() * (max - min);
}

/**
 * @param {SceneId} sceneId
 * @param {number} count
 */
function createParticles(sceneId, count) {
  const particles = [];
  for (let i = 0; i < count; i += 1) {
    if (sceneId === "openworld") {
      // Golden compass plaza lanterns and drifting island fireflies
      particles.push({
        nx: rand(0.12, 0.88),
        ny: rand(0.16, 0.84),
        vx: rand(-0.007, 0.007),
        vy: rand(-0.006, 0.004),
        phase: rand(0, Math.PI * 2),
        speed: rand(0.9, 2.0),
        radius: rand(1.1, 2.5),
        alpha: rand(0.32, 0.84),
        hue: Math.random() > 0.3 ? "gold" : "emerald",
      });
    } else if (sceneId === "village") {
      // Twilight lantern fireflies drifting gently across observatory & cottages
      particles.push({
        nx: rand(0.06, 0.94),
        ny: rand(0.14, 0.88),
        vx: rand(-0.008, 0.008),
        vy: rand(-0.006, 0.004),
        phase: rand(0, Math.PI * 2),
        speed: rand(0.9, 2.1),
        radius: rand(1.1, 2.6),
        alpha: rand(0.32, 0.82),
        hue: Math.random() > 0.25 ? "amber" : "emerald",
      });
    } else if (sceneId === "studio") {
      // Warm hearth embers & floating blueprint motes
      const isEmber = i % 2 === 0;
      particles.push({
        nx: isEmber ? rand(0.18, 0.62) : rand(0.08, 0.92),
        ny: isEmber ? rand(0.35, 0.86) : rand(0.12, 0.84),
        vx: isEmber ? rand(-0.006, 0.008) : rand(0.003, 0.01),
        vy: isEmber ? rand(-0.022, -0.008) : rand(-0.004, 0.004),
        phase: rand(0, Math.PI * 2),
        speed: rand(1.1, 2.6),
        radius: isEmber ? rand(1.1, 2.3) : rand(0.9, 1.8),
        alpha: isEmber ? rand(0.35, 0.82) : rand(0.22, 0.55),
        hue: isEmber ? "amber" : "cyan",
      });
    } else if (sceneId === "forge") {
      // Rising furnace sparks & anvil heat shimmer motes
      particles.push({
        nx: rand(0.22, 0.78),
        ny: rand(0.22, 0.9),
        vx: rand(-0.012, 0.014),
        vy: rand(-0.045, -0.016),
        phase: rand(0, Math.PI * 2),
        speed: rand(1.8, 3.6),
        radius: rand(1.0, 2.5),
        alpha: rand(0.42, 0.92),
        hue: Math.random() > 0.18 ? "ember" : "gold",
      });
    } else {
      // Creative studio key-light motes & subtle monitor shimmer
      particles.push({
        nx: rand(0.1, 0.9),
        ny: rand(0.14, 0.84),
        vx: rand(-0.005, 0.007),
        vy: rand(-0.007, 0.003),
        phase: rand(0, Math.PI * 2),
        speed: rand(0.8, 1.9),
        radius: rand(1.0, 2.1),
        alpha: rand(0.24, 0.62),
        hue: Math.random() > 0.45 ? "cyan" : "ivory",
      });
    }
  }
  return particles;
}

/**
 * @param {string} hue
 * @param {number} alpha
 */
function rgbaForHue(hue, alpha) {
  switch (hue) {
    case "emerald":
      return `rgba(62, 240, 168, ${alpha})`;
    case "cyan":
      return `rgba(108, 184, 207, ${alpha})`;
    case "ember":
      return `rgba(240, 140, 62, ${alpha})`;
    case "gold":
      return `rgba(248, 210, 120, ${alpha})`;
    case "ivory":
      return `rgba(237, 241, 238, ${alpha})`;
    case "amber":
    default:
      return `rgba(229, 154, 60, ${alpha})`;
  }
}

/**
 * Mount atmospheric canvas effects and clamped desktop 2.5D parallax on [data-world-gallery].
 * @param {Element} galleryRoot
 */
export function mountWorldAtmosphere(galleryRoot) {
  if (!(galleryRoot instanceof HTMLElement)) return () => {};
  if (galleryRoot.dataset.atmosphereMounted === "true") return () => {};
  galleryRoot.dataset.atmosphereMounted = "true";

  const stage = galleryRoot.querySelector(".world-stage");
  const panels = Array.from(galleryRoot.querySelectorAll("[data-world-panel]"));
  if (!(stage instanceof HTMLElement) || panels.length === 0) return () => {};

  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const desktopQuery = window.matchMedia("(min-width: 961px)");
  const finePointerQuery = window.matchMedia(
    "(hover: hover) and (pointer: fine)",
  );

  const sceneState = new Map();
  for (const panel of panels) {
    if (!(panel instanceof HTMLElement)) continue;
    const canvasWrap = panel.querySelector("[data-world-canvas]");
    const canvas = panel.querySelector(".world-atmosphere-canvas");
    const sceneId = /** @type {SceneId} */ (
      panel.getAttribute("data-world-panel") || "village"
    );
    if (
      !(canvasWrap instanceof HTMLElement) ||
      !(canvas instanceof HTMLCanvasElement)
    ) {
      continue;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) continue;

    const count = sceneId === "forge" ? 34 : sceneId === "village" ? 28 : 24;
    sceneState.set(panel, {
      sceneId,
      canvasWrap,
      canvas,
      ctx,
      width: 0,
      height: 0,
      particles: createParticles(sceneId, count),
    });
  }

  let inViewport = true;
  let rafId = 0;
  let lastTime = 0;
  let targetPx = 0;
  let targetPy = 0;
  let currentPx = 0;
  let currentPy = 0;

  const canParallax = () =>
    !motionQuery.matches && desktopQuery.matches && finePointerQuery.matches;

  const getActiveEntry = () => {
    const visiblePanel = panels.find(
      (panel) => panel instanceof HTMLElement && !panel.hidden,
    );
    return visiblePanel ? sceneState.get(visiblePanel) : undefined;
  };

  const syncCanvasSize = (entry) => {
    if (!entry) return;
    const rect = entry.canvasWrap.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
    const targetW = Math.round(rect.width * dpr);
    const targetH = Math.round(rect.height * dpr);
    if (entry.canvas.width !== targetW || entry.canvas.height !== targetH) {
      entry.canvas.width = targetW;
      entry.canvas.height = targetH;
    }
    entry.width = rect.width;
    entry.height = rect.height;
    entry.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const applyParallaxVars = (px, py) => {
    for (const entry of sceneState.values()) {
      entry.canvasWrap.style.setProperty("--world-px", `${px.toFixed(2)}px`);
      entry.canvasWrap.style.setProperty("--world-py", `${py.toFixed(2)}px`);
    }
  };

  const drawFrame = (entry, elapsedSec, dtSec, animate) => {
    if (!entry) return;
    syncCanvasSize(entry);
    const { ctx, width, height, sceneId, particles } = entry;
    if (width <= 0 || height <= 0) return;

    ctx.clearRect(0, 0, width, height);

    // Subtle scene-specific atmospheric wash
    if (sceneId === "openworld") {
      // Golden compass plaza lanterns and drifting island fireflies
      particles.push({
        nx: rand(0.12, 0.88),
        ny: rand(0.16, 0.84),
        vx: rand(-0.007, 0.007),
        vy: rand(-0.006, 0.004),
        phase: rand(0, Math.PI * 2),
        speed: rand(0.9, 2.0),
        radius: rand(1.1, 2.5),
        alpha: rand(0.32, 0.84),
        hue: Math.random() > 0.3 ? "gold" : "emerald",
      });
    } else if (sceneId === "village") {
      const shimmer = 0.045 + Math.sin(elapsedSec * 0.7) * 0.015;
      const beam = ctx.createRadialGradient(
        width * 0.44 + currentPx * 0.8,
        height * 0.24 + currentPy * 0.8,
        width * 0.02,
        width * 0.44 + currentPx * 0.8,
        height * 0.24 + currentPy * 0.8,
        width * 0.28,
      );
      beam.addColorStop(0, `rgba(229, 154, 60, ${shimmer.toFixed(3)})`);
      beam.addColorStop(
        0.55,
        `rgba(108, 184, 207, ${(shimmer * 0.5).toFixed(3)})`,
      );
      beam.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = beam;
      ctx.fillRect(0, 0, width, height);
    } else if (sceneId === "forge") {
      const pulse = 0.06 + Math.sin(elapsedSec * 2.1) * 0.02;
      const glow = ctx.createRadialGradient(
        width * 0.46 + currentPx * 0.8,
        height * 0.46 + currentPy * 0.8,
        width * 0.03,
        width * 0.46 + currentPx * 0.8,
        height * 0.46 + currentPy * 0.8,
        width * 0.34,
      );
      glow.addColorStop(0, `rgba(240, 140, 62, ${pulse.toFixed(3)})`);
      glow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);
    } else if (sceneId === "studio") {
      const glow = ctx.createRadialGradient(
        width * 0.48 + currentPx * 0.8,
        height * 0.45 + currentPy * 0.8,
        width * 0.02,
        width * 0.48 + currentPx * 0.8,
        height * 0.45 + currentPy * 0.8,
        width * 0.3,
      );
      glow.addColorStop(0, "rgba(229, 154, 60, 0.05)");
      glow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);
    }

    const offsetX = currentPx * PARALLAX_PARTICLE_DEPTH;
    const offsetY = currentPy * PARALLAX_PARTICLE_DEPTH;

    for (const p of particles) {
      if (animate) {
        p.nx +=
          p.vx * dtSec + Math.sin(elapsedSec * 0.8 + p.phase) * 0.0025 * dtSec;
        p.ny += p.vy * dtSec;

        if (sceneId === "forge" || (sceneId === "studio" && p.vy < -0.006)) {
          if (p.ny < 0.08) {
            p.ny = rand(0.68, 0.92);
            p.nx = sceneId === "forge" ? rand(0.24, 0.76) : rand(0.2, 0.65);
          }
        } else {
          if (p.ny < 0.06) p.ny = 0.9;
          if (p.ny > 0.92) p.ny = 0.08;
        }
        if (p.nx < 0.04) p.nx = 0.95;
        if (p.nx > 0.96) p.nx = 0.05;
      }

      const x = p.nx * width + offsetX;
      const y = p.ny * height + offsetY;
      const twinkle = animate
        ? 0.55 + 0.45 * Math.sin(elapsedSec * p.speed + p.phase)
        : 0.7;
      const alpha = Math.max(0.08, Math.min(0.95, p.alpha * twinkle));

      // Soft outer halo
      ctx.beginPath();
      ctx.arc(x, y, p.radius * 2.6, 0, Math.PI * 2);
      ctx.fillStyle = rgbaForHue(p.hue, +(alpha * 0.22).toFixed(3));
      ctx.fill();

      // Crisp particle core
      ctx.beginPath();
      ctx.arc(x, y, p.radius, 0, Math.PI * 2);
      ctx.fillStyle = rgbaForHue(p.hue, +alpha.toFixed(3));
      ctx.fill();
    }
  };

  const stopLoop = () => {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastTime = 0;
  };

  const tick = (now) => {
    rafId = 0;
    if (!inViewport || document.hidden || motionQuery.matches) return;

    const dtSec = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 0.016;
    lastTime = now;

    if (canParallax()) {
      currentPx += (targetPx - currentPx) * Math.min(1, dtSec * 8);
      currentPy += (targetPy - currentPy) * Math.min(1, dtSec * 8);
      applyParallaxVars(currentPx, currentPy);
    } else if (currentPx !== 0 || currentPy !== 0) {
      currentPx = 0;
      currentPy = 0;
      applyParallaxVars(0, 0);
    }

    const entry = getActiveEntry();
    drawFrame(entry, now / 1000, dtSec, true);

    rafId = window.requestAnimationFrame(tick);
  };

  const syncLoopState = () => {
    if (motionQuery.matches) {
      stopLoop();
      targetPx = 0;
      targetPy = 0;
      currentPx = 0;
      currentPy = 0;
      applyParallaxVars(0, 0);
      drawFrame(getActiveEntry(), 0, 0, false);
      return;
    }
    if (!inViewport || document.hidden) {
      stopLoop();
      return;
    }
    if (!rafId) {
      lastTime = 0;
      rafId = window.requestAnimationFrame(tick);
    }
  };

  const onPointerMove = (event) => {
    if (!canParallax()) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
    targetPx = Math.max(
      -PARALLAX_MAX_PX,
      Math.min(PARALLAX_MAX_PX, -nx * PARALLAX_MAX_PX),
    );
    targetPy = Math.max(
      -PARALLAX_MAX_PX,
      Math.min(PARALLAX_MAX_PX, -ny * PARALLAX_MAX_PX),
    );
  };

  const onPointerLeave = () => {
    targetPx = 0;
    targetPy = 0;
  };

  stage.addEventListener("pointermove", onPointerMove, { passive: true });
  stage.addEventListener("pointerleave", onPointerLeave, { passive: true });

  const resizeObserver =
    typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(() => {
          const entry = getActiveEntry();
          syncCanvasSize(entry);
          if (motionQuery.matches) {
            drawFrame(entry, 0, 0, false);
          }
        })
      : null;
  resizeObserver?.observe(stage);

  const intersectionObserver =
    typeof IntersectionObserver !== "undefined"
      ? new IntersectionObserver(
          (entries) => {
            inViewport = entries.some((entry) => entry.isIntersecting);
            syncLoopState();
          },
          { rootMargin: "120px", threshold: 0.01 },
        )
      : null;
  intersectionObserver?.observe(galleryRoot);

  const panelObserver =
    typeof MutationObserver !== "undefined"
      ? new MutationObserver(() => {
          const entry = getActiveEntry();
          syncCanvasSize(entry);
          if (motionQuery.matches) {
            drawFrame(entry, 0, 0, false);
          }
        })
      : null;
  for (const panel of panels) {
    panelObserver?.observe(panel, {
      attributes: true,
      attributeFilter: ["hidden"],
    });
  }

  const onVisibilityChange = () => syncLoopState();
  document.addEventListener("visibilitychange", onVisibilityChange);
  motionQuery.addEventListener("change", syncLoopState);
  desktopQuery.addEventListener("change", syncLoopState);
  finePointerQuery.addEventListener("change", syncLoopState);

  syncLoopState();

  return () => {
    stopLoop();
    stage.removeEventListener("pointermove", onPointerMove);
    stage.removeEventListener("pointerleave", onPointerLeave);
    resizeObserver?.disconnect();
    intersectionObserver?.disconnect();
    panelObserver?.disconnect();
    document.removeEventListener("visibilitychange", onVisibilityChange);
    motionQuery.removeEventListener("change", syncLoopState);
    desktopQuery.removeEventListener("change", syncLoopState);
    finePointerQuery.removeEventListener("change", syncLoopState);
  };
}
