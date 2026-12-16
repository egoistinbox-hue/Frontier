import { T, V, scene, camera, r, controls, grid } from './stage.js?v=54';
import { GAITS, footPose, solveLeg, motionPose, groundSpeed } from './bisonMotion.js?v=55';
import { makeRig, skinWeights, resetRig, correctRestStance } from './bisonRig.js?v=55';

const [binary, color, normal, orm] = await Promise.all([
  fetch('bison.bin').then((response) => { if (!response.ok) throw Error('Bison geometry failed to load'); return response.arrayBuffer(); }),
  new T.TextureLoader().loadAsync('bison-color.jpg'),
  new T.TextureLoader().loadAsync('bison-normal.jpg'),
  new T.TextureLoader().loadAsync('bison-orm.jpg'),
]);
const [count, indexCount] = new Uint32Array(binary, 0, 2);
const geometry = new T.BufferGeometry();
const position = new Float32Array(binary, 8, count * 3);
const normals = new Float32Array(binary, 8 + count * 12, count * 3);
const uv = new Float32Array(binary, 8 + count * 24, count * 2);
const indices = new Uint32Array(binary, 8 + count * 32, indexCount);
correctRestStance(position);
geometry.setAttribute('position', new T.BufferAttribute(position, 3));
geometry.setAttribute('normal', new T.BufferAttribute(normals, 3));
geometry.setAttribute('uv', new T.BufferAttribute(uv, 2));
geometry.setAttribute('uv1', new T.BufferAttribute(uv, 2));
geometry.setIndex(new T.BufferAttribute(indices, 1));
// The optimizer flips Blender UVs to match the packed image orientation (no GPU flip).
for (const texture of [color, normal, orm]) { texture.flipY = false; texture.anisotropy = Math.min(r.capabilities.getMaxAnisotropy(), 8); }
color.colorSpace = T.SRGBColorSpace;
const material = new T.MeshStandardMaterial({ map: color, normalMap: normal, normalScale: new T.Vector2(0.36, 0.36), roughnessMap: orm, roughness: 0.91, metalness: 0, aoMap: orm, aoMapIntensity: 0.65, side: T.DoubleSide });
const model = new T.Group(); model.name = 'American bison'; scene.add(model);
const rig = makeRig(T, model);
const skin = skinWeights(position, rig);
geometry.setAttribute('skinIndex', new T.Uint16BufferAttribute(skin.indices, 4));
geometry.setAttribute('skinWeight', new T.Float32BufferAttribute(skin.weights, 4));
const mesh = new T.SkinnedMesh(geometry, material); mesh.name = 'Drive Bison / textured mesh'; mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; model.add(mesh);
model.scale.setScalar(2.75); model.updateMatrixWorld(true); mesh.bind(rig.skeleton);

scene.background = new T.Color(0xe5d5b9); scene.fog.color.copy(scene.background); scene.fog.density = 0.055;
grid.material.opacity = 0.32;
r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.08;
for (const object of scene.children) if (object.isDirectionalLight) { object.position.set(-3, 6, 4); object.intensity = 2.45; object.shadow.mapSize.set(1024, 1024); }
const fill = new T.DirectionalLight(0xb5d9ff, 0.72); fill.position.set(3, 3, -4); scene.add(fill);

const shadowCanvas = document.createElement('canvas'); shadowCanvas.width = shadowCanvas.height = 96;
const shadowContext = shadowCanvas.getContext('2d'); const shadowGradient = shadowContext.createRadialGradient(48, 48, 3, 48, 48, 47);
shadowGradient.addColorStop(0, 'rgba(35,23,13,.62)'); shadowGradient.addColorStop(0.48, 'rgba(35,23,13,.24)'); shadowGradient.addColorStop(1, 'rgba(35,23,13,0)'); shadowContext.fillStyle = shadowGradient; shadowContext.fillRect(0, 0, 96, 96);
const shadowTexture = new T.CanvasTexture(shadowCanvas);
const shadow = new T.Mesh(new T.PlaneGeometry(3.45, 1.75).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false })); shadow.position.y = 0.012; shadow.renderOrder = 1; scene.add(shadow);

