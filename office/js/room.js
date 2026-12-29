// The room: baked meshes, glass, view outside, live screens and pictures.
import * as THREE from 'three';
import { entrance } from './entrance.js';
import { U, getJSON, unb64, tex, geom, patch, Probes, cube6 } from './core.js';

export const SUN = new THREE.Vector3(-0.42, -0.52, -0.78).normalize(); // direction sunlight travels

const SPECIAL = {
  sofa__GlamVelvetSofa_fabric_navy: (t) =>
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0.016, 0.035, 0.075),
      roughness: 0.8,
      normalMap: t.sofa_n,
      normalScale: new THREE.Vector2(0.8, 0.8),
      sheen: 1,
      sheenColor: new THREE.Color(0.1, 0.19, 0.36),
      sheenRoughness: 0.42,
    }),
  sofa__GlamVelvetSofa_feet: () =>
    new THREE.MeshStandardMaterial({ color: new THREE.Color(0.75, 0.55, 0.32), metalness: 1, roughness: 0.32 }),
  sofa__GlamVelvetSofa_legs: () => new THREE.MeshStandardMaterial({ color: new THREE.Color(0.02, 0.02, 0.02), roughness: 0.4 }),
  sheen__fabric_Mystere_Mango_Velvet: (t) =>
    new THREE.MeshPhysicalMaterial({
      map: t.sheen_c,
      color: new THREE.Color(0.56, 0.15, 0.065),
      roughness: 0.85,
      normalMap: t.sheen_n,
      sheen: 1,
      sheenColor: new THREE.Color(0.36, 0.11, 0.05),
      sheenRoughness: 0.4,
    }),
  sheen__wood_Brown: (t) =>
    new THREE.MeshStandardMaterial({ map: t.swood_c, color: new THREE.Color(0.16, 0.085, 0.045), roughness: 0.45 }),
  sheen__metal: () => new THREE.MeshStandardMaterial({ color: new THREE.Color(0.28, 0.26, 0.23), metalness: 1, roughness: 0.35 }),
  pplant__base: (t) => new THREE.MeshStandardMaterial({ map: t.pot_c, normalMap: t.pot_n, roughness: 0.8 }),
  pplant__leaves: (t) =>
    new THREE.MeshStandardMaterial({
      map: t.pleaf_c,
      normalMap: t.pleaf_n,
      roughness: 0.5,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
    }),
};

