import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RectAreaLightUniformsLib } from "three/addons/lights/RectAreaLightUniformsLib.js";
import { BOUNDING_RADIUS, buildBadge, FRAME_CENTER } from "./badge.js";
import { isAnimatedCandidate, openAnimatedImage } from "./media.js";
import {
  createAnimatedPrintTexture,
  createBrushedMetalTexture,
  createPlaceholderTexture,
  createPrintTexture,
  createStudioEnvironment,
} from "./textures.js";

const TEMPLATE = `
  <style>
    :host {
      display: inline-block;
      position: relative;
      width: 340px;
      height: 340px;
      contain: layout paint;
      -webkit-tap-highlight-color: transparent;
    }
    :host([hidden]) { display: none; }
    canvas {
      display: block;
      width: 100%;
      height: 100%;
      cursor: grab;
      touch-action: none;
      outline: none;
    }
    :host([interactive="false"]) canvas { cursor: default; }
    canvas.dragging { cursor: grabbing; }
  </style>
  <canvas part="canvas"></canvas>
`;

const DEFAULTS = {
  yaw: 15,
  pitch: 4,
  exposure: 1,
  spin: 12,
  dpr: 2,
};

const toRad = (deg) => (deg * Math.PI) / 180;
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const BaseElement = typeof HTMLElement === "undefined" ? class {} : HTMLElement;

export class Badge3D extends BaseElement {
  static get observedAttributes() {
    return [
      "src",
      "size",
      "yaw",
      "pitch",
      "exposure",
      "auto-rotate",
      "spin-speed",
      "interactive",
      "zoom",
      "dpr",
      "crossorigin",
      "label",
    ];
  }

  #canvas;
  #renderer;
  #scene;
  #camera;
  #controls;
  #printTexture;
  #printMaterial;
  #ready = false;
  #init = false;
  #loopRunning = false;
  #raf = 0;
  #dirty = true;
  #interacting = false;
  #interactionTimer = 0;
  #visible = true;
  #fit = 0;
  #loadToken = 0;
  #media = null;
  #mediaTimer = 0;
  #motionQuery = null;
  #resizeObserver;
  #intersectionObserver;
  #onVisibilityChange = () => this.#syncMediaPlayback();
  #onMotionChange = () => this.#syncMediaPlayback();

