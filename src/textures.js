import * as THREE from "three";

const PRINT_PAPER = "#f6ebe6";

function paintPaper(ctx, size) {
  ctx.fillStyle = PRINT_PAPER;
  ctx.fillRect(0, 0, size, size);
}

function paintLightAndEdge(ctx, size) {
  const light = ctx.createLinearGradient(0, 0, size, size);
  light.addColorStop(0, "rgba(255,255,255,0.05)");
  light.addColorStop(0.45, "rgba(255,255,255,0.02)");
  light.addColorStop(0.75, "rgba(0,0,0,0.02)");
  light.addColorStop(1, "rgba(0,0,0,0.08)");
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, size, size);

  const edge = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.3,
    size / 2,
    size / 2,
    size * 0.505,
  );
  edge.addColorStop(0, "rgba(40, 16, 20, 0)");
  edge.addColorStop(0.62, "rgba(40, 16, 20, 0.015)");
  edge.addColorStop(0.86, "rgba(40, 16, 20, 0.03)");
  edge.addColorStop(1, "rgba(35, 12, 16, 0.12)");
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, size, size);
}

function paintStaticGrain(ctx, size) {
  ctx.globalAlpha = 0.03;
  ctx.globalCompositeOperation = "overlay";
  const noise = document.createElement("canvas");
  noise.width = noise.height = 512;
  const nctx = noise.getContext("2d");
  const data = nctx.createImageData(512, 512);
  for (let i = 0; i < data.data.length; i += 4) {
    const v = 118 + Math.random() * 20;
    data.data[i] = data.data[i + 1] = data.data[i + 2] = v;
    data.data[i + 3] = 255;
  }
  nctx.putImageData(data, 0, 0);
  for (let y = 0; y < size; y += 512) {
    for (let x = 0; x < size; x += 512) ctx.drawImage(noise, x, y);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}

function paintAlphaGrain(ctx, size) {
  const noise = document.createElement("canvas");
  noise.width = noise.height = 512;
  const nctx = noise.getContext("2d");
  const data = nctx.createImageData(512, 512);
  for (let i = 0; i < data.data.length; i += 4) {
    const v = Math.random() * 255;
    data.data[i] = data.data[i + 1] = data.data[i + 2] = v;
    data.data[i + 3] = 10;
  }
  nctx.putImageData(data, 0, 0);
  for (let y = 0; y < size; y += 512) {
    for (let x = 0; x < size; x += 512) ctx.drawImage(noise, x, y);
  }
}

/** 印刷面纹理：头像 + 印刷留白环 + 边缘暗角 + 纸纹 + 烘焙光照。 */
export function createPrintTexture(image, size = 2048) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");

  paintPaper(ctx, size);

  if (image) {
    const stage = document.createElement("canvas");
    stage.width = stage.height = 1024;
    const sctx = stage.getContext("2d");
    sctx.imageSmoothingEnabled = true;
    sctx.imageSmoothingQuality = "high";
    sctx.drawImage(image, 0, 0, 1024, 1024);

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.filter = "blur(1.6px) saturate(1.1) brightness(0.96)";
    ctx.drawImage(stage, 0, 0, size, size);
    ctx.filter = "none";
  }

  paintLightAndEdge(ctx, size);
  paintStaticGrain(ctx, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  return tex;
}

/** 动图打印面：纸面与 finish 层预烘焙，每帧只重绘图案并上传纹理。 */
export function createAnimatedPrintTexture(size = 1024) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");

  const finish = document.createElement("canvas");
  finish.width = finish.height = size;
  const fctx = finish.getContext("2d");
  paintLightAndEdge(fctx, size);
  paintAlphaGrain(fctx, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 16;

  const draw = (image) => {
    paintPaper(ctx, size);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.filter = "saturate(1.1) brightness(0.96)";
    ctx.drawImage(image, 0, 0, size, size);
    ctx.filter = "none";
    ctx.drawImage(finish, 0, 0);
    texture.needsUpdate = true;
  };

  return { texture, draw };
}

/** 没有 src 时的占位印刷面。 */
export function createPlaceholderTexture(size = 1024) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  const g = ctx.createRadialGradient(
    size * 0.35,
    size * 0.3,
    size * 0.05,
    size * 0.5,
    size * 0.5,
    size * 0.7,
  );
  g.addColorStop(0, "#fff6f0");
  g.addColorStop(0.55, "#f3ddd7");
  g.addColorStop(1, "#dcbdb8");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = "rgba(255,255,255,0.45)";
  ctx.lineWidth = size * 0.006;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.37, 0, Math.PI * 2);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** 很淡的拉丝纹，作为包边粗糙度贴图。 */
export function createBrushedMetalTexture(size = 1024) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#c9c9c9";
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 2600; i++) {
    const y = Math.random() * size;
    const len = size * (0.15 + Math.random() * 0.85);
    const x = Math.random() * size - len / 2;
    const a = 0.02 + Math.random() * 0.05;
    ctx.strokeStyle = Math.random() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(70,70,70,${a})`;
    ctx.lineWidth = 0.6 + Math.random() * 2.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = 8;
  return tex;
}

/** 程序化棚拍环境：柔光箱 + 地平线亮带，给金属和滴胶提供反射。 */
export function createStudioEnvironment(renderer) {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  const base = ctx.createLinearGradient(0, 0, 0, h);
  base.addColorStop(0, "#7a7c83");
  base.addColorStop(0.34, "#a2a5ab");
  base.addColorStop(0.47, "#f4efe6");
  base.addColorStop(0.55, "#8e847c");
  base.addColorStop(0.72, "#5f5853");
  base.addColorStop(1, "#3d3835");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  const blob = (x, y, rx, ry, color, alpha) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry));
    g.addColorStop(0, color);
    g.addColorStop(0.55, color.replace(/[\d.]+\)$/, `${alpha * 0.55})`));
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.translate(-x, -y);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  blob(w * 0.22, h * 0.24, 210, 100, "rgba(255,255,255,1)", 1);
  blob(w * 0.72, h * 0.17, 150, 80, "rgba(226,238,255,1)", 0.9);
  blob(w * 0.93, h * 0.46, 70, 120, "rgba(255,214,176,1)", 0.7);
  blob(w * 0.04, h * 0.55, 60, 110, "rgba(255,236,220,1)", 0.45);

  const tex = new THREE.CanvasTexture(canvas);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const env = pmrem.fromEquirectangular(tex).texture;
  pmrem.dispose();
  tex.dispose();
  return env;
}