export async function loadRoom(scene, onBytes, base = '') {
  const names = [
    'floor_c',
    'floor_n',
    'floor_r',
    'carpet_c',
    'carpet_n',
    'rug_c',
    'rug_n',
    'plaster_n',
    'concrete_c',
    'concrete_n',
    'concrete_r',
    'oak_c',
    'oak_n',
    'oak_r',
    'walnut_c',
    'marble_c',
    'felt_c',
    'felt_n',
    'fabric_c',
    'fabric_n',
    'pot_c',
    'pot_n',
    'sheen_c',
    'sheen_n',
    'sofa_n',
    'pleaf_c',
    'pleaf_n',
    'swood_c',
  ];
  const T = {},
    lm = {};
  const [json, chairJ, cityD, cityN, citySky] = await Promise.all([
    getJSON(base + 'room.json', onBytes),
    getJSON(base + 'chair.json', onBytes),
    tex(base + 'tex/city_day.webp', { srgb: true, repeat: false }),
    tex(base + 'tex/city_dusk.webp', { srgb: true, repeat: false }),
    tex(base + 'tex/city_sky.webp', { repeat: false }),
    ...names.map((n) =>
      tex(base + `tex/${n}.webp`, { srgb: n.endsWith('_c') }).then((t) => {
        T[n] = t;
        onBytes?.(2e5);
      }),
    ),
    ...['A_D', 'A_L', 'B_D', 'B_L'].map((n) =>
      tex(base + `tex/lm_${n}.jpg`, { srgb: true, repeat: false, aniso: 1 }).then((t) => {
        t.generateMipmaps = false;
        t.minFilter = THREE.LinearFilter;
        lm[n] = t;
        onBytes?.(1.5e6);
      }),
    ),
  ]);
  const buf = unb64(json.data),
    probes = new Probes(json.probes, json.layout.probes),
    M = json.mats;
  const glow = [],
    ceil = [],
    room = new THREE.Group();
  scene.add(room);

  const make = (e) => {
    const k = e.mat,
      d = M[k];
    let m;
    if (SPECIAL[k]) m = SPECIAL[k](T);
    else {
      m = new THREE.MeshStandardMaterial({ roughness: d.r ? 1 : (d.rough ?? 0.5), metalness: d.metal || 0 });
      m.color.setRGB(...(d.tint || [1, 1, 1]));
      if (d.c) m.map = T[d.c];
      if (d.r) m.roughnessMap = T[d.r];
      if (d.n) {
        m.normalMap = T[d.n];
        m.normalScale.setScalar(d.n === 'plaster_n' ? 0.13 : d.ns);
      }
      if (d.leaf) m.side = THREE.DoubleSide;
      if (d.emit || d.emit2) {
        m.emissive.copy(m.color);
        m.userData.e = d.emit ? (k === 'glowwarm' ? 5 : 7) : 0.85;
        if (d.emit) m.color.setScalar(0.02);
        glow.push(m);
      }
    }
    m.dithering = true;
    m.envMapIntensity = 1;
    patch(m, e.kind, {
      lmD: lm[e.atlas + '_D'],
      lmL: lm[e.atlas + '_L'],
      range: json.range,
      col: e.col !== undefined,
      mirror: k === 'floor',
      leaf: !!d?.leaf || k === 'pplant__leaves',
    });
    return m;
  };
  for (const e of json.meshes) {
    if (e.mat === 'sheen__label') continue;
    const m = new THREE.Mesh(geom(e, buf), make(e));
    m.name = e.name;
    m.matrixAutoUpdate = false;
    if (e.grp === 'arch' && e.mat === 'felt') m.material.color.multiplyScalar(0.3);
    m.castShadow = !M[e.mat]?.emit && e.mat !== 'floor' && e.name !== 'v__furn__paint' && e.name !== 'v__furn__gloss';
    m.receiveShadow = true;
    if (e.grp === 'ceil') ceil.push(m);
    if (e.mat === 'floor') room.userData.floor = m;
    room.add(m);
  }
  // task chair, one light set per chair because chairs move
  const cb = unb64(chairJ.data),
    cg = chairJ.meshes.map((e) => [e.mat, geom(e, cb)]);
  const chairMat = (k, ac, tint) => {
    const d = M[k],
      m = new THREE.MeshStandardMaterial({ roughness: d.rough ?? 0.5, metalness: d.metal || 0 });
    m.color.setRGB(...(k === 'fabric' && tint ? tint : d.tint));
    if (d.c) {
      m.map = T[d.c];
      m.normalMap = T[d.n];
      m.normalScale.setScalar(d.ns);
    }
    return patch(m, 'p', { ac, ao: true });
  };
  const makeChair = (tint) => {
    const g = new THREE.Group(),
      ac = cube6();
    g.userData.ac = ac;
    for (const [k, ge] of cg) {
      const m = new THREE.Mesh(ge, chairMat(k, ac, tint));
      m.castShadow = k !== 'steel';
      m.receiveShadow = true;
      g.add(m);
    }
    scene.add(g);
    return g;
  };

  // view outside: a rendered street panorama for day and dusk
  const sg = new THREE.SphereGeometry(70, 48, 24, 0, Math.PI, Math.PI / 4, Math.PI / 2);
  const view = new THREE.Mesh(
    sg,
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      // the buildings are a picture. The sky is calculated, with its real range of brightness and clouds that drift
      uniforms: { a: { value: cityD }, b: { value: cityN }, m: { value: citySky }, day: { value: 1 }, cloud: { value: 0 }, t: { value: 0 }, disc: { value: 1 }, S: { value: SUN.clone().negate() } },
      vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 d; uniform sampler2D a,b,m; uniform float day,cloud,t,disc; uniform vec3 S;
      float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float fb(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*n2(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
      vec3 sky(vec3 n, vec3 dusk){ float e=max(n.y,0.), c=max(dot(n,S),0.);
        vec3 k=mix(vec3(1.55,1.95,2.3),vec3(.2,.56,1.65),pow(min(e*1.25,1.),.52));
        float sunVis=disc*(1.-smoothstep(.15,.75,cloud));
        k+=vec3(1.,.86,.66)*(pow(c,7.)*.6+pow(c,48.)*2.2+pow(c,420.)*7.)*(1.-cloud*.75)+vec3(1.,.9,.75)*smoothstep(.99972,.99986,c)*42.*sunVis;
        vec3 w=mix(dusk,k,day);
        vec2 p=n.xz/(e+.16)*1.15+vec2(t*(.0042+.004*cloud),t*.0011); float f=fb(p+.35*fb(p*1.9));
        float v=clamp(smoothstep(.47-cloud*.35,.74-cloud*.22,f)+cloud*.45,0.,1.)*smoothstep(.015,.16,e), th=smoothstep(.5,.95,fb(p+S.xz*.16));
        vec3 lit=mix(vec3(3.7,3.65,3.55),vec3(1.5,1.7,2.05),th)+vec3(1.,.85,.62)*pow(c,9.)*(1.-th)*4.5*(1.-cloud*.85);
        lit=mix(lit,vec3(1.15,1.22,1.32),cloud*.72);
        return mix(w,mix(dusk*1.05+vec3(.05,.035,.04),lit,day),v*mix(.55,.95,day)); }
      void main(){ vec3 n=normalize(d);
      vec2 uv=vec2(.5-atan(n.x,n.z)/3.14159265, asin(n.y)/1.57079633+.5);
      vec3 c=mix(texture2D(b,uv).rgb*1.15, texture2D(a,uv).rgb*mix(3.2,1.65,cloud), day);
      c=mix(c,vec3(dot(c,vec3(.299,.587,.114)))*vec3(.92,.96,1.03),cloud*.45);
      float q=smoothstep(.01,.4,texture2D(m,uv).r); if(q>.004) c=mix(c,sky(n,texture2D(b,uv).rgb*1.15),q); gl_FragColor=vec4(c,1.); }`,
    }),
  );
  view.position.set(9, 1.7, 1);
  view.frustumCulled = false;
  scene.add(view);

  // glass partitions: reflection only, stronger at a grazing angle, with a faint manifestation band and optional window rain
  const gm = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { env: { value: null }, band: { value: 1 }, rain: { value: 0 }, time: { value: 0 }, uEnvPos: U.uEnvPos, uBoxMin: U.uBoxMin, uBoxMax: U.uBoxMax },
    vertexShader:
      'varying vec3 w,n; varying vec2 u; void main(){ u=uv; vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; n=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: `varying vec3 w,n; varying vec2 u; uniform samplerCube env; uniform float band,rain,time; uniform vec3 uEnvPos,uBoxMin,uBoxMax;
      float rh(vec2 p){ p=fract(p*vec2(127.1,311.7)); p+=dot(p,p+34.5); return fract(p.x*p.y); }
      float drops(vec2 p, float t){
        vec2 g=vec2(115.,16.), q=p*g; float id=floor(q.x), s=rh(vec2(id,7.3));
        float y=q.y+t*(1.4+s*1.6)+s*19., cy=floor(y), f=fract(y);
        float x=(fract(q.x)-.5)+sin(y*1.7+s*6.28)*.16;
        float drop=smoothstep(.19,.03,length(vec2(x,(f-.22)*3.8)));
        float trail=smoothstep(.09,.01,abs(x))*smoothstep(.22,.82,f)*smoothstep(.98,.55,f)*.45;
        return (drop+trail)*step(.38,rh(vec2(id,cy)));
      }
      void main(){ vec3 v=normalize(w-cameraPosition), N=normalize(n); float c=abs(dot(v,N)); vec3 r=reflect(v,N);
        vec3 s=mix(vec3(1e-4),r,step(1e-4,abs(r))), f=max((uBoxMax-w)/s,(uBoxMin-w)/s); vec3 b=w+r*min(min(f.x,f.y),f.z)-uEnvPos;
        float F=.05+.95*pow(1.-c,5.); vec3 e=textureCube(env,b).rgb;
        float bd=band*smoothstep(.0,.004,u.y-.345)*smoothstep(.0,.004,.40-u.y)*step(.35,fract(u.x*60.));
        float rn=rain>0.01?rain*(drops(u,time)+drops(u*1.7+vec2(.37,.19),time*.75)*.65):0.;
        float al=clamp(F+.025+bd*.32+rn*.22,0.,1.); gl_FragColor=vec4((e*F+vec3(.75)*bd*.2+vec3(.88,.93,1.)*rn*.26)/max(al,.001),al); }`,
  });
  const clear = gm.clone();
  clear.uniforms = { ...gm.uniforms, band: { value: 0 }, rain: { value: 0 } };
  const facade = gm.clone();
  facade.uniforms = { ...gm.uniforms, band: { value: 0 }, rain: { value: 0 }, time: { value: 0 } };
  const panes = [];
  const pane = (p, s, rz, band, mat) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s[0], s[1]), mat || (band ? gm : clear));
    m.position.set(p[0], p[2], -p[1]);
    m.rotation.y = rz;
    m.renderOrder = 3;
    scene.add(m);
    panes.push(m);
  };
  json.layout.glass.forEach((g) => pane(g.p, g.s, g.rz, g.band));
  pane([11.45, 0.01, 1.8], [22.9, 3.4], 0, 0, facade);

  // motorized glare-control solar roller blinds along the 12 south window bays (1 single draw call)
  const blindMat = new THREE.MeshStandardMaterial({
      color: 0x3b4044,
      roughness: 0.92,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    }),
    bPos = [],
    bNrm = [],
    bIdx = [];
  for (let i = 0; i < 12; i++) {
    const x0 = (i + 0.5) * 1.5 - 0.71,
      x1 = x0 + 1.42,
      b = i * 4;
    bPos.push(x0, -2.05, 0, x1, -2.05, 0, x1, 0, 0, x0, 0, 0);
    bNrm.push(0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1);
    bIdx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.Float32BufferAttribute(bPos, 3));
  bg.setAttribute('normal', new THREE.Float32BufferAttribute(bNrm, 3));
  bg.setIndex(bIdx);
  const blinds = new THREE.Mesh(bg, blindMat);
  blinds.position.set(0, 3.48, -0.118);
  blinds.scale.y = 0.001;
  blinds.visible = false;
  scene.add(blinds);
  let blindK = 0;
  const setBlinds = (target, dt) => {
    blindK += (target - blindK) * (1 - Math.exp(-2.8 * (dt || 0.016)));
    blinds.visible = blindK > 0.015;
    if (blinds.visible) blinds.scale.y = Math.max(0.001, blindK);
  };

  // sunlight: real time, so people and chairs cast true shadows through the window frames
  const sun = new THREE.DirectionalLight(new THREE.Color(1, 0.89, 0.74), 8.5);
  sun.position
    .copy(SUN)
    .multiplyScalar(-24)
    .add(new THREE.Vector3(11.45, 1.5, -5));
  sun.target.position.set(11.45, 1.5, -5);
  scene.add(sun, sun.target);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.012;
  sun.shadow.radius = 2.2;
  const sc = sun.shadow.camera;
  Object.assign(sc, { left: -13.4, right: 13.4, top: 7.1, bottom: -6.5, near: 4, far: 44 });
  sc.updateProjectionMatrix();

  // unseen boxes outside the shell, so no sunlight slips through its corners
  const block = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, shadowSide: THREE.DoubleSide });
  for (const [x, y, z, w, h, d] of [
    [11.6, 3.95, -5.5, 24.6, 0.7, 11.9],
    [23.27, 1.8, -2.4, 0.7, 5.2, 5.6],
    [21.75, 1.8, -8, 0.7, 5.2, 6.4],
    [20.5, 1.8, -4.82, 5, 4.4, 0.1],
    [18.05, 1.8, -8.5, 0.1, 4.4, 5],
    [-0.35, 1.8, -5.5, 0.7, 4.4, 11.4],
    [9, 1.8, -11.35, 19.4, 4.4, 0.7],
  ]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), block);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.renderOrder = -1;
    scene.add(m);
  }

  const door = entrance(scene, probes),
    thin = [];
  scene.traverse((o) => {
    if (o.isMesh && (o.material.transparent || o.material.alphaTest || o.material.colorWrite === false)) thin.push(o);
  });
  return { door, thin, json, layout: json.layout, probes, room, ceil, glow, makeChair, sun, view, glass: gm, facade, panes, setBlinds, tex: T };
}
