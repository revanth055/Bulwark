import { useEffect, useRef } from "react";

interface LiquidGlassCanvasProps {
  imageUrl: string;
  dark: boolean;
  onReady?: (active: boolean) => void;
}

const MAX_RECTS = 18;
const SELECTOR = ".brand-pill, .top-right-pill, .glass-dock, .panel, .limit-card, .policy-rules-bar, .dialog";

const VERT_SRC = `#version 300 es
precision highp float;
const vec2 POS[3] = vec2[3](
  vec2(-1.0, -1.0),
  vec2( 3.0, -1.0),
  vec2(-1.0,  3.0)
);
out vec2 vUv;
void main() {
  vec2 p = POS[gl_VertexID];
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}
`;

const FRAG_SRC = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uBg;
uniform vec2 uRes;
uniform vec2 uImgSize;
uniform vec2 uMouse;
uniform float uDark;
uniform int uCount;
uniform vec4 uRects[${MAX_RECTS}];  // x, y (top-left px), w, h
uniform float uRadii[${MAX_RECTS}]; // corner radius px

vec2 coverUv(vec2 px) {
  vec2 uv = px / uRes;
  uv.y = 1.0 - uv.y;
  float screenAsp = uRes.x / max(uRes.y, 1.0);
  float imgAsp = uImgSize.x / max(uImgSize.y, 1.0);
  vec2 s = vec2(1.0);
  if (screenAsp > imgAsp) {
    s.y = imgAsp / screenAsp;
  } else {
    s.x = screenAsp / imgAsp;
  }
  return (uv - 0.5) * s + 0.5;
}

float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}

vec3 sampleBlurred(vec2 px, float radiusPx) {
  // 12-tap Vogel disk blur for smooth frosted glass
  vec3 acc = vec3(0.0);
  const float GOLDEN = 2.39996323;
  for (int i = 0; i < 12; i++) {
    float fi = float(i) + 0.5;
    float r = sqrt(fi / 12.0) * radiusPx;
    float a = fi * GOLDEN;
    vec2 off = vec2(cos(a), sin(a)) * r;
    vec2 suv = clamp(coverUv(px + off), vec2(0.001), vec2(0.999));
    acc += texture(uBg, suv).rgb;
  }
  return acc / 12.0;
}

vec3 saturateColor(vec3 c, float s) {
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  return mix(vec3(l), c, s);
}