  constructor() {
    super();
    if (typeof window !== "undefined" && window.matchMedia) {
      this.#motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    }
    const root = this.attachShadow({ mode: "open" });
    root.innerHTML = TEMPLATE;
    this.#canvas = root.querySelector("canvas");
    this.#canvas.addEventListener("pointerdown", this.#onPointerDown);
    this.#canvas.addEventListener("pointerup", this.#onPointerUp);
    this.#canvas.addEventListener("pointercancel", this.#onPointerUp);
    this.#canvas.addEventListener("keydown", this.#onKeyDown);
    this.#canvas.addEventListener("webglcontextlost", this.#onContextLost, false);
  }

  connectedCallback() {
    if (!this.hasAttribute("role")) this.setAttribute("role", "img");
    if (!this.hasAttribute("aria-label")) {
      this.setAttribute("aria-label", this.getAttribute("label") || "3D circular badge");
    }
    if (this.hasAttribute("size")) this.#applySize();

    if (!this.#init) this.#setup();
    document.addEventListener("visibilitychange", this.#onVisibilityChange);
    this.#motionQuery?.addEventListener("change", this.#onMotionChange);
    this.#startLoop();
    this.#observe();
    this.#loadSrc();
  }

  disconnectedCallback() {
    this.#stopLoop();
    document.removeEventListener("visibilitychange", this.#onVisibilityChange);
    this.#motionQuery?.removeEventListener("change", this.#onMotionChange);
    this.#stopMedia();
    this.#loadToken += 1;
    this.#resizeObserver?.disconnect();
    this.#intersectionObserver?.disconnect();
  }

  attributeChangedCallback(name, oldValue, value) {
    if (oldValue === value || !this.#init) return;
    switch (name) {
      case "src":
        this.#loadSrc();
        break;
      case "size":
        this.#applySize();
        this.#resize();
        break;
      case "exposure":
        this.#renderer.toneMappingExposure = this.#number("exposure", DEFAULTS.exposure);
        this.#dirty = true;
        break;
      case "auto-rotate":
        this.#controls.autoRotate = this.#has("auto-rotate");
        this.#dirty = true;
        break;
      case "spin-speed":
        this.#controls.autoRotateSpeed = this.#number("spin-speed", DEFAULTS.spin) / 6;
        break;
      case "interactive":
        this.#controls.enabled = this.#interactive;
        this.#applyInteractive();
        break;
      case "zoom":
        this.#controls.enableZoom = this.#has("zoom", true);
        break;
      case "dpr":
        this.#resize();
        break;
      case "yaw":
      case "pitch":
        this.#placeCamera();
        break;
      case "label":
        this.setAttribute("aria-label", value || "3D circular badge");
        break;
      default:
        break;
    }
  }

  /** 重置到属性指定的初始视角与距离。 */
  resetView() {
    if (!this.#init) return;
    this.#placeCamera();
  }

  /** 设置视角，角度制；方位角绕 Y 轴，俯仰角为正表示从上方看。 */
  setView(yawDeg, pitchDeg) {
    if (!this.#init) return;
    this.#placeCamera(yawDeg, pitchDeg);
  }

  get ready() {
    return this.#ready;
  }

  /** 当前视角：方位角、俯仰角（度）与相机距离。 */
  get view() {
    if (!this.#controls) return null;
    const offset = this.#camera.position.clone().sub(this.#controls.target);
    const spherical = new THREE.Spherical().setFromVector3(offset);
    return {
      yaw: THREE.MathUtils.radToDeg(spherical.theta),
      pitch: 90 - THREE.MathUtils.radToDeg(spherical.phi),
      distance: spherical.radius,
    };
  }

  #number(name, fallback) {
    const raw = this.getAttribute(name);
    const n = raw === null ? NaN : Number(raw);
    return Number.isFinite(n) ? n : fallback;
  }

  #has(name, fallback = false) {
    if (!this.hasAttribute(name)) return fallback;
    const raw = (this.getAttribute(name) || "").toLowerCase();
    return raw !== "false" && raw !== "0";
  }

  get #interactive() {
    return this.#has("interactive", true);
  }

  #applySize() {
    const n = this.#number("size", 0);
    if (n > 0) {
      this.style.width = `${n}px`;
      this.style.height = `${n}px`;
    } else {
      this.style.removeProperty("width");
      this.style.removeProperty("height");
    }
  }

  #applyInteractive() {
    if (this.#interactive) {
      this.#canvas.tabIndex = 0;
    } else {
      this.#canvas.removeAttribute("tabindex");
    }
  }

  #setup() {
    this.#init = true;
    RectAreaLightUniformsLib.init();

    const renderer = new THREE.WebGLRenderer({
      canvas: this.#canvas,
      antialias: true,
      alpha: true,
      premultipliedAlpha: false,
      powerPreference: "high-performance",
    });
    renderer.setClearAlpha(0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = this.#number("exposure", DEFAULTS.exposure);
    this.#renderer = renderer;

    const scene = new THREE.Scene();
    scene.environment = createStudioEnvironment(renderer);
    scene.environmentIntensity = 0.62;
    this.#scene = scene;

    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    this.#camera = camera;

    const controls = new OrbitControls(camera, this.#canvas);
    controls.target.copy(FRAME_CENTER);
    controls.enableDamping = true;
    controls.dampingFactor = 0.075;
    controls.enablePan = false;
    controls.rotateSpeed = 0.9;
    controls.zoomSpeed = 0.8;
    controls.minPolarAngle = 0.18;
    controls.maxPolarAngle = Math.PI - 0.18;
    controls.autoRotate = this.#has("auto-rotate");
    controls.autoRotateSpeed = this.#number("spin-speed", DEFAULTS.spin) / 6;
    controls.enableZoom = this.#has("zoom", true);
    controls.enabled = this.#interactive;
    controls.addEventListener("change", () => {
      this.#dirty = true;
    });
    this.#controls = controls;

    this.#addLights();

    const badge = buildBadge({
      printTexture: createPlaceholderTexture(1024),
      brushedTexture: createBrushedMetalTexture(1024),
    });
    this.#printMaterial = badge.getObjectByName("print").material;
    scene.add(badge);

    this.#resizeObserver = new ResizeObserver(() => this.#resize());
    this.#resizeObserver.observe(this);
    this.#applyInteractive();

    this.#resize();
    this.#placeCamera();
  }

  #addLights() {
    const key = new THREE.DirectionalLight(0xfff1e3, 1.9);
    key.position.set(-3.6, 2.6, 2.2);
    this.#scene.add(key);

    const fill = new THREE.DirectionalLight(0xdce9ff, 0.2);
    fill.position.set(3.6, 0.6, 2.8);
    this.#scene.add(fill);

    const rim = new THREE.DirectionalLight(0xffe6cf, 0.7);
    rim.position.set(1.2, 2.2, -3.6);
    this.#scene.add(rim);

    const softbox = new THREE.RectAreaLight(0xffffff, 2.0, 0.18, 1.8);
    softbox.position.set(-3.1, 2.0, 1.7);
    softbox.lookAt(0, 0.1, 0);
    this.#scene.add(softbox);

    const kicker = new THREE.RectAreaLight(0xfff3e8, 1.4, 0.5, 0.35);
    kicker.position.set(2.5, 1.9, 1.9);
    kicker.lookAt(0, 0.1, 0);
    this.#scene.add(kicker);

    const top = new THREE.RectAreaLight(0xffffff, 0.9, 1.9, 0.16);
    top.position.set(-0.6, 3.1, 1.5);
    top.lookAt(0, 0.1, 0);
    this.#scene.add(top);
  }

  #pixelRatio() {
    const cap = clamp(this.#number("dpr", DEFAULTS.dpr), 0.5, 3);
    return Math.min(window.devicePixelRatio || 1, cap);
  }

  #fitDistance(aspect) {
    const vFov = toRad(this.#camera.fov);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
    const radius = BOUNDING_RADIUS;
    return Math.max(radius / Math.sin(vFov / 2), radius / Math.sin(hFov / 2)) * 1.04;
  }

  #resize() {
    if (!this.#renderer) return;
    const width = Math.max(1, this.clientWidth || 340);
    const height = Math.max(1, this.clientHeight || 340);
    this.#renderer.setPixelRatio(this.#pixelRatio());
    this.#renderer.setSize(width, height, false);
    this.#camera.aspect = width / height;
    this.#camera.updateProjectionMatrix();

    const previous = this.#fit;
    this.#fit = this.#fitDistance(width / height);
    this.#controls.minDistance = this.#fit * 0.55;
    this.#controls.maxDistance = this.#fit * 1.85;

    if (!previous) {
      this.#placeCamera();
    } else {
      const distance = this.#camera.position.distanceTo(this.#controls.target);
      const relative = clamp(distance / previous, 0.55, 1.85);
      this.#setDistance(this.#fit * relative);
    }
    this.#dirty = true;
  }

  #setDistance(distance) {
    const damping = this.#controls.enableDamping;
    this.#controls.enableDamping = false;
    this.#controls.update();
    const dir = this.#camera.position.clone().sub(this.#controls.target);
    if (dir.lengthSq() < 1e-8) dir.set(0, 0, 1);
    dir.normalize();
    this.#camera.position.copy(this.#controls.target).addScaledVector(dir, distance);
    this.#camera.lookAt(this.#controls.target);
    this.#controls.update();
    this.#controls.enableDamping = damping;
    this.#dirty = true;
  }

  #placeCamera(yawDeg, pitchDeg) {
    if (!this.#fit) return;
    const damping = this.#controls.enableDamping;
    this.#controls.enableDamping = false;
    this.#controls.update();
    const yaw = toRad(yawDeg ?? this.#number("yaw", DEFAULTS.yaw));
    const pitch = toRad(pitchDeg ?? this.#number("pitch", DEFAULTS.pitch));
    const dir = new THREE.Vector3(
      Math.cos(pitch) * Math.sin(yaw),
      Math.sin(pitch),
      Math.cos(pitch) * Math.cos(yaw),
    );
    this.#camera.position.copy(this.#controls.target).addScaledVector(dir, this.#fit);
    this.#camera.lookAt(this.#controls.target);
    this.#controls.update();
    this.#controls.enableDamping = damping;
    this.#dirty = true;
  }

  async #loadSrc() {
    const src = this.getAttribute("src");
    const token = ++this.#loadToken;
    this.#stopMedia();

    if (!src) {
      this.#setPrint(createPlaceholderTexture(1024));
      this.#markReady(false);
      return;
    }

    if (isAnimatedCandidate(src)) {
      let media = null;
      try {
        media = await openAnimatedImage(src, this.getAttribute("crossorigin"));
      } catch {
        media = null;
      }
      if (token !== this.#loadToken) {
        media?.close();
        return;
      }
      if (media) {
        await this.#startMedia(media, src, token);
        return;
      }
    }

    const loader = new THREE.TextureLoader();
    const crossOrigin = this.getAttribute("crossorigin");
    if (crossOrigin !== null) loader.setCrossOrigin(crossOrigin || "anonymous");

    try {
      const image = await loader.loadAsync(src);
      if (token !== this.#loadToken || !this.#printMaterial) {
        image.dispose();
        return;
      }
      image.colorSpace = THREE.SRGBColorSpace;
      image.anisotropy = Math.min(16, this.#renderer.capabilities.getMaxAnisotropy());
      this.#setPrint(createPrintTexture(image.image, 2048));
      this.#markReady(false);
    } catch (error) {
      if (token === this.#loadToken) this.#dispatchError(error, src);
    }
  }

  async #startMedia(media, src, token) {
    const print = createAnimatedPrintTexture(1024);
    let frame;
    try {
      frame = await media.frame(0);
    } catch (error) {
      media.close();
      if (token === this.#loadToken) this.#dispatchError(error, src);
      return;
    }
    if (token !== this.#loadToken) {
      frame.close();
      media.close();
      print.texture.dispose();
      return;
    }
    try {
      print.draw(frame);
    } finally {
      frame.close();
    }

    print.texture.anisotropy = Math.min(16, this.#renderer.capabilities.getMaxAnisotropy());
    this.#setPrint(print.texture);
    this.#media = {
      media,
      draw: print.draw,
      frameCount: media.frameCount,
      frameIndex: 0,
      resting: this.#motionQuery?.matches ?? false,
      busy: false,
    };
    this.#markReady(true);
    this.#syncMediaPlayback();
  }

  #mediaActive() {
    return Boolean(
      this.#media &&
        this.isConnected &&
        this.#visible &&
        !document.hidden &&
        !(this.#motionQuery?.matches ?? false),
    );
  }

  #syncMediaPlayback() {
    if (!this.#media) return;
    if (this.#mediaActive()) {
      this.#media.resting = false;
      if (!this.#mediaTimer && !this.#media.busy) this.#queueMediaFrame(0);
      return;
    }
    this.#clearMediaTimer();
    if (this.#motionQuery?.matches) this.#restMedia();
  }

  async #restMedia() {
    const state = this.#media;
    if (!state || state.resting) return;
    state.resting = true;
    try {
      const frame = await state.media.frame(0);
      try {
        if (state !== this.#media || this.#mediaActive()) return;
        state.draw(frame);
        state.frameIndex = 0;
        this.#dirty = true;
      } finally {
        frame.close();
      }
    } catch (error) {
      if (state === this.#media) this.#failMedia(error);
    }
  }

  #queueMediaFrame(delay) {
    this.#clearMediaTimer();
    this.#mediaTimer = setTimeout(() => {
      this.#mediaTimer = 0;
      this.#advanceMedia();
    }, delay);
  }

  async #advanceMedia() {
    const state = this.#media;
    if (!state || state.busy) return;
    if (!this.#mediaActive()) {
      this.#syncMediaPlayback();
      return;
    }

    let duration = 100_000;
    let drawn = false;
    state.busy = true;
    try {
      const index = (state.frameIndex + 1) % state.frameCount;
      const frame = await state.media.frame(index);
      try {
        duration = frame.duration || duration;
        if (state === this.#media && this.#mediaActive()) {
          state.draw(frame);
          state.frameIndex = index;
          this.#dirty = true;
          drawn = true;
        }
      } finally {
        frame.close();
      }
    } catch (error) {
      if (state === this.#media) this.#failMedia(error);
      return;
    } finally {
      state.busy = false;
    }

    if (state !== this.#media) return;
    if (!this.#mediaActive()) {
      this.#syncMediaPlayback();
      return;
    }
    this.#queueMediaFrame(drawn ? clamp(Math.round(duration / 1000), 40, 1000) : 0);
  }

  #failMedia(error) {
    const src = this.getAttribute("src");
    this.#stopMedia();
    this.#dispatchError(error, src);
  }

  #clearMediaTimer() {
    clearTimeout(this.#mediaTimer);
    this.#mediaTimer = 0;
  }

  #stopMedia() {
    this.#clearMediaTimer();
    const state = this.#media;
    this.#media = null;
    state?.media.close();
  }

  #setPrint(texture) {
    this.#printTexture?.dispose();
    this.#printTexture = texture;
    if (!this.#printMaterial) return;
    this.#printMaterial.map = texture;
    this.#printMaterial.needsUpdate = true;
    this.#dirty = true;
  }

  #markReady(animated = false) {
    const token = this.#loadToken;
    this.#dirty = true;
    requestAnimationFrame(() => {
      if (token !== this.#loadToken) return;
      this.#ready = true;
      this.dispatchEvent(
        new CustomEvent("badge-ready", {
          detail: { element: this, animated },
          bubbles: true,
          composed: true,
        }),
      );
    });
  }

  #dispatchError(error, src) {
    this.dispatchEvent(
      new CustomEvent("badge-error", {
        detail: { error, src },
        bubbles: true,
        composed: true,
      }),
    );
  }

  #startLoop() {
    if (this.#loopRunning) return;
    this.#loopRunning = true;
    const tick = () => {
      if (!this.#loopRunning) return;
      this.#raf = requestAnimationFrame(tick);
      if (!this.#visible || document.hidden) return;
      this.#controls.update();
      if (this.#dirty || this.#interacting || this.#controls.autoRotate) {
        this.#renderer.render(this.#scene, this.#camera);
        this.#dirty = false;
      }
    };
    this.#raf = requestAnimationFrame(tick);
  }

  #stopLoop() {
    this.#loopRunning = false;
    cancelAnimationFrame(this.#raf);
  }

  #observe() {
    this.#resizeObserver?.observe(this);
    if (!this.#intersectionObserver) {
      this.#intersectionObserver = new IntersectionObserver(
        (entries) => {
          this.#visible = entries.some((entry) => entry.isIntersecting);
          this.#dirty = true;
          this.#syncMediaPlayback();
        },
        { threshold: 0 },
      );
    }
    this.#intersectionObserver.observe(this);
  }

  #onPointerDown = () => {
    this.#interacting = true;
    this.#canvas.classList.add("dragging");
    clearTimeout(this.#interactionTimer);
  };

  #onPointerUp = () => {
    this.#canvas.classList.remove("dragging");
    clearTimeout(this.#interactionTimer);
    this.#interactionTimer = setTimeout(() => {
      this.#interacting = false;
    }, 900);
  };

  #onKeyDown = (event) => {
    if (!this.#interactive) return;
    const step = toRad(12);
    const offset = this.#camera.position.clone().sub(this.#controls.target);
    const spherical = new THREE.Spherical().setFromVector3(offset);
    let handled = true;

    switch (event.key) {
      case "ArrowLeft":
        spherical.theta -= step;
        break;
      case "ArrowRight":
        spherical.theta += step;
        break;
      case "ArrowUp":
        spherical.phi = clamp(spherical.phi - step, 0.18, Math.PI - 0.18);
        break;
      case "ArrowDown":
        spherical.phi = clamp(spherical.phi + step, 0.18, Math.PI - 0.18);
        break;
      case "Home":
        this.resetView();
        return;
      default:
        handled = false;
    }

    if (handled) {
      event.preventDefault();
      this.#camera.position
        .copy(this.#controls.target)
        .add(new THREE.Vector3().setFromSpherical(spherical));
      this.#camera.lookAt(this.#controls.target);
      this.#controls.update();
      this.#dirty = true;
    }
  };

  #onContextLost = (event) => {
    event.preventDefault();
    this.dispatchEvent(
      new CustomEvent("badge-error", {
        detail: { error: new Error("WebGL context lost") },
        bubbles: true,
        composed: true,
      }),
    );
  };
}

if (typeof customElements !== "undefined" && !customElements.get("badge-3d")) {
  customElements.define("badge-3d", Badge3D);
}
