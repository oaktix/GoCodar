'use client';

// Aurora — WebGL GLSL background from react-bits.dev
// Ported to TypeScript/Next.js with OGL. Zero external deps beyond ogl.
import { useEffect, useRef } from 'react';

const VERT = `#version 300 es
in vec2 position;
void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

const FRAG = `#version 300 es
precision highp float;

uniform float uTime;
uniform float uAmplitude;
uniform vec3 uColorStops[3];
uniform vec2 uResolution;
uniform float uBlend;

out vec4 fragColor;

vec3 permute(vec3 x) { return mod(((x*34.0)+1.0)*x, 289.0); }

float snoise(vec2 v){
  const vec4 C = vec4(0.211324865405187,0.366025403784439,-0.577350269189626,0.024390243902439);
  vec2 i  = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0,0.0) : vec2(0.0,1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod(i, 289.0);
  vec3 p = permute(permute(i.y + vec3(0.0,i1.y,1.0)) + i.x + vec3(0.0,i1.x,1.0));
  vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy), dot(x12.zw,x12.zw)), 0.0);
  m = m*m; m = m*m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0*a0 + h*h);
  vec3 g;
  g.x  = a0.x  * x0.x   + h.x  * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

struct ColorStop { vec3 color; float position; };

#define COLOR_RAMP(colors, factor, finalColor) {                       \
  int index = 0;                                                       \
  for (int i = 0; i < 2; i++) {                                       \
    ColorStop c = colors[i];                                           \
    bool between = c.position <= factor;                               \
    index = int(mix(float(index), float(i), float(between)));         \
  }                                                                    \
  ColorStop cur  = colors[index];                                      \
  ColorStop nxt  = colors[index + 1];                                  \
  float range    = nxt.position - cur.position;                        \
  float lerpFac  = (factor - cur.position) / range;                    \
  finalColor     = mix(cur.color, nxt.color, lerpFac);                 \
}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;

  ColorStop colors[3];
  colors[0] = ColorStop(uColorStops[0], 0.0);
  colors[1] = ColorStop(uColorStops[1], 0.5);
  colors[2] = ColorStop(uColorStops[2], 1.0);

  vec3 rampColor;
  COLOR_RAMP(colors, uv.x, rampColor);

  float height = snoise(vec2(uv.x * 2.0 + uTime * 0.1, uTime * 0.05)) * 0.5 * uAmplitude;
  height = exp(height);
  height = (uv.y * 2.0 - height + 0.2);
  float intensity = 0.6 * height;
  float mid = 0.2;
  float base = smoothstep(mid - 0.38, mid + 0.25, intensity);
  float spread = smoothstep(mid - 0.42, mid - 0.1, intensity);
  float ambience = pow(spread, 3.0) * 0.6;
  float alpha = clamp(base + ambience, 0.0, 1.0);
  fragColor = vec4(rampColor, alpha * uBlend);
}
`;

function hexToVec3(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [
    parseInt(h.slice(0, 2), 16) / 255,
    parseInt(h.slice(2, 4), 16) / 255,
    parseInt(h.slice(4, 6), 16) / 255,
  ];
}

interface AuroraProps {
  colorStops?: [string, string, string];
  amplitude?: number;
  blend?: number;
  speed?: number;
  className?: string;
}

export default function Aurora({
  colorStops = ['#0a0a1a', '#2997ff', '#30d158'],
  amplitude = 1.0,
  blend = 0.5,
  speed = 0.5,
  className = '',
}: AuroraProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let program: any = null;
    let animId: number;

    const init = async () => {
      // Dynamically import ogl to avoid SSR issues
      const { Renderer, Program: OGLProgram, Mesh, Triangle } = await import('ogl');

      const renderer = new Renderer({ canvas, alpha: true, premultipliedAlpha: false });
      renderer.gl.clearColor(0, 0, 0, 0);

      const geometry = new Triangle(renderer.gl);

      program = new OGLProgram(renderer.gl, {
        vertex: VERT,
        fragment: FRAG,
        uniforms: {
          uTime: { value: 0 },
          uAmplitude: { value: amplitude },
          uBlend: { value: blend },
          uResolution: { value: [canvas.width, canvas.height] },
          uColorStops: { value: colorStops.map(hexToVec3) },
        },
      });

      const mesh = new Mesh(renderer.gl, { geometry, program });

      const resize = () => {
        renderer.setSize(canvas.offsetWidth, canvas.offsetHeight);
        if (program) {
          program.uniforms.uResolution.value = [canvas.offsetWidth, canvas.offsetHeight];
        }
      };
      window.addEventListener('resize', resize);
      resize();

      const loop = (ts: number) => {
        const t = ts * 0.001 * speed;
        if (program) program.uniforms.uTime.value = t;
        renderer.render({ scene: mesh });
        animId = requestAnimationFrame(loop);
      };
      animId = requestAnimationFrame(loop);

      return () => {
        window.removeEventListener('resize', resize);
        cancelAnimationFrame(animId);
      };
    };

    let cleanup: (() => void) | undefined;
    init().then(fn => { cleanup = fn; });

    return () => {
      if (cleanup) cleanup();
    };
  }, [amplitude, blend, speed]);

  return (
    <canvas
      ref={canvasRef}
      className={`w-full h-full ${className}`}
      style={{ display: 'block' }}
    />
  );
}
