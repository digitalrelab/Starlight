#version 300 es

precision mediump float;

in vec3 color;
out vec4 pixel;

void main() {
  float reach = length(gl_PointCoord * 2.0 - 1.0);
  float softness = fwidth(reach);
  float alpha = 1.0 - smoothstep(1.0 - softness, 1.0, reach);
  pixel = vec4(color, 1.0) * alpha;
}
