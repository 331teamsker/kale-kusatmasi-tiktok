// ============================================================
//  KALE KUŞATMASI 3D - Stilize Orta Çağ Birim & Yaratık Modelleri
//  Paylaşımlı geometri + PBR materyaller + eklemli iskeletler
// ============================================================

export function createModelLibrary(THREE, tex) {
  // ---------------- Yardımcı Geometri Kurucular ----------------
  function lathe(pts, seg = 12) {
    const v2 = pts.map(([r, y]) => new THREE.Vector2(r, y));
    return new THREE.LatheGeometry(v2, seg);
  }

  function rockGeo(radius, detail, seed, stretch = [1, 1, 1]) {
    const g = new THREE.IcosahedronGeometry(radius, detail);
    const pos = g.attributes.position;
    let s = seed >>> 0;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const cache = new Map();
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
      const key = `${vx.toFixed(3)},${vy.toFixed(3)},${vz.toFixed(3)}`;
      let f = cache.get(key);
      if (f == null) { f = 0.78 + rnd() * 0.42; cache.set(key, f); }
      pos.setXYZ(i, vx * f * stretch[0], vy * f * stretch[1], vz * f * stretch[2]);
    }
    g.computeVertexNormals();
    return g;
  }

  function makeHeaterShieldGeo() {
    const s = new THREE.Shape();
    s.moveTo(-0.24, 0.28);
    s.lineTo(0.24, 0.28);
    s.lineTo(0.24, -0.02);
    s.quadraticCurveTo(0.22, -0.24, 0, -0.36);
    s.quadraticCurveTo(-0.22, -0.24, -0.24, -0.02);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.055, bevelEnabled: true, bevelThickness: 0.022, bevelSize: 0.02, bevelSegments: 2 });
    g.center();
    return g;
  }

  function makeSwordBladeGeo() {
    const s = new THREE.Shape();
    s.moveTo(-0.045, 0);
    s.lineTo(-0.036, 0.68);
    s.lineTo(0, 0.86);
    s.lineTo(0.036, 0.68);
    s.lineTo(0.045, 0);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 1 });
    g.translate(0, 0, -0.01);
    return g;
  }

  function makeAxeHeadGeo() {
    const s = new THREE.Shape();
    s.moveTo(0.02, -0.1);
    s.quadraticCurveTo(0.24, -0.24, 0.36, -0.32);
    s.quadraticCurveTo(0.45, 0.0, 0.36, 0.34);
    s.quadraticCurveTo(0.22, 0.24, 0.02, 0.12);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.045, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.015, bevelSegments: 1 });
    g.translate(0, 0, -0.022);
    return g;
  }

  function makeScytheBladeGeo() {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.quadraticCurveTo(0.62, 0.24, 1.05, -0.45);
    s.quadraticCurveTo(0.75, -0.06, 0.02, -0.18);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1 });
    g.translate(0, 0, -0.02);
    return g;
  }

  function makeDaggerGeo() {
    const s = new THREE.Shape();
    s.moveTo(-0.035, 0);
    s.lineTo(-0.045, 0.24);
    s.quadraticCurveTo(0.04, 0.42, 0.09, 0.56);
    s.quadraticCurveTo(-0.01, 0.4, -0.035, 0.48);
    s.lineTo(-0.035, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1 });
    g.translate(0, 0, -0.01);
    return g;
  }

  function makeWingMembraneGeo(scale = 1) {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(1.25 * scale, 0.65 * scale);
    s.lineTo(2.45 * scale, 0.35 * scale);
    s.quadraticCurveTo(1.85 * scale, -0.15 * scale, 1.68 * scale, -0.52 * scale);
    s.quadraticCurveTo(1.18 * scale, -0.18 * scale, 0.95 * scale, -0.58 * scale);
    s.quadraticCurveTo(0.48 * scale, -0.2 * scale, 0.22 * scale, -0.45 * scale);
    s.closePath();
    return new THREE.ShapeGeometry(s);
  }

  function makeBowGeo() {
    const pts = [];
    for (let i = 0; i <= 10; i++) {
      const t = (i / 10) * Math.PI - Math.PI / 2;
      pts.push(new THREE.Vector3(0, Math.sin(t) * 0.52, Math.cos(t) * 0.16 - 0.04));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, 0.026, 6, false);
  }

  function makePlumeGeo() {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.16, 0),
      new THREE.Vector3(0, 0.34, -0.14),
      new THREE.Vector3(0, 0.24, -0.34),
      new THREE.Vector3(0, 0.05, -0.44),
    ]);
    return new THREE.TubeGeometry(curve, 10, 0.055, 6, false);
  }

  function makeHornGeo(len = 0.38, curveAmt = 0.14) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(curveAmt * 0.6, len * 0.45, -curveAmt * 0.3),
      new THREE.Vector3(curveAmt, len, -curveAmt * 0.8),
    ]);
    return new THREE.TubeGeometry(curve, 10, 0.055, 6, false);
  }

  // ---------------- Paylaşımlı Materyaller ----------------
  const std = (opts) => new THREE.MeshStandardMaterial(opts);
  const MAT = {
    hitFlash: new THREE.MeshStandardMaterial({ color: 0xfff5d6, emissive: 0xffe4a0, emissiveIntensity: 1.4, roughness: 0.3 }),

    steel: std({ color: 0xcbd5e8, metalness: 0.74, roughness: 0.28 }),
    darkIron: std({ color: 0x4b5263, metalness: 0.68, roughness: 0.4 }),
    goldTrim: std({ color: 0xebbd54, metalness: 0.82, roughness: 0.25 }),
    copperTrim: std({ color: 0xc27b42, metalness: 0.74, roughness: 0.34 }),

    skinHuman: std({ color: 0xf0c197, roughness: 0.65 }),
    skinGoblin: std({ color: 0x7fd14b, roughness: 0.58 }),
    skinOrc: std({ color: 0x5ea33e, roughness: 0.62 }),
    skinTroll: std({ color: 0x728da8, roughness: 0.78, flatShading: true }),
    skinDemon: std({ color: 0x5e182a, metalness: 0.26, roughness: 0.48 }),

    royalBlue: std({ color: 0x2f6be0, roughness: 0.48 }),
    royalCape: std({ color: 0x1c4294, roughness: 0.76, side: THREE.DoubleSide }),
    crimsonPlume: std({ color: 0xd9304c, roughness: 0.52 }),

    rangerGreen: std({ color: 0x367a47, roughness: 0.74, side: THREE.DoubleSide }),
    leather: std({ color: 0x6b4528, map: tex.oakPlain.map, roughness: 0.74 }),
    woodWeapon: std({ color: 0x7c512c, map: tex.oakPlain.map, bumpMap: tex.oakPlain.bumpMap, bumpScale: 0.03, roughness: 0.78 }),
    clothDark: std({ color: 0x453737, roughness: 0.82 }),
    orcArmor: std({ color: 0x5c4f48, roughness: 0.65 }),
    trollLoin: std({ color: 0x534169, roughness: 0.76 }),
    bone: std({ color: 0xe6dac0, roughness: 0.48 }),

    golemStone: std({ color: 0x9b8e73, map: tex.runeStone.map, emissive: 0xffb830, emissiveMap: tex.runeStone.emissiveMap, emissiveIntensity: 1.15, roughness: 0.85, flatShading: true }),
    golemCore: std({ color: 0xffdf78, emissive: 0xffb830, emissiveIntensity: 2.0, roughness: 0.2 }),

    demonArmor: std({ color: 0x24121b, metalness: 0.55, roughness: 0.4 }),
    demonMagma: std({ color: 0xff6a1a, emissive: 0xff4500, emissiveIntensity: 2.1, roughness: 0.25 }),
    demonWing: std({ color: 0x3f0c1d, roughness: 0.68, transparent: true, opacity: 0.9, side: THREE.DoubleSide }),

    goldDragon: std({ color: 0xf0be4a, map: tex.dragonScalesGold.map, bumpMap: tex.dragonScalesGold.bumpMap, bumpScale: 0.05, metalness: 0.58, roughness: 0.34 }),
    goldBelly: std({ color: 0xf7df94, roughness: 0.5 }),
    goldWingMem: std({ color: 0xffb838, emissive: 0x8a4808, emissiveIntensity: 0.35, roughness: 0.45, transparent: true, opacity: 0.82, side: THREE.DoubleSide }),

    darkDragon: std({ color: 0x2c1b3d, map: tex.dragonScalesDark.map, bumpMap: tex.dragonScalesDark.bumpMap, bumpScale: 0.05, metalness: 0.45, roughness: 0.42 }),
    darkBelly: std({ color: 0x5c3673, roughness: 0.58 }),
    darkWingMem: std({ color: 0x4b1236, emissive: 0x2a0522, emissiveIntensity: 0.4, roughness: 0.52, transparent: true, opacity: 0.88, side: THREE.DoubleSide }),

    eyeAmber: std({ color: 0xffe44d, emissive: 0xffbb00, emissiveIntensity: 1.6 }),
    eyeRed: std({ color: 0xff4545, emissive: 0xff1e1e, emissiveIntensity: 1.9 }),
    eyeBlue: std({ color: 0x5ec6ff, emissive: 0x1ea4ff, emissiveIntensity: 1.9 }),
    eyeDark: std({ color: 0x191a20, roughness: 0.25 }),

    slashBlue: new THREE.MeshBasicMaterial({ color: 0x8cd2ff, transparent: true, opacity: 0.72, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }),
    slashRed: new THREE.MeshBasicMaterial({ color: 0xff6b6b, transparent: true, opacity: 0.72, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }),

    ringDef: new THREE.MeshBasicMaterial({ color: 0x4ea6ff, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false }),
    ringAtk: new THREE.MeshBasicMaterial({ color: 0xff4c5b, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false }),
    bossRuneRing: new THREE.MeshBasicMaterial({ color: 0xff4d1f, transparent: true, opacity: 0.7, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }),
  };

  // ---------------- Paylaşımlı Geometriler ----------------
  const GEO = {
    legHuman: lathe([[0.01, 0], [0.095, 0.04], [0.08, 0.34], [0.10, 0.56], [0.01, 0.58]], 8),
    torsoKnight: lathe([[0.01, 0], [0.22, 0.04], [0.18, 0.32], [0.28, 0.64], [0.20, 0.76], [0.01, 0.78]], 10),
    torsoTunic: lathe([[0.01, 0], [0.24, 0.02], [0.17, 0.28], [0.22, 0.62], [0.16, 0.74], [0.01, 0.75]], 10),
    pauldron: new THREE.SphereGeometry(0.14, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.6),
    headSphere: new THREE.SphereGeometry(0.19, 12, 10),
    helmKnight: lathe([[0.21, -0.02], [0.22, 0.12], [0.19, 0.24], [0.04, 0.32], [0, 0.34]], 12),
    hood: lathe([[0.23, -0.06], [0.23, 0.1], [0.18, 0.24], [0.02, 0.38]], 10),
    cape: new THREE.PlaneGeometry(0.46, 0.68, 2, 4),
    shield: makeHeaterShieldGeo(),
    swordBlade: makeSwordBladeGeo(),
    axeHead: makeAxeHeadGeo(),
    dagger: makeDaggerGeo(),
    scythe: makeScytheBladeGeo(),
    bow: makeBowGeo(),
    bowString: new THREE.CylinderGeometry(0.008, 0.008, 1.0, 4),
    arrowShaft: new THREE.CylinderGeometry(0.012, 0.012, 0.56, 5),
    plume: makePlumeGeo(),
    belt: new THREE.CylinderGeometry(0.21, 0.22, 0.09, 10),
    arm: lathe([[0.06, 0], [0.075, 0.24], [0.08, 0.44]], 7),
    hand: new THREE.SphereGeometry(0.075, 7, 6),
    eye: new THREE.SphereGeometry(0.032, 6, 6),
    earGoblin: new THREE.ConeGeometry(0.065, 0.28, 5),
    tusk: new THREE.ConeGeometry(0.026, 0.11, 5),
    hornSmall: makeHornGeo(0.24, 0.09),
    hornBig: makeHornGeo(0.46, 0.18),
    club: lathe([[0.035, 0], [0.048, 0.52], [0.14, 0.85], [0.16, 1.12], [0.03, 1.24]], 8),
    hilt: new THREE.CylinderGeometry(0.024, 0.026, 0.92, 6),
    crossguard: new THREE.BoxGeometry(0.24, 0.04, 0.05),
    slashArc: new THREE.RingGeometry(0.48, 0.88, 16, 1, -0.7, 2.2),
    baseRing: new THREE.RingGeometry(0.36, 0.48, 20),

    // Dev / Yaratık geometrileri
    golemTorso: rockGeo(0.68, 1, 17, [1.15, 1.05, 0.82]),
    golemShoulder: rockGeo(0.34, 1, 23, [1.0, 0.95, 1.0]),
    golemHead: rockGeo(0.32, 1, 31, [1.05, 1.0, 0.95]),
    golemLimb: rockGeo(0.24, 1, 41, [0.95, 1.75, 0.95]),
    golemCore: new THREE.OctahedronGeometry(0.19, 0),

    trollTorso: rockGeo(0.56, 1, 53, [1.18, 1.15, 0.88]),
    trollHead: rockGeo(0.28, 1, 59, [0.95, 0.9, 1.05]),

    bossTorso: lathe([[0.01, 0], [0.36, 0.08], [0.32, 0.42], [0.56, 0.95], [0.42, 1.15], [0.01, 1.18]], 10),
    bossLeg: lathe([[0.02, 0], [0.17, 0.06], [0.14, 0.55], [0.18, 0.95], [0.02, 0.98]], 8),
    bossWing: makeWingMembraneGeo(1.0),
    bossRune: new THREE.RingGeometry(0.85, 1.12, 24),

    // Ejderha geometrileri
    dragonBody: lathe([[0.01, -0.95], [0.22, -0.7], [0.44, -0.2], [0.48, 0.3], [0.32, 0.72], [0.01, 0.9]], 10),
    dragonNeck: lathe([[0.22, 0], [0.19, 0.35], [0.17, 0.75], [0.15, 0.95]], 8),
    dragonSnout: new THREE.BoxGeometry(0.34, 0.24, 0.62),
    dragonJaw: new THREE.BoxGeometry(0.26, 0.11, 0.5),
    dragonTail: new THREE.ConeGeometry(0.2, 1.65, 7),
    dragonWing: makeWingMembraneGeo(1.15),
    wingSpar: new THREE.CylinderGeometry(0.028, 0.018, 2.45, 6),
    spike: new THREE.ConeGeometry(0.07, 0.26, 5),
  };

  // ---------------- Yardımcı Parça Ekleme ----------------
  function addMesh(parent, geo, mat, flashList, pos = null, rot = null, scale = null, cast = true) {
    const m = new THREE.Mesh(geo, mat);
    if (pos) m.position.set(pos[0], pos[1], pos[2]);
    if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
    if (scale) m.scale.set(scale[0], scale[1], scale[2]);
    // Küçük süs parçalarında gölge hesaplaması kapatılarak FPS 2x hızlandırılır
    m.castShadow = cast;
    m.receiveShadow = false;
    parent.add(m);
    if (flashList) flashList.push([m, mat]);
    return m;
  }

  // ---------------- İnsansı Modeller ----------------
  function buildKnight(flash) {
    const body = new THREE.Group();
    const leftLeg = new THREE.Group(); leftLeg.position.set(-0.14, 0.56, 0); body.add(leftLeg);
    addMesh(leftLeg, GEO.legHuman, MAT.darkIron, flash, [0, -0.56, 0]);
    const rightLeg = new THREE.Group(); rightLeg.position.set(0.14, 0.56, 0); body.add(rightLeg);
    addMesh(rightLeg, GEO.legHuman, MAT.darkIron, flash, [0, -0.56, 0]);

    // Gövde & zırh
    addMesh(body, GEO.torsoKnight, MAT.royalBlue, flash, [0, 0.54, 0]);
    addMesh(body, GEO.belt, MAT.leather, flash, [0, 0.74, 0], null, null, false);
    addMesh(body, new THREE.BoxGeometry(0.12, 0.1, 0.04), MAT.goldTrim, flash, [0, 0.74, 0.21], null, null, false);
    addMesh(body, GEO.pauldron, MAT.steel, flash, [-0.28, 1.18, 0], null, null, false);
    addMesh(body, GEO.pauldron, MAT.steel, flash, [0.28, 1.18, 0], null, null, false);

    // Pelerin
    const cape = new THREE.Group(); cape.position.set(0, 1.18, -0.18); body.add(cape);
    addMesh(cape, GEO.cape, MAT.royalCape, null, [0, -0.34, -0.04], [0.16, 0, 0], null, false);

    // Miğfer & Sorguç
    const head = new THREE.Group(); head.position.set(0, 1.38, 0); body.add(head);
    addMesh(head, GEO.headSphere, MAT.steel, flash, [0, 0.08, 0]);
    addMesh(head, GEO.helmKnight, MAT.steel, flash, [0, 0.04, 0], null, null, false);
    addMesh(head, new THREE.BoxGeometry(0.24, 0.04, 0.05), MAT.eyeDark, null, [0, 0.08, 0.19], null, null, false);
    addMesh(head, GEO.plume, MAT.crimsonPlume, flash, [0, 0.18, -0.02], null, null, false);

    // Sol Kol + Kalkan
    const leftArm = new THREE.Group(); leftArm.position.set(-0.29, 1.16, 0.02); body.add(leftArm);
    addMesh(leftArm, GEO.arm, MAT.steel, flash, [0, -0.36, 0], null, null, false);
    addMesh(leftArm, GEO.shield, MAT.royalBlue, flash, [-0.08, -0.26, 0.18], [0, -0.28, 0]);
    addMesh(leftArm, new THREE.BoxGeometry(0.09, 0.42, 0.02), MAT.goldTrim, flash, [-0.09, -0.26, 0.22], [0, -0.28, 0], null, false);
    addMesh(leftArm, new THREE.BoxGeometry(0.32, 0.09, 0.02), MAT.goldTrim, flash, [-0.09, -0.2, 0.22], [0, -0.28, 0], null, false);

    // Sağ Kol + Kılıç
    const rightArm = new THREE.Group(); rightArm.position.set(0.29, 1.16, 0.02); body.add(rightArm);
    addMesh(rightArm, GEO.arm, MAT.steel, flash, [0, -0.36, 0], null, null, false);
    addMesh(rightArm, GEO.hand, MAT.darkIron, flash, [0, -0.4, 0.06], null, null, false);
    const weapon = new THREE.Group(); weapon.position.set(0, -0.38, 0.12); weapon.rotation.x = Math.PI * 0.35; rightArm.add(weapon);
    addMesh(weapon, GEO.crossguard, MAT.goldTrim, flash, null, null, null, false);
    addMesh(weapon, GEO.swordBlade, MAT.steel, flash, [0, 0.02, 0]);

    const slash = new THREE.Mesh(GEO.slashArc, MAT.slashBlue);
    slash.rotation.set(-Math.PI / 2, 0, Math.PI * 0.15);
    slash.position.set(0, 0.92, 0.42);
    slash.visible = false;
    body.add(slash);

    return { body, leftLeg, rightLeg, leftArm, rightArm, cape, head, slash, height: 1.85 };
  }

  function buildArcher(flash) {
    const body = new THREE.Group();
    const leftLeg = new THREE.Group(); leftLeg.position.set(-0.12, 0.54, 0); body.add(leftLeg);
    addMesh(leftLeg, GEO.legHuman, MAT.leather, flash, [0, -0.54, 0], null, [0.85, 0.95, 0.85]);
    const rightLeg = new THREE.Group(); rightLeg.position.set(0.12, 0.54, 0); body.add(rightLeg);
    addMesh(rightLeg, GEO.legHuman, MAT.leather, flash, [0, -0.54, 0], null, [0.85, 0.95, 0.85]);

    addMesh(body, GEO.torsoTunic, MAT.rangerGreen, flash, [0, 0.52, 0]);
    addMesh(body, GEO.belt, MAT.leather, flash, [0, 0.72, 0]);
    // Sırt sadak + oklar
    addMesh(body, new THREE.CylinderGeometry(0.08, 0.06, 0.48, 8), MAT.leather, flash, [0.1, 1.0, -0.22], [0.15, 0, -0.35]);
    addMesh(body, GEO.arrowShaft, MAT.goldTrim, null, [0.18, 1.24, -0.26], [0.15, 0, -0.35], [1, 0.5, 1]);

    const head = new THREE.Group(); head.position.set(0, 1.32, 0); body.add(head);
    addMesh(head, GEO.headSphere, MAT.skinHuman, flash, [0, 0.08, 0], null, [0.9, 0.9, 0.9]);
    addMesh(head, GEO.hood, MAT.rangerGreen, flash, [0, 0.05, -0.02]);
    addMesh(head, GEO.eye, MAT.eyeDark, null, [-0.06, 0.09, 0.16]);
    addMesh(head, GEO.eye, MAT.eyeDark, null, [0.06, 0.09, 0.16]);

    const leftArm = new THREE.Group(); leftArm.position.set(-0.22, 1.12, 0.08); body.add(leftArm);
    addMesh(leftArm, GEO.arm, MAT.rangerGreen, flash, [0, -0.32, 0]);
    leftArm.rotation.x = -Math.PI * 0.42;
    // Yay (dik duruş)
    const bowGrp = new THREE.Group(); bowGrp.position.set(-0.08, 1.06, 0.38); body.add(bowGrp);
    addMesh(bowGrp, GEO.bow, MAT.woodWeapon, flash);
    addMesh(bowGrp, GEO.bowString, MAT.bone, null, [0, 0, -0.04], null, [1, 1, 1], false);
    const nockedArrow = addMesh(bowGrp, GEO.arrowShaft, MAT.goldTrim, null, [0, 0, 0.12], [Math.PI / 2, 0, 0], [1, 0.85, 1], false);

    const rightArm = new THREE.Group(); rightArm.position.set(0.22, 1.12, 0.08); body.add(rightArm);
    addMesh(rightArm, GEO.arm, MAT.rangerGreen, flash, [0, -0.32, 0]);
    rightArm.rotation.x = -Math.PI * 0.35;

    return { body, leftLeg, rightLeg, leftArm, rightArm, head, nockedArrow, height: 1.75 };
  }

  function buildGoblin(flash) {
    const body = new THREE.Group();
    body.scale.set(0.84, 0.84, 0.84);
    const leftLeg = new THREE.Group(); leftLeg.position.set(-0.12, 0.45, 0); body.add(leftLeg);
    addMesh(leftLeg, GEO.legHuman, MAT.skinGoblin, flash, [0, -0.45, 0], null, [0.85, 0.8, 0.85]);
    const rightLeg = new THREE.Group(); rightLeg.position.set(0.12, 0.45, 0); body.add(rightLeg);
    addMesh(rightLeg, GEO.legHuman, MAT.skinGoblin, flash, [0, -0.45, 0], null, [0.85, 0.8, 0.85]);

    const torso = new THREE.Group(); torso.rotation.x = 0.24; body.add(torso);
    addMesh(torso, GEO.torsoTunic, MAT.leather, flash, [0, 0.42, 0], null, [0.95, 0.82, 0.9]);
    const head = new THREE.Group(); head.position.set(0, 1.08, 0.12); torso.add(head);
    addMesh(head, GEO.headSphere, MAT.skinGoblin, flash, [0, 0.06, 0], null, [1.1, 0.95, 1.1]);
    addMesh(head, GEO.earGoblin, MAT.skinGoblin, flash, [-0.24, 0.12, -0.04], [0, 0, 1.2]);
    addMesh(head, GEO.earGoblin, MAT.skinGoblin, flash, [0.24, 0.12, -0.04], [0, 0, -1.2]);
    // Sivri burun
    addMesh(head, GEO.tusk, MAT.skinGoblin, flash, [0, 0.02, 0.22], [Math.PI / 2, 0, 0], [1.6, 1.4, 1.6]);
    addMesh(head, GEO.eye, MAT.eyeAmber, null, [-0.08, 0.1, 0.18], null, [1.1, 1.1, 1.1], false);
    addMesh(head, GEO.eye, MAT.eyeAmber, null, [0.08, 0.1, 0.18], null, [1.1, 1.1, 1.1], false);

    const leftArm = new THREE.Group(); leftArm.position.set(-0.24, 0.95, 0.08); torso.add(leftArm);
    addMesh(leftArm, GEO.arm, MAT.skinGoblin, flash, [0, -0.32, 0], null, [0.8, 0.85, 0.8]);

    const rightArm = new THREE.Group(); rightArm.position.set(0.24, 0.95, 0.08); torso.add(rightArm);
    addMesh(rightArm, GEO.arm, MAT.skinGoblin, flash, [0, -0.32, 0], null, [0.8, 0.85, 0.8]);
    addMesh(rightArm, GEO.dagger, MAT.steel, flash, [0, -0.36, 0.12], [Math.PI * 0.45, 0, 0]);

    const slash = new THREE.Mesh(GEO.slashArc, MAT.slashRed);
    slash.rotation.set(-Math.PI / 2, 0, 0); slash.position.set(0, 0.72, 0.35); slash.scale.set(0.75, 0.75, 0.75); slash.visible = false;
    body.add(slash);

    return { body, leftLeg, rightLeg, leftArm, rightArm, head, slash, height: 1.35 };
  }

  function buildOrc(flash) {
    const body = new THREE.Group();
    body.scale.set(1.16, 1.16, 1.16);
    const leftLeg = new THREE.Group(); leftLeg.position.set(-0.16, 0.56, 0); body.add(leftLeg);
    addMesh(leftLeg, GEO.legHuman, MAT.clothDark, flash, [0, -0.56, 0], null, [1.15, 1, 1.15]);
    const rightLeg = new THREE.Group(); rightLeg.position.set(0.16, 0.56, 0); body.add(rightLeg);
    addMesh(rightLeg, GEO.legHuman, MAT.clothDark, flash, [0, -0.56, 0], null, [1.15, 1, 1.15]);

    addMesh(body, GEO.torsoKnight, MAT.orcArmor, flash, [0, 0.54, 0], null, [1.15, 1.02, 1.15]);
    addMesh(body, GEO.pauldron, MAT.darkIron, flash, [-0.34, 1.2, 0], null, [1.3, 1.2, 1.3]);
    addMesh(body, GEO.spike, MAT.steel, flash, [-0.36, 1.36, 0], [0, 0, 0.35]);

    const head = new THREE.Group(); head.position.set(0, 1.36, 0.04); body.add(head);
    addMesh(head, GEO.headSphere, MAT.skinOrc, flash, [0, 0.06, 0], null, [1.08, 1.0, 1.08]);
    addMesh(head, GEO.helmKnight, MAT.darkIron, flash, [0, 0.08, 0], null, [1.05, 0.85, 1.05]);
    addMesh(head, GEO.spike, MAT.steel, flash, [0, 0.36, 0]);
    addMesh(head, GEO.tusk, MAT.bone, flash, [-0.08, -0.02, 0.19]);
    addMesh(head, GEO.tusk, MAT.bone, flash, [0.08, -0.02, 0.19]);
    addMesh(head, GEO.eye, MAT.eyeRed, null, [-0.07, 0.09, 0.19], null, [1, 1, 1], false);
    addMesh(head, GEO.eye, MAT.eyeRed, null, [0.07, 0.09, 0.19], null, [1, 1, 1], false);

    const leftArm = new THREE.Group(); leftArm.position.set(-0.34, 1.15, 0.02); body.add(leftArm);
    addMesh(leftArm, GEO.arm, MAT.skinOrc, flash, [0, -0.38, 0], null, [1.2, 1.05, 1.2]);

    const rightArm = new THREE.Group(); rightArm.position.set(0.34, 1.15, 0.02); body.add(rightArm);
    addMesh(rightArm, GEO.arm, MAT.skinOrc, flash, [0, -0.38, 0], null, [1.2, 1.05, 1.2]);
    const axe = new THREE.Group(); axe.position.set(0, -0.38, 0.1); axe.rotation.x = Math.PI * 0.35; rightArm.add(axe);
    addMesh(axe, GEO.hilt, MAT.woodWeapon, flash, [0, 0.34, 0], null, [1, 0.9, 1]);
    addMesh(axe, GEO.axeHead, MAT.steel, flash, [0.02, 0.65, 0]);

    const slash = new THREE.Mesh(GEO.slashArc, MAT.slashRed);
    slash.rotation.set(-Math.PI / 2, 0, 0); slash.position.set(0, 0.95, 0.48); slash.visible = false;
    body.add(slash);

    return { body, leftLeg, rightLeg, leftArm, rightArm, head, slash, height: 2.15 };
  }

  function buildGolem(flash) {
    const body = new THREE.Group();
    const leftLeg = new THREE.Group(); leftLeg.position.set(-0.34, 0.82, 0); body.add(leftLeg);
    addMesh(leftLeg, GEO.golemLimb, MAT.golemStone, flash, [0, -0.4, 0]);
    const rightLeg = new THREE.Group(); rightLeg.position.set(0.34, 0.82, 0); body.add(rightLeg);
    addMesh(rightLeg, GEO.golemLimb, MAT.golemStone, flash, [0, -0.4, 0]);

    addMesh(body, GEO.golemTorso, MAT.golemStone, flash, [0, 1.55, 0]);
    addMesh(body, GEO.golemCore, MAT.golemCore, null, [0, 1.58, 0.56], null, [1.1, 1.4, 0.7], false);
    addMesh(body, GEO.golemShoulder, MAT.golemStone, flash, [-0.85, 1.98, 0]);
    addMesh(body, GEO.golemShoulder, MAT.golemStone, flash, [0.85, 1.98, 0]);

    const head = new THREE.Group(); head.position.set(0, 2.38, 0.08); body.add(head);
    addMesh(head, GEO.golemHead, MAT.golemStone, flash, [0, 0.14, 0]);
    addMesh(head, GEO.eye, MAT.eyeAmber, null, [-0.11, 0.15, 0.28], null, [1.5, 1.0, 1.0], false);
    addMesh(head, GEO.eye, MAT.eyeAmber, null, [0.11, 0.15, 0.28], null, [1.5, 1.0, 1.0], false);

    const leftArm = new THREE.Group(); leftArm.position.set(-0.88, 1.9, 0); body.add(leftArm);
    addMesh(leftArm, GEO.golemLimb, MAT.golemStone, flash, [0, -0.5, 0], null, [1.1, 1.25, 1.1]);
    const rightArm = new THREE.Group(); rightArm.position.set(0.88, 1.9, 0); body.add(rightArm);
    addMesh(rightArm, GEO.golemLimb, MAT.golemStone, flash, [0, -0.5, 0], null, [1.1, 1.25, 1.1]);

    const slash = new THREE.Mesh(GEO.slashArc, MAT.slashBlue);
    slash.rotation.set(-Math.PI / 2, 0, 0); slash.position.set(0, 1.1, 0.9); slash.scale.set(1.8, 1.8, 1.8); slash.visible = false;
    body.add(slash);

    return { body, leftLeg, rightLeg, leftArm, rightArm, head, slash, height: 3.1 };
  }

  function buildTroll(flash) {
    const body = new THREE.Group();
    const leftLeg = new THREE.Group(); leftLeg.position.set(-0.34, 0.88, 0); body.add(leftLeg);
    addMesh(leftLeg, GEO.golemLimb, MAT.skinTroll, flash, [0, -0.44, 0], null, [1.0, 1.08, 1.0]);
    const rightLeg = new THREE.Group(); rightLeg.position.set(0.34, 0.88, 0); body.add(rightLeg);
    addMesh(rightLeg, GEO.golemLimb, MAT.skinTroll, flash, [0, -0.44, 0], null, [1.0, 1.08, 1.0]);

    addMesh(body, GEO.trollTorso, MAT.skinTroll, flash, [0, 1.6, 0]);
    addMesh(body, GEO.belt, MAT.trollLoin, flash, [0, 1.02, 0], null, [2.4, 2.2, 2.0]);
    addMesh(body, GEO.golemShoulder, MAT.skinTroll, flash, [-0.74, 2.04, 0]);
    addMesh(body, GEO.golemShoulder, MAT.skinTroll, flash, [0.74, 2.04, 0]);

    const head = new THREE.Group(); head.position.set(0, 2.38, 0.14); body.add(head);
    addMesh(head, GEO.trollHead, MAT.skinTroll, flash, [0, 0.14, 0]);
    addMesh(head, GEO.hornSmall, MAT.bone, flash, [-0.22, 0.24, 0], [0, 0, 0.65], [1.4, 1.4, 1.4]);
    addMesh(head, GEO.hornSmall, MAT.bone, flash, [0.22, 0.24, 0], [0, 0, -0.65], [1.4, 1.4, 1.4]);
    addMesh(head, GEO.eye, MAT.eyeAmber, null, [-0.1, 0.16, 0.26], null, [1.4, 1.1, 1.1], false);
    addMesh(head, GEO.eye, MAT.eyeAmber, null, [0.1, 0.16, 0.26], null, [1.4, 1.1, 1.1], false);

    const leftArm = new THREE.Group(); leftArm.position.set(-0.78, 1.98, 0); body.add(leftArm);
    addMesh(leftArm, GEO.golemLimb, MAT.skinTroll, flash, [0, -0.48, 0], null, [0.95, 1.15, 0.95]);
    const rightArm = new THREE.Group(); rightArm.position.set(0.78, 1.98, 0); body.add(rightArm);
    addMesh(rightArm, GEO.golemLimb, MAT.skinTroll, flash, [0, -0.48, 0], null, [0.95, 1.15, 0.95]);
    addMesh(rightArm, GEO.club, MAT.woodWeapon, flash, [0, -0.82, 0.25], [Math.PI * 0.45, 0, 0], [1.45, 1.45, 1.45]);

    const slash = new THREE.Mesh(GEO.slashArc, MAT.slashRed);
    slash.rotation.set(-Math.PI / 2, 0, 0); slash.position.set(0, 1.2, 1.0); slash.scale.set(1.9, 1.9, 1.9); slash.visible = false;
    body.add(slash);

    return { body, leftLeg, rightLeg, leftArm, rightArm, head, slash, height: 3.35 };
  }

  function buildBoss(flash) {
    const body = new THREE.Group();
    body.scale.set(1.6, 1.6, 1.6);
    const leftLeg = new THREE.Group(); leftLeg.position.set(-0.26, 0.96, 0); body.add(leftLeg);
    addMesh(leftLeg, GEO.bossLeg, MAT.demonArmor, flash, [0, -0.96, 0]);
    const rightLeg = new THREE.Group(); rightLeg.position.set(0.26, 0.96, 0); body.add(rightLeg);
    addMesh(rightLeg, GEO.bossLeg, MAT.demonArmor, flash, [0, -0.96, 0]);

    addMesh(body, GEO.bossTorso, MAT.demonArmor, flash, [0, 0.88, 0]);
    addMesh(body, GEO.golemCore, MAT.demonMagma, null, [0, 1.56, 0.42], null, [0.85, 1.15, 0.55], false);
    addMesh(body, GEO.pauldron, MAT.crimsonPlume, flash, [-0.54, 1.92, 0], null, [1.5, 1.5, 1.5]);
    addMesh(body, GEO.pauldron, MAT.crimsonPlume, flash, [0.54, 1.92, 0], null, [1.5, 1.5, 1.5]);

    const head = new THREE.Group(); head.position.set(0, 2.24, 0.04); body.add(head);
    addMesh(head, GEO.headSphere, MAT.skinDemon, flash, [0, 0.14, 0], null, [1.3, 1.3, 1.3]);
    addMesh(head, GEO.hornBig, MAT.darkIron, flash, [-0.18, 0.28, -0.02], [0, 0, 0.45]);
    addMesh(head, GEO.hornBig, MAT.darkIron, flash, [0.18, 0.28, -0.02], [0, 0, -0.45]);
    addMesh(head, GEO.eye, MAT.eyeAmber, null, [-0.1, 0.16, 0.23], null, [1.4, 0.9, 1.0], false);
    addMesh(head, GEO.eye, MAT.eyeAmber, null, [0.1, 0.16, 0.23], null, [1.4, 0.9, 1.0], false);

    // Şeytan Kanatları
    const wingL = new THREE.Group(); wingL.position.set(-0.22, 1.78, -0.26); body.add(wingL);
    const wlInner = new THREE.Group(); wlInner.rotation.y = Math.PI - 0.35; wingL.add(wlInner);
    addMesh(wlInner, GEO.bossWing, MAT.demonWing, null, [0, 0, 0], null, [0.8, 0.95, 1], false);
    const wingR = new THREE.Group(); wingR.position.set(0.22, 1.78, -0.26); body.add(wingR);
    const wrInner = new THREE.Group(); wrInner.rotation.y = 0.35; wingR.add(wrInner);
    addMesh(wrInner, GEO.bossWing, MAT.demonWing, null, [0, 0, 0], null, [0.8, 0.95, 1], false);

    const leftArm = new THREE.Group(); leftArm.position.set(-0.54, 1.84, 0.04); body.add(leftArm);
    addMesh(leftArm, GEO.arm, MAT.skinDemon, flash, [0, -0.52, 0], null, [1.4, 1.4, 1.4]);
    const rightArm = new THREE.Group(); rightArm.position.set(0.54, 1.84, 0.04); body.add(rightArm);
    addMesh(rightArm, GEO.arm, MAT.skinDemon, flash, [0, -0.52, 0], null, [1.4, 1.4, 1.4]);
    const scythe = new THREE.Group(); scythe.position.set(0, -0.52, 0.12); scythe.rotation.x = Math.PI * 0.38; rightArm.add(scythe);
    addMesh(scythe, GEO.hilt, MAT.darkIron, flash, [0, 0.65, 0], null, [1.4, 1.8, 1.4]);
    addMesh(scythe, GEO.scythe, MAT.steel, flash, [0, 1.42, 0]);

    const runeRing = new THREE.Mesh(GEO.bossRune, MAT.bossRuneRing);
    runeRing.rotation.x = -Math.PI / 2; runeRing.position.y = 0.04;
    body.add(runeRing);

    const slash = new THREE.Mesh(GEO.slashArc, MAT.slashRed);
    slash.rotation.set(-Math.PI / 2, 0, 0); slash.position.set(0, 1.1, 0.85); slash.scale.set(1.6, 1.6, 1.6); slash.visible = false;
    body.add(slash);

    return { body, leftLeg, rightLeg, leftArm, rightArm, head, wingL, wingR, runeRing, slash, height: 4.55 };
  }

  function buildDragon(flash, gold) {
    const body = new THREE.Group();
    body.scale.set(1.22, 1.22, 1.22);
    const skinMat = gold ? MAT.goldDragon : MAT.darkDragon;
    const bellyMat = gold ? MAT.goldBelly : MAT.darkBelly;
    const wingMat = gold ? MAT.goldWingMem : MAT.darkWingMem;
    const hornMat = gold ? MAT.bone : MAT.crimsonPlume;
    const eyeMat = gold ? MAT.eyeBlue : MAT.eyeRed;

    // Gövde (+Z ön)
    addMesh(body, GEO.dragonBody, skinMat, flash, [0, 0, 0], [Math.PI / 2, 0, 0]);
    addMesh(body, GEO.dragonBody, bellyMat, flash, [0, -0.1, 0.04], [Math.PI / 2, 0, 0], [0.76, 0.78, 0.7]);

    // Sırt dikenleri
    for (let i = 0; i < 4; i++) {
      addMesh(body, GEO.spike, hornMat, flash, [0, 0.42, 0.4 - i * 0.34], [-0.35, 0, 0]);
    }

    // Boyun & Kafa
    const head = new THREE.Group(); head.position.set(0, 0.25, 0.75); body.add(head);
    addMesh(head, GEO.dragonNeck, skinMat, flash, [0, 0.08, 0.25], [Math.PI * 0.36, 0, 0]);
    const skull = new THREE.Group(); skull.position.set(0, 0.48, 0.92); head.add(skull);
    addMesh(skull, GEO.dragonSnout, skinMat, flash, [0, 0.08, 0.12]);
    addMesh(skull, GEO.hornBig, hornMat, flash, [-0.14, 0.2, -0.12], [-0.4, 0, 0.35], [0.75, 0.9, 0.75]);
    addMesh(skull, GEO.hornBig, hornMat, flash, [0.14, 0.2, -0.12], [-0.4, 0, -0.35], [0.75, 0.9, 0.75]);
    addMesh(skull, GEO.eye, eyeMat, null, [-0.16, 0.12, 0.16], null, [1.4, 1.4, 1.4], false);
    addMesh(skull, GEO.eye, eyeMat, null, [0.16, 0.12, 0.16], null, [1.4, 1.4, 1.4], false);

    const jaw = new THREE.Group(); jaw.position.set(0, -0.05, 0.02); skull.add(jaw);
    addMesh(jaw, GEO.dragonJaw, skinMat, flash, [0, -0.04, 0.18]);

    // Kuyruk
    const tail = new THREE.Group(); tail.position.set(0, 0, -0.78); body.add(tail);
    addMesh(tail, GEO.dragonTail, skinMat, flash, [0, 0, -0.78], [-Math.PI / 2, 0, 0]);

    // Kanatlar
    const wingL = new THREE.Group(); wingL.position.set(-0.32, 0.22, 0.22); body.add(wingL);
    const wl = new THREE.Group(); wl.rotation.y = Math.PI; wingL.add(wl);
    addMesh(wl, GEO.wingSpar, skinMat, flash, [1.18, 0.32, 0], [0, 0, -Math.PI * 0.37]);
    addMesh(wl, GEO.dragonWing, wingMat, null, [0, 0, 0], null, [1, 1, 1], false);

    const wingR = new THREE.Group(); wingR.position.set(0.32, 0.22, 0.22); body.add(wingR);
    addMesh(wingR, GEO.wingSpar, skinMat, flash, [1.18, 0.32, 0], [0, 0, -Math.PI * 0.37]);
    addMesh(wingR, GEO.dragonWing, wingMat, null, [0, 0, 0], null, [1, 1, 1], false);

    return { body, head, jaw, tail, wingL, wingR, height: 1.5 };
  }

  // ---------------- Birim Örnekleme & Animasyon ----------------
  function spawnUnitVisual(kind, u) {
    const root = new THREE.Group();
    const flash = [];
    let rig;
    switch (kind) {
      case 'knight':  rig = buildKnight(flash); break;
      case 'archer':  rig = buildArcher(flash); break;
      case 'goblin':  rig = buildGoblin(flash); break;
      case 'orc':     rig = buildOrc(flash); break;
      case 'golem':   rig = buildGolem(flash); break;
      case 'troll':   rig = buildTroll(flash); break;
      case 'boss':    rig = buildBoss(flash); break;
      case 'gdragon': rig = buildDragon(flash, true); break;
      case 'ddragon': rig = buildDragon(flash, false); break;
      default:        rig = buildKnight(flash);
    }
    root.add(rig.body);

    let ownerRing = null;
    if (u.owner && kind !== 'gdragon' && kind !== 'ddragon') {
      ownerRing = new THREE.Mesh(GEO.baseRing, u.team === 'def' ? MAT.ringDef : MAT.ringAtk);
      ownerRing.rotation.x = -Math.PI / 2;
      ownerRing.position.y = 0.03;
      const rs = kind === 'boss' ? 2.4 : (kind === 'troll' || kind === 'golem' ? 1.8 : 1.0);
      ownerRing.scale.set(rs, rs, rs);
      root.add(ownerRing);
    }

    const defaultRotY = u.team === 'def' ? Math.PI : 0;
    root.rotation.y = defaultRotY;

    return {
      root,
      body: rig.body,
      rig,
      flash,
      wasFlashing: false,
      rotY: defaultRotY,
      lastX: null,
      lastZ: null,
      height: rig.height,
    };
  }

  function easeOutBack(t) {
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }

  function shortestAngleDiff(a, b) {
    let d = (b - a) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  function animateUnitVisual(vis, u, wx, wy, wz, time, dt, dyingProgress = -1) {
    const { root, body, rig } = vis;
    const isFlying = u.kind === 'gdragon' || u.kind === 'ddragon';

    // Doğma pop efekti & zıplama düşüşü
    let pop = u.spawnT < 0.28 ? easeOutBack(Math.min(1, u.spawnT / 0.28)) : 1;
    let dropY = 0;
    if (u.drop > 0) dropY = Math.sin(u.drop * Math.PI) * 1.4;

    if (dyingProgress >= 0) {
      // Ölüm devrilme animasyonu
      pop = Math.max(0.05, 1 - dyingProgress * 0.85);
      body.rotation.x = -dyingProgress * 1.35;
      root.position.set(wx, wy * (1 - dyingProgress * 0.4), wz);
      root.scale.setScalar(pop);
      return;
    }

    root.position.set(wx, wy + dropY, wz);
    root.scale.setScalar(pop);

    // Yönelim (hedefe veya hareket yönüne dön)
    let targetRotY = vis.rotY;
    if (vis.lastX != null) {
      const dx = wx - vis.lastX;
      const dz = wz - vis.lastZ;
      if (dx * dx + dz * dz > 0.00015) {
        targetRotY = Math.atan2(dx, dz);
      } else if (u.kind === 'archer') {
        targetRotY = Math.PI;
      } else if (u.team === 'def') {
        targetRotY = Math.PI;
      } else {
        targetRotY = 0;
      }
    }
    vis.lastX = wx;
    vis.lastZ = wz;
    vis.rotY += shortestAngleDiff(vis.rotY, targetRotY) * Math.min(1, dt * 10);
    root.rotation.y = vis.rotY;

    // Vuruş flaşı
    const flashing = u.hitFlash > 0.08;
    if (flashing !== vis.wasFlashing) {
      vis.wasFlashing = flashing;
      for (let i = 0; i < vis.flash.length; i++) {
        vis.flash[i][0].material = flashing ? MAT.hitFlash : vis.flash[i][1];
      }
    }

    const walk = Math.sin(u.walk);
    const swing = u.atkAnim > 0 ? Math.sin((1 - u.atkAnim) * Math.PI) : 0;

    if (isFlying) {
      const flap = Math.sin(u.walk);
      if (rig.wingL) rig.wingL.rotation.z = flap * 0.52;
      if (rig.wingR) rig.wingR.rotation.z = -flap * 0.52;
      if (rig.tail) rig.tail.rotation.y = Math.sin(time * 5 + u.id) * 0.26;
      if (rig.jaw) rig.jaw.rotation.x = (u.breath > 0 || u.atkAnim > 0.2) ? 0.55 : 0.06;
      body.position.y = Math.sin(time * 3.5 + u.id) * 0.16;
      body.rotation.z = Math.cos(time * 2 + u.id) * 0.12;
      return;
    }

    // Yürüme salınımı & uzuv animasyonu
    const moving = !!u.moving;
    const stride = moving ? walk * 0.58 : Math.sin(time * 2 + u.id) * 0.06;
    if (rig.leftLeg) rig.leftLeg.rotation.x = stride;
    if (rig.rightLeg) rig.rightLeg.rotation.x = -stride;
    body.position.y = Math.abs(Math.cos(u.walk)) * (moving ? 0.06 : 0.01);

    if (rig.cape) rig.cape.rotation.x = 0.14 + Math.abs(walk) * 0.18 + Math.sin(time * 4 + u.id) * 0.06;

    if (u.kind === 'archer') {
      const pull = swing * 0.22;
      if (rig.rightArm) rig.rightArm.rotation.x = -Math.PI * 0.35 - pull * 1.4;
      if (rig.nockedArrow) rig.nockedArrow.position.z = 0.12 - pull * 0.8;
    } else {
      if (rig.leftArm) rig.leftArm.rotation.x = -stride * 0.55;
      if (rig.rightArm) rig.rightArm.rotation.x = stride * 0.5 - swing * 1.65;
    }

    if (rig.wingL && rig.wingR) {
      const bf = Math.sin(time * 3.5 + u.id) * 0.28;
      rig.wingL.rotation.z = bf;
      rig.wingR.rotation.z = -bf;
    }
    if (rig.runeRing) rig.runeRing.rotation.z = time * 1.8;

    if (rig.slash) {
      if (u.atkAnim > 0.25) {
        rig.slash.visible = true;
        rig.slash.rotation.z = (1 - u.atkAnim) * 2.2 - 1.1;
      } else {
        rig.slash.visible = false;
      }
    }
  }

  return { spawnUnitVisual, animateUnitVisual };
}
