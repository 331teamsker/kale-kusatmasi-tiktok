// ============================================================
//  KALE KUŞATMASI 3D - Üç Boyutlu Dünya, Kale, Işık & Efektler
//  Three.js WebGL2 diorama sahnesi, GLSL shaderlar ve parçacık havuzu
// ============================================================

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createTextureAtlas } from './textures3d.js?v=12';
import { createModelLibrary } from './models3d.js?v=12';

const HORIZON = 520;
const WALL_Y = 1170;
const CASTLE_CENTER_Z = -2.0;

export function createScene3D(canvas3d, THREE) {
  let ok = false;
  let renderer = null;
  let initError = null;
  let isSoftware = false;

  try {
    renderer = new THREE.WebGLRenderer({
      canvas: canvas3d,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rName = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
    isSoftware = /SwiftShader|llvmpipe|Software/i.test(rName);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.28;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = isSoftware ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    ok = true;
  } catch (e) {
    initError = String(e && e.message || e);
    console.warn('WebGL başlatılamadı:', initError);
  }

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0f1f);
  scene.fog = new THREE.FogExp2(0x1b1d33, 0.0112);

  // Sabit 9:16 dikey diorama kamerası
  const camera = new THREE.PerspectiveCamera(40, 1080 / 1920, 0.5, 160);
  const CAM_BASE = new THREE.Vector3(0, 23.0, 22.5);
  const CAM_TARGET = new THREE.Vector3(0, 0.5, -8.5);
  camera.position.copy(CAM_BASE);
  camera.lookAt(CAM_TARGET);
  camera.updateMatrixWorld(true);

  if (!ok) {
    return {
      ok: false,
      initError,
      resize() {},
      worldTo3D: (wx, wy, alt = 0) => ({ x: (wx - 540) * 0.0175, y: alt * 0.022, z: -4.0 + (wy - WALL_Y) * 0.0285 }),
      project: () => ({ x: 540, y: 960, visible: false }),
      pickTarget: () => ({ unit: null, x: 540, y: 900 }),
      spawnDebris: () => {},
      spawnExplosion: () => {},
      spawnHealMotes: () => {},
      addRing: () => {},
      addBolt: () => {},
      addClickMarker: () => {},
      syncAndRender: () => {},
      getInfo: () => ({ ok: false, initError }),
    };
  }

  const tex = createTextureAtlas(THREE);
  const models = createModelLibrary(THREE, tex);

  // Prosedürel ortam yansıma haritası (gerçek GPU'larda zırh, altın ve hendek yansımaları için)
  if (!isSoftware) {
    try {
      const envCanvas = document.createElement('canvas');
      envCanvas.width = 128; envCanvas.height = 64;
      const ec = envCanvas.getContext('2d');
      const eg = ec.createLinearGradient(0, 0, 0, 64);
      eg.addColorStop(0, '#101936');
      eg.addColorStop(0.45, '#4c3e68');
      eg.addColorStop(0.55, '#b66956');
      eg.addColorStop(1, '#26221c');
      ec.fillStyle = eg;
      ec.fillRect(0, 0, 128, 64);
      const envTex = new THREE.CanvasTexture(envCanvas);
      envTex.mapping = THREE.EquirectangularReflectionMapping;
      envTex.colorSpace = THREE.SRGBColorSpace;
      const pmrem = new THREE.PMREMGenerator(renderer);
      const rt = pmrem.fromEquirectangular(envTex);
      scene.environment = rt.texture;
      envTex.dispose();
      pmrem.dispose();
    } catch (e) {
      console.warn('Ortam haritası atlandı:', e.message);
    }
  }

  // ---------------- Işıklandırma ----------------
  const hemi = new THREE.HemisphereLight(0x9ac0f5, 0x453a2a, isSoftware ? 1.15 : 0.96);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xeef4ff, isSoftware ? 2.3 : 2.15);
  keyLight.position.set(-14, 28, 12);
  keyLight.castShadow = true;
  const smSize = isSoftware ? 512 : 2048;
  keyLight.shadow.mapSize.set(smSize, smSize);
  keyLight.shadow.camera.near = 6;
  keyLight.shadow.camera.far = 75;
  keyLight.shadow.camera.left = -14;
  keyLight.shadow.camera.right = 14;
  keyLight.shadow.camera.top = 26;
  keyLight.shadow.camera.bottom = -14;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.03;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xffb47d, 0.82);
  rimLight.position.set(16, 11, -24);
  scene.add(rimLight);

  const torchLightL = new THREE.PointLight(0xff9b3d, 6.5, 16, 1.6);
  torchLightL.position.set(-3.2, 3.8, -1.0);
  scene.add(torchLightL);

  const torchLightR = new THREE.PointLight(0xff9b3d, 6.5, 16, 1.6);
  torchLightR.position.set(3.2, 3.8, -1.0);
  scene.add(torchLightR);

  const portalLight = new THREE.PointLight(0xa848ff, 8.0, 18, 1.5);
  portalLight.position.set(0, 3.4, -22.2);
  scene.add(portalLight);

  const fxLight = new THREE.PointLight(0xffe082, 0, 22, 1.5);
  fxLight.position.set(0, 4, -8);
  scene.add(fxLight);
  let fxLightTimer = 0;

  // ---------------- Gökyüzü Kubbesi, Yıldızlar, Ay, Bulutlar & Dağlar ----------------
  const skyUniforms = {
    uTime: { value: 0 },
    uFlash: { value: 0 },
    uFlashCol: { value: new THREE.Color(0xffffff) },
    uFrenzy: { value: 0 },
    uCrisis: { value: 0 },
  };
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uFlash;
      uniform vec3 uFlashCol;
      uniform float uFrenzy;
      uniform float uCrisis;
      varying vec3 vPos;
      void main() {
        float h = clamp((vPos.y + 8.0) / 72.0, 0.0, 1.0);
        vec3 zenith = vec3(0.045, 0.068, 0.15);
        vec3 mid = vec3(0.14, 0.14, 0.29);
        vec3 dusk = vec3(0.36, 0.22, 0.35);
        vec3 horizon = vec3(0.64, 0.32, 0.34);
        horizon = mix(horizon, vec3(0.85, 0.45, 0.18), uFrenzy * 0.55);
        horizon = mix(horizon, vec3(0.76, 0.12, 0.16), uCrisis * 0.72);
        dusk = mix(dusk, vec3(0.45, 0.12, 0.18), uCrisis * 0.55);
        vec3 col = mix(horizon, dusk, smoothstep(0.0, 0.22, h));
        col = mix(col, mid, smoothstep(0.18, 0.52, h));
        col = mix(col, zenith, smoothstep(0.45, 0.95, h));
        float wave = sin(vPos.x * 0.09 + uTime * 0.12) * cos(vPos.z * 0.08) * 0.03;
        col += vec3(0.18, 0.09, 0.25) * max(0.0, wave);
        col = mix(col, uFlashCol, clamp(uFlash, 0.0, 0.75));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(95, 24, 16), skyMat));

  // Yıldızlar
  (function buildStars() {
    const cnt = 260;
    const pos = new Float32Array(cnt * 3);
    let s = 31337;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < cnt; i++) {
      pos[i * 3] = (rnd() - 0.5) * 76;
      pos[i * 3 + 1] = 10 + rnd() * 34;
      pos[i * 3 + 2] = -36 - rnd() * 28;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.PointsMaterial({ color: 0xeaf2ff, size: 0.34, transparent: true, opacity: 0.88, fog: false });
    scene.add(new THREE.Points(g, m));
  })();

  // Savaş Alanı Altın Ateşböceği / Kıvılcım Zerreleri (1 çizim çağrısı)
  let fireflies = null;
  (function buildFireflies() {
    const cnt = 64;
    const pos = new Float32Array(cnt * 3);
    for (let i = 0; i < cnt; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 16;
      pos[i * 3 + 1] = 0.4 + Math.random() * 4.5;
      pos[i * 3 + 2] = -21 + Math.random() * 20;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    fireflies = new THREE.Points(g, new THREE.PointsMaterial({
      map: tex.softGlow, color: 0xffd578, size: 0.28, transparent: true, opacity: 0.65,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    scene.add(fireflies);
  })();

  // Dolunay (üst sağ gökyüzü köşesinde görünür konumda)
  const moonGrp = new THREE.Group();
  moonGrp.position.set(5.8, 5.9, -33);
  scene.add(moonGrp);
  moonGrp.add(new THREE.Mesh(
    new THREE.CircleGeometry(1.75, 24),
    new THREE.MeshBasicMaterial({ color: 0xfff3d4, fog: false })
  ));
  const moonHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.softGlow, color: 0xffe4aa, transparent: true, opacity: 0.48, blending: THREE.AdditiveBlending, fog: false }));
  moonHalo.scale.set(11, 11, 1);
  moonGrp.add(moonHalo);

  // Süzülen Alacakaranlık Bulutları (1 InstancedMesh çizim çağrısı)
  const cloudData = [];
  const cloudInst = (function buildClouds() {
    const cnt = 12;
    const mat = new THREE.MeshStandardMaterial({ color: 0x624d78, roughness: 0.95, transparent: true, opacity: 0.42, flatShading: true, fog: false });
    const inst = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 1), mat, cnt);
    for (let i = 0; i < cnt; i++) {
      cloudData.push({
        x: -14 + (i / cnt) * 28,
        y: 5.5 + (i % 3) * 1.1,
        z: -31 - (i % 4) * 1.4,
        sx: 1.8 + (i % 3) * 0.75,
        sy: 0.45 + (i % 2) * 0.2,
        sz: 1.1,
        v: 0.25 + (i % 4) * 0.08,
      });
    }
    scene.add(inst);
    return inst;
  })();

  // Uzak dağ siluetleri (InstancedMesh: sadece 2 çizim çağrısı)
  (function buildMountains() {
    const matBack = new THREE.MeshStandardMaterial({ color: 0x262246, roughness: 0.96, flatShading: true });
    const matFront = new THREE.MeshStandardMaterial({ color: 0x343154, map: tex.cliffRock.map, roughness: 0.92, flatShading: true });
    const coneGeo = new THREE.ConeGeometry(1, 1, 6);
    const dummy = new THREE.Object3D();
    for (let ring = 0; ring < 2; ring++) {
      const z = ring === 0 ? -36 : -30;
      const inst = new THREE.InstancedMesh(coneGeo, ring === 0 ? matBack : matFront, 15);
      let idx = 0;
      for (let i = -7; i <= 7; i++) {
        const h = (ring === 0 ? 7.5 : 5.0) + Math.abs(Math.sin(i * 1.9 + ring)) * (ring === 0 ? 6.0 : 3.5);
        const r = 4.2 + Math.abs(Math.cos(i * 1.3)) * 2.8;
        dummy.position.set(i * 3.8 + (ring * 1.4), h * 0.42 - 0.5, z - Math.abs(i) * 0.45);
        dummy.rotation.set(0, i * 0.7, 0);
        dummy.scale.set(r, h, r);
        dummy.updateMatrix();
        inst.setMatrixAt(idx++, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      scene.add(inst);
    }
  })();

  // ---------------- Arazi, Taş Yol, Hendek & Köprü ----------------
  (function buildTerrain() {
    const geo = new THREE.PlaneGeometry(42, 46, 56, 62);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i) - 10; // sahne merkezi Z=-10 çevresi (-33..+13)
      pos.setZ(i, z);

      let y = 0;
      // Yan kanyon yükseltileri
      const ax = Math.abs(x);
      if (ax > 8.6) {
        const t = Math.min(1, (ax - 8.6) / 6.0);
        y += t * t * 3.4 + Math.sin(x * 0.9 + z * 0.7) * 0.25;
      }
      // Kale hendeği (köprü kenarlarında, x=[-3.8,+3.8] dışında ve portal yönünde)
      if (z > -8.0 && z < -5.3 && ax > 3.7 && ax < 8.8) {
        const d = Math.sin(Math.min(1, Math.max(0, (z + 8.0) / 2.7)) * Math.PI);
        y -= d * 0.85;
      }
      // Doğal engebe (merkez koridor düz kalır)
      if (ax > 4.5 && z < -8.0) {
        y += Math.sin(x * 0.6) * Math.cos(z * 0.45) * 0.16;
      }
      pos.setY(i, y);
    }
    geo.computeVertexNormals();
    const groundMat = new THREE.MeshStandardMaterial({
      map: tex.highlandGrass.map,
      bumpMap: tex.highlandGrass.bumpMap,
      bumpScale: 0.06,
      roughness: 0.92,
      metalness: 0.02,
    });
    const terrain = new THREE.Mesh(geo, groundMat);
    terrain.receiveShadow = true;
    scene.add(terrain);

    // Hendek suyu (köprü altı & parıldayan safir-turkuaz kanal)
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x286791,
      bumpMap: tex.waterNormal.bumpMap,
      bumpScale: 0.09,
      roughness: 0.14,
      metalness: 0.66,
      transparent: true,
      opacity: 0.92,
    });
    const water = new THREE.Mesh(new THREE.PlaneGeometry(19.5, 3.2), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, -0.24, -6.65);
    water.receiveShadow = true;
    scene.add(water);

    // Taş kuşatma yolu (Portaldan kaleye)
    const roadTexMap = tex.cobblestone.map.clone();
    roadTexMap.needsUpdate = true;
    roadTexMap.repeat.set(2, 9);
    const roadTexBump = tex.cobblestone.bumpMap.clone();
    roadTexBump.needsUpdate = true;
    roadTexBump.repeat.set(2, 9);

    const roadMat = new THREE.MeshStandardMaterial({
      map: roadTexMap,
      bumpMap: roadTexBump,
      bumpScale: 0.08,
      roughness: 0.85,
      metalness: 0.05,
    });
    const road = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.08, 19.5), roadMat);
    road.position.set(0, 0.01, -13.6);
    road.receiveShadow = true;
    scene.add(road);

    // Kale önü taş meydan ve geniş köprü tabanı (birimler asla çukura düşmez)
    const stoneFloorMat = new THREE.MeshStandardMaterial({
      map: tex.cobblestone.map,
      bumpMap: tex.cobblestone.bumpMap,
      bumpScale: 0.07,
      roughness: 0.84,
    });
    const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.35, 3.1), stoneFloorMat);
    bridgeDeck.position.set(0, -0.1, -6.6);
    bridgeDeck.receiveShadow = true;
    bridgeDeck.castShadow = true;
    scene.add(bridgeDeck);

    const courtyard = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.14, 5.4), stoneFloorMat);
    courtyard.position.set(0, 0.02, -2.5);
    courtyard.receiveShadow = true;
    scene.add(courtyard);

    // Köprü yan korkuluk taşları & 4 küçük meşale direği
    const curbMat = new THREE.MeshStandardMaterial({ map: tex.stoneWall.map, roughness: 0.82 });
    for (const sx of [-3.65, 3.65]) {
      const parapet = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.45, 2.9), curbMat);
      parapet.position.set(sx, 0.25, -6.6);
      parapet.castShadow = true;
      parapet.receiveShadow = true;
      scene.add(parapet);
      for (const sz of [-7.9, -5.3]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.72, 0.46), curbMat);
        post.position.set(sx, 0.36, sz);
        post.castShadow = true;
        scene.add(post);
      }
    }

    // Yan kayalık sırtlar, çam & sonbahar meşeleri, yol kenarı mangalları & kazıklar (InstancedMesh!)
    const rockMat = new THREE.MeshStandardMaterial({ map: tex.cliffRock.map, bumpMap: tex.cliffRock.bumpMap, bumpScale: 0.1, roughness: 0.9, flatShading: true });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b311d, roughness: 0.9 });
    const pineMat1 = new THREE.MeshStandardMaterial({ color: 0x2b5733, roughness: 0.82, flatShading: true });
    const pineMat2 = new THREE.MeshStandardMaterial({ color: 0x397040, roughness: 0.8, flatShading: true });
    const oakAutumnMat = new THREE.MeshStandardMaterial({ color: 0x995328, roughness: 0.82, flatShading: true });
    const stakeMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, map: tex.oakPlain.map, roughness: 0.85 });
    const brazierIronMat = new THREE.MeshStandardMaterial({ color: 0x262932, metalness: 0.72, roughness: 0.45 });

    let s = 4242;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);

    const treeCnt = 36;
    const trunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.2, 0.9, 6), trunkMat, treeCnt);
    const pine1Inst = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 7), pineMat1, treeCnt * 2);
    const pine2Inst = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 7), pineMat2, treeCnt);
    const autumnInst = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.92, 0), oakAutumnMat, 10);
    trunkInst.castShadow = true;
    pine1Inst.castShadow = true; pine1Inst.receiveShadow = true;
    pine2Inst.castShadow = true; pine2Inst.receiveShadow = true;
    autumnInst.castShadow = true; autumnInst.receiveShadow = true;

    const dummy = new THREE.Object3D();
    let p1Idx = 0, p2Idx = 0, autIdx = 0;
    for (let i = 0; i < treeCnt; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (7.1 + rnd() * 5.8);
      const z = -22.5 + rnd() * 23.0;
      const sc = 0.85 + rnd() * 0.65;
      const baseY = Math.max(0, (Math.abs(x) - 8.6) * 0.25);

      dummy.position.set(x, baseY + 0.45 * sc, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      if (i % 4 === 3 && autIdx < 10) {
        dummy.position.set(x, baseY + 1.45 * sc, z);
        dummy.rotation.set(rnd(), rnd(), rnd());
        dummy.scale.set(1.1 * sc, 1.0 * sc, 1.1 * sc);
        dummy.updateMatrix();
        autumnInst.setMatrixAt(autIdx++, dummy.matrix);
      } else {
        for (let k = 0; k < 3; k++) {
          const r = (0.95 - k * 0.2) * sc;
          const h = (1.35 - k * 0.15) * sc;
          dummy.position.set(x, baseY + (1.15 + k * 0.72) * sc, z);
          dummy.rotation.set(0, k * 0.6, 0);
          dummy.scale.set(r, h, r);
          dummy.updateMatrix();
          if (k % 2) pine2Inst.setMatrixAt(p2Idx++, dummy.matrix);
          else pine1Inst.setMatrixAt(p1Idx++, dummy.matrix);
        }
      }
    }
    pine1Inst.count = p1Idx;
    pine2Inst.count = p2Idx;
    autumnInst.count = autIdx;
    trunkInst.instanceMatrix.needsUpdate = true;
    pine1Inst.instanceMatrix.needsUpdate = true;
    pine2Inst.instanceMatrix.needsUpdate = true;
    autumnInst.instanceMatrix.needsUpdate = true;
    scene.add(trunkInst, pine1Inst, pine2Inst, autumnInst);

    const rockInst = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), rockMat, 18);
    rockInst.castShadow = true; rockInst.receiveShadow = true;
    for (let i = 0; i < 18; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (5.6 + rnd() * 4.5);
      const z = -21.5 + rnd() * 14.0;
      const sc = 0.35 + rnd() * 0.55;
      dummy.position.set(x, sc * 0.35, z);
      dummy.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      rockInst.setMatrixAt(i, dummy.matrix);
    }
    rockInst.instanceMatrix.needsUpdate = true;
    scene.add(rockInst);

    // Ahşap savunma kazıkları (yol kenarları)
    const stakeInst = new THREE.InstancedMesh(new THREE.ConeGeometry(0.11, 1.05, 5), stakeMat, 16);
    stakeInst.castShadow = true;
    let stIdx = 0;
    for (const sx of [-3.35, 3.35]) {
      for (let k = 0; k < 4; k++) {
        const z = -9.5 - k * 2.8;
        dummy.position.set(sx, 0.35, z);
        dummy.rotation.set(-0.35, 0, sx < 0 ? 0.38 : -0.38);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        stakeInst.setMatrixAt(stIdx++, dummy.matrix);
        dummy.position.set(sx * 1.08, 0.32, z - 0.55);
        dummy.rotation.set(-0.25, 0.4, sx < 0 ? 0.45 : -0.45);
        dummy.updateMatrix();
        stakeInst.setMatrixAt(stIdx++, dummy.matrix);
      }
    }
    stakeInst.instanceMatrix.needsUpdate = true;
    scene.add(stakeInst);

    // 10 adet Köprü & Yol Kenarı Ateş Mangalı
    const brazierPositions = [
      [-3.65, 0.78, -7.9], [3.65, 0.78, -7.9], [-3.65, 0.78, -5.3], [3.65, 0.78, -5.3],
      [-3.15, 0.55, -10.8], [3.15, 0.55, -10.8], [-3.15, 0.55, -14.8], [3.15, 0.55, -14.8],
      [-3.15, 0.55, -18.8], [3.15, 0.55, -18.8],
    ];
    const cupInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28, 0.12, 0.55, 6), brazierIronMat, brazierPositions.length);
    cupInst.castShadow = true;
    brazierPositions.forEach(([bx, by, bz], idx) => {
      dummy.position.set(bx, by - 0.2, bz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      cupInst.setMatrixAt(idx, dummy.matrix);
      const flame = new THREE.Sprite(new THREE.SpriteMaterial({
        map: tex.softGlow, color: 0xffa638, transparent: true, opacity: 0.92,
        blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      flame.position.set(bx, by + 0.18, bz);
      flame.scale.set(0.65, 0.95, 1);
      scene.add(flame);
      scene.userData.roadFlames = scene.userData.roadFlames || [];
      scene.userData.roadFlames.push({ sprite: flame, baseY: by + 0.18, seed: idx * 3.1 });
    });
    cupInst.instanceMatrix.needsUpdate = true;
    scene.add(cupInst);
  })();

  // ---------------- Karanlık Geçit (Kuzey Portal Z = -22.5) ----------------
  const portalGroup = new THREE.Group();
  portalGroup.position.set(0, 0, -22.5);
  scene.add(portalGroup);

  const portalRings = [];
  const portalShards = [];
  let portalVortexMat = null;

  (function buildPortal() {
    const stoneDarkMat = new THREE.MeshStandardMaterial({
      color: 0x2f2840,
      map: tex.portalRune.map,
      emissive: 0xa248ff,
      emissiveMap: tex.portalRune.emissiveMap,
      emissiveIntensity: 1.35,
      roughness: 0.78,
      flatShading: true,
    });

    // Sol / sağ dikili rün taşları, obsidyen boynuz sütunları ve volkanik kaide
    const lavaBaseMat = new THREE.MeshStandardMaterial({
      color: 0x21141c, map: tex.lavaCrack.map, emissive: 0xff4511, emissiveMap: tex.lavaCrack.emissiveMap, emissiveIntensity: 1.5, roughness: 0.75,
    });
    for (const sx of [-2.45, 2.45]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 4.1, 0.95), stoneDarkMat);
      pillar.position.set(sx, 2.0, 0);
      pillar.rotation.z = sx < 0 ? 0.08 : -0.08;
      pillar.castShadow = true;
      portalGroup.add(pillar);

      const hornSpire = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.55, 5), stoneDarkMat);
      hornSpire.position.set(sx * 1.15, 4.65, 0);
      hornSpire.rotation.z = sx < 0 ? -0.32 : 0.32;
      hornSpire.castShadow = true;
      portalGroup.add(hornSpire);
    }
    const baseDais = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.6, 0.25, 8), lavaBaseMat);
    baseDais.position.set(0, 0.12, 0);
    baseDais.receiveShadow = true;
    portalGroup.add(baseDais);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.85, 1.05), stoneDarkMat);
    lintel.position.set(0, 4.1, 0);
    lintel.castShadow = true;
    portalGroup.add(lintel);

    // Özel GLSL Girdap Shader'ı
    portalVortexMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uIntensity: { value: 1.0 } },
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      vertexShader: `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uIntensity;
        varying vec2 vUv;
        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          if (r > 1.0) discard;
          float a = atan(p.y, p.x);
          float swirl = sin(a * 4.0 + r * 9.0 - uTime * 3.8) * 0.5 + 0.5;
          float rim = smoothstep(0.98, 0.52, r) * smoothstep(0.15, 0.78, r);
          vec3 core = vec3(0.06, 0.01, 0.14);
          vec3 glow = mix(vec3(0.45, 0.12, 0.88), vec3(0.92, 0.48, 1.0), swirl);
          vec3 col = mix(core, glow, rim * (0.65 + 0.35 * swirl)) * uIntensity;
          float alpha = smoothstep(1.0, 0.45, r) * (0.85 + 0.15 * swirl);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    const vortex = new THREE.Mesh(new THREE.CircleGeometry(2.15, 32), portalVortexMat);
    vortex.position.set(0, 2.05, 0.05);
    portalGroup.add(vortex);

    for (let i = 0; i < 2; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.05 + i * 0.32, 0.055, 8, 32),
        new THREE.MeshBasicMaterial({ color: i === 0 ? 0xd27eff : 0x7b32d9, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending })
      );
      ring.position.set(0, 2.05, 0.12);
      portalGroup.add(ring);
      portalRings.push(ring);
    }

    const shardMat = new THREE.MeshStandardMaterial({ color: 0x2a1842, emissive: 0x9933ff, emissiveIntensity: 1.4, flatShading: true });
    for (let i = 0; i < 4; i++) {
      const sh = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), shardMat);
      portalGroup.add(sh);
      portalShards.push({ mesh: sh, phase: i * (Math.PI / 2) });
    }
  })();

  // ---------------- Yayıncının 3D Orta Çağ Kalesi ----------------
  const castleGroup = new THREE.Group();
  scene.add(castleGroup);

  const castleMaterials = [];
  const wallBanners = [];
  const wallFlames = [];
  const levelCrystals = [];
  let levelTrimMesh = null;
  const shieldMeshRef = { mesh: null, mat: null, hitPulse: 0 };

  (function buildCastle() {
    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex.stoneWall.map,
      bumpMap: tex.stoneWall.bumpMap,
      bumpScale: 0.075,
      roughnessMap: tex.stoneWall.roughnessMap,
      roughness: 0.85,
      metalness: 0.05,
    });
    const stonePlinthMat = new THREE.MeshStandardMaterial({
      color: 0x6f6c68,
      map: tex.stoneWall.map,
      bumpMap: tex.stoneWall.bumpMap,
      bumpScale: 0.08,
      roughness: 0.9,
    });
    const roofTexMap = tex.roofShingles.map.clone();
    roofTexMap.needsUpdate = true;
    roofTexMap.repeat.set(3, 2);
    const roofTexBump = tex.roofShingles.bumpMap.clone();
    roofTexBump.needsUpdate = true;
    roofTexBump.repeat.set(3, 2);
    const roofMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: roofTexMap,
      bumpMap: roofTexBump,
      bumpScale: 0.06,
      roughness: 0.65,
      metalness: 0.06,
    });
    const oakGateMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex.oakWood.map,
      bumpMap: tex.oakWood.bumpMap,
      bumpScale: 0.06,
      roughness: 0.72,
      metalness: 0.18,
    });
    const timberMat = new THREE.MeshStandardMaterial({
      color: 0x875a36,
      map: tex.oakPlain.map,
      bumpMap: tex.oakPlain.bumpMap,
      bumpScale: 0.04,
      roughness: 0.82,
    });
    const windowGlowMat = new THREE.MeshStandardMaterial({
      color: 0xffe49e,
      emissive: 0xff9f3b,
      emissiveIntensity: 1.65,
      roughness: 0.2,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xe2b44c,
      metalness: 0.84,
      roughness: 0.25,
    });
    const ironMat = new THREE.MeshStandardMaterial({
      color: 0x2c303a,
      metalness: 0.76,
      roughness: 0.42,
    });

    castleMaterials.push(stoneMat, stonePlinthMat, roofMat);

    // Statik kale geometrilerini materyale göre birleştir (80+ parçadan sadece 6 çizim çağrısına iner!)
    const buckets = new Map();
    const m4 = new THREE.Matrix4();
    const euler = new THREE.Euler();
    const q = new THREE.Quaternion();
    const pV = new THREE.Vector3();
    const sV = new THREE.Vector3(1, 1, 1);

    const addPart = (geo, mat, pos, rot = null) => {
      pV.set(pos[0], pos[1], pos[2]);
      if (rot) euler.set(rot[0], rot[1], rot[2]); else euler.set(0, 0, 0);
      q.setFromEuler(euler);
      m4.compose(pV, q, sV);
      const base = geo.index ? geo.toNonIndexed() : geo.clone();
      base.applyMatrix4(m4);
      geo.dispose();
      let list = buckets.get(mat);
      if (!list) { list = []; buckets.set(mat, list); }
      list.push(base);
    };
    const flushCastleParts = () => {
      for (const [mat, geos] of buckets) {
        const merged = mergeGeometries(geos, false);
        geos.forEach((g) => g.dispose());
        if (!merged) continue;
        const m = new THREE.Mesh(merged, mat);
        m.castShadow = true;
        m.receiveShadow = true;
        castleGroup.add(m);
      }
    };

    // 1) Kuzey Savunma Suru (Okçular burada Y = 2.45m'de durur)
    addPart(new THREE.BoxGeometry(8.6, 0.55, 1.35), stonePlinthMat, [0, 0.27, -4.0]);
    addPart(new THREE.BoxGeometry(8.3, 2.05, 1.1), stoneMat, [0, 1.42, -4.0]);
    // Sur yürüyüş tahtası
    addPart(new THREE.BoxGeometry(8.1, 0.12, 1.18), timberMat, [0, 2.45, -3.95]);
    // Kuzey sur mazgalları (siper taşları)
    for (let mx = -3.7; mx <= 3.75; mx += 0.92) {
      addPart(new THREE.BoxGeometry(0.52, 0.62, 0.28), stoneMat, [mx, 2.8, -4.42]);
    }
    // Kuzey huruç kapısı (köprüye bakan kemerli demir parmaklık)
    addPart(new THREE.BoxGeometry(1.75, 1.75, 0.18), ironMat, [0, 0.9, -4.52]);
    addPart(new THREE.BoxGeometry(2.1, 0.35, 0.28), stonePlinthMat, [0, 1.85, -4.52]);

    // 2) Sağ ve Sol Sekizgen Gözetleme Kuleleri (X = ±4.75, Z = -2.35)
    for (const tx of [-4.75, 4.75]) {
      const tz = -2.35;
      addPart(new THREE.CylinderGeometry(1.42, 1.56, 0.7, 8), stonePlinthMat, [tx, 0.35, tz]);
      addPart(new THREE.CylinderGeometry(1.24, 1.36, 3.6, 8), stoneMat, [tx, 2.3, tz]);
      // Çıkıntılı kule üst siperi
      addPart(new THREE.CylinderGeometry(1.44, 1.24, 0.65, 8), stonePlinthMat, [tx, 4.25, tz]);
      // Kule mazgalları
      for (let a = 0; a < 8; a++) {
        const ang = (a / 8) * Math.PI * 2;
        addPart(new THREE.BoxGeometry(0.42, 0.48, 0.24), stoneMat, [tx + Math.cos(ang) * 1.3, 4.8, tz + Math.sin(ang) * 1.3], [0, -ang, 0]);
      }
      // Bordo kiremitli külah çatı
      addPart(new THREE.ConeGeometry(1.66, 2.25, 8), roofMat, [tx, 5.75, tz]);
      // Altın alem + bayrak direği
      addPart(new THREE.CylinderGeometry(0.04, 0.05, 1.2, 6), ironMat, [tx, 7.2, tz]);
      addPart(new THREE.SphereGeometry(0.11, 8, 8), goldMat, [tx, 7.82, tz]);

      // Kule gövdesinden sarkan dikey kraliyet sancağı (mavi hanedan duvar halısı)
      const tapMat = new THREE.MeshStandardMaterial({ map: tex.tapestryBlue, roughness: 0.78, side: THREE.DoubleSide });
      const tap = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 1.55), tapMat);
      tap.position.set(tx, 3.05, tz + 1.33);
      castleGroup.add(tap);

      // Çerçeveli Kemerli Kule Pencereleri
      addPart(new THREE.BoxGeometry(0.42, 0.82, 0.12), stonePlinthMat, [tx, 1.65, tz + 1.28]);
      addPart(new THREE.BoxGeometry(0.24, 0.62, 0.14), windowGlowMat, [tx, 1.65, tz + 1.3]);

      // Dalgalanan kule sancağı (mavi)
      const banGeo = new THREE.PlaneGeometry(0.95, 0.5, 6, 2);
      const banMat = new THREE.MeshStandardMaterial({ color: 0x2c7bf0, roughness: 0.72, side: THREE.DoubleSide });
      const ban = new THREE.Mesh(banGeo, banMat);
      ban.position.set(tx + 0.48, 7.45, tz);
      ban.castShadow = true;
      castleGroup.add(ban);
      wallBanners.push({ mesh: ban, origPos: banGeo.attributes.position.array.slice(), phase: tx });
    }

    // Açılı taş payandalar (kale kaidesini görkemli biçimde zemine oturtur)
    for (const bx of [-5.5, -2.5, 2.5, 5.5]) {
      addPart(new THREE.BoxGeometry(0.65, 1.5, 0.9), stonePlinthMat, [bx, 0.75, 0.45], [-0.25, 0, 0]);
    }

    // Yan sur bağlantıları (kulelerden ana kaleye)
    for (const sx of [-3.3, 3.3]) {
      addPart(new THREE.BoxGeometry(2.2, 2.2, 0.9), stoneMat, [sx, 1.1, -2.5]);
      addPart(new THREE.BoxGeometry(2.2, 2.2, 0.9), stoneMat, [sx, 1.1, -0.6]);
    }

    // 3) Ana İç Kale (Central Keep — Z = -1.2, yükseklik kuzey hattını kapatmaz!)
    addPart(new THREE.BoxGeometry(4.8, 0.6, 3.6), stonePlinthMat, [0, 0.3, -1.2]);
    addPart(new THREE.BoxGeometry(4.4, 3.05, 3.3), stoneMat, [0, 1.95, -1.2]);
    // Ana kule üst siperi & köşe kulecikleri
    addPart(new THREE.BoxGeometry(4.7, 0.45, 3.6), stonePlinthMat, [0, 3.65, -1.2]);
    for (let mx = -1.9; mx <= 1.95; mx += 0.95) {
      addPart(new THREE.BoxGeometry(0.48, 0.52, 0.28), stoneMat, [mx, 4.1, -2.85]);
      addPart(new THREE.BoxGeometry(0.48, 0.52, 0.28), stoneMat, [mx, 4.1, 0.45]);
    }
    // Düşük kırma çatı (ok görüşünü kesmeden şık taş/kiremit silueti)
    addPart(new THREE.ConeGeometry(2.45, 1.35, 4), roofMat, [0, 4.55, -1.2], [0, Math.PI / 4, 0]);
    // Merkezi altın kraliyet bayrağı
    addPart(new THREE.CylinderGeometry(0.05, 0.06, 1.5, 6), ironMat, [0, 5.75, -1.2]);
    addPart(new THREE.SphereGeometry(0.14, 8, 8), goldMat, [0, 6.52, -1.2]);
    const mainBanGeo = new THREE.PlaneGeometry(1.25, 0.62, 6, 2);
    const mainBan = new THREE.Mesh(mainBanGeo, new THREE.MeshStandardMaterial({ color: 0xe6b43c, roughness: 0.55, side: THREE.DoubleSide }));
    mainBan.position.set(0.62, 6.1, -1.2);
    mainBan.castShadow = true;
    castleGroup.add(mainBan);
    wallBanners.push({ mesh: mainBan, origPos: mainBanGeo.attributes.position.array.slice(), phase: 0 });

    // Güney Büyük Kale Kapısı (taş basamak + kemerli meşe kapı & hanedan arması)
    addPart(new THREE.BoxGeometry(2.55, 0.18, 0.85), stonePlinthMat, [0, 0.09, 0.88]);
    addPart(new THREE.BoxGeometry(2.25, 2.2, 0.38), stonePlinthMat, [0, 1.12, 0.45]);
    addPart(new THREE.BoxGeometry(1.55, 1.85, 0.22), oakGateMat, [0, 0.98, 0.54]);
    // Altın arma kalkanı (kapı üstünde)
    addPart(new THREE.CylinderGeometry(0.5, 0.18, 0.65, 6), goldMat, [0, 2.55, 0.58], [Math.PI / 2, 0, 0]);
    addPart(new THREE.CylinderGeometry(0.38, 0.14, 0.5, 6), new THREE.MeshStandardMaterial({ color: 0x2055b8, roughness: 0.4 }), [0, 2.55, 0.62]);
    // Çerçeveli güney duvarı sıcak pencereleri
    addPart(new THREE.BoxGeometry(0.54, 0.9, 0.14), stonePlinthMat, [-1.32, 2.35, 0.46]);
    addPart(new THREE.BoxGeometry(0.34, 0.7, 0.16), windowGlowMat, [-1.32, 2.35, 0.49]);
    addPart(new THREE.BoxGeometry(0.54, 0.9, 0.14), stonePlinthMat, [1.32, 2.35, 0.46]);
    addPart(new THREE.BoxGeometry(0.34, 0.7, 0.16), windowGlowMat, [1.32, 2.35, 0.49]);

    // Seviye İlerleme Süslemeleri (Seviye 2+: Altın Taç Şerit | Seviye 3+: Süzülen Kule Kristalleri)
    levelTrimMesh = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.16, 0.22), goldMat);
    levelTrimMesh.position.set(0, 2.55, -4.45);
    levelTrimMesh.visible = false;
    castleGroup.add(levelTrimMesh);

    const crystalMat = new THREE.MeshStandardMaterial({ color: 0x70c4ff, emissive: 0x3ea8ff, emissiveIntensity: 1.8, metalness: 0.6, roughness: 0.2, flatShading: true });
    for (const cx of [-4.75, 4.75]) {
      const cry = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), crystalMat);
      cry.position.set(cx, 8.35, -2.35);
      cry.visible = false;
      castleGroup.add(cry);
      levelCrystals.push(cry);
    }

    // Kale Hasar Çatlak Dekalleri (Can azaldıkça görünür olur)
    const crackMat = new THREE.MeshBasicMaterial({ map: tex.stoneDamaged.map, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const crackN = new THREE.Mesh(new THREE.PlaneGeometry(8.0, 2.0), crackMat);
    crackN.position.set(0, 1.35, -4.57);
    crackN.rotation.y = Math.PI;
    castleGroup.add(crackN);
    const crackS = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.9), crackMat);
    crackS.position.set(0, 1.9, 0.49);
    castleGroup.add(crackS);
    castleGroup.userData.crackMat = crackMat;

    // 4 adet dökme demir meşale & alev
    const torchCoords = [[-1.55, 1.95, 0.65], [1.55, 1.95, 0.65], [-3.3, 2.25, -4.65], [3.3, 2.25, -4.65]];
    for (const [fx, fy, fz] of torchCoords) {
      addPart(new THREE.CylinderGeometry(0.06, 0.04, 0.45, 6), ironMat, [fx, fy, fz]);
      const flame = new THREE.Sprite(new THREE.SpriteMaterial({
        map: tex.softGlow,
        color: 0xffb140,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }));
      flame.position.set(fx, fy + 0.36, fz);
      flame.scale.set(0.68, 0.92, 1);
      castleGroup.add(flame);
      wallFlames.push({ sprite: flame, baseY: fy + 0.36, seed: fx * 7 });
    }
    flushCastleParts();

    // 3D Enerji Kalkan Kubbesi (GLSL Fresnel + Altıgen Rün Ağı)
    const shieldMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(0x52b8ff) },
        uOpacity: { value: 0 },
        uHitPulse: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        varying vec3 vNormalW;
        varying vec3 vPos;
        varying vec3 vView;
        void main() {
          vPos = position;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vNormalW = normalize(mat3(modelMatrix) * normal);
          vView = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColor;
        uniform float uOpacity;
        uniform float uHitPulse;
        varying vec3 vNormalW;
        varying vec3 vPos;
        varying vec3 vView;
        void main() {
          if (uOpacity <= 0.01) discard;
          float fres = pow(1.0 - abs(dot(normalize(vNormalW), normalize(vView))), 1.75);
          float scan = sin(vPos.y * 5.0 - uTime * 3.8) * 0.5 + 0.5;
          float grid = smoothstep(0.86, 0.99, abs(sin(vPos.x * 3.6 + vPos.z * 2.2) * cos(vPos.y * 3.6)));
          float a = (0.14 + fres * 0.7 + grid * 0.22 + scan * 0.07 + uHitPulse * 0.35) * uOpacity;
          gl_FragColor = vec4(uColor * (1.0 + uHitPulse * 0.7), clamp(a, 0.0, 0.88));
        }
      `,
    });
    const shieldMesh = new THREE.Mesh(
      new THREE.SphereGeometry(6.5, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.54),
      shieldMat
    );
    shieldMesh.scale.set(1.02, 1.24, 0.94);
    shieldMesh.position.set(0, -0.1, CASTLE_CENTER_Z);
    shieldMesh.visible = false;
    castleGroup.add(shieldMesh);
    shieldMeshRef.mesh = shieldMesh;
    shieldMeshRef.mat = shieldMat;
  })();

  // ---------------- Birim 3D Örnek Yönetimi ----------------
  const unitVisuals = new Map();
  const dyingVisuals = [];

  // ---------------- 3D Havuzlanmış Parçacıklar ----------------
  const MAX_P = 260;
  const pPool = [];
  for (let i = 0; i < MAX_P; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex.softGlow,
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    sp.visible = false;
    scene.add(sp);
    pPool.push({ sp, active: false, isAdd: true, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, size: 0.4, grav: 0 });
  }

  const MAX_DEBRIS = 48;
  const debrisGeo = new THREE.DodecahedronGeometry(0.14, 0);
  const debrisPool = [];
  for (let i = 0; i < MAX_DEBRIS; i++) {
    const m = new THREE.Mesh(debrisGeo, new THREE.MeshStandardMaterial({ color: 0x7b7872, roughness: 0.9, flatShading: true }));
    m.visible = false; m.castShadow = true;
    scene.add(m);
    debrisPool.push({ m, active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, life: 0, max: 1 });
  }

  function spawnParticle3D(x, y, z, opts = {}) {
    for (let i = 0; i < MAX_P; i++) {
      const p = pPool[i];
      if (p.active) continue;
      p.active = true;
      p.x = x; p.y = y; p.z = z;
      p.vx = opts.vx || 0; p.vy = opts.vy || 0; p.vz = opts.vz || 0;
      p.life = p.max = opts.life || 0.6;
      p.size = opts.size || 0.45;
      p.grav = opts.grav ?? 0;
      const mat = p.sp.material;
      const additive = opts.add !== false;
      if (p.isAdd !== additive) {
        p.isAdd = additive;
        mat.blending = additive ? THREE.AdditiveBlending : THREE.NormalBlending;
      }
      mat.map = opts.smoke ? tex.smokePuff : (opts.spark ? tex.spark : tex.softGlow);
      mat.color.set(opts.color || 0xffcc66);
      mat.opacity = 1;
      p.sp.position.set(x, y, z);
      p.sp.scale.set(p.size, p.size, 1);
      p.sp.visible = true;
      return;
    }
  }

  function spawnDebris(wx, wy) {
    const p3 = worldTo3D(wx, wy, 40 + Math.random() * 80);
    for (let i = 0; i < MAX_DEBRIS; i++) {
      const d = debrisPool[i];
      if (d.active) continue;
      d.active = true;
      d.x = p3.x; d.y = p3.y; d.z = p3.z;
      d.vx = (Math.random() - 0.5) * 5.2;
      d.vy = 2.2 + Math.random() * 4.5;
      d.vz = (Math.random() - 0.5) * 5.2;
      d.rx = (Math.random() - 0.5) * 10;
      d.ry = (Math.random() - 0.5) * 10;
      d.life = d.max = 0.7 + Math.random() * 0.5;
      d.m.position.set(d.x, d.y, d.z);
      d.m.scale.setScalar(0.7 + Math.random() * 0.8);
      d.m.visible = true;
      return;
    }
  }

  function spawnExplosion(wx, wy, scale = 1, color = '#ff9a3c', alt = 15) {
    const p3 = worldTo3D(wx, wy, alt);
    addRing(wx, wy, 0.2, 2.8 * scale, color, 0.5);
    flashFxLight(p3.x, p3.y + 1.2, p3.z, color, 14 * scale, 0.35);
    const n = Math.min(28, Math.round(18 * scale));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (1.5 + Math.random() * 5.5) * scale;
      spawnParticle3D(p3.x, p3.y + 0.3, p3.z, {
        vx: Math.cos(a) * spd,
        vy: 1.8 + Math.random() * 5.2 * scale,
        vz: Math.sin(a) * spd,
        life: 0.4 + Math.random() * 0.45,
        size: (0.45 + Math.random() * 0.75) * scale,
        color: i % 3 === 0 ? '#fff2b8' : color,
        spark: i % 2 === 0,
        grav: -7.5,
      });
    }
    for (let i = 0; i < 6; i++) {
      spawnParticle3D(p3.x + (Math.random() - 0.5) * 0.8, p3.y + 0.3, p3.z + (Math.random() - 0.5) * 0.8, {
        vx: (Math.random() - 0.5) * 1.4,
        vy: 1.2 + Math.random() * 1.8,
        vz: (Math.random() - 0.5) * 1.4,
        life: 1.0 + Math.random() * 0.7,
        size: (1.1 + Math.random() * 0.9) * scale,
        color: '#3a343d',
        smoke: true,
        add: false,
      });
    }
  }

  function spawnHealMotes(count = 24) {
    for (let i = 0; i < count; i++) {
      spawnParticle3D((Math.random() - 0.5) * 8.5, 0.5 + Math.random() * 2.5, -3.8 + Math.random() * 4.5, {
        vx: (Math.random() - 0.5) * 0.5,
        vy: 1.8 + Math.random() * 2.2,
        vz: (Math.random() - 0.5) * 0.5,
        life: 0.9 + Math.random() * 0.6,
        size: 0.45 + Math.random() * 0.4,
        color: i % 2 ? '#7dffa8' : '#ffe38a',
        spark: true,
      });
    }
  }

  // ---------------- Şok Halkaları, Yıldırım, Mermiler ----------------
  const rings3d = [];
  const ringGeo = new THREE.RingGeometry(0.75, 1.0, 28);
  function addRing(wx, wy, minR, maxR, color = '#ffe082', dur = 0.45) {
    const p3 = worldTo3D(wx, wy, 2);
    const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(p3.x, 0.08, p3.z);
    scene.add(m);
    rings3d.push({ m, minR, maxR, life: dur, max: dur });
  }

  const bolts3d = [];
  function addBolt(wx, wy) {
    const end = worldTo3D(wx, wy, 5);
    const pts = [];
    const segs = 10;
    const startX = end.x + (Math.random() - 0.5) * 2.5;
    const startZ = end.z + (Math.random() - 0.5) * 2.5;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const jit = i === 0 || i === segs ? 0 : (1 - t * 0.4) * 0.85;
      pts.push(new THREE.Vector3(
        startX + (end.x - startX) * t + (Math.random() - 0.5) * jit,
        21 * (1 - t) + end.y * t,
        startZ + (end.z - startZ) * t + (Math.random() - 0.5) * jit
      ));
    }
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.11, 5, false);
    const mat = new THREE.MeshBasicMaterial({ color: 0xcbe8ff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false });
    const mesh = new THREE.Mesh(geo, mat);
    scene.add(mesh);
    bolts3d.push({ mesh, geo, mat, life: 0.34, max: 0.34 });
    flashFxLight(end.x, 2.5, end.z, '#a6d8ff', 22, 0.25);
    skyUniforms.uFlash.value = 0.42;
    skyUniforms.uFlashCol.value.set('#d8ecff');
  }

  const clickRings = [];
  function addClickMarker(wx, wy) {
    addRing(wx, wy, 0.12, 0.85, '#ffd86b', 0.42);
    const p3 = worldTo3D(wx, wy, 2);
    const dot = new THREE.Mesh(new THREE.RingGeometry(0.08, 0.22, 16), new THREE.MeshBasicMaterial({ color: 0xffe896, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
    dot.rotation.x = -Math.PI / 2;
    dot.position.set(p3.x, 0.09, p3.z);
    scene.add(dot);
    clickRings.push({ m: dot, life: 0.42, max: 0.42 });
  }

  function flashFxLight(x, y, z, color, intensity, dur) {
    fxLight.position.set(x, y, z);
    fxLight.color.set(color);
    fxLight.intensity = intensity;
    fxLightTimer = dur;
  }

  // Mermi materyalleri & geometrileri (paylaşımlı, bellek sızıntısı sıfır)
  const arrowGroupGeo = new THREE.CylinderGeometry(0.032, 0.014, 0.95, 5);
  arrowGroupGeo.rotateX(Math.PI / 2);
  const meteorGeo = new THREE.DodecahedronGeometry(0.55, 1);
  const arrowMatCache = new Map();
  const meteorOrbMat = new THREE.MeshStandardMaterial({
    color: 0x5c2010, emissive: 0xff6b1c, emissiveIntensity: 2.2, roughness: 0.3, flatShading: true,
  });
  const fireballOrbMat = new THREE.MeshStandardMaterial({
    color: 0x7d1eff, emissive: 0xd43dff, emissiveIntensity: 2.2, roughness: 0.3, flatShading: true,
  });
  const projMeshes = new WeakMap();

  function buildArrowMesh(color) {
    const key = color || '#ffdf92';
    let mat = arrowMatCache.get(key);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color: key });
      arrowMatCache.set(key, mat);
    }
    return new THREE.Mesh(arrowGroupGeo, mat);
  }

  function buildOrbMesh(kind) {
    const isMeteor = kind === 'meteor';
    const m = new THREE.Mesh(meteorGeo, isMeteor ? meteorOrbMat : fireballOrbMat);
    m.scale.setScalar(isMeteor ? 1.15 : 0.65);
    return m;
  }

  // ---------------- Koordinat Dönüşümleri & 3D Işın Seçimi ----------------
  function worldTo3D(wx, wy, alt = 0) {
    return {
      x: (wx - 540) * 0.0175,
      y: alt * 0.022,
      z: -4.0 + (wy - WALL_Y) * 0.0285,
    };
  }

  function world3DTo2D(x3, z3) {
    return {
      wx: x3 / 0.0175 + 540,
      wy: (z3 + 4.0) / 0.0285 + WALL_Y,
    };
  }

  const _projV = new THREE.Vector3();
  function project(x, y, z) {
    _projV.set(x, y, z).project(camera);
    return {
      x: (_projV.x * 0.5 + 0.5) * 1080,
      y: (-_projV.y * 0.5 + 0.5) * 1920,
      visible: _projV.z >= -1 && _projV.z <= 1,
    };
  }

  const raycaster = new THREE.Raycaster();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const _hitPt = new THREE.Vector3();

  function pickTarget(sx, sy, units) {
    const ndc = { x: (sx / 1080) * 2 - 1, y: -(sy / 1920) * 2 + 1 };
    raycaster.setFromCamera(ndc, camera);
    const hasHit = raycaster.ray.intersectPlane(groundPlane, _hitPt);
    const ground2D = hasHit ? world3DTo2D(_hitPt.x, _hitPt.z) : { wx: 540, wy: 850 };

    // Ekran uzayı + 3D yükseklik üzerinden en yakın düşmanı bul (tıklamayı aşırı isabetli yapar)
    let best = null;
    let bestD2 = 92 * 92;
    for (const u of units) {
      if (u.dead || u.team !== 'atk') continue;
      const p3 = unitPos3D(u);
      const vis = unitVisuals.get(u.id);
      const midY = p3.y + (vis ? vis.height * 0.55 : 0.8);
      const sc = project(p3.x, midY, p3.z);
      const d2 = (sc.x - sx) * (sc.x - sx) + (sc.y - sy) * (sc.y - sy);
      if (d2 < bestD2) { bestD2 = d2; best = u; }
    }
    return { unit: best, wx: ground2D.wx, wy: Math.min(WALL_Y + 40, Math.max(HORIZON - 40, ground2D.wy)) };
  }

  function unitPos3D(u) {
    const isArch = u.kind === 'archer';
    const baseY = isArch ? 2.48 : 0;
    const altY = isArch ? 0 : (u.alt || 0) * 0.022;
    const p = worldTo3D(u.x, isArch ? WALL_Y + 4 : u.y, 0);
    return { x: p.x, y: baseY + altY, z: p.z };
  }

  // ---------------- Boyutlandırma & Kalite ----------------
  function resize(stageX, stageY, stageW, stageH, pixelScale, quality = 'high') {
    const dprCap = isSoftware ? 0.75 : (quality === 'medium' ? 1.5 : 2.2);
    renderer.setPixelRatio(isSoftware ? Math.min(0.75, 540 / Math.max(1, stageW)) : Math.min(pixelScale, dprCap));
    renderer.setSize(Math.max(1, Math.round(stageW)), Math.max(1, Math.round(stageH)), false);
    canvas3d.style.left = `${Math.round(stageX)}px`;
    canvas3d.style.top = `${Math.round(stageY)}px`;
    canvas3d.style.width = `${Math.round(stageW)}px`;
    canvas3d.style.height = `${Math.round(stageH)}px`;
  }

  // ---------------- Kare Güncelleme & Render ----------------
  function syncAndRender(G, settings, dt) {
    const t = G.time;
    const hpPct = G.castle.max > 0 ? G.castle.hp / G.castle.max : 1;

    // Kamera nefesi + sarsıntı (projection öncesi güncellenir ki HUD ile %100 hizalı kalsın)
    const shake = G.shake > 0.4 ? Math.min(0.65, G.shake * 0.018) : 0;
    camera.position.set(
      CAM_BASE.x + Math.sin(t * 0.45) * 0.1 + (Math.random() - 0.5) * shake,
      CAM_BASE.y + Math.cos(t * 0.35) * 0.06 + (Math.random() - 0.5) * shake * 0.6,
      CAM_BASE.z
    );
    camera.lookAt(CAM_TARGET);
    camera.updateMatrixWorld(true);

    // Gökyüzü flaşı, kriz/2x modu, bulutlar, ateşböcekleri, meşaleler, hendek suyu ve portal animasyonu
    skyUniforms.uTime.value = t;
    const isFrenzy = G.phase === 'battle' && (G.timeLeft <= 30 || G.overtime);
    const isCrisis = G.phase === 'battle' && hpPct < 0.35;
    skyUniforms.uFrenzy.value += ((isFrenzy ? 1 : 0) - skyUniforms.uFrenzy.value) * Math.min(1, dt * 3);
    skyUniforms.uCrisis.value += ((isCrisis ? 1 : 0) - skyUniforms.uCrisis.value) * Math.min(1, dt * 3);

    if (G.flash && G.flash.a > 0.01) {
      skyUniforms.uFlash.value = G.flash.a * 0.55;
      skyUniforms.uFlashCol.value.set(G.flash.color);
    } else {
      skyUniforms.uFlash.value = Math.max(0, skyUniforms.uFlash.value - dt * 2.5);
    }

    // Süzülen bulutlar & ateşböcekleri
    const cDummy = new THREE.Object3D();
    for (let i = 0; i < cloudData.length; i++) {
      const cl = cloudData[i];
      cl.x += cl.v * dt;
      if (cl.x > 16) cl.x = -16;
      cDummy.position.set(cl.x, cl.y, cl.z);
      cDummy.scale.set(cl.sx, cl.sy, cl.sz);
      cDummy.updateMatrix();
      cloudInst.setMatrixAt(i, cDummy.matrix);
    }
    cloudInst.instanceMatrix.needsUpdate = true;
    if (fireflies) fireflies.rotation.y = Math.sin(t * 0.15) * 0.08;

    tex.waterNormal.bumpMap.offset.x = (t * 0.04) % 1;
    tex.waterNormal.bumpMap.offset.y = (t * 0.015) % 1;

    const torchBoost = isFrenzy ? 1.35 : 1.0;
    torchLightL.intensity = (6.0 + Math.sin(t * 14) * 0.9 + Math.random() * 0.5) * torchBoost;
    torchLightR.intensity = (6.0 + Math.cos(t * 13) * 0.9 + Math.random() * 0.5) * torchBoost;
    for (const f of wallFlames) {
      const fl = (1 + Math.sin(t * 16 + f.seed) * 0.14) * torchBoost;
      f.sprite.scale.set(0.66 * fl, 0.92 * fl, 1);
      f.sprite.position.y = f.baseY + (fl - 1) * 0.2;
    }
    if (scene.userData.roadFlames) {
      for (const rf of scene.userData.roadFlames) {
        const fl = (1 + Math.sin(t * 15 + rf.seed) * 0.16) * torchBoost;
        rf.sprite.scale.set(0.62 * fl, 0.92 * fl, 1);
        rf.sprite.position.y = rf.baseY + (fl - 1) * 0.15;
      }
    }

    // Seviye ilerleme süsleri
    if (levelTrimMesh) levelTrimMesh.visible = G.level >= 2;
    for (let i = 0; i < levelCrystals.length; i++) {
      const cry = levelCrystals[i];
      cry.visible = G.level >= 3;
      if (cry.visible) {
        cry.position.y = 8.4 + Math.sin(t * 2.5 + i * 2) * 0.18;
        cry.rotation.y = t * 1.4;
      }
    }

    // Dalgalanan 3D bayraklar
    for (const b of wallBanners) {
      const pos = b.mesh.geometry.attributes.position;
      const orig = b.origPos;
      for (let i = 0; i < pos.count; i++) {
        const ox = orig[i * 3];
        const oz = orig[i * 3 + 2];
        const amp = Math.max(0, (ox + 0.62) / 1.24) * 0.14;
        pos.setZ(i, oz + Math.sin(t * 6.5 + ox * 4.5 + b.phase) * amp);
      }
      pos.needsUpdate = true;
    }

    // Portal animasyonu
    if (portalVortexMat) {
      portalVortexMat.uniforms.uTime.value = t;
      portalVortexMat.uniforms.uIntensity.value = 1.0 + Math.sin(t * 3.0) * 0.12;
    }
    for (let i = 0; i < portalRings.length; i++) {
      portalRings[i].rotation.z = t * (i === 0 ? 1.1 : -1.4);
    }
    for (const sh of portalShards) {
      const a = t * 1.4 + sh.phase;
      sh.mesh.position.set(Math.cos(a) * 2.45, 2.1 + Math.sin(a * 1.7) * 0.75, Math.sin(a) * 0.55);
      sh.mesh.rotation.y = a * 2;
      sh.mesh.rotation.x = a;
    }
    portalLight.intensity = 7.5 + Math.sin(t * 3.2) * 1.6;
    if (Math.random() < 0.35) {
      spawnParticle3D((Math.random() - 0.5) * 3.0, 0.6 + Math.random() * 2.8, -22.3, {
        vx: (Math.random() - 0.5) * 0.5, vy: 1.0 + Math.random() * 1.4, vz: 0.4,
        life: 0.9, size: 0.32, color: '#c47dff', spark: true,
      });
    }

    // Kale hasar çatlakları, flaş, acil durum alarmı, ateş/duman ve kalkan
    const crackMat = castleGroup.userData.crackMat;
    if (crackMat) crackMat.opacity = hpPct < 0.75 ? Math.min(0.95, (0.75 - hpPct) / 0.5) : 0;

    if (G.castle.flash > 0.05) {
      for (const m of castleMaterials) { m.emissive.setHex(0xffd896); m.emissiveIntensity = G.castle.flash * 0.55; }
    } else if (isCrisis) {
      const pulse = 0.18 + Math.sin(t * 6) * 0.12;
      for (const m of castleMaterials) { m.emissive.setHex(0x991620); m.emissiveIntensity = pulse; }
    } else if (castleMaterials[0].emissiveIntensity > 0) {
      for (const m of castleMaterials) { m.emissiveIntensity = 0; }
    }

    if (hpPct < 0.6 && G.phase !== 'intro' && Math.random() < (isCrisis ? 0.85 : 0.45)) {
      const sx = (Math.random() - 0.5) * 7.2;
      const sz = -3.8 + Math.random() * 3.6;
      spawnParticle3D(sx, 2.2 + Math.random() * 1.5, sz, {
        vx: (Math.random() - 0.5) * 0.6, vy: 1.8 + Math.random() * 2.0, vz: (Math.random() - 0.5) * 0.6,
        life: 0.8, size: isCrisis ? 0.85 : 0.65, color: Math.random() < 0.5 ? '#ff7b24' : '#ffd24d',
      });
      if (Math.random() < (isCrisis ? 0.6 : 0.35)) {
        spawnParticle3D(sx, 2.8, sz, { vx: 0.3, vy: 1.2, vz: 0, life: 1.8, size: 1.5, color: '#2b2830', smoke: true, add: false });
      }
    }

    // Kalkan kubbesi
    const sh = shieldMeshRef;
    const shieldOn = G.castle.holyT > 0 || G.castle.shieldT > 0;
    if (shieldOn) {
      const rem = G.castle.holyT > 0 ? G.castle.holyT : G.castle.shieldT;
      const blink = rem < 2 ? (Math.sin(t * 20) > 0 ? 1 : 0.35) : 1;
      sh.mesh.visible = true;
      sh.mat.uniforms.uTime.value = t;
      sh.mat.uniforms.uColor.value.set(G.castle.holyT > 0 ? 0xffd25a : 0x52b8ff);
      sh.mat.uniforms.uOpacity.value = blink * 0.92;
      sh.mat.uniforms.uHitPulse.value = Math.max(0, sh.mat.uniforms.uHitPulse.value - dt * 2.5);
    } else {
      sh.mesh.visible = false;
    }

    // ---------------- Birim Senkronizasyonu ----------------
    const activeIds = new Set();
    for (const u of G.units) {
      if (u.dead) continue;
      activeIds.add(u.id);
      let vis = unitVisuals.get(u.id);
      if (!vis) {
        vis = models.spawnUnitVisual(u.kind, u);
        scene.add(vis.root);
        unitVisuals.set(u.id, vis);
      }
      const p3 = unitPos3D(u);
      models.animateUnitVisual(vis, u, p3.x, p3.y, p3.z, t, dt, -1);

      // Altın ejderha alev nefesi parçacıkları
      if (u.kind === 'gdragon' && u.breath > 0 && Math.random() < 0.7) {
        const fwX = Math.sin(vis.rotY), fwZ = Math.cos(vis.rotY);
        spawnParticle3D(p3.x + fwX * 1.4, p3.y + 0.3, p3.z + fwZ * 1.4, {
          vx: fwX * 8.5 + (Math.random() - 0.5) * 1.6,
          vy: -3.2 + (Math.random() - 0.5) * 1.2,
          vz: fwZ * 8.5 + (Math.random() - 0.5) * 1.6,
          life: 0.42, size: 0.75, color: Math.random() < 0.5 ? '#ffd23f' : '#ff8c24',
        });
      }
    }

    // Ölen birimleri kısa devrilme animasyonuna al
    for (const [id, vis] of unitVisuals) {
      if (!activeIds.has(id)) {
        unitVisuals.delete(id);
        dyingVisuals.push({ vis, life: 0.38, max: 0.38 });
      }
    }
    for (let i = dyingVisuals.length - 1; i >= 0; i--) {
      const dv = dyingVisuals[i];
      dv.life -= dt;
      if (dv.life <= 0) {
        scene.remove(dv.vis.root);
        dyingVisuals.splice(i, 1);
      } else {
        const prog = 1 - dv.life / dv.max;
        models.animateUnitVisual(dv.vis, { kind: 'knight', id: 0, walk: 0, atkAnim: 0, hitFlash: 0, spawnT: 1, drop: 0, moving: false },
          dv.vis.root.position.x, dv.vis.root.position.y, dv.vis.root.position.z, t, dt, prog);
      }
    }

    // ---------------- Mermiler (3D Ok, Meteor, Ateş Topu) ----------------
    const activeProj = new Set(G.projectiles);
    for (const p of G.projectiles) {
      let mesh = projMeshes.get(p);
      if (!mesh) {
        mesh = p.kind === 'arrow' ? buildArrowMesh(p.color) : buildOrbMesh(p.kind);
        mesh.userData.__isProj = true;
        mesh.userData.__ref = p;
        scene.add(mesh);
        projMeshes.set(p, mesh);
      }
      const u = Math.min(1, Math.max(0, p.t));
      const e = p.kind === 'meteor' ? u * u : u;
      const s3 = worldTo3D(p.sx, p.sy, p.kind === 'meteor' ? 680 : p.kind === 'fireball' ? 220 : 110);
      const t3 = worldTo3D(p.tx, p.ty, p.kind === 'arrow' ? 25 : 0);
      const px = s3.x + (t3.x - s3.x) * e;
      const pz = s3.z + (t3.z - s3.z) * e;
      const arc = p.kind === 'arrow' ? Math.sin(Math.PI * u) * ((p.arc || 60) * 0.032) : 0;
      const py = s3.y + (t3.y - s3.y) * e + arc;
      mesh.position.set(px, py, pz);

      if (p.kind === 'arrow') {
        const nextU = Math.min(1, u + 0.04);
        const nx = s3.x + (t3.x - s3.x) * nextU;
        const nz = s3.z + (t3.z - s3.z) * nextU;
        const nArc = Math.sin(Math.PI * nextU) * ((p.arc || 60) * 0.032);
        const ny = s3.y + (t3.y - s3.y) * nextU + nArc;
        mesh.lookAt(nx, ny, nz);
      } else {
        mesh.rotation.x += dt * 7;
        mesh.rotation.y += dt * 5;
        if (Math.random() < 0.85) {
          spawnParticle3D(px + (Math.random() - 0.5) * 0.3, py, pz + (Math.random() - 0.5) * 0.3, {
            vx: (Math.random() - 0.5) * 0.7, vy: 0.8 + Math.random() * 1.2, vz: (Math.random() - 0.5) * 0.7,
            life: 0.45, size: p.kind === 'meteor' ? 0.95 : 0.6,
            color: p.kind === 'meteor' ? '#ff8b24' : '#c74dff',
          });
        }
      }
    }
    // Biten mermileri temizle
    for (let i = scene.children.length - 1; i >= 0; i--) {
      const ch = scene.children[i];
      if (ch.userData && ch.userData.__isProj && !activeProj.has(ch.userData.__ref)) {
        scene.remove(ch);
      }
    }

    // ---------------- Parçacık, Enkaz, Halka & Yıldırım Güncelleme ----------------
    for (let i = 0; i < MAX_P; i++) {
      const p = pPool[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; p.sp.visible = false; continue; }
      p.vy += p.grav * dt;
      p.x += p.vx * dt; p.y = Math.max(0.05, p.y + p.vy * dt); p.z += p.vz * dt;
      const a = p.life / p.max;
      p.sp.position.set(p.x, p.y, p.z);
      p.sp.material.opacity = a;
      p.sp.scale.setScalar(p.size * (p.isAdd ? (0.4 + a * 0.7) : (1.5 - a * 0.5)));
    }

    for (let i = 0; i < MAX_DEBRIS; i++) {
      const d = debrisPool[i];
      if (!d.active) continue;
      d.life -= dt;
      if (d.life <= 0) { d.active = false; d.m.visible = false; continue; }
      d.vy -= 14 * dt;
      d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
      if (d.y < 0.08) { d.y = 0.08; d.vy = Math.abs(d.vy) * 0.35; d.vx *= 0.6; d.vz *= 0.6; }
      d.m.position.set(d.x, d.y, d.z);
      d.m.rotation.x += d.rx * dt;
      d.m.rotation.y += d.ry * dt;
    }

    for (let i = rings3d.length - 1; i >= 0; i--) {
      const r = rings3d[i];
      r.life -= dt;
      if (r.life <= 0) { scene.remove(r.m); r.m.material.dispose(); rings3d.splice(i, 1); continue; }
      const p = 1 - r.life / r.max;
      const s = r.minR + (r.maxR - r.minR) * p;
      r.m.scale.set(s, s, 1);
      r.m.material.opacity = (1 - p) * 0.85;
    }

    for (let i = clickRings.length - 1; i >= 0; i--) {
      const c = clickRings[i];
      c.life -= dt;
      if (c.life <= 0) { scene.remove(c.m); c.m.geometry.dispose(); c.m.material.dispose(); clickRings.splice(i, 1); continue; }
      c.m.material.opacity = c.life / c.max;
    }

    for (let i = bolts3d.length - 1; i >= 0; i--) {
      const b = bolts3d[i];
      b.life -= dt;
      if (b.life <= 0) { scene.remove(b.mesh); b.geo.dispose(); b.mat.dispose(); bolts3d.splice(i, 1); continue; }
      b.mat.opacity = b.life / b.max;
    }

    if (fxLightTimer > 0) {
      fxLightTimer -= dt;
      if (fxLightTimer <= 0) fxLight.intensity = 0;
    }

    renderer.render(scene, camera);
  }

  function triggerShieldRipple() {
    if (shieldMeshRef.mat) shieldMeshRef.mat.uniforms.uHitPulse.value = 1.0;
  }

  return {
    ok: true,
    resize,
    worldTo3D,
    unitPos3D,
    unitVisuals,
    project,
    pickTarget,
    spawnDebris,
    spawnExplosion,
    spawnHealMotes,
    spawnParticle3D,
    addRing,
    addBolt,
    addClickMarker,
    triggerShieldRipple,
    syncAndRender,
    getInfo() {
      return {
        ok: true,
        renderer: renderer.capabilities.isWebGL2 ? 'WebGL2' : 'WebGL',
        triangles: renderer.info.render.triangles,
        calls: renderer.info.render.calls,
      };
    },
    samplePixels() {
      renderer.render(scene, camera);
      const gl = renderer.getContext();
      const w = canvas3d.width, h = canvas3d.height;
      const px = new Uint8Array(4);
      let nonBlack = 0;
      const samples = [];
      for (const [fx, fy] of [[0.5, 0.25], [0.5, 0.45], [0.5, 0.6], [0.3, 0.5], [0.7, 0.5]]) {
        gl.readPixels(Math.floor(w * fx), Math.floor(h * fy), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        samples.push([px[0], px[1], px[2]]);
        if (px[0] + px[1] + px[2] > 25) nonBlack++;
      }
      return { nonBlack, samples };
    },
  };
}
