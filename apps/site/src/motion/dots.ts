import { channels, SPECTRUM } from "#color.ts";
import fragmentSource from "#motion/dots.frag?raw";
import vertexSource from "#motion/dots.vert?raw";
import { runStage } from "#motion/stage.ts";
import { drawWords } from "#motion/words.ts";

const SCENES = { hero: 0, team: 1, poster: 2, words: 3 };
const NEVER = 100;
const WIDE = 700;

export type Scene = keyof typeof SCENES;

const isScene = (name: string | undefined): name is Scene => name !== undefined && name in SCENES;

const nextFrame = () => new Promise(requestAnimationFrame);

const compile = async (gl: WebGL2RenderingContext) => {
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertexSource],
    [gl.FRAGMENT_SHADER, fragmentSource],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (parallel) {
    while (!gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR) && !gl.isContextLost()) {
      await nextFrame();
    }
  }
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
  console.error(
    gl.getProgramInfoLog(program),
    ...(gl.getAttachedShaders(program) ?? []).map((shader) => gl.getShaderInfoLog(shader)),
  );
  return null;
};

const rgb = (hex: string) => channels(hex).map((channel) => channel / 255);

const spacingFor = (scene: Scene, width: number) => {
  if (scene === "team") return width > WIDE ? 9 : 7;
  if (scene === "words") return Math.min(Math.max(width / 260, 2.5), 12);
  return Math.min(Math.max(width / 120, 8), 15);
};

const readControls = (form: HTMLFormElement | null | undefined) => {
  if (!form) return { spacing: undefined, angle: 0, light: 0, ink: "#000000" };
  const data = new FormData(form);
  const ink = data.get("ink");
  return {
    spacing: Number(data.get("dots")),
    angle: (Number(data.get("angle")) * Math.PI) / 180,
    light: Number(data.get("light")) / 10,
    ink: typeof ink === "string" ? ink : "#000000",
  };
};

const createPhrases = (
  gl: WebGL2RenderingContext,
  canvas: HTMLCanvasElement,
  countLocation: WebGLUniformLocation | null,
) => {
  const phrases = canvas.dataset["phrases"]?.split("|");
  if (!phrases) return () => {};
  let drawn = "";
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.uniform1i(countLocation, phrases.length);
  return (wide: boolean, columns: number, rows: number) => {
    const key = [wide, columns, rows].join();
    if (key === drawn) return;
    drawn = key;
    const image = drawWords(phrases, getComputedStyle(canvas).fontFamily, wide, columns, rows);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  };
};

export const mount = async (canvas: HTMLCanvasElement) => {
  const { scene } = canvas.dataset;
  if (!isScene(scene)) return;
  const gl = canvas.getContext("webgl2", { antialias: false, powerPreference: "high-performance" });
  if (!gl) return;
  const program = await compile(gl);
  if (!program) return;

  gl.useProgram(program);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const locations = {
    size: uniform("size"),
    wide: uniform("wide"),
    grid: uniform("grid"),
    spacing: uniform("spacing"),
    scale: uniform("scale"),
    time: uniform("time"),
    pointer: uniform("pointer"),
    press: uniform("press"),
    angle: uniform("angle"),
    light: uniform("light"),
    ink: uniform("ink"),
  };
  gl.uniform1i(uniform("scene"), SCENES[scene]);
  gl.uniform3fv(uniform("hues"), SPECTRUM.flatMap(rgb));

  const updatePhrases = createPhrases(gl, canvas, uniform("phraseCount"));
  const form = canvas.parentElement?.querySelector("form");
  let controls = readControls(form);
  const startTime = Number(canvas.dataset["start"] ?? 0);
  const press = { x: 0, y: 0, time: -NEVER };

  const redraw = runStage(canvas, {
    draw: ({ width, height, scale, time, pointer }) => {
      const spacing = controls.spacing
        ? controls.spacing * Math.max(1, width / 1400)
        : spacingFor(scene, width);
      const wide = width > WIDE;
      const diagonal = Math.hypot(width, height);
      const columns = Math.ceil((scene === "poster" ? diagonal : width) / spacing) + 2;
      const rows = Math.ceil((scene === "poster" ? diagonal : height) / spacing) + 2;
      updatePhrases(wide, columns, rows);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(locations.size, width, height);
      gl.uniform1i(locations.wide, Number(wide));
      gl.uniform2i(locations.grid, columns, rows);
      gl.uniform1f(locations.spacing, spacing);
      gl.uniform1f(locations.scale, scale);
      gl.uniform1f(locations.time, startTime + time);
      gl.uniform3f(locations.pointer, pointer.x, pointer.y, pointer.strength);
      gl.uniform3f(locations.press, press.x, press.y, time - press.time);
      gl.uniform1f(locations.angle, controls.angle);
      gl.uniform1f(locations.light, controls.light);
      gl.uniform3fv(locations.ink, rgb(controls.ink));
      gl.drawArrays(gl.POINTS, 0, columns * rows);
    },
    onPress: (x, y, time) => Object.assign(press, { x, y, time }),
  });
  form?.addEventListener("input", () => {
    controls = readControls(form);
    redraw();
  });
};
