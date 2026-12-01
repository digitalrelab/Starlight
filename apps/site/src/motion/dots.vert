#version 300 es

const float PI = 3.14159265;
const int HERO = 0;
const int TEAM = 1;
const int POSTER = 2;
const int WORDS = 3;

const vec3 HUES[8] = vec3[8](
  vec3(0.965, 0.761, 0.275), vec3(0.961, 0.588, 0.349), vec3(0.953, 0.439, 0.388), vec3(0.953, 0.337, 0.596),
  vec3(0.804, 0.314, 0.941), vec3(0.549, 0.475, 0.937), vec3(0.365, 0.596, 0.941), vec3(0.267, 0.761, 0.898)
);

uniform vec2 size;
uniform ivec2 grid;
uniform float spacing;
uniform float scale;
uniform float time;
uniform int scene;
uniform vec3 pointer;
uniform vec3 press;
uniform float angle;
uniform float light;
uniform vec3 ink;
uniform int phraseCount;
uniform sampler2D phrases;

out vec3 color;

float random(vec2 seed) {
  return fract(sin(dot(seed, vec2(127.1, 311.7))) * 43758.5453);
}

vec3 hueAt(float position) {
  float scaled = clamp(position, 0.0, 1.0) * 7.0;
  int index = min(int(scaled), 6);
  return mix(HUES[index], HUES[index + 1], scaled - float(index));
}

vec4 star(vec2 point) {
  float reach = length(point);
  float slot = (atan(point.x, point.y) + time * 0.07) / (PI / 4.0);
  float petal = floor(slot + 0.5);
  float offset = (slot - petal) * PI / 4.0;
  float along = reach * cos(offset);
  float across = abs(reach * sin(offset));
  float edge = along < 0.42 ? (along - 0.06) / 0.36 : (1.0 - along) / 0.58;
  float inside = smoothstep(-0.01, 0.012, edge * 0.15 - across);
  float shimmer = 0.66 + 0.34 * sin(reach * 17.0 - time * 1.8 + petal);
  return vec4(HUES[int(mod(petal, 8.0))], inside * shimmer);
}

vec4 tide(vec2 point) {
  float surface = 0.84 + 0.09 * sin(point.x * 2.6 + time * 0.5) + 0.05 * sin(point.x * 6.3 - time * 0.8);
  float depth = (surface - point.y) / surface;
  float flow = sin(depth * 24.0 + 1.7 * sin(point.x * 3.6 + time * 0.6 + depth * 5.0) - time);
  return vec4(hueAt(depth), step(0.0, depth) * (0.28 + 0.7 * smoothstep(-0.7, 1.0, flow)));
}

vec4 sunrise(vec2 point) {
  float reach = length(point - vec2(0.12 * sin(time * 0.2), 0.66 + 0.05 * sin(time * 0.3)));
  vec4 result = reach < 0.2
    ? vec4(1.0, 0.87, 0.55, 0.95)
    : vec4(mix(HUES[0], HUES[3], smoothstep(0.2, 1.2, reach)), 0.75 * exp(-reach * 1.9));
  for (int layer = 0; layer < 4; layer++) {
    float depth = float(layer);
    float x = point.x + depth * 1.7 + time * 0.012 * (depth + 1.0);
    float ridge = 0.6 - depth * 0.145 + 0.075 * sin(x * 2.3) + 0.04 * sin(x * 5.6 + depth) + 0.014 * sin(x * 13.0);
    if (point.y < ridge) result = vec4(HUES[layer + 3], 0.5 + 0.36 * smoothstep(0.16, 0.0, ridge - point.y));
  }
  return result;
}

vec4 rings(vec2 point) {
  float reach = length(point - vec2(0.06 * sin(time * 0.5), 0.06 * cos(time * 0.4)));
  float groove = 0.5 + 0.5 * sin(reach * 46.0 - time * 2.2);
  return vec4(hueAt(reach * 2.1), step(reach, 0.46) * (0.3 + 0.65 * groove));
}

vec4 starlight(vec2 point) {
  vec4 petals = star(point);
  float reach = length(point);
  float slot = (atan(point.x, point.y) + time * 0.07) / (PI / 4.0);
  float beam = pow(0.5 + 0.5 * cos(slot * 2.0 * PI), 3.0);
  float wave = 0.5 + 0.5 * sin(reach * 8.0 - time * 1.6);
  float glow = 0.95 * exp(-reach * 0.16) * (0.2 + 0.8 * beam) * (0.4 + 0.6 * wave);
  return petals.a > glow ? petals : vec4(HUES[int(mod(floor(slot + 0.5), 8.0))], glow);
}

vec4 heroScene(int index, vec2 point, vec2 centered) {
  if (index == 0) return tide(point);
  return index == 1 ? starlight(centered) : sunrise(point);
}

vec4 teamScene(int index, vec2 point) {
  if (index == 0) return star((point - vec2(0.0, 0.5)) / 0.48);
  if (index == 1) return tide(point);
  return index == 2 ? sunrise(point) : rings(point - vec2(0.0, 0.5));
}

