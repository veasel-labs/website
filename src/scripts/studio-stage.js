/**
 * Hero 3D Workbench Stage & WebGL2 / Canvas 2D Isometric Drafting Backdrop.
 * Lazily loaded by index.astro when the hero is idle or intersecting.
 */

const VERTEX_SHADER = `#version 300 es
precision highp float;
layout(location = 0) in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 outColor;

uniform vec2 u_resolution;
uniform float u_time;
uniform vec2 u_pointer;
uniform float u_theme; // 0.0 = Drafting Vellum (light), 1.0 = Obsidian Foundry (dark)

float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float isoGrid(vec2 p, float scale, float thickness) {
  // 2:1 isometric projection lines
  vec2 isoA = vec2(p.x * 0.5 + p.y, p.x * -0.5 + p.y) * scale;
  vec2 fA = abs(fract(isoA - 0.5) - 0.5) / fwidth(isoA);
  float lineA = 1.0 - min(min(fA.x, fA.y), 1.0);

  vec2 ortho = p * scale * 0.5;
  vec2 fB = abs(fract(ortho - 0.5) - 0.5) / fwidth(ortho);
  float lineB = 1.0 - min(min(fB.x, fB.y), 1.0);

  return clamp(lineA * 0.72 + lineB * 0.28, 0.0, 1.0) * thickness;
}

void main() {
  vec2 uv = v_uv;
  float aspect = u_resolution.x / max(u_resolution.y, 1.0);
  vec2 centered = (uv - vec2(0.5, 0.5)) * vec2(aspect, 1.0);

  // Subtle perspective warp weighted toward the right-hand workbench stage
  vec2 ptr = (u_pointer - 0.5) * vec2(aspect, 1.0);
  float depth = 1.0 + (0.5 - uv.y) * 0.35;
  vec2 gridCoord = (centered - ptr * 0.045) * depth + vec2(u_time * 0.008, -u_time * 0.005);

  float majorGrid = isoGrid(gridCoord, 4.2, 1.0);
  float minorGrid = isoGrid(gridCoord, 16.8, 0.45);

  // Stage focal mask (strongest behind right-hand workbench, fading gently left)
  float rightWeight = smoothstep(0.12, 0.88, uv.x);
  float edgeFade = smoothstep(0.95, 0.18, length(centered * vec2(0.68, 0.95)));
  float mask = mix(0.28, 1.0, rightWeight) * edgeFade;

  // Volumetric hearth-brass & viridian field
  vec2 emeraldPos = vec2(0.68, 0.42) + ptr * 0.08;
  vec2 brassPos = vec2(0.82, 0.72) - ptr * 0.06;
  float dEmerald = length((uv - emeraldPos) * vec2(aspect, 1.0));
  float dBrass = length((uv - brassPos) * vec2(aspect, 1.0));

  float emeraldField = exp(-dEmerald * dEmerald * 4.4);
  float brassField = exp(-dBrass * dBrass * 3.8);

  // Depth-sorted coordinate micro-particles on sparse iso lattice
  vec2 cell = floor(gridCoord * 6.5);
  vec2 local = fract(gridCoord * 6.5) - 0.5;
  float rnd = hash21(cell);
  float pulse = 0.55 + 0.45 * sin(u_time * 1.1 + rnd * 6.2831);
  float dotDist = length(local);
  float particle = step(0.86, rnd) * smoothstep(0.09, 0.015, dotDist) * pulse;

  // Palettes: Light (Drafting Vellum) vs Dark (Obsidian Foundry)
  vec3 lightLine = vec3(0.07, 0.10, 0.09);
  vec3 darkLine = vec3(0.88, 0.93, 0.90);
  vec3 lineCol = mix(lightLine, darkLine, u_theme);

  vec3 emeraldCol = mix(vec3(0.02, 0.48, 0.33), vec3(0.24, 0.94, 0.66), u_theme);
  vec3 brassCol = mix(vec3(0.60, 0.29, 0.05), vec3(0.90, 0.60, 0.24), u_theme);

  float lineAlpha = (majorGrid * mix(0.075, 0.095, u_theme) + minorGrid * mix(0.028, 0.036, u_theme)) * mask;
  float glowAlpha = (emeraldField * mix(0.09, 0.16, u_theme) + brassField * mix(0.075, 0.13, u_theme)) * (0.45 + 0.55 * rightWeight);
  float particleAlpha = particle * mix(0.28, 0.45, u_theme) * mask;

  vec3 color = vec3(0.0);
  color += lineCol * lineAlpha;
  color += emeraldCol * (emeraldField * mix(0.09, 0.16, u_theme) * (0.45 + 0.55 * rightWeight));
  color += brassCol * (brassField * mix(0.075, 0.13, u_theme) * (0.45 + 0.55 * rightWeight));
  color += mix(emeraldCol, brassCol, step(0.93, rnd)) * particleAlpha;

  float alpha = clamp(lineAlpha + glowAlpha + particleAlpha, 0.0, 0.85);
  outColor = vec4(color, alpha);
}`;

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createWebGLRenderer(canvas) {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  if (!gl) return null;

  const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }

  const program = gl.createProgram();
  if (!program) return null;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }

  const vao = gl.createVertexArray();
  const vbo = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    gl.STATIC_DRAW,
  );
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const uRes = gl.getUniformLocation(program, "u_resolution");
  const uTime = gl.getUniformLocation(program, "u_time");
  const uPtr = gl.getUniformLocation(program, "u_pointer");
  const uTheme = gl.getUniformLocation(program, "u_theme");

  return {
    kind: "webgl2",
    resize(width, height) {
      gl.viewport(0, 0, width, height);
    },
    render(width, height, time, ptrX, ptrY, themeMix) {
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(uRes, width, height);
      gl.uniform1f(uTime, time);
      gl.uniform2f(uPtr, ptrX, 1.0 - ptrY);
      gl.uniform1f(uTheme, themeMix);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    destroy() {
      gl.deleteBuffer(vbo);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(program);
    },
  };
}

