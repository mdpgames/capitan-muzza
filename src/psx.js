// Aspecto PlayStation: vértices que saltan de pixel en pixel, 15 bits de color y tramado.
// Se cambia el pedazo común de los shaders de Three.js para que valga en todos los materiales.
import * as THREE from 'three';

export const snap = { value: new THREE.Vector2(180, 320) };
THREE.ShaderChunk.project_vertex += `
#ifndef NO_SNAP
  { vec2 g = vec2(180.0, 320.0) * 1.0; if (gl_Position.w > 0.0) { vec3 q = gl_Position.xyz / gl_Position.w; q.xy = floor(q.xy * g + 0.5) / g; gl_Position.xyz = q * gl_Position.w; } }
#endif
`;
THREE.ShaderChunk.dithering_fragment = `
  {
    ivec2 p = ivec2(mod(gl_FragCoord.xy, 4.0));
    int i = p.x + p.y * 4;
    float m[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
    gl_FragColor.rgb = floor(gl_FragColor.rgb * 31.0 + m[i] / 16.0) / 31.0;
  }
`;

// Junta muchas piezas con color por vértice en una sola malla
export class Mesher {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; }
  tri(a, b, c, col, ua = [0, 0], ub = [0, 0], uc = [0, 0]) {
    const x1 = b[0] - a[0], y1 = b[1] - a[1], z1 = b[2] - a[2], x2 = c[0] - a[0], y2 = c[1] - a[1], z2 = c[2] - a[2];
    let nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    this.p.push(...a, ...b, ...c);
    this.n.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    for (let i = 0; i < 3; i++) this.c.push(col.r, col.g, col.b);
    this.u.push(...ua, ...ub, ...uc);
  }
  quad(a, b, c, d, col, u = [[0, 0], [1, 0], [1, 1], [0, 1]]) {
    this.tri(a, b, c, col, u[0], u[1], u[2]);
    this.tri(a, c, d, col, u[0], u[2], u[3]);
  }
  // Caja girada en el eje vertical, con azulejos de tile unidades
  box(x, y, z, hx, hy, hz, yaw, col, tile = 0, faces = 'sides top bottom', topCol = col) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const w = (lx, ly, lz) => [x - c * lx + s * lz, y + ly, z + s * lx + c * lz];
    const uv = (a, b) => (tile ? [[0, 0], [Math.max(1, Math.round((a * 2) / tile)), 0], [Math.max(1, Math.round((a * 2) / tile)), Math.max(1, Math.round((b * 2) / tile))], [0, Math.max(1, Math.round((b * 2) / tile))]] : undefined);
    if (faces.includes('sides')) {
      this.quad(w(hx, -hy, hz), w(-hx, -hy, hz), w(-hx, hy, hz), w(hx, hy, hz), col, uv(hx, hy));
      this.quad(w(-hx, -hy, -hz), w(hx, -hy, -hz), w(hx, hy, -hz), w(-hx, hy, -hz), col, uv(hx, hy));
      this.quad(w(-hx, -hy, hz), w(-hx, -hy, -hz), w(-hx, hy, -hz), w(-hx, hy, hz), col, uv(hz, hy));
      this.quad(w(hx, -hy, -hz), w(hx, -hy, hz), w(hx, hy, hz), w(hx, hy, -hz), col, uv(hz, hy));
    }
    if (faces.includes('top')) this.quad(w(hx, hy, hz), w(-hx, hy, hz), w(-hx, hy, -hz), w(hx, hy, -hz), topCol, uv(hx, hz));
    if (faces.includes('bottom')) this.quad(w(hx, -hy, -hz), w(-hx, -hy, -hz), w(-hx, -hy, hz), w(hx, -hy, hz), col, uv(hx, hz));
  }
  // Tubo de anillos: secs = [y, radioX, radioZ, corrimientoX, corrimientoZ, color]
  loft(secs, sides = 6, turn = 0) {
    const ring = (s) => Array.from({ length: sides }, (_, i) => {
      const a = turn + (i / sides) * Math.PI * 2;
      return [(s[3] || 0) + Math.sin(a) * s[1], s[0], (s[4] || 0) + Math.cos(a) * s[2]];
    });
    let prev = ring(secs[0]);
    const cap = (r, col, up) => { for (let i = 1; i < sides - 1; i++) up ? this.tri(r[0], r[i], r[i + 1], col) : this.tri(r[0], r[i + 1], r[i], col); };
    cap(prev, secs[0][5], false);
    for (let k = 1; k < secs.length; k++) {
      const cur = ring(secs[k]);
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides;
        this.quad(prev[i], prev[j], cur[j], cur[i], secs[k][5]);
      }
      prev = cur;
    }
    cap(prev, secs[secs.length - 1][5], true);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    return g;
  }
  mesh(mat) { return new THREE.Mesh(this.geometry(), mat); }
}
export const C = (hex) => new THREE.Color(hex);
export const vertexMat = () => new THREE.MeshLambertMaterial({ vertexColors: true });
