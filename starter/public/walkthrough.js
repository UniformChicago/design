// A connected interior drawn as a theme-aware architectural model. No external renderer or assets.
(() => {
  const canvas = document.getElementById("s-starter-canvas");
  const playback = document.getElementById("s-starter-playback");
  if (!canvas || !playback) return;
  const gl = canvas.getContext("webgl", { alpha: false, antialias: true });
  if (!gl) return;

  const faces = [];
  const edges = [];
  function line(a, b, role = 4) {
    edges.push(...a, role, 1, ...b, role, 1);
  }
  function face(points, role, shade) {
    for (let i = 1; i < points.length - 1; i++)
      for (const p of [points[0], points[i], points[i + 1]]) faces.push(...p, role, shade);
  }
  function box(x, y, z, w, h, d, role = 1) {
    const p = [
      [x, y, z],
      [x + w, y, z],
      [x + w, y + h, z],
      [x, y + h, z],
      [x, y, z + d],
      [x + w, y, z + d],
      [x + w, y + h, z + d],
      [x, y + h, z + d],
    ];
    for (const [indices, shade] of [
      [[0, 1, 2, 3], 0.92],
      [[4, 5, 6, 7], 0.96],
      [[0, 4, 7, 3], 0.86],
      [[1, 5, 6, 2], 0.9],
      [[3, 2, 6, 7], 1],
      [[0, 1, 5, 4], 0.8],
    ])
      face(
        indices.map((i) => p[i]),
        role,
        shade,
      );
    for (const [a, b] of [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 0],
      [4, 5],
      [5, 6],
      [6, 7],
      [7, 4],
      [0, 4],
      [1, 5],
      [2, 6],
      [3, 7],
    ])
      line(p[a], p[b]);
  }
  function table(x, z, w, d, h = 0.74) {
    box(x, h - 0.07, z, w, 0.07, d);
    for (const xx of [x + 0.08, x + w - 0.14])
      for (const zz of [z + 0.08, z + d - 0.14]) box(xx, 0, zz, 0.06, h - 0.07, 0.06);
  }
  function chair(x, z, facing = 1) {
    box(x, 0.41, z, 0.46, 0.08, 0.46);
    box(x, 0.49, z + (facing > 0 ? 0.4 : 0), 0.46, 0.42, 0.06);
    for (const xx of [x + 0.03, x + 0.37])
      for (const zz of [z + 0.03, z + 0.37]) box(xx, 0, zz, 0.05, 0.41, 0.05);
  }
  // Metres; 2.8 m ceiling, 180 mm walls. A 2.8 m cased opening connects both rooms.
  face(
    [
      [0, 0, 0],
      [12, 0, 0],
      [12, 0, 10],
      [0, 0, 10],
    ],
    0,
    1,
  );
  face(
    [
      [0, 2.8, 0],
      [12, 2.8, 0],
      [12, 2.8, 10],
      [0, 2.8, 10],
    ],
    0,
    0.94,
  );
  box(0, 0, 0, 12, 2.8, 0.18);
  box(0, 0, 9.82, 12, 2.8, 0.18);
  box(11.82, 0, 0, 0.18, 2.8, 10);
  // West wall: three real window openings, with sill, lintel and two recessed mullions each.
  box(0, 0, 0, 0.18, 0.65, 10);
  box(0, 2.4, 0, 0.18, 0.4, 10);
  for (const [z, d] of [
    [0, 0.65],
    [2.7, 0.4],
    [5.15, 0.4],
    [7.6, 2.4],
  ])
    box(0, 0.65, z, 0.18, 1.75, d);
  for (const z of [0.65, 3.1, 5.55]) {
    face(
      [
        [0.06, 0.65, z],
        [0.06, 2.4, z],
        [0.06, 2.4, z + 2.05],
        [0.06, 0.65, z + 2.05],
      ],
      2,
      1,
    );
    box(0.05, 0.65, z + 1, 0.08, 1.75, 0.04);
    box(0.05, 1.68, z, 0.08, 0.04, 2.05);
    box(0.02, 0.61, z - 0.04, 0.28, 0.04, 2.13);
  }
  box(5.91, 0, 0, 0.18, 2.8, 4.8);
  box(5.91, 0, 7.6, 0.18, 2.8, 2.4);
  box(5.91, 2.36, 4.8, 0.18, 0.44, 2.8);
  // Casing and skirting follow actual openings; they never bridge the passage.
  for (const z of [4.76, 7.6]) box(5.87, 0, z, 0.26, 2.4, 0.04);
  box(5.87, 2.36, 4.76, 0.26, 0.05, 2.88);
  for (const x of [0.18, 5.85, 6.09, 11.76]) {
    const lengths =
      x > 5 && x < 7
        ? [
            [0.18, 4.62],
            [7.6, 2.22],
          ]
        : [[0.18, 9.64]];
    for (const [z, d] of lengths) box(x, 0, z, 0.06, 0.12, d);
  }
  // Sparse floorboard seams and ceiling beams, not a decorative all-over wire grid.
  for (let x = 0.7; x < 12; x += 0.7) line([x, 0.003, 0.18], [x, 0.003, 9.82], 5);
  for (const z of [2.9, 6.4]) box(0.18, 2.62, z, 11.64, 0.18, 0.14);

  // Living room: fireplace, mantel, bookcases, three-seat sofa, rug, table and reading chair.
  box(2, 0, 0.18, 2.1, 1.6, 0.3);
  box(2.15, 0.08, 0.48, 1.8, 0.12, 0.6);
  face(
    [
      [2.35, 0.2, 0.485],
      [3.75, 0.2, 0.485],
      [3.75, 1.2, 0.485],
      [2.35, 1.2, 0.485],
    ],
    0,
    1,
  );
  for (const x of [2.35, 3.75]) line([x, 0.2, 0.49], [x, 1.2, 0.49], 3);
  box(1.85, 1.55, 0.16, 2.4, 0.1, 0.5);
  box(2.35, 1.88, 0.2, 1.4, 0.68, 0.05, 2);
  for (const x of [0.55, 4.45]) {
    box(x, 0, 0.18, 1.05, 0.62, 0.36);
    for (const xx of [x, x + 1.01]) box(xx, 0.62, 0.18, 0.04, 1.65, 0.3);
    for (const y of [0.62, 1.16, 1.7, 2.24]) box(x, y, 0.18, 1.05, 0.035, 0.3);
    for (const y of [0.66, 1.2, 1.74])
      for (let i = 0; i < 6; i++) box(x + 0.08 + i * 0.14, y, 0.22, 0.07, 0.27 + (i % 3) * 0.045, 0.2, 2);
  }
  face(
    [
      [0.85, 0.009, 2.8],
      [4.2, 0.009, 2.8],
      [4.2, 0.009, 6],
      [0.85, 0.009, 6],
    ],
    2,
    0.95,
  );
  box(1.1, 0.12, 5.7, 2.75, 0.32, 0.82, 2);
  box(1.1, 0.44, 6.38, 2.75, 0.45, 0.16, 2);
  for (const x of [1.1, 3.69]) box(x, 0.44, 5.7, 0.16, 0.24, 0.82, 2);
  for (let i = 0; i < 3; i++) box(1.3 + i * 0.78, 0.44, 5.75, 0.73, 0.12, 0.58, 2);
  table(1.7, 3.65, 1.55, 0.75, 0.4);
  box(2.06, 0.4, 3.87, 0.35, 0.035, 0.23, 3);
  chair(4.35, 2.65);

  // Dining furniture leaves a full circulation lane along the west side of the room.
  table(8.2, 5.05, 2.15, 0.92);
  for (const x of [8.38, 9.62]) {
    chair(x, 4.4);
    chair(x, 6.15, -1);
  }
  box(11.32, 0, 5, 0.45, 0.85, 2.1);
  box(8.85, 2.1, 5.25, 0.85, 0.08, 0.48, 2);
  line([9.27, 2.18, 5.49], [9.27, 2.8, 5.49]);

  // Kitchen: 900 mm counters, 1.15 m island aisle, sink and cooktop. No camera path crosses them.
  box(7.1, 0, 0.18, 4.65, 0.85, 0.62);
  box(7.06, 0.85, 0.16, 4.73, 0.06, 0.68);
  box(11.2, 0, 0.8, 0.55, 0.85, 2.9);
  box(11.16, 0.85, 0.78, 0.63, 0.06, 2.96);
  box(8, 0, 2.45, 2.05, 0.88, 0.9, 2);
  box(7.94, 0.88, 2.39, 2.17, 0.06, 1.02);
  box(9.15, 0.911, 0.33, 0.78, 0.008, 0.32, 0);
  line([9.54, 0.92, 0.36], [9.54, 1.18, 0.36]);
  line([9.54, 1.18, 0.36], [9.54, 1.18, 0.53]);
  for (const x of [7.85, 8.2]) for (const z of [0.34, 0.58]) box(x, 0.912, z, 0.22, 0.01, 0.17, 0);
  for (let x = 7.1; x < 11.7; x += 0.77) {
    box(x, 1.55, 0.18, 0.73, 0.72, 0.32);
    line([x + 0.55, 1.68, 0.505], [x + 0.65, 1.68, 0.505], 3);
    line([x + 0.55, 0.7, 0.805], [x + 0.65, 0.7, 0.805], 3);
  }

  const vertex = `
    attribute vec3 position;
    attribute float role;
    attribute float shade;
    uniform vec3 eye;
    uniform vec3 forward;
    uniform vec3 right;
    uniform vec3 up;
    uniform float aspect;
    uniform vec3 palette[6];
    varying vec3 color;
    void main() {
      vec3 p = position - eye;
      float z = dot(p, forward);
      gl_Position = vec4(dot(p, right) * 1.45 / aspect, dot(p, up) * 1.45, 1.004 * z - 0.1603, z);
      vec3 c = palette[0];
      if (role > 0.5) c = palette[1];
      if (role > 1.5) c = palette[2];
      if (role > 2.5) c = palette[3];
      if (role > 3.5) c = palette[4];
      if (role > 4.5) c = palette[5];
      color = c * shade;
    }`;
  const fragment = `precision mediump float; varying vec3 color;
    void main() { gl_FragColor = vec4(color, 1.0); }`;
  let program, faceBuffer, edgeBuffer, palette, background;
  function shader(type, source) {
    const result = gl.createShader(type);
    gl.shaderSource(result, source);
    gl.compileShader(result);
    if (!gl.getShaderParameter(result, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(result));
    return result;
  }
  function initialize() {
    program = gl.createProgram();
    gl.attachShader(program, shader(gl.VERTEX_SHADER, vertex));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, fragment));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    const buffer = (data) => {
      const result = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, result);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      return result;
    };
    faceBuffer = buffer(faces);
    edgeBuffer = buffer(edges);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
  }
  function refreshPalette() {
    const styles = getComputedStyle(document.documentElement);
    // Resolve CSS Color 4 values through the browser's own color parser.
    const sample = document.createElement("canvas").getContext("2d");
    const rgb = (role) => {
      sample.fillStyle = styles.getPropertyValue(role).trim();
      sample.fillRect(0, 0, 1, 1);
      return Array.from(sample.getImageData(0, 0, 1, 1).data)
        .slice(0, 3)
        .map((v) => v / 255);
    };
    const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
    const surface = rgb("--u-color-surface");
    const text = rgb("--u-color-on-surface");
    const primary = rgb("--u-color-primary");
    const brand = rgb("--u-color-brand");
    background = surface;
    palette = [
      surface,
      mix(surface, text, 0.045),
      mix(surface, primary, 0.17),
      mix(surface, brand, 0.8),
      mix(surface, text, 0.62),
      mix(surface, primary, 0.28),
    ];
  }
  // The route remains in clear circulation: living room → cased opening → dining/kitchen → return.
  const views = [
    { eye: [4.9, 1.55, 7.8], target: [2.8, 1.25, 1.5], seconds: 1.8 },
    { eye: [4.9, 1.55, 7.8], target: [2.8, 1.25, 1.5], seconds: 2.0 },
    { eye: [4.9, 1.55, 4.8], target: [1.0, 1.3, 2.6], seconds: 1.4 },
    { eye: [4.9, 1.55, 6.9], target: [8.8, 1.2, 5.1], seconds: 1.6 },
    { eye: [7.3, 1.55, 6.9], target: [9.6, 1.25, 1.8], seconds: 1.5 },
    { eye: [7.3, 1.55, 4.6], target: [9.6, 1.25, 1.5], seconds: 1.8 },
    { eye: [7.3, 1.55, 4.6], target: [9.6, 1.25, 1.5], seconds: 1.5 },
    { eye: [7.3, 1.55, 6.9], target: [3.0, 1.3, 2.0], seconds: 1.6 },
    { eye: [4.9, 1.55, 6.9], target: [2.8, 1.25, 1.5], seconds: 0.8 },
  ];
  const duration = views.reduce((sum, v) => sum + v.seconds, 0);
  function camera(time) {
    let t = time % duration;
    for (let i = 0; i < views.length; i++) {
      const a = views[i],
        b = views[(i + 1) % views.length];
      if (t <= a.seconds) {
        const f = t / a.seconds;
        const ease = f * f * (3 - 2 * f);
        const lerp = (key) => a[key].map((v, j) => v + (b[key][j] - v) * ease);
        return { eye: lerp("eye"), target: lerp("target") };
      }
      t -= a.seconds;
    }
    return views[0];
  }
  function render(time) {
    const { eye, target } = camera(time);
    const normalize = (v) => {
      const length = Math.hypot(...v);
      return v.map((n) => n / length);
    };
    const forward = normalize(target.map((v, i) => v - eye[i]));
    const right = normalize([-forward[2], 0, forward[0]]);
    const up = [
      right[1] * forward[2] - right[2] * forward[1],
      right[2] * forward[0] - right[0] * forward[2],
      right[0] * forward[1] - right[1] * forward[0],
    ];
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(canvas.clientWidth * ratio));
    const height = Math.max(1, Math.round((canvas.clientHeight || (canvas.clientWidth * 9) / 16) * ratio));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    gl.clearColor(...background, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(program);
    for (const [name, value] of Object.entries({ eye, forward, right, up }))
      gl.uniform3fv(gl.getUniformLocation(program, name), value);
    gl.uniform1f(gl.getUniformLocation(program, "aspect"), width / height);
    gl.uniform3fv(gl.getUniformLocation(program, "palette[0]"), palette.flat());
    const draw = (buffer, mode, count) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      for (const [name, size, offset] of [
        ["position", 3, 0],
        ["role", 1, 12],
        ["shade", 1, 16],
      ]) {
        const location = gl.getAttribLocation(program, name);
        gl.enableVertexAttribArray(location);
        gl.vertexAttribPointer(location, size, gl.FLOAT, false, 20, offset);
      }
      gl.drawArrays(mode, 0, count / 5);
    };
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1, 1);
    draw(faceBuffer, gl.TRIANGLES, faces.length);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    draw(edgeBuffer, gl.LINES, edges.length);
  }

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let paused = reducedMotion.matches,
    elapsed = 0,
    lastTime = 0,
    frame = 0,
    lost = false;
  function tick(now) {
    if (paused || document.hidden || lost) return;
    if (lastTime) elapsed += Math.min(0.25, (now - lastTime) / 1000);
    lastTime = now;
    render(elapsed);
    frame = requestAnimationFrame(tick);
  }
  function syncPlayback() {
    cancelAnimationFrame(frame);
    lastTime = 0;
    playback.setAttribute(
      "aria-label",
      paused ? "Play blueprint interior walkthrough" : "Pause blueprint interior walkthrough",
    );
    if (!paused && !document.hidden && !lost) frame = requestAnimationFrame(tick);
  }
  function refreshTheme() {
    refreshPalette();
    if (!lost) render(elapsed);
  }
  try {
    initialize();
    refreshPalette();
    render(0);
  } catch {
    return;
  }
  playback.disabled = false;
  playback.addEventListener("click", () => {
    paused = !paused;
    syncPlayback();
  });
  reducedMotion.addEventListener("change", () => {
    paused = reducedMotion.matches;
    syncPlayback();
  });
  document.addEventListener("visibilitychange", syncPlayback);
  document.addEventListener("uniform:theme", refreshTheme);
  window.addEventListener("resize", () => {
    if (!lost) render(elapsed);
  });
  new MutationObserver(refreshTheme).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-u-theme", "data-u-brand", "data-u-contrast", "style"],
  });
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    lost = true;
    syncPlayback();
  });
  canvas.addEventListener("webglcontextrestored", () => {
    initialize();
    lost = false;
    refreshTheme();
    syncPlayback();
  });
  syncPlayback();
})();