function createCanvas2DRenderer(canvas) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const particles = Array.from({ length: 28 }, (_, i) => {
    const seed = (i * 1.6180339887) % 1;
    const seed2 = ((i + 7) * 0.7548776662) % 1;
    return {
      x: 0.32 + seed * 0.65,
      y: 0.08 + seed2 * 0.84,
      depth: 0.4 + ((i % 5) / 5) * 0.6,
      brass: i % 3 === 0,
      phase: i * 0.7,
    };
  });

  return {
    kind: "canvas2d",
    resize() {},
    render(width, height, time, ptrX, ptrY, themeMix) {
      ctx.clearRect(0, 0, width, height);
      const isDark = themeMix > 0.5;
      const offsetX = (ptrX - 0.5) * 18;
      const offsetY = (ptrY - 0.5) * 12;

      // Volumetric hearth-brass & viridian light field
      const emX = width * 0.68 + offsetX * 1.4;
      const emY = height * 0.42 + offsetY * 1.4;
      const emGrad = ctx.createRadialGradient(
        emX,
        emY,
        0,
        emX,
        emY,
        width * 0.34,
      );
      emGrad.addColorStop(
        0,
        isDark ? "rgba(62, 240, 168, 0.14)" : "rgba(5, 122, 85, 0.08)",
      );
      emGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = emGrad;
      ctx.fillRect(0, 0, width, height);

      const brX = width * 0.84 - offsetX;
      const brY = height * 0.72 - offsetY;
      const brGrad = ctx.createRadialGradient(
        brX,
        brY,
        0,
        brX,
        brY,
        width * 0.3,
      );
      brGrad.addColorStop(
        0,
        isDark ? "rgba(229, 154, 60, 0.11)" : "rgba(154, 74, 12, 0.065)",
      );
      brGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = brGrad;
      ctx.fillRect(0, 0, width, height);

      // Isometric 2:1 drafting grid weighted toward the stage side
      ctx.save();
      ctx.lineWidth = Math.max(1, width / 1400);
      ctx.strokeStyle = isDark
        ? "rgba(237, 241, 238, 0.065)"
        : "rgba(18, 22, 20, 0.055)";

      const step = Math.max(56, Math.round(width / 18));
      const drift = (time * 8) % step;
      ctx.beginPath();
      for (
        let x = -height * 2 + drift - offsetX;
        x < width + height * 2;
        x += step
      ) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x + height * 2, height);
        ctx.moveTo(x + height * 2, 0);
        ctx.lineTo(x, height);
      }
      ctx.stroke();

      // Depth-sorted coordinate micro-particles
      for (const p of particles) {
        const px =
          p.x * width + offsetX * p.depth + Math.sin(time * 0.5 + p.phase) * 6;
        const py =
          p.y * height + offsetY * p.depth + Math.cos(time * 0.4 + p.phase) * 4;
        const alpha = (0.28 + 0.18 * Math.sin(time + p.phase)) * p.depth;
        ctx.fillStyle = p.brass
          ? isDark
            ? `rgba(229, 154, 60, ${alpha.toFixed(3)})`
            : `rgba(154, 74, 12, ${alpha.toFixed(3)})`
          : isDark
            ? `rgba(62, 240, 168, ${alpha.toFixed(3)})`
            : `rgba(5, 122, 85, ${alpha.toFixed(3)})`;
        ctx.fillRect(Math.round(px), Math.round(py), 3, 3);
      }
      ctx.restore();
    },
    destroy() {},
  };
}