vec4 hero(vec2 position, float seed) {
  bool wide = size.x > 700.0;
  float middle = wide ? 0.41 : 0.48;
  float side = abs(position.x / size.x * 2.0 - 1.0);
  float ceiling = mix(middle, 0.96, wide ? smoothstep(0.34, 1.0, side) : 0.0);
  float height = 1.0 - position.y / size.y;
  float across = (position.x - size.x * 0.5) / size.y;
  vec2 point = vec2(across / middle, height / ceiling);
  vec2 centered = vec2(across, height + 0.03) * size.y / min(size.y * middle, size.x * 0.8);
  float delay = length(vec2(across, height)) * 0.9 + seed * 0.5;
  float cycle = time / 9.0;
  float change = clamp((fract(cycle) * 9.0 - 6.2 - delay) / 0.9, 0.0, 1.0);
  int index = int(mod(floor(cycle) + step(0.5, change), 3.0));
  vec4 result = heroScene(index, point, centered);
  result.a *= 1.0 - smoothstep(ceiling * 0.94, ceiling * 1.08, height);
  float twinkle = 0.13 * step(0.95, seed) * (0.6 + 0.4 * sin(time * 2.0 + seed * 300.0));
  if (result.a < twinkle) result = vec4(HUES[int(fract(seed * 91.0) * 8.0)], twinkle);
  result.a *= abs(change * 2.0 - 1.0) * smoothstep(0.0, 1.0, (time + 0.35 - delay) / 0.9);
  return result;
}

vec4 team(inout vec2 position, float seed) {
  float columns = size.x > 700.0 ? 4.0 : 2.0;
  float gap = size.x > 700.0 ? 0.04 : 0.06;
  vec2 cell = vec2(size.x / columns, size.y / (4.0 / columns));
  vec2 slot = floor(position / cell);
  vec2 local = position / cell - slot;
  float panel = slot.x + slot.y * columns;
  float cycle = time / (10.0 + panel * 1.4) + 0.1 + panel * 0.17;
  float progress = fract(cycle) * 2.4 - seed * 0.3;
  float gathered = smoothstep(0.0, 0.45, progress) * (1.0 - smoothstep(1.75, 2.1, progress));
  vec2 point = vec2((local.x - 0.5) * cell.x, (1.0 - local.y) * cell.y) / min(cell.x, cell.y);
  vec4 result = teamScene(int(mod(floor(cycle) + panel, 4.0)), point);
  vec2 inside = step(vec2(gap * 0.5), local) * step(local, vec2(1.0 - gap * 0.5));
  vec2 wander = size * vec2(random(position.yx), random(position + 7.0));
  wander += 34.0 * vec2(sin(time * 0.7 + seed * 40.0), cos(time * 0.6 + seed * 70.0));
  result.a *= inside.x * inside.y * mix(0.55, 1.0, gathered);
  position = mix(wander, position, gathered);
  return result;
}

vec4 poster(vec2 position) {
  float radius = min(size.x * 0.3, size.y * 0.38);
  vec2 point = (position - vec2(size.x * (size.x > 700.0 ? 0.42 : 0.5), size.y * 0.42)) / radius;
  float reach = dot(point, point);
  float darkness = 0.05 + 0.1 * position.y / size.y;
  if (reach < 1.0) {
    vec3 direction = normalize(vec3(light + 0.35 * sin(time * 0.6), 0.55, 0.75));
    darkness = 1.0 - max(0.0, dot(vec3(point.x, -point.y, sqrt(1.0 - reach)), direction));
  } else if (position.y > size.y * 0.68) {
    float wave = sin(position.y / size.y * 70.0 + 1.6 * sin(position.x / size.y * 6.0 + time) - time);
    darkness = 0.38 + 0.34 * wave;
  }
  return vec4(ink, 1.38 * sqrt(darkness));
}

vec4 words(inout vec2 position, ivec2 cell, float seed) {
  float cycle = time / 5.0;
  int phrase = int(mod(floor(cycle), float(phraseCount)));
  float progress = fract(cycle);
  float gathered = smoothstep(-0.06, 0.16, progress - seed * 0.06);
  gathered *= 1.0 - smoothstep(0.86, 1.06, progress + seed * 0.04);
  float letter = texelFetch(phrases, ivec2(cell.x, cell.y + phrase * grid.y), 0).a;
  float hue = position.x / size.x * 0.8 + 0.2 * sin(time * 0.5 + position.y / size.y * 2.0) + 0.1;
  vec2 direction = vec2(random(position.yx) - 0.5, random(position + 3.0) - 0.5);
  position += direction * vec2(size.x * 0.5, size.y * 1.1) * pow(1.0 - gathered, 2.0);
  float shimmer = 0.88 + 0.12 * sin(position.x * 0.02 + position.y * 0.03 - time * 2.4);
  return vec4(hueAt(hue), letter * shimmer * mix(0.55, 1.05, gathered));
}

vec4 draw(inout vec2 position, ivec2 cell, float seed) {
  if (scene == HERO) return hero(position, seed);
  if (scene == TEAM) return team(position, seed);
  return scene == WORDS ? words(position, cell, seed) : poster(position);
}

void main() {
  vec2 index = vec2(gl_VertexID % grid.x, gl_VertexID / grid.x);
  vec2 centered = (index - vec2(grid - 1) * 0.5) * spacing;
  mat2 rotation = mat2(cos(angle), sin(angle), -sin(angle), cos(angle));
  vec2 position = size * 0.5 + rotation * centered;
  float seed = random(index);

  vec4 result = draw(position, ivec2(index), seed);
  color = result.rgb;

  vec2 away = position - pointer.xy;
  float near = pointer.z * exp(-dot(away, away) / 16000.0);
  vec2 fromPress = position - press.xy;
  float ring = exp(-pow(length(fromPress) - press.z * 520.0, 2.0) / 3200.0) * exp(-press.z * 1.6);
  position += normalize(away + 0.001) * near * spacing * 1.3 + normalize(fromPress + 0.001) * ring * spacing;

  float diameter = result.a * spacing * (scene == POSTER ? 1.0 : 0.92 + 0.5 * near + 0.7 * ring);
  gl_Position = vec4((position / size * 2.0 - 1.0) * vec2(1.0, -1.0), 0.0, 1.0);
  if (diameter < 0.4) gl_Position.x = 2.0;
  gl_PointSize = diameter * scale;
}