void main() {
  // Convert gl_FragCoord (bottom-left origin) to CSS px (top-left origin)
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);

  // Crisp background outside glass
  vec3 bgCol = texture(uBg, clamp(coverUv(px), vec2(0.001), vec2(0.999))).rgb;

  // Soft vertical legibility veil over bright alpine sky
  float vig = smoothstep(0.0, 1.0, px.y / max(uRes.y, 1.0));
  vec3 veilCol = mix(vec3(0.06, 0.08, 0.14), vec3(0.03, 0.04, 0.08), uDark);
  float veilAmt = mix(0.20 + 0.10 * vig, 0.44 + 0.14 * vig, uDark);
  vec3 col = mix(bgCol, veilCol, veilAmt);

  // Subtle ambient drop shadows outside glass panels
  float shadow = 0.0;
  for (int i = 0; i < ${MAX_RECTS}; i++) {
    if (i >= uCount) break;
    vec4 r = uRects[i];
    vec2 halfSz = r.zw * 0.5;
    vec2 center = r.xy + halfSz;
    float rad = min(uRadii[i], min(halfSz.x, halfSz.y));
    float d = sdRoundBox(px - (center + vec2(0.0, 6.0)), halfSz, rad);
    shadow = max(shadow, exp(-max(d, 0.0) * 0.075) * smoothstep(26.0, 0.0, d));
  }
  col *= (1.0 - shadow * mix(0.18, 0.34, uDark));

  // Evaluate topmost glass shape containing this pixel
  int hit = -1;
  float hitD = 1e6;
  vec2 hitLocal = vec2(0.0);
  vec2 hitHalf = vec2(1.0);
  float hitRad = 0.0;

  for (int i = 0; i < ${MAX_RECTS}; i++) {
    if (i >= uCount) break;
    vec4 r = uRects[i];
    vec2 halfSz = r.zw * 0.5;
    vec2 center = r.xy + halfSz;
    float rad = min(uRadii[i], min(halfSz.x, halfSz.y));
    vec2 local = px - center;
    float d = sdRoundBox(local, halfSz, rad);
    if (d <= 0.5) {
      hit = i;
      hitD = d;
      hitLocal = local;
      hitHalf = halfSz;
      hitRad = rad;
    }
  }

  if (hit >= 0) {
    float inside = max(-hitD, 0.0);
    float bezel = min(28.0, min(hitHalf.x, hitHalf.y) * 0.48);
    float t = clamp(inside / max(bezel, 1.0), 0.0, 1.0);

    // Analytic SDF gradient for curved bevel normal
    float eps = 1.0;
    float dx = sdRoundBox(hitLocal + vec2(eps, 0.0), hitHalf, hitRad) - sdRoundBox(hitLocal - vec2(eps, 0.0), hitHalf, hitRad);
    float dy = sdRoundBox(hitLocal + vec2(0.0, eps), hitHalf, hitRad) - sdRoundBox(hitLocal - vec2(0.0, eps), hitHalf, hitRad);
    vec2 norm = normalize(vec2(dx, dy) + vec2(1e-5));

    // Curved Apple-like convex lens displacement concentrated at rim
    float curve = sqrt(max(0.0, 1.0 - (1.0 - t) * (1.0 - t)));
    float refractPow = (1.0 - curve) * min(22.0, bezel * 0.85);
    vec2 disp = -norm * refractPow;

    // Chromatic dispersion (subtle R / G / B separation near curved glass edge)
    float blurPx = mix(11.0, 15.0, uDark);
    vec3 refr;
    if (t < 0.99) {
      float cr = sampleBlurred(px + disp * 1.08, blurPx).r;
      float cg = sampleBlurred(px + disp * 0.98, blurPx).g;
      float cb = sampleBlurred(px + disp * 0.88, blurPx).b;
      refr = vec3(cr, cg, cb);
    } else {
      refr = sampleBlurred(px, blurPx);
    }

    // Rich liquid glass vibrancy
    refr = saturateColor(refr, mix(1.28, 1.18, uDark));

    // Tinted frosted interior for high text legibility over bright sky & green grass
    vec3 tint = mix(vec3(0.11, 0.14, 0.22), vec3(0.05, 0.07, 0.13), uDark);
    float tintAmt = mix(0.32, 0.56, uDark);
    vec3 glass = mix(refr, tint, tintAmt);

    // Subtle frosty white wash on light mode to match reference glass feel
    glass = mix(glass, vec3(0.95, 0.97, 1.0), mix(0.08, 0.02, uDark));

    // Directional Fresnel specular highlight along curved rim
    vec2 lightDir = normalize(vec2(-0.65, -0.76));
    float specA = pow(max(dot(-norm, lightDir), 0.0), 3.0);
    float specB = pow(max(dot(-norm, -lightDir), 0.0), 4.0) * 0.45;
    float edgeMask = exp(-inside * 0.38);
    float lip = smoothstep(2.0, 0.0, inside);

    // Pointer-reactive subtle sheen across glass surface
    float mDist = length(px - uMouse);
    float sheen = exp(-mDist * mDist / 52000.0) * mix(0.09, 0.11, uDark);

    glass += vec3(1.0) * ((specA + specB) * edgeMask * mix(0.42, 0.32, uDark) + lip * mix(0.28, 0.20, uDark) + sheen);

    // Smooth anti-aliased shape edge
    float aa = 1.0 - smoothstep(-0.75, 0.75, hitD);
    col = mix(col, glass, aa);
  }

  fragColor = vec4(col, 1.0);
}
`;

function compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader | null {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    gl.deleteShader(s);
    return null;
  }
  return s;
}

export function LiquidGlassCanvas({ imageUrl, dark, onReady }: LiquidGlassCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const darkRef = useRef(dark);
  darkRef.current = dark;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (window.matchMedia?.("(prefers-reduced-transparency: reduce)").matches) {
      onReady?.(false);
      return;
    }

    const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
    if (!gl) {
      onReady?.(false);
      return;
    }

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) {
      onReady?.(false);
      return;
    }

    const prog = gl.createProgram();
    if (!prog) {
      onReady?.(false);
      return;
    }
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.deleteProgram(prog);
      onReady?.(false);
      return;
    }
    gl.useProgram(prog);

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    const locRes = gl.getUniformLocation(prog, "uRes");
    const locImgSize = gl.getUniformLocation(prog, "uImgSize");
    const locMouse = gl.getUniformLocation(prog, "uMouse");
    const locDark = gl.getUniformLocation(prog, "uDark");
    const locCount = gl.getUniformLocation(prog, "uCount");
    const locRects = gl.getUniformLocation(prog, "uRects");
    const locRadii = gl.getUniformLocation(prog, "uRadii");
    const locBg = gl.getUniformLocation(prog, "uBg");

    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    // 1x1 placeholder until image loads
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([20, 30, 40, 255]));
    gl.uniform1i(locBg, 0);

    let imgW = 1308;
    let imgH = 736;
    let imgLoaded = false;
    let disposed = false;
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      if (disposed) return;
      imgW = img.naturalWidth || imgW;
      imgH = img.naturalHeight || imgH;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      imgLoaded = true;
      onReady?.(true);
    };
    img.onerror = () => {
      if (!disposed) onReady?.(false);
    };
    img.src = imageUrl;

    const rectsBuf = new Float32Array(MAX_RECTS * 4);
    const radiiBuf = new Float32Array(MAX_RECTS);
    const mouse = { x: -9999, y: -9999 };
    const onMove = (e: PointerEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    };
    window.addEventListener("pointermove", onMove, { passive: true });

    let cssW = 0;
    let cssH = 0;
    let dpr = 1;
    function resize() {
      if (!canvas || !gl) return;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      cssW = window.innerWidth;
      cssH = window.innerHeight;
      const w = Math.max(1, Math.round(cssW * dpr));
      const h = Math.max(1, Math.round(cssH * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
    }
    resize();
    window.addEventListener("resize", resize, { passive: true });

    let raf = 0;
    const render = () => {
      if (disposed) return;
      if (imgLoaded) {
        const els = document.querySelectorAll<HTMLElement>(SELECTOR);
        let n = 0;
        for (let i = 0; i < els.length && n < MAX_RECTS; i++) {
          const el = els[i];
          const r = el.getBoundingClientRect();
          if (r.width < 4 || r.height < 4) continue;
          if (r.bottom < -30 || r.top > cssH + 30 || r.right < -30 || r.left > cssW + 30) continue;
          const cs = getComputedStyle(el);
          if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) === 0) continue;
          const rawRad = parseFloat(cs.borderTopLeftRadius) || 12;
          rectsBuf[n * 4 + 0] = r.left * dpr;
          rectsBuf[n * 4 + 1] = r.top * dpr;
          rectsBuf[n * 4 + 2] = r.width * dpr;
          rectsBuf[n * 4 + 3] = r.height * dpr;
          radiiBuf[n] = rawRad * dpr;
          n++;
        }

        gl.uniform2f(locRes, canvas.width, canvas.height);
        gl.uniform2f(locImgSize, imgW, imgH);
        gl.uniform2f(locMouse, mouse.x * dpr, mouse.y * dpr);
        gl.uniform1f(locDark, darkRef.current ? 1.0 : 0.0);
        gl.uniform1i(locCount, n);
        gl.uniform4fv(locRects, rectsBuf);
        gl.uniform1fv(locRadii, radiiBuf);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("resize", resize);
      gl.deleteTexture(tex);
      gl.deleteVertexArray(vao);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.deleteProgram(prog);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imageUrl]);

  return <canvas ref={canvasRef} className="bw-gl-canvas" aria-hidden="true" />;
}
