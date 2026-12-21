// A tiny globe for the logo: one WebGL2 shader ray-casts a textured sphere with a soft atmosphere, and a 2D
// canvas on top draws the dashed flight path and arrival rings. About 6 KB instead of a 3D engine (~0.6 MB).
// Units: the globe's radius is 1; a view is {lat, lng, altitude} with the camera (1 + altitude) from the centre,
// looking at it with a 50° field of view, like a common 3D globe camera.

export type View = { lat: number; lng: number; altitude: number };
export type Pt = { lat: number; lng: number; alt: number };
type V3 = [number, number, number];

const FOV_TAN = Math.tan((25 * Math.PI) / 180);
const rad = (d: number) => (d * Math.PI) / 180;
const dir = (lat: number, lng: number): V3 => [Math.cos(rad(lat)) * Math.sin(rad(lng)), Math.sin(rad(lat)), Math.cos(rad(lat)) * Math.cos(rad(lng))];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const norm = (a: V3) => scale(a, 1 / Math.hypot(a[0], a[1], a[2]));
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

const VERT = `#version 300 es
in vec2 p; out vec2 vNdc;
void main(){ vNdc = p; gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAG = `#version 300 es
precision highp float;
uniform vec3 uC, uR, uU, uF, uAtmo;
uniform float uTan, uAtmoAlt;
uniform sampler2D uTex;
in vec2 vNdc; out vec4 o;
const float PI = 3.14159265;
void main(){
  vec3 d = normalize(uF + (uR * vNdc.x + uU * vNdc.y) * uTan);
  float b = dot(uC, d);
  float h = b * b - (dot(uC, uC) - 1.0);
  float t = -b - sqrt(max(h, 0.0));
  if (h > 0.0 && t > 0.0) {
    vec3 n = uC + d * t;
    vec2 uv = vec2(atan(n.x, n.z) / (2.0 * PI) + 0.5, 0.5 - asin(clamp(n.y, -1.0, 1.0)) / PI);
    // Mipmap level from a copy of uv without the jump at the date line, so no seam is drawn there.
    vec2 uv2 = vec2(fract(uv.x + 0.5) - 0.5, uv.y);
    vec2 dx = dFdx(uv), dy = dFdy(uv), dx2 = dFdx(uv2), dy2 = dFdy(uv2);
    if (abs(dx2.x) + abs(dy2.x) < abs(dx.x) + abs(dy.x)) { dx = dx2; dy = dy2; }
    vec3 col = textureGrad(uTex, uv, dx, dy).rgb;
    float lam = max(dot(n, -d), 0.0);
    col *= 0.78 + 0.3 * lam;
    col = mix(col, uAtmo * 0.92, pow(1.0 - lam, 2.5) * 0.3);
    o = vec4(col, 1.0);
  } else {
    // Atmosphere: a glow just outside the rim, fading out over uAtmoAlt.
    float miss = length(uC + d * max(-b, 0.0));
    float g = clamp(1.0 - (miss - 1.0) / uAtmoAlt, 0.0, 1.0);
    float a = pow(g, 3.0) * 0.55;
    vec3 c = mix(vec3(1.0), uAtmo, 0.55);
    o = vec4(c * a, a);
  }
}`;

export type TinyGlobe = {
  setSize(px: number): void;
  setView(v: View, ms?: number): void;
  /** Screen position (CSS px) of a point and whether the globe hides it. */
  project(p: Pt): { x: number; y: number; visible: boolean };
  setPath(points: Pt[] | null): void;
  setRing(at: { lat: number; lng: number } | null): void;
  render(now: number): void;
  destroy(): void;
};

export async function createTinyGlobe(host: HTMLElement, textureUrl: string, atmo = "#A9CBDA", atmoAlt = 0.14): Promise<TinyGlobe | null> {
  const gl3 = document.createElement("canvas");
  const over = document.createElement("canvas");
  for (const c of [gl3, over]) c.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
  const gl = gl3.getContext("webgl2", { premultipliedAlpha: true, alpha: true, antialias: false });
  const ctx = over.getContext("2d");
  if (!gl || !ctx) return null;

  const shader = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
    return s;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = (n: string) => gl.getUniformLocation(prog, n);
  const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as V3;
  gl.uniform3fv(u("uAtmo"), hex(atmo));
  gl.uniform1f(u("uAtmoAlt"), atmoAlt);
  gl.uniform1f(u("uTan"), FOV_TAN);

  const img = new Image();
  img.decoding = "async";
  img.src = textureUrl;
  await img.decode();
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
  if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  host.append(gl3, over);

  let size = 0;
  let dpr = 1;
  let view: View = { lat: 0, lng: 0, altitude: 2 };
  let tween: { from: View; to: View; start: number; ms: number } | null = null;
  let path: Pt[] | null = null;
  let ring: { lat: number; lng: number; since: number } | null = null;
  let cam = { C: [0, 0, 3] as V3, R: [1, 0, 0] as V3, U: [0, 1, 0] as V3, F: [0, 0, -1] as V3 };

  const setCamera = (v: View) => {
    const C = scale(dir(v.lat, v.lng), 1 + v.altitude);
    const F = norm(scale(C, -1));
    const R = norm(cross(F, [0, 1, 0]));
    cam = { C, R, U: cross(R, F), F };
  };
  setCamera(view);

  const project = (p: Pt) => {
    const P = scale(dir(p.lat, p.lng), 1 + p.alt);
    const v = sub(P, cam.C);
    const z = dot(v, cam.F);
    const x = ((dot(v, cam.R) / (z * FOV_TAN) + 1) / 2) * size;
    const y = ((1 - dot(v, cam.U) / (z * FOV_TAN)) / 2) * size;
    // Hidden when the line of sight meets the globe before the point.
    const len = Math.hypot(v[0], v[1], v[2]);
    const d = scale(v, 1 / len);
    const b = dot(cam.C, d);
    const h = b * b - (dot(cam.C, cam.C) - 1);
    const visible = z > 0 && (h <= 0 || -b - Math.sqrt(h) >= len - 1e-3);
    return { x, y, visible };
  };

  const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

  return {
    setSize(px) {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      size = px;
      for (const c of [gl3, over]) {
        c.width = Math.round(px * dpr);
        c.height = Math.round(px * dpr);
      }
      gl.viewport(0, 0, gl3.width, gl3.height);
    },
    setView(v, ms = 0) {
      if (!ms) {
        tween = null;
        view = v;
        setCamera(v);
        return;
      }
      // The short way round in longitude.
      const to = { ...v, lng: view.lng + ((((v.lng - view.lng) % 360) + 540) % 360) - 180 };
      tween = { from: { ...view }, to, start: performance.now(), ms };
    },
    project,
    setPath(points) {
      path = points;
    },
    setRing(at) {
      if (!at) ring = null;
      else if (!ring || ring.lat !== at.lat || ring.lng !== at.lng) ring = { ...at, since: performance.now() };
    },
    render(now) {
      if (tween) {
        const t = Math.min(1, (now - tween.start) / tween.ms);
        const e = easeInOut(t);
        const { from, to } = tween;
        view = { lat: from.lat + (to.lat - from.lat) * e, lng: from.lng + (to.lng - from.lng) * e, altitude: from.altitude + (to.altitude - from.altitude) * e };
        if (t >= 1) tween = null;
        setCamera(view);
      }
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform3fv(u("uC"), cam.C);
      gl.uniform3fv(u("uR"), cam.R);
      gl.uniform3fv(u("uU"), cam.U);
      gl.uniform3fv(u("uF"), cam.F);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      const unit = size / 400;
      if (path) {
        // Dashes: every other step of the path, like a stitched route line.
        ctx.strokeStyle = "rgba(201,143,0,0.9)";
        ctx.lineWidth = 1.1 * unit;
        ctx.lineCap = "round";
        ctx.beginPath();
        const pts = path.map(project);
        for (let i = 0; i < pts.length - 1; i += 2) {
          const a = pts[i]!;
          const b = pts[i + 1]!;
          if (!a.visible || !b.visible) continue;
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
        }
        ctx.stroke();
      }
      if (ring) {
        // Arrival rings: grow to 4° over a second, a new one every 0.9 s, fading as they grow.
        const age = now - ring.since;
        ctx.lineWidth = 1.5 * unit;
        for (let k = 0; k * 900 <= age; k++) {
          const t = (age - k * 900) / 1000;
          if (t > 1) continue;
          const r = 4 * t;
          ctx.strokeStyle = `rgba(201,143,0,${1 - t})`;
          ctx.beginPath();
          for (let s = 0; s <= 32; s++) {
            const ang = (s / 32) * Math.PI * 2;
            const lat = ring.lat + r * Math.sin(ang);
            const lng = ring.lng + (r * Math.cos(ang)) / Math.max(0.2, Math.cos(rad(ring.lat)));
            const q = project({ lat, lng, alt: 0 });
            if (s === 0) ctx.moveTo(q.x, q.y);
            else ctx.lineTo(q.x, q.y);
          }
          ctx.stroke();
        }
      }
    },
    destroy() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      gl3.remove();
      over.remove();
    },
  };
}
