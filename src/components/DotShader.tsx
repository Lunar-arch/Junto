import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { Dot } from '@/components/Dot';

type DotShaderProps = {
  size?: number;
  tint: string;
  background: string;
  interactive?: boolean;
  onTap?: () => void;
};

const vertex = `
attribute vec2 aPos;
varying vec2 vNdc;
void main() {
  vNdc = aPos;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

function fragment(tint: string, background: string) {
  return `
precision highp float;
varying vec2 vNdc;
uniform vec2 uViewport;
uniform vec2 uGaze;
uniform float uBlink;
uniform float uSleep;
const vec3 BODY = vec3(${tint});
const vec3 BG = vec3(${background});

float ellipseDistance(vec2 p, vec2 r) {
  return length(p / r) - 1.0;
}

void main() {
  float aspect = uViewport.x / uViewport.y;
  float tanHalf = 0.46630766;
  vec3 dir = normalize(vec3(vNdc.x * aspect * tanHalf, vNdc.y * tanHalf, -1.0));
  vec3 origin = vec3(0.0, 0.0, 5.4);
  float b = dot(origin, dir);
  float c = dot(origin, origin) - 4.0;
  float disc = b * b - c;
  float coverage = clamp((disc + 0.003) / 0.006, 0.0, 1.0);
  if (coverage <= 0.0) {
    gl_FragColor = vec4(BG, 1.0);
    return;
  }
  float t = -b - sqrt(max(disc, 0.0));
  vec3 n = normalize(origin + dir * t);

  float uTex = 0.5 + atan(n.x, n.z) / 6.28318530718;
  float vTex = 0.5 + asin(clamp(n.y, -1.0, 1.0)) / 3.14159265359;
  vec2 uv = vec2(uTex, vTex) - vec2(uGaze.x * (25.0 / 360.0), uGaze.y * (25.0 / 180.0));

  float awakeBlink = uBlink * (1.0 - uSleep);
  float squash = mix(1.0, 0.06, awakeBlink);
  float halfWidth = mix(0.0234375, 0.028, uSleep);
  float halfHeight = mix(0.1171875, 0.0068, uSleep) * squash;

  vec2 q = uv - vec2(0.5);
  float left = ellipseDistance(q - vec2(-0.0520019, 0.0), vec2(halfWidth, halfHeight));
  float right = ellipseDistance(q - vec2(0.0520019, 0.0), vec2(halfWidth, halfHeight));
  float eyes = 1.0 - clamp(min(left, right) / 0.003, 0.0, 1.0);
  eyes *= step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);

  vec3 colour = mix(BODY, vec3(0.0), eyes);
  float frontality = clamp(n.z, 0.0, 1.0);
  vec3 lightDir = normalize(vec3(-0.30, 0.45, 0.84));
  float lambert = max(dot(n, lightDir), 0.0);
  float falloff = mix(0.30, 1.0, pow(frontality, 0.55));
  float relief = 0.18 * (lambert - 0.84);
  float shade = clamp(falloff + relief, 0.22, 1.05);

  gl_FragColor = vec4(mix(BG, colour * shade, coverage), 1.0);
}
`;
}

function parseColor(value: string): string {
  const clean = value.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const int = parseInt(full.slice(0, 6), 16);
  return [
    ((int >> 16) & 255) / 255,
    ((int >> 8) & 255) / 255,
    (int & 255) / 255,
  ]
    .map((channel) => channel.toFixed(5))
    .join(', ');
}

export function DotShader({ size = 66, tint, background, interactive = false, onTap }: DotShaderProps) {
  const [ready, setReady] = useState(false);

  const html = useMemo(() => {
    const body = parseColor(tint);
    const bg = parseColor(background);
    return `<!doctype html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<style>
  html, body { margin: 0; padding: 0; background: ${background}; overflow: hidden; height: 100%; }
  canvas { display: block; width: 100%; height: 100%; }
