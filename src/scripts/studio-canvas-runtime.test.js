import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { initStudioStage } from "./studio-stage.js";
import { mountWorldAtmosphere } from "./world-atmosphere.js";

const savedGlobals = {
  HTMLElement: globalThis.HTMLElement,
  HTMLCanvasElement: globalThis.HTMLCanvasElement,
  Element: globalThis.Element,
  document: globalThis.document,
  window: globalThis.window,
  requestAnimationFrame: globalThis.requestAnimationFrame,
  cancelAnimationFrame: globalThis.cancelAnimationFrame,
  MutationObserver: globalThis.MutationObserver,
  ResizeObserver: globalThis.ResizeObserver,
  IntersectionObserver: globalThis.IntersectionObserver,
};

afterEach(() => {
  Object.assign(globalThis, savedGlobals);
});

function createRuntimeHarness({
  webgl2Mode = "ok",
  canvas2dMode = "ok",
  reducedMotion = false,
  desktop = true,
  finePointer = true,
  rect = { width: 1280, height: 720, left: 0, top: 0 },
} = {}) {
  const stats = {
    rafCalls: 0,
    cafCalls: 0,
    webglDraws: 0,
    webglDeletes: 0,
    c2dGradients: 0,
    c2dFillRects: 0,
    c2dArcs: 0,
    observersDisconnected: 0,
  };

  let nextRafId = 1;
  const rafQueue = new Map();

  class FakeElement {
    constructor(tag = "div") {
      this.tagName = tag.toUpperCase();
      this.dataset = {};
      this.attributes = new Map();
      this.hidden = false;
      this._listeners = new Map();
      this.styleVars = new Map();
      this.style = {
        colorScheme: "light",
        setProperty: (k, v) => this.styleVars.set(k, v),
        getPropertyValue: (k) => this.styleVars.get(k) ?? "",
      };
    }
    getAttribute(k) {
      if (k === "data-theme") return this.dataset.theme ?? null;
      return this.attributes.get(k) ?? null;
    }
    setAttribute(k, v) {
      this.attributes.set(k, String(v));
    }
    addEventListener(type, fn) {
      if (!this._listeners.has(type)) this._listeners.set(type, new Set());
      this._listeners.get(type).add(fn);
    }
    removeEventListener(type, fn) {
      this._listeners.get(type)?.delete(fn);
    }
    getBoundingClientRect() {
      return typeof rect === "function" ? rect() : rect;
    }
    querySelector(sel) {
      return this.querySelectorAll(sel)[0] ?? null;
    }
    querySelectorAll(sel) {
      return this._qsa ? this._qsa(sel) : [];
    }
  }

  class FakeHTMLElement extends FakeElement {}

  class FakeCanvasElement extends FakeHTMLElement {
    constructor() {
      super("canvas");
      this.width = 300;
      this.height = 150;
    }
    getContext(kind) {
      if (kind === "webgl2") {
        if (webgl2Mode === "null") return null;
        return {
          VERTEX_SHADER: 35633,
          FRAGMENT_SHADER: 35632,
          COMPILE_STATUS: 35713,
          LINK_STATUS: 35714,
          ARRAY_BUFFER: 34962,
          STATIC_DRAW: 35044,
          FLOAT: 5126,
          COLOR_BUFFER_BIT: 16384,
          TRIANGLE_STRIP: 5,
          createShader: () => ({}),
          shaderSource: () => {},
          compileShader: () => {},
          getShaderParameter: () => webgl2Mode !== "shader_fail",
          deleteShader: () => {
            stats.webglDeletes += 1;
          },
          createProgram: () => ({}),
          attachShader: () => {},
          linkProgram: () => {},
          getProgramParameter: () => webgl2Mode !== "link_fail",
          deleteProgram: () => {
            stats.webglDeletes += 1;
          },
          createVertexArray: () => ({}),
          deleteVertexArray: () => {
            stats.webglDeletes += 1;
          },
          createBuffer: () => ({}),
          deleteBuffer: () => {
            stats.webglDeletes += 1;
          },
          bindVertexArray: () => {},
          bindBuffer: () => {},
          bufferData: () => {},
          enableVertexAttribArray: () => {},
          vertexAttribPointer: () => {},
          getUniformLocation: () => ({}),
          viewport: () => {},
          useProgram: () => {},
          clearColor: () => {},
          clear: () => {},
          uniform2f: () => {},
          uniform1f: () => {},
          drawArrays: () => {
            stats.webglDraws += 1;
          },
        };
      }
      if (kind === "2d") {
        if (canvas2dMode === "null") return null;
        return {
          lineWidth: 1,
          strokeStyle: "",
          fillStyle: "",
          setTransform: () => {},
          clearRect: () => {},
          createRadialGradient: (x0, y0, r0, x1, y1, r1) => {
            for (const v of [x0, y0, r0, x1, y1, r1]) {
              assert.equal(Number.isFinite(v), true);
            }
            assert.equal(r0 >= 0 && r1 >= 0, true);
            stats.c2dGradients += 1;
            return { addColorStop: () => {} };
          },
          fillRect: (x, y, w, h) => {
            for (const v of [x, y, w, h]) {
              assert.equal(Number.isFinite(v), true);
            }
            stats.c2dFillRects += 1;
          },
          save: () => {},
          restore: () => {},
          beginPath: () => {},
          moveTo: () => {},
          lineTo: () => {},
          stroke: () => {},
          arc: (x, y, r) => {
            assert.equal(
              Number.isFinite(x) &&
                Number.isFinite(y) &&
                Number.isFinite(r) &&
                r >= 0,
              true,
            );
            stats.c2dArcs += 1;
          },
          fill: () => {},
        };
      }
      return null;
    }
  }

  const docEl = new FakeHTMLElement("html");
  docEl.dataset.theme = "light";

  const doc = {
    documentElement: docEl,
    hidden: false,
    addEventListener: () => {},
    removeEventListener: () => {},
    querySelector: () => null,
  };

  const makeMql = (matches) => ({
    matches,
    addEventListener: () => {},
    removeEventListener: () => {},
  });

  const win = {
    devicePixelRatio: 2,
    innerWidth: desktop ? 1440 : 375,
    matchMedia: (q) => {
      if (q.includes("prefers-reduced-motion")) return makeMql(reducedMotion);
      if (q.includes("min-width")) return makeMql(desktop);
      return makeMql(finePointer);
    },
    requestAnimationFrame: (cb) => {
      stats.rafCalls += 1;
      const id = nextRafId++;
      rafQueue.set(id, cb);
      return id;
    },
    cancelAnimationFrame: (id) => {
      stats.cafCalls += 1;
      rafQueue.delete(id);
    },
    addEventListener: () => {},
    removeEventListener: () => {},
  };

  let ioInstance = null;
  class FakeMutationObserver {
    observe() {}
    disconnect() {
      stats.observersDisconnected += 1;
    }
  }
  class FakeIntersectionObserver {
    constructor(cb) {
      this.cb = cb;
      ioInstance = this;
    }
    observe() {}
    disconnect() {
      stats.observersDisconnected += 1;
    }
    trigger(isIntersecting) {
      this.cb([{ isIntersecting }]);
    }
  }
  class FakeResizeObserver {
    observe() {}
    disconnect() {
      stats.observersDisconnected += 1;
    }
  }

  globalThis.HTMLElement = FakeHTMLElement;
  globalThis.HTMLCanvasElement = FakeCanvasElement;
  globalThis.Element = FakeElement;
  globalThis.document = doc;
  globalThis.window = win;
  globalThis.requestAnimationFrame = win.requestAnimationFrame;
  globalThis.cancelAnimationFrame = win.cancelAnimationFrame;
  globalThis.MutationObserver = FakeMutationObserver;
  globalThis.ResizeObserver = FakeResizeObserver;
  globalThis.IntersectionObserver = FakeIntersectionObserver;

  return {
    stats,
    rafQueue,
    FakeHTMLElement,
    FakeCanvasElement,
    getIO: () => ioInstance,
    stepRaf: (now = 100) => {
      const entries = [...rafQueue.entries()];
      rafQueue.clear();
      for (const [, cb] of entries) cb(now);
    },
  };
}

