// Vị trí attribute trong shader — phải khớp layout(location) ở trên.
const POSITION_LOCATION = 0;
const TEXCOORD_LOCATION = 1;

const vertexSource = `#version 300 es
  layout(location = 0) in vec2 position;
  layout(location = 1) in vec2 texCoord;
  uniform vec2 origin;
  uniform vec2 worldSize;
  out vec2 uv;
  void main() {
    vec2 p = (position - origin) / worldSize;
    gl_Position = vec4(p.x * 2.0 - 1.0, 1.0 - p.y * 2.0, 0.0, 1.0);
    uv = texCoord;
  }
`;

const fragmentSource = `#version 300 es
  precision mediump float;
  in vec2 uv;
  uniform sampler2D image;
  uniform float opacity;
  out vec4 color;
  void main() { color = texture(image, uv) * opacity; }
`;

export function grid(xs, ys) {
  return ys.map(y => xs.map(x => ({ x, y })));
}

export class WebGLStage {
  #surfaces = [];
  #textures = new Map();

  constructor(canvas, { x, y, width, height }) {
    this.canvas = canvas;
    this.width = width;
    this.height = height;
    const gl = canvas.getContext('webgl2', { antialias: false, depth: false, stencil: false });
    if (!gl) throw new Error('WebGL 2 unavailable');
    this.gl = gl;
    this.program = gl.createProgram();
    const vertex = compile(gl, gl.VERTEX_SHADER, vertexSource);
    const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentSource);
    gl.attachShader(this.program, vertex);
    gl.attachShader(this.program, fragment);
    gl.linkProgram(this.program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(this.program));

    gl.useProgram(this.program);
    gl.uniform2f(gl.getUniformLocation(this.program, 'origin'), x, y);
    gl.uniform2f(gl.getUniformLocation(this.program, 'worldSize'), width, height);
    this.opacity = gl.getUniformLocation(this.program, 'opacity');
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  clear() { this.gl.clear(this.gl.COLOR_BUFFER_BIT); }

  surface(image, rows) {
    const gl = this.gl;
    const points = rows.flat();
    const positions = new Float32Array(points.length * 2);
    const uv = new Float32Array(points.flatMap(({ x, y }) => [x / image.width, y / image.height]));
    const indices = [];
    const columns = rows[0].length;
    for (let row = 1; row < rows.length; row += 1) {
      for (let column = 1; column < columns; column += 1) {
        const a = (row - 1) * columns + column - 1;
        indices.push(a, a + 1, a + columns, a + columns, a + 1, a + columns + 1);
      }
    }

    const texture = this.#texture(image);

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vertexBuffer = attribute(gl, POSITION_LOCATION, positions, gl.DYNAMIC_DRAW);
    const uvBuffer = attribute(gl, TEXCOORD_LOCATION, uv, gl.STATIC_DRAW);
    const elements = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, elements);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
    this.#surfaces.push({ vao, buffers: [vertexBuffer, uvBuffer, elements] });

    return (map, opacity = 1) => {
      if (opacity <= 0) return;
      points.forEach((point, index) => {
        const { x, y } = map(point);
        positions[index * 2] = x;
        positions[index * 2 + 1] = y;
      });
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, positions);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1f(this.opacity, opacity);
      gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
    };
  }

  #texture(image) {
    const existing = this.#textures.get(image);
    if (existing) return existing;
    const gl = this.gl;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.#textures.set(image, texture);
    return texture;
  }

  resize() {
    const deviceWidth = this.canvas.clientWidth * (window.devicePixelRatio || 1);
    const width = Math.max(2, Math.min(this.width, Math.round(deviceWidth)));
    const height = Math.round(width * this.height / this.width);
    if (this.canvas.width !== width) this.canvas.width = width;
    if (this.canvas.height !== height) this.canvas.height = height;
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  close() {
    for (const texture of this.#textures.values()) this.gl.deleteTexture(texture);
    this.#textures.clear();
    for (const { vao, buffers } of this.#surfaces) {
      this.gl.deleteVertexArray(vao);
      buffers.forEach(buffer => this.gl.deleteBuffer(buffer));
    }
    this.gl.deleteProgram(this.program);
  }
}

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
  return shader;
}

function attribute(gl, location, data, usage) {
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data, usage);
  gl.enableVertexAttribArray(location);
  gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0);
  return buffer;
}