export function initStudioStage(
  heroEl = document.querySelector("[data-hero-stage]"),
) {
  if (!(heroEl instanceof HTMLElement)) return null;
  if (heroEl.dataset.stageInitialized === "true") return null;
  heroEl.dataset.stageInitialized = "true";

  const canvas = heroEl.querySelector("[data-studio-hero-canvas]");
  const workbench = heroEl.querySelector(".vulpi-workbench-3d");

  const reducedMotionQuery = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  );
  const finePointerQuery = window.matchMedia(
    "(hover: hover) and (pointer: fine)",
  );

  let renderer = null;
  if (canvas instanceof HTMLCanvasElement) {
    renderer = createWebGLRenderer(canvas) ?? createCanvas2DRenderer(canvas);
  }

  let width = 0;
  let height = 0;
  let rafId = 0;
  let inView = true;
  let startMs = performance.now();

  let targetPtrX = 0.65;
  let targetPtrY = 0.45;
  let currentPtrX = 0.65;
  let currentPtrY = 0.45;

  const readThemeTarget = () =>
    document.documentElement.dataset.theme === "dark" ? 1.0 : 0.0;
  let targetTheme = readThemeTarget();
  let currentTheme = targetTheme;

  const syncCanvasSize = () => {
    if (!(canvas instanceof HTMLCanvasElement) || !renderer) return;
    const rect = heroEl.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const nextW = Math.max(1, Math.round(rect.width * dpr));
    const nextH = Math.max(1, Math.round(rect.height * dpr));
    if (nextW !== width || nextH !== height) {
      width = nextW;
      height = nextH;
      canvas.width = width;
      canvas.height = height;
      renderer.resize(width, height);
    }
  };

  const applyTilt = (px, py) => {
    if (!(workbench instanceof HTMLElement)) return;
    if (
      reducedMotionQuery.matches ||
      !finePointerQuery.matches ||
      window.innerWidth <= 960
    ) {
      workbench.style.setProperty("--tilt-x", "0deg");
      workbench.style.setProperty("--tilt-y", "0deg");
      workbench.style.setProperty("--glare-x", "50%");
      workbench.style.setProperty("--glare-y", "25%");
      return;
    }
    const tiltY = ((px - 0.5) * 5.2).toFixed(2);
    const tiltX = ((0.5 - py) * 3.8).toFixed(2);
    workbench.style.setProperty("--tilt-x", `${tiltX}deg`);
    workbench.style.setProperty("--tilt-y", `${tiltY}deg`);
    workbench.style.setProperty("--glare-x", `${(px * 100).toFixed(1)}%`);
    workbench.style.setProperty("--glare-y", `${(py * 100).toFixed(1)}%`);
  };

  const drawFrame = (nowMs) => {
    syncCanvasSize();
    const elapsed = (nowMs - startMs) * 0.001;
    currentPtrX += (targetPtrX - currentPtrX) * 0.085;
    currentPtrY += (targetPtrY - currentPtrY) * 0.085;
    currentTheme += (targetTheme - currentTheme) * 0.12;

    if (renderer && width > 0 && height > 0) {
      renderer.render(
        width,
        height,
        elapsed,
        currentPtrX,
        currentPtrY,
        currentTheme,
      );
    }
    applyTilt(currentPtrX, currentPtrY);
  };

  const stopLoop = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  const tick = (nowMs) => {
    rafId = 0;
    if (reducedMotionQuery.matches || !inView || document.hidden) return;
    drawFrame(nowMs);
    rafId = requestAnimationFrame(tick);
  };

  const startOrDrawStatic = () => {
    stopLoop();
    if (reducedMotionQuery.matches) {
      currentPtrX = 0.65;
      currentPtrY = 0.45;
      currentTheme = targetTheme;
      drawFrame(startMs);
      return;
    }
    if (inView && !document.hidden) {
      rafId = requestAnimationFrame(tick);
    }
  };

  const onPointerMove = (event) => {
    if (
      reducedMotionQuery.matches ||
      !finePointerQuery.matches ||
      window.innerWidth <= 960
    )
      return;
    const rect = heroEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    targetPtrX = Math.min(
      1,
      Math.max(0, (event.clientX - rect.left) / rect.width),
    );
    targetPtrY = Math.min(
      1,
      Math.max(0, (event.clientY - rect.top) / rect.height),
    );
  };

  const onPointerLeave = () => {
    targetPtrX = 0.65;
    targetPtrY = 0.45;
  };

  heroEl.addEventListener("pointermove", onPointerMove, { passive: true });
  heroEl.addEventListener("pointerleave", onPointerLeave, { passive: true });

  const themeObserver = new MutationObserver(() => {
    targetTheme = readThemeTarget();
    if (reducedMotionQuery.matches) {
      currentTheme = targetTheme;
      drawFrame(performance.now());
    }
  });
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });

  let io = null;
  if (typeof IntersectionObserver !== "undefined") {
    io = new IntersectionObserver(
      (entries) => {
        inView = entries.some((entry) => entry.isIntersecting);
        if (inView) {
          startOrDrawStatic();
        } else {
          stopLoop();
        }
      },
      { threshold: 0.02 },
    );
    io.observe(heroEl);
  }

  const onVisibilityChange = () => {
    if (document.hidden) {
      stopLoop();
    } else {
      startOrDrawStatic();
    }
  };
  document.addEventListener("visibilitychange", onVisibilityChange);

  const onResize = () => {
    syncCanvasSize();
    if (reducedMotionQuery.matches) {
      drawFrame(performance.now());
    }
  };
  window.addEventListener("resize", onResize, { passive: true });

  const onMotionChange = () => {
    startOrDrawStatic();
  };
  reducedMotionQuery.addEventListener("change", onMotionChange);

  startOrDrawStatic();

  return () => {
    stopLoop();
    themeObserver.disconnect();
    io?.disconnect();
    document.removeEventListener("visibilitychange", onVisibilityChange);
    window.removeEventListener("resize", onResize);
    heroEl.removeEventListener("pointermove", onPointerMove);
    heroEl.removeEventListener("pointerleave", onPointerLeave);
    reducedMotionQuery.removeEventListener("change", onMotionChange);
    renderer?.destroy();
  };
}