describe("studio-stage runtime boundaries", () => {
  it("guards invalid roots, missing canvases, and unavailable WebGL without throwing", () => {
    const h = createRuntimeHarness({ webgl2Mode: "null" });
    assert.equal(initStudioStage(null), null);
    assert.equal(initStudioStage(undefined), null);

    const emptyHero = new h.FakeHTMLElement("div");
    emptyHero._qsa = () => [];
    const emptyCleanup = initStudioStage(emptyHero);
    assert.equal(typeof emptyCleanup, "function");
    emptyCleanup();

    // When WebGL is unavailable in a headless/mock DOM, Three.js WebGLRenderer
    // throws and initStudioStage must fail closed and return a no-op cleanup cleanly.
    const heroNoGl = new h.FakeHTMLElement("div");
    const canvasNoGl = new h.FakeCanvasElement();
    heroNoGl._qsa = (sel) =>
      sel === "[data-studio-hero-canvas]" ? [canvasNoGl] : [];
    const cleanupNoGl = initStudioStage(heroNoGl);
    assert.equal(typeof cleanupNoGl, "function");
    cleanupNoGl();
    assert.equal(h.rafQueue.size, 0);
  });

  it("exposes initStudioStage and does not leak observers when WebGL initialization fails", () => {
    const hZero = createRuntimeHarness({
      webgl2Mode: "null",
      rect: { width: 0, height: 0, left: 0, top: 0 },
    });
    const heroZero = new hZero.FakeHTMLElement("div");
    const canvasZero = new hZero.FakeCanvasElement();
    heroZero._qsa = (sel) =>
      sel === "[data-studio-hero-canvas]" ? [canvasZero] : [];
    const cleanupZero = initStudioStage(heroZero);
    assert.equal(typeof cleanupZero, "function");
    cleanupZero();
    assert.equal(hZero.stats.rafCalls, 0);
  });
});