const dustCount = 56, dustPositions = new Float32Array(dustCount * 3), dust = [];
for (let i = 0; i < dustCount; i++) { dustPositions[i * 3 + 1] = -10; dust.push({ life: 0, vx: 0, vy: 0, vz: 0 }); }
const dustGeometry = new T.BufferGeometry(); dustGeometry.setAttribute('position', new T.BufferAttribute(dustPositions, 3));
const dustMaterial = new T.PointsMaterial({ map: shadowTexture, color: 0xb98d59, size: 0.12, transparent: true, opacity: 0.28, depthWrite: false, sizeAttenuation: true });
const dustPoints = new T.Points(dustGeometry, dustMaterial); dustPoints.frustumCulled = false; model.add(dustPoints); let dustCursor = 0;

const info = document.createElement('div'); info.id = 'bisonInfo'; info.innerHTML = '<small>10 / AMERICAN BISON</small><strong id="bisonMode">WALK</strong><span id="bisonDetail"></span><div id="bisonHelp">DRAG / ORBIT · SCROLL / ZOOM · SPACE / PAUSE</div><div id="bisonRig">27 BONE DRIVERS · 65K TRIANGLES</div>'; document.body.append(info);
const reference = document.createElement('div'); reference.id = 'bisonReference'; reference.hidden = true; reference.setAttribute('role', 'dialog'); reference.setAttribute('aria-modal', 'true'); reference.setAttribute('aria-labelledby', 'bisonReferenceTitle'); reference.innerHTML = '<section><button id="bisonClose" aria-label="Close reference">×</button><small>ANIMATION REFERENCE / 1887</small><h2 id="bisonReferenceTitle">Buffalo galloping</h2><img src="bison-reference.jpg" alt="Eadweard Muybridge’s 1887 motion study of a galloping bison"><p>Muybridge, <i>Animal Locomotion</i>, Plate 700. The hind pair lands before the fore pair; the body and head settle into each stride. The walk uses a four-beat lateral sequence and the trot uses diagonal pairs.</p><p><a href="https://commons.wikimedia.org/wiki/File:Muybridge_Buffalo_galloping.gif" target="_blank" rel="noreferrer">Boston Public Library / Wikimedia Commons · public domain ↗</a><br><a href="https://www.natureinstitute.org/in-context-45/craig-holdrege/american-bison" target="_blank" rel="noreferrer">Bison form and posture reference ↗</a></p></section>'; document.body.append(reference);

