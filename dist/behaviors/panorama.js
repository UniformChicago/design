// Uniform behavior "panorama": load it after behaviors/core.js.
(function (root) {
  const part = root.UniformInteractions?.[Symbol.for("uniform.part")];
  if (!part) {
    const error = new Error("behaviors/panorama.js needs behaviors/core.js, loaded before it; nothing was set up");
    (root.UniformErrors ??= []).push({ component: "panorama", error });
    return console.error("Uniform: panorama failed: " + error.message);
  }
  part((guard, translate, register, strings, api) => {
    strings({
      "panorama.view":
        "360-degree view: {room}. Drag to look around, or use the arrow keys. Home resets the view.",
      "panorama.loading": "Loading the room…",
      "panorama.fallback": "360-degree view unavailable. Scroll the room images below.",
      "panorama.left": "Look left",
      "panorama.right": "Look right",
      "panorama.reset": "Reset view",
    });
    register("panorama", ".u-panorama", (element, { options, listen, cleanups }) => {
      const doc = element.ownerDocument;
      const rooms = [...element.querySelectorAll(".u-panorama__room")];
      const links = [...element.querySelectorAll(".u-panorama__rooms a")];
      if (!rooms.length || links.length !== rooms.length) return;
      const motion = root.matchMedia("(prefers-reduced-motion: reduce)");
      if (motion.matches) return;
      const t = translate(element, options);
      const canvas = doc.createElement("canvas");
      canvas.className = "u-panorama__view";
      canvas.tabIndex = 0;
      canvas.setAttribute("role", "img");
      canvas.hidden = true;
      const status = doc.createElement("p");
      status.className = "u-hint";
      status.setAttribute("role", "status");
      const controls = doc.createElement("div");
      controls.className = "u-panorama__controls";
      controls.hidden = true;
      element.querySelector(".u-panorama__rooms").after(canvas, controls, status);
      let gl, program, texture, buffer, observer, resized;
      let disposed = false,
        lost = false,
        unavailable = false,
        generation = 0,
        selected = 0,
        yaw = 0,
        pitch = 0,
        pointer;
      const fallback = () => {
        unavailable = true;
        generation++;
        canvas.hidden = controls.hidden = true;
        delete element.dataset.uState;
        links.forEach((link) => link.removeAttribute("aria-current"));
        status.textContent = t("panorama.fallback");
      };
      const release = () => {
        if (!gl) return;
        gl.deleteTexture(texture);
        gl.deleteBuffer(buffer);
        gl.deleteProgram(program);
      };
      cleanups.push(() => {
        disposed = true;
        generation++;
        observer?.disconnect();
        resized?.disconnect();
        release();
        canvas.remove();
        controls.remove();
        status.remove();
        links.forEach((link) => link.removeAttribute("aria-current"));
        delete element.dataset.uState;
      });
      try {
        gl = canvas.getContext("webgl", { alpha: false, antialias: false });
        if (!gl) return fallback();
        const shader = (type, source) => {
          const item = gl.createShader(type);
          gl.shaderSource(item, source);
          gl.compileShader(item);
          if (!gl.getShaderParameter(item, gl.COMPILE_STATUS)) {
            gl.deleteShader(item);
            throw new Error("panorama shader");
          }
          return item;
        };
        const vertex = shader(
          gl.VERTEX_SHADER,
          "attribute vec2 p; varying vec2 v; void main(){v=p;gl_Position=vec4(p,0.,1.);}",
        );
        const fragment = shader(
          gl.FRAGMENT_SHADER,
          `precision mediump float;
      varying vec2 v; uniform sampler2D image; uniform vec2 angle; uniform float aspect;
      void main(){
        vec3 r=normalize(vec3(v.x*aspect*.7,v.y*.7,1.));
        float cp=cos(angle.y),sp=sin(angle.y),cy=cos(angle.x),sy=sin(angle.x);
        r=vec3(r.x,r.y*cp+r.z*sp,r.z*cp-r.y*sp);
        r=vec3(r.x*cy+r.z*sy,r.y,r.z*cy-r.x*sy);
        vec2 uv=vec2(fract(atan(r.x,r.z)/6.2831853+.5),.5-asin(clamp(r.y,-1.,1.))/3.14159265);
        gl_FragColor=texture2D(image,uv);
      }`,
        );
        program = gl.createProgram();
        gl.attachShader(program, vertex);
        gl.attachShader(program, fragment);
        gl.linkProgram(program);
        gl.deleteShader(vertex);
        gl.deleteShader(fragment);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("panorama program");
        gl.useProgram(program);
        buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(
          gl.ARRAY_BUFFER,
          new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
          gl.STATIC_DRAW,
        );
        const position = gl.getAttribLocation(program, "p");
        gl.enableVertexAttribArray(position);
        gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
        texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      } catch {
        release();
        return fallback();
      }
      const draw = () => {
        if (disposed || lost || canvas.hidden) return;
        const box = canvas.getBoundingClientRect();
        const scale = Math.min(root.devicePixelRatio || 1, 2);
        canvas.width = Math.max(1, Math.round(box.width * scale));
        canvas.height = Math.max(1, Math.round(box.height * scale));
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(gl.getUniformLocation(program, "angle"), yaw, pitch);
        gl.uniform1f(gl.getUniformLocation(program, "aspect"), canvas.width / canvas.height);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      };
      const load = () => {
        if (disposed || lost || motion.matches) return;
        unavailable = false;
        const serial = ++generation;
        const image = new root.Image();
        status.textContent = t("panorama.loading");
        image.onload = guard("panorama", () => {
          if (disposed || lost || serial !== generation) return;
          try {
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
            if (gl.getError() !== gl.NO_ERROR) return fallback();
            canvas.hidden = controls.hidden = false;
            element.dataset.uState = "interactive";
            canvas.setAttribute("aria-label", t("panorama.view", { room: links[selected].textContent.trim() }));
            links.forEach((link, at) =>
              at === selected ? link.setAttribute("aria-current", "true") : link.removeAttribute("aria-current"),
            );
            status.textContent = "";
            draw();
          } catch {
            fallback();
          }
        });
        image.onerror = guard("panorama", () => serial === generation && !disposed && fallback());
        image.src = rooms[selected].querySelector("img").src;
      };
      const pan = (x, y = 0) => {
        yaw = (yaw + x) % (Math.PI * 2);
        pitch = Math.max(-1.35, Math.min(1.35, pitch + y));
        draw();
      };
      for (const [key, action] of [
        ["left", () => pan(-0.2)],
        ["right", () => pan(0.2)],
        [
          "reset",
          () => {
            yaw = pitch = 0;
            draw();
          },
        ],
      ]) {
        const button = doc.createElement("button");
        button.type = "button";
        button.className = "u-button u-button--quiet";
        button.textContent = t(`panorama.${key}`);
        controls.append(button);
        listen(button, "click", action);
      }
      links.forEach((link, at) =>
        listen(link, "click", (event) => {
          if (
            unavailable ||
            lost ||
            motion.matches ||
            event.button ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey
          )
            return;
          event.preventDefault();
          selected = at;
          yaw = pitch = 0;
          load();
        }),
      );
      listen(doc, "click", (event) => {
        if (
          event.defaultPrevented ||
          unavailable ||
          lost ||
          motion.matches ||
          event.button ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey
        )
          return;
        const link = event.target.closest?.("a[href]");
        if (!link || element.contains(link)) return;
        const at = rooms.findIndex((room) => link.getAttribute("href") === `#${room.id}`);
        if (at < 0) return;
        event.preventDefault();
        selected = at;
        yaw = pitch = 0;
        load();
        element.scrollIntoView({ block: "start" });
      });
      listen(canvas, "keydown", (event) => {
        const actions = {
          ArrowLeft: () => pan(-0.15),
          ArrowRight: () => pan(0.15),
          ArrowUp: () => pan(0, 0.1),
          ArrowDown: () => pan(0, -0.1),
          Home: () => {
            yaw = pitch = 0;
            draw();
          },
        };
        if (actions[event.key]) {
          event.preventDefault();
          actions[event.key]();
        }
      });
      listen(canvas, "pointerdown", (event) => {
        if (event.button) return;
        pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
        canvas.setPointerCapture(event.pointerId);
      });
      listen(canvas, "pointermove", (event) => {
        if (!pointer || pointer.id !== event.pointerId) return;
        pan((pointer.x - event.clientX) * 0.005, (event.clientY - pointer.y) * 0.005);
        pointer.x = event.clientX;
        pointer.y = event.clientY;
      });
      for (const name of ["pointerup", "pointercancel", "lostpointercapture"])
        listen(canvas, name, () => {
          pointer = null;
        });
      listen(canvas, "webglcontextlost", (event) => {
        event.preventDefault();
        lost = true;
        fallback();
      });
      listen(motion, "change", () => (motion.matches ? fallback() : load()));
      observer = new root.MutationObserver(
        guard("panorama", (records) => {
          if (records.some((record) => record.target === rooms[selected].querySelector("img"))) load();
        }),
      );
      rooms.forEach((room) =>
        observer.observe(room.querySelector("img"), { attributes: true, attributeFilter: ["src"] }),
      );
      if (root.ResizeObserver) {
        resized = new root.ResizeObserver(guard("panorama", draw));
        resized.observe(canvas);
      } else listen(root, "resize", draw);
      load();
      element.dataset.uReady = "";
    });
  });
})(globalThis);
