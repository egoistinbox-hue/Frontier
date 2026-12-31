import * as T from "three";
import { rng } from "./plan";
export function materials() {
  const r = rng(532),
    canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 62000; i++) {
    ctx.fillStyle = `rgba(30,15,0,${r() * 0.36})`;
    ctx.fillRect(r() * 512, r() * 512, 1 + r() ** 4 * 21, 1 + r() * 2);
  }
  const map = new T.CanvasTexture(canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(2, 2);
  map.anisotropy = 4;
  const mat = new T.MeshLambertMaterial({ map });
  mat.onBeforeCompile = (s) => {
    s.vertexShader =
      "varying float occlusion;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
 occlusion=0.7+0.3*smoothstep(-.5,.0,position.y);`,
      );
    s.fragmentShader =
      "varying float occlusion;\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
 diffuseColor.rgb*=occlusion;`,
      );
  };
  const leaves = document.createElement("canvas");
  leaves.width = leaves.height = 256;
  const l = leaves.getContext("2d")!;
  for (let i = 0; i < 75; i++) {
    const a = r() * 6.28,
      d = r() ** 0.65 * 105,
      x = 128 + Math.cos(a) * d,
      y = 128 + Math.sin(a) * d;
    for (let j = 0; j < 48; j++) {
      const f = 100 + r() * 155;
      l.fillStyle = `rgb(${f},${f},${f})`;
      l.beginPath();
      l.ellipse(
        x + r() * 42 - 21,
        y + r() * 42 - 21,
        2 + r() * 5,
        1 + r() * 3,
        r() * 6,
        0,
        Math.PI * 2,
      );
      l.fill();
    }
  }
  const leaf = new T.MeshLambertMaterial({
    map: new T.CanvasTexture(leaves),
    alphaTest: 0.34,
    side: T.DoubleSide,
  });
  const glow = new T.ShaderMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    vertexShader: `varying vec2 coord;void main(){coord=uv-.5;vec4 v=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);v.xy+=position.xy*2.7;v.z+=.35;gl_Position=projectionMatrix*v;}`,
    fragmentShader: `varying vec2 coord;void main(){gl_FragColor=vec4(1.,.29,.032,pow(max(0.,1.-2.*length(coord)),4.)*.62);}`,
  });
  return { mat, leaf, glow };
}
