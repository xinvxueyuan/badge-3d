import * as THREE from "three";

export const RIM_INNER = 0.925;
export const RIM_OUTER = 1.0;
export const RIM_HALF_DEPTH = 0.075;
export const PRINT_Z = 0.058;
export const BOUNDING_RADIUS = 1.3;
export const FRAME_CENTER = new THREE.Vector3(0, 0.2, 0);

function rimProfile() {
  const rc = 0.024;
  const pts = [];
  const push = (x, y) => pts.push(new THREE.Vector2(x, y));
  const arc = (cx, cy, r, a0, a1, steps = 10) => {
    for (let i = 0; i <= steps; i++) {
      const a = a0 + ((a1 - a0) * i) / steps;
      push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
  };

  push(RIM_INNER, -RIM_HALF_DEPTH + rc);
  push(RIM_INNER, RIM_HALF_DEPTH - rc);
  arc(RIM_INNER + rc, RIM_HALF_DEPTH - rc, rc, Math.PI, Math.PI / 2);
  push(RIM_OUTER - rc, RIM_HALF_DEPTH);
  arc(RIM_OUTER - rc, RIM_HALF_DEPTH - rc, rc, Math.PI / 2, 0);
  push(RIM_OUTER, -RIM_HALF_DEPTH + rc);
  arc(RIM_OUTER - rc, -RIM_HALF_DEPTH + rc, rc, 0, -Math.PI / 2);
  push(RIM_INNER + rc, -RIM_HALF_DEPTH);
  arc(RIM_INNER + rc, -RIM_HALF_DEPTH + rc, rc, -Math.PI / 2, -Math.PI);
  return pts;
}

export function buildBadge({ printTexture, brushedTexture }) {
  const root = new THREE.Group();
  root.name = "badge";

  const steel = new THREE.MeshPhysicalMaterial({
    color: 0xd2d6dc,
    metalness: 1,
    roughness: 0.17,
    roughnessMap: brushedTexture,
    envMapIntensity: 1.35,
    clearcoat: 0.2,
    clearcoatRoughness: 0.35,
  });

  const brightSteel = new THREE.MeshPhysicalMaterial({
    color: 0xeef1f4,
    metalness: 1,
    roughness: 0.08,
    envMapIntensity: 1.4,
  });

  const darkSteel = new THREE.MeshStandardMaterial({
    color: 0x8d939b,
    metalness: 1,
    roughness: 0.42,
    envMapIntensity: 0.8,
  });

  const rimGeo = new THREE.LatheGeometry(rimProfile(), 220);
  rimGeo.rotateX(Math.PI / 2);
  rimGeo.computeVertexNormals();
  const rim = new THREE.Mesh(rimGeo, steel);
  root.add(rim);

  const lip = new THREE.Mesh(
    new THREE.TorusGeometry(RIM_INNER + 0.004, 0.0075, 24, 240),
    brightSteel,
  );
  lip.position.z = PRINT_Z;
  root.add(lip);

  const groove = new THREE.Mesh(new THREE.TorusGeometry(0.963, 0.0045, 16, 240), darkSteel);
  groove.position.z = RIM_HALF_DEPTH + 0.0005;
  root.add(groove);

  const print = new THREE.Mesh(
    new THREE.CircleGeometry(RIM_INNER + 0.002, 200),
    new THREE.MeshBasicMaterial({ map: printTexture }),
  );
  print.name = "print";
  print.position.z = PRINT_Z;
  root.add(print);

  const domeRadius = 2.4;
  const capRadius = 0.921;
  const theta = Math.asin(capRadius / domeRadius);
  const domeGeo = new THREE.SphereGeometry(domeRadius, 160, 80, 0, Math.PI * 2, 0, theta);
  domeGeo.rotateX(Math.PI / 2);
  const dome = new THREE.Mesh(
    domeGeo,
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 0,
      roughness: 0.04,
      transparent: true,
      opacity: 0.02,
      depthWrite: false,
      ior: 1.47,
      clearcoat: 0.3,
      clearcoatRoughness: 0.05,
      envMapIntensity: 0.7,
      side: THREE.FrontSide,
      blending: THREE.AdditiveBlending,
    }),
  );
  dome.name = "dome";
  dome.position.z = PRINT_Z - domeRadius * Math.cos(theta);
  dome.renderOrder = 2;
  root.add(dome);

  const back = new THREE.Group();
  back.name = "back";

  const plate = new THREE.Mesh(
    new THREE.CircleGeometry(RIM_INNER + 0.005, 160),
    new THREE.MeshStandardMaterial({
      color: 0xd0d5dc,
      metalness: 1,
      roughness: 0.34,
      envMapIntensity: 1.15,
    }),
  );
  plate.position.z = -RIM_HALF_DEPTH + 0.012;
  plate.rotation.y = Math.PI;
  back.add(plate);

  const stamp = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.006, 12, 160), darkSteel);
  stamp.position.z = -RIM_HALF_DEPTH + 0.0105;
  back.add(stamp);

  const postGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.06, 20);
  for (const x of [-0.38, 0.38]) {
    const post = new THREE.Mesh(postGeo, brightSteel);
    post.rotation.x = Math.PI / 2;
    post.position.set(x, 0.14, -RIM_HALF_DEPTH - 0.018);
    back.add(post);
  }

  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.8, 20), brightSteel);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 0.14, -RIM_HALF_DEPTH - 0.045);
  back.add(bar);

  const catchBlock = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.06, 0.035), steel);
  catchBlock.position.set(0.44, 0.14, -RIM_HALF_DEPTH - 0.045);
  back.add(catchBlock);

  root.add(back);

  const hardware = new THREE.Group();
  hardware.name = "hardware";

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.058, 0.11, 40), steel);
  collar.position.set(0, 1.0, 0.0);
  hardware.add(collar);

  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.12, 24), brightSteel);
  pin.rotation.x = Math.PI / 2;
  pin.position.set(0, 1.052, 0);
  hardware.add(pin);

  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.104, 0.0255, 28, 128), steel);
  loop.position.set(0, 1.128, 0);
  hardware.add(loop);

  root.add(hardware);
  return root;
}