</style>
</head>
<body>
<canvas id="dot"></canvas>
<script>
const canvas = document.getElementById('dot');
const gl = canvas.getContext('webgl', { alpha: false, antialias: true });
if (gl) {
  const dpr = window.devicePixelRatio || 1;
  const size = ${size};
  canvas.width = Math.round(size * dpr);
  canvas.height = Math.round(size * dpr);

  const vs = \`${vertex}\`;
  const fs = \`${fragment(body, bg)}\`;

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  }

  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, vs));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(program);
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -3, -1, 1, 3, 1]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(program, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const uViewport = gl.getUniformLocation(program, 'uViewport');
  const uGaze = gl.getUniformLocation(program, 'uGaze');
  const uBlink = gl.getUniformLocation(program, 'uBlink');
  const uSleep = gl.getUniformLocation(program, 'uSleep');

  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.uniform2f(uViewport, canvas.width, canvas.height);

  let gaze = { x: 0, y: 0 };
  let target = { x: 0, y: 0 };
  let lastTouch = Date.now();
  const started = Date.now();

  canvas.addEventListener('touchstart', (event) => {
    const rect = canvas.getBoundingClientRect();
    const touch = event.touches[0];
    lastTouch = Date.now();
    target = {
      x: ((touch.clientX - rect.left) / rect.width - 0.5) * 1.1,
      y: ((touch.clientY - rect.top) / rect.height - 0.5) * 1.1,
    };
  }, { passive: true });

  canvas.addEventListener('touchmove', (event) => {
    const rect = canvas.getBoundingClientRect();
    const touch = event.touches[0];
    lastTouch = Date.now();
    target = {
      x: ((touch.clientX - rect.left) / rect.width - 0.5) * 1.1,
      y: ((touch.clientY - rect.top) / rect.height - 0.5) * 1.1,
    };
  }, { passive: true });

  let touchStart = null;
  canvas.addEventListener('touchstart', (event) => {
    const touch = event.touches[0];
    touchStart = { x: touch.clientX, y: touch.clientY, t: Date.now() };
  }, { passive: true });
  canvas.addEventListener('touchend', (event) => {
    if (!touchStart) return;
    const touch = event.changedTouches[0];
    const moved = Math.hypot(touch.clientX - touchStart.x, touch.clientY - touchStart.y);
    const elapsed = Date.now() - touchStart.t;
    touchStart = null;
    if (moved < 8 && elapsed < 300 && window.ReactNativeWebView) {
      window.ReactNativeWebView.postMessage('tap');
    }
  }, { passive: true });

  function frame() {
    const now = Date.now();
    const elapsed = (now - started) / 1000;
    const idle = (now - Math.max(lastTouch, started)) / 1000;

    if (now - lastTouch > 5000) target = { x: 0, y: 0 };
    gaze.x += (target.x - gaze.x) * 0.08;
    gaze.y += (target.y - gaze.y) * 0.08;

    const cycle = elapsed % 4.2;
    const blink = cycle > 4.05 && cycle < 4.18 ? 1 : 0;
    const sleep = Math.max(0, Math.min(1, (idle - 120) / 2));

    gl.uniform2f(uGaze, gaze.x, gaze.y);
    gl.uniform1f(uBlink, blink);
    gl.uniform1f(uSleep, sleep);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    requestAnimationFrame(frame);
  }
  frame();
}
</script>
</body>
</html>`;
  }, [background, size, tint]);

  return (
    <View style={{ width: size, height: size, backgroundColor: background }}>
      <View style={StyleSheet.absoluteFill}>
        <Dot size={size} tint={tint} />
      </View>
      <WebView
        onLoadEnd={() => setReady(true)}
        source={{ html }}
        style={{ width: size, height: size, backgroundColor: 'transparent', opacity: ready ? 1 : 0 }}
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        javaScriptEnabled
        originWhitelist={['*']}
        pointerEvents={interactive || onTap ? "auto" : "none"}
        onMessage={(event) => {
          if (event.nativeEvent.data === 'tap') onTap?.();
        }}
        androidLayerType="hardware"
      />
    </View>
  );
}