describe("world-atmosphere runtime boundaries", () => {
  function buildGallery(h, { zeroRect = false } = {}) {
    const gallery = new h.FakeHTMLElement("section");
    const stage = new h.FakeHTMLElement("div");
    const panels = ["village", "studio", "forge", "creative"].map((id, idx) => {
      const panel = new h.FakeHTMLElement("figure");
      panel.hidden = idx !== 0;
      panel.setAttribute("data-world-panel", id);
      const wrap = new h.FakeHTMLElement("div");
      wrap.getBoundingClientRect = () =>
        zeroRect
          ? { width: 0, height: 0, left: 0, top: 0 }
          : { width: 1000, height: 562, left: 0, top: 0 };
      const canvas = new h.FakeCanvasElement();
      panel._qsa = (sel) => {
        if (sel === "[data-world-canvas]") return [wrap];
        if (sel === ".world-atmosphere-canvas") return [canvas];
        return [];
      };
      return panel;
    });
    gallery._qsa = (sel) => {
      if (sel === ".world-stage") return [stage];
      if (sel === "[data-world-panel]") return panels;
      return [];
    };
    return { gallery, panels };
  }

  it("skips 0x0 wrappers, respects reduced motion, and cleans up observers and RAF", () => {
    const hZero = createRuntimeHarness();
    const { gallery: zeroGallery } = buildGallery(hZero, { zeroRect: true });
    const zeroCleanup = mountWorldAtmosphere(zeroGallery);
    hZero.stepRaf(50);
    assert.equal(hZero.stats.c2dGradients, 0);
    assert.equal(hZero.stats.c2dArcs, 0);
    zeroCleanup();

    const hReduced = createRuntimeHarness({ reducedMotion: true });
    const { gallery: redGallery } = buildGallery(hReduced);
    const redCleanup = mountWorldAtmosphere(redGallery);
    assert.equal(hReduced.stats.rafCalls, 0);
    assert.equal(hReduced.stats.c2dArcs > 0, true);
    redCleanup();
    assert.equal(hReduced.stats.observersDisconnected, 3);
  });
});