const modes = ['Idle', 'Walk', 'Trot', 'Gallop', 'Graze', 'Charge', 'Drive'];
const descriptions = {
  Idle: 'Breathing · head and ear flicks · relaxed tail', Walk: 'Four-beat lateral gait · planted hooves · weight transfer', Trot: 'Diagonal pairs · spring in the back · clear suspension', Gallop: 'Asymmetric stride · hind pair then fore pair · airborne phase', Graze: 'Lowered head · chewing jaw · subtle weight shifts', Charge: 'Low head · raised tail · powerful asymmetric gallop', Drive: 'WASD / arrows to steer · Shift for gallop · S to reverse',
};
let mode = 1, t = 0, run = true, rate = 1, last = performance.now(), heading = 0, driveSpeed = 0, travel = 0, driveTime = 0, driveDirection = 1, referenceWasRunning = false, currentView = 'perspective';
const keys = new Set(), priorGrounded = [true, true, true, true];
const modeButtons = [];
function gaitName() { return mode === 6 ? (driveSpeed === 0 ? 'idle' : (keys.has('ShiftLeft') || keys.has('ShiftRight')) && driveSpeed > 0 ? 'gallop' : 'walk') : modes[mode].toLowerCase(); }
function button(label, fn) { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.onclick = fn; buttons.append(b); return b; }
function view(which = currentView) {
  currentView = which;
  for (const [label, name] of [['Side', 'side'], ['Perspective', 'perspective'], ['Front', 'front'], ['Rear', 'rear']]) { const b = [...buttons.children].find((entry) => entry.textContent === label); if (b) { b.classList.toggle('on', name === which); b.setAttribute('aria-pressed', String(name === which)); } }
  const factor = Math.max(1, 0.92 / camera.aspect), center = model.position.clone().add(new V(-0.10, 0.88, 0));
  const offsets = { perspective: [-3.05, 1.45, 4.35], side: [0, 0.65, 5.25], front: [-5.15, 0.65, 0.05], rear: [4.3, 0.75, 0] };
  controls.target.copy(center); camera.position.copy(center).add(new V(...offsets[which]).multiplyScalar(factor)); controls.update();
}
function select(i) {
  mode = i; t = 0; travel = 0; driveTime = 0; driveDirection = 1; driveSpeed = 0; heading = 0; model.position.set(0, 0, 0); model.rotation.set(0, 0, 0); shadow.position.set(0, 0.012, 0); shadow.rotation.y = 0; grid.position.x = 0; keys.clear(); priorGrounded.fill(true); resetRig(rig);
  seek.hidden = i === 6; seek.max = 600; run = true; play.textContent = 'Ⅱ Pause';
  modeButtons.forEach((b, j) => { b.classList.toggle('on', j === i); b.setAttribute('aria-pressed', String(j === i)); }); bisonMode.textContent = modes[i].toUpperCase(); bisonDetail.textContent = descriptions[modes[i]]; bisonHelp.textContent = i === 6 ? 'WASD / ARROWS · SHIFT / GALLOP · SPACE / PAUSE' : 'DRAG / ORBIT · SCROLL / ZOOM · SPACE / PAUSE'; view();
}
modes.forEach((name, i) => modeButtons.push(button(name, () => select(i))));
button('Side', () => view('side')); button('Perspective', () => view('perspective')); button('Front', () => view('front')); button('Rear', () => view('rear'));
addEventListener('resize', () => view());
button('Reference', () => { reference.hidden = false; referenceWasRunning = run; if (run) play.click(); bisonClose.focus(); });
function closeReference() { reference.hidden = true; if (referenceWasRunning && !run) play.click(); [...buttons.children].find((b) => b.textContent === 'Reference')?.focus(); }
bisonClose.onclick = closeReference; reference.onclick = (e) => { if (e.target === reference) closeReference(); };
play.onclick = () => { run = !run; play.textContent = run ? 'Ⅱ Pause' : '▶ Play'; };
speed.onclick = () => { rate = rate === 1 ? 0.5 : rate === 0.5 ? 0.25 : 1; speed.textContent = rate + '×'; };
seek.oninput = () => { if (run) play.click(); t = Number(seek.value) / 100; animate(0); model.updateMatrixWorld(true); rig.skeleton.update(); };
addEventListener('keydown', (e) => { if (e.code === 'Escape' && !reference.hidden) { closeReference(); return; } if (e.code === 'Space' && e.target.tagName !== 'INPUT') { e.preventDefault(); play.click(); } if (mode === 6 && ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'].includes(e.code)) { e.preventDefault(); keys.add(e.code); } });
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear());

function spawnDust(leg, pose) {
  for (let i = 0; i < 3; i++) {
    const p = dust[dustCursor], k = dustCursor * 3; dustCursor = (dustCursor + 1) % dustCount;
    p.life = 0.48 + Math.random() * 0.22; p.vx = 0.08 + Math.random() * 0.10; p.vy = 0.08 + Math.random() * 0.12; p.vz = (Math.random() - 0.5) * 0.13;
    dustPositions[k] = leg.foot.x + pose.x; dustPositions[k + 1] = 0.02; dustPositions[k + 2] = leg.foot.z + (Math.random() - 0.5) * 0.045;
  }
}
function updateDust(dt) {
  for (let i = 0; i < dustCount; i++) {
    const p = dust[i], k = i * 3;
    if (p.life > 0) { p.life -= dt; dustPositions[k] += p.vx * dt; dustPositions[k + 1] += p.vy * dt; dustPositions[k + 2] += p.vz * dt; p.vy -= dt * 0.18; if (p.life <= 0) dustPositions[k + 1] = -10; }
  }
  dustGeometry.attributes.position.needsUpdate = true;
}
function animate(dt) {
  let gait = modes[mode].toLowerCase();
  if (mode === 6) {
    const forward = Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown'));
    const turn = Number(keys.has('KeyA') || keys.has('ArrowLeft')) - Number(keys.has('KeyD') || keys.has('ArrowRight'));
    const fast = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const target = forward * (fast && forward > 0 ? groundSpeed('gallop', model.scale.x) : groundSpeed('walk', model.scale.x) * (forward < 0 ? 0.55 : 1));
    driveSpeed += (target - driveSpeed) * Math.min(1, dt * 4);
    if (Math.abs(driveSpeed) < 0.015) driveSpeed = 0;
    if (driveSpeed) { driveDirection = Math.sign(driveSpeed); heading += turn * dt * 1.25 * driveDirection; }
    const dx = -Math.cos(heading) * driveSpeed * dt, dz = Math.sin(heading) * driveSpeed * dt;
    model.position.x += dx; model.position.z += dz; model.rotation.y = heading; shadow.position.x = model.position.x; shadow.position.z = model.position.z; shadow.rotation.y = heading;
    controls.target.x += dx; controls.target.z += dz; camera.position.x += dx; camera.position.z += dz;
    gait = driveSpeed === 0 ? 'idle' : fast && driveSpeed > 0 ? 'gallop' : 'walk';
    const speed = groundSpeed(gait, model.scale.x);
    if (speed) driveTime += dt * Math.abs(driveSpeed) / speed;
  }
  const motionTime = mode === 6 && gait !== 'idle' ? driveTime : t;
  const pose = motionPose(gait, motionTime);
  resetRig(rig);
  rig.root.position.y = pose.bob;
  rig.root.rotation.z = pose.pitch;
  rig.chest.scale.y = 1 + 0.008 * Math.sin(t * 1.45);
  rig.pelvis.rotation.z = pose.moving ? 0.015 * Math.sin(motionTime / (GAITS[gait].period) * Math.PI * 2 + 0.7) : 0;
  rig.neck.rotation.z = gait === 'graze' ? 0.28 : 0.025 * Math.sin(t * 1.2);
  rig.head.rotation.z = pose.headPitch; rig.head.rotation.y = pose.headYaw;
  if (gait === 'graze') { rig.neck.position.y -= 0.06; rig.head.position.y -= 0.14; }
  rig.jaw.rotation.z = pose.chew;
  rig.earLeft.rotation.y = pose.ears[0]; rig.earRight.rotation.y = -pose.ears[1];
  rig.tail1.rotation.z = pose.tail; rig.tail2.rotation.z = pose.tail * 0.42; rig.tail3.rotation.z = pose.tail * 0.28;
  rig.tail1.rotation.y = pose.tailSwish; rig.tail2.rotation.y = pose.tailSwish * 0.72; rig.tail3.rotation.y = pose.tailSwish * 0.52;
  model.updateMatrixWorld(true);
  rig.legs.forEach((leg, i) => {
    const p = footPose(gait, motionTime, i, 0, driveDirection);
    const parent = leg.front ? rig.chest : rig.pelvis;
    const local = (point) => ({ x: point.x - parent.position.x, y: point.y - parent.position.y, z: point.z - parent.position.z });
    const target = model.localToWorld(new V(leg.foot.x + p.x, leg.foot.y + p.y, leg.foot.z));
    parent.worldToLocal(target);
    const flex = p.grounded ? 0 : -0.18 * p.swing;
    const angles = solveLeg(local(leg.hip), local(leg.knee), local(leg.ankle), local(leg.foot), target, flex, leg.front ? p.x * 0.20 : 0);
    leg.upper.position.x += angles.shift.x; leg.upper.position.y += angles.shift.y;
    const parentPitch = pose.pitch + (leg.front ? 0 : rig.pelvis.rotation.z);
    leg.upper.rotation.z = angles.upper; leg.lower.rotation.z = angles.lower; leg.ankleBone.rotation.z = angles.ankle;
    leg.hoof.rotation.z = angles.foot - parentPitch;
    if (dt && p.grounded && !priorGrounded[i] && (gait === 'gallop' || gait === 'charge')) spawnDust(leg, p);
    priorGrounded[i] = p.grounded;
  });
  if (dt) updateDust(dt);
  if (pose.moving && mode !== 6) { travel = motionTime * groundSpeed(gait, model.scale.x); grid.position.x = travel % 0.4; }
  state.textContent = modes[mode].toUpperCase() + ' / ' + (mode === 6 ? (gait === 'idle' ? 'WASD TO DRIVE' : gait.toUpperCase() + ' · ' + Math.abs(driveSpeed).toFixed(1) + ' M/S') : t.toFixed(2) + ' S');
  if (mode !== 6) seek.value = (t % 6) * 100;
}
select(1);
window.frontierBison = { model, mesh, rig, get mode() { return modes[mode]; }, get time() { return t; }, get running() { return run; }, sample(time) { if (mode === 6) driveTime = time; else t = time; animate(0); model.updateMatrixWorld(true); rig.skeleton.update(); }, get driveSpeed() { return driveSpeed; }, get direction() { return driveDirection; }, get motionTime() { return mode === 6 && gaitName() !== 'idle' ? driveTime : t; }, get gait() { return gaitName(); } };
r.setAnimationLoop((now) => { const dt = run ? Math.min(0.1, (now - last) * 0.001) * rate : 0; last = now; t += dt; animate(dt); controls.update(); r.render(scene, camera); });
