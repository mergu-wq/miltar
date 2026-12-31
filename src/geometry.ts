import { add3, cross3, dot3, mul3, normalize3, sub3, type Vec3 } from './math';

export interface SurfaceMaterial {
  color: Vec3;
  roughness: number;
  metallic: number;
}

const VERTEX_FLOATS = 11;

export class GeometryBuilder {
  private data: number[] = [];

  get vertexCount(): number { return this.data.length / VERTEX_FLOATS; }
  get vertexData(): Float32Array { return new Float32Array(this.data); }

  private vertex(position: Vec3, normal: Vec3, material: SurfaceMaterial): void {
    this.data.push(
      position[0], position[1], position[2],
      normal[0], normal[1], normal[2],
      material.color[0], material.color[1], material.color[2],
      material.roughness, material.metallic
    );
  }

  private triangle(a: Vec3, b: Vec3, c: Vec3, material: SurfaceMaterial, normals?: [Vec3, Vec3, Vec3]): void {
    const faceNormal = normalize3(cross3(sub3(b, a), sub3(c, a)));
    this.vertex(a, normals?.[0] ?? faceNormal, material);
    this.vertex(b, normals?.[1] ?? faceNormal, material);
    this.vertex(c, normals?.[2] ?? faceNormal, material);
  }

  addRoundedBox(center: Vec3, size: Vec3, radius: number, material: SurfaceMaterial, rotationZ = 0, subdivisions = 5): void {
    const half: Vec3 = [size[0] / 2, size[1] / 2, size[2] / 2];
    const r = Math.max(0.001, Math.min(radius, half[0] * 0.45, half[1] * 0.45, half[2] * 0.45));
    const rotate = (p: Vec3): Vec3 => {
      const c = Math.cos(rotationZ), s = Math.sin(rotationZ);
      return [center[0] + p[0] * c - p[1] * s, center[1] + p[0] * s + p[1] * c, center[2] + p[2]];
    };
    const rotateNormal = (n: Vec3): Vec3 => normalize3([n[0] * Math.cos(rotationZ) - n[1] * Math.sin(rotationZ), n[0] * Math.sin(rotationZ) + n[1] * Math.cos(rotationZ), n[2]]);
    const faces: Array<{ n: Vec3; u: Vec3; v: Vec3; hu: number; hv: number }> = [
      { n: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1], hu: half[1], hv: half[2] },
      { n: [-1, 0, 0], u: [0, -1, 0], v: [0, 0, 1], hu: half[1], hv: half[2] },
      { n: [0, 1, 0], u: [-1, 0, 0], v: [0, 0, 1], hu: half[0], hv: half[2] },
      { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1], hu: half[0], hv: half[2] },
      { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0], hu: half[0], hv: half[1] },
      { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0], hu: half[0], hv: half[1] }
    ];

    for (const face of faces) {
      const points: Vec3[][] = [];
      const normals: Vec3[][] = [];
      for (let iy = 0; iy <= subdivisions; iy++) {
        const row: Vec3[] = [];
        const nrow: Vec3[] = [];
        const vv = (iy / subdivisions * 2 - 1) * face.hv;
        for (let ix = 0; ix <= subdivisions; ix++) {
          const uu = (ix / subdivisions * 2 - 1) * face.hu;
          const raw = add3(mul3(face.n, dot3(face.n, face.n) === 0 ? 0 : (face.n[0] !== 0 ? half[0] : face.n[1] !== 0 ? half[1] : half[2])), add3(mul3(face.u, uu), mul3(face.v, vv)));
          const inner: Vec3 = [
            Math.max(-half[0] + r, Math.min(half[0] - r, raw[0])),
            Math.max(-half[1] + r, Math.min(half[1] - r, raw[1])),
            Math.max(-half[2] + r, Math.min(half[2] - r, raw[2]))
          ];
          const normal = normalize3(sub3(raw, inner));
          const local = add3(inner, mul3(normal, r));
          row.push(rotate(local));
          nrow.push(rotateNormal(normal));
        }
        points.push(row);
        normals.push(nrow);
      }
      for (let iy = 0; iy < subdivisions; iy++) {
        for (let ix = 0; ix < subdivisions; ix++) {
          const a = points[iy][ix], b = points[iy][ix + 1], c = points[iy + 1][ix], d = points[iy + 1][ix + 1];
          const na = normals[iy][ix], nb = normals[iy][ix + 1], nc = normals[iy + 1][ix], nd = normals[iy + 1][ix + 1];
          this.triangle(a, c, b, material, [na, nc, nb]);
          this.triangle(b, c, d, material, [nb, nc, nd]);
        }
      }
    }
  }

  addCylinder(start: Vec3, end: Vec3, startRadius: number, endRadius: number, material: SurfaceMaterial, segments = 24, cap = true): void {
    const axis = normalize3(sub3(end, start));
    const reference: Vec3 = Math.abs(axis[1]) > 0.92 ? [0, 0, 1] : [0, 1, 0];
    const u = normalize3(cross3(axis, reference));
    const v = normalize3(cross3(axis, u));
    const ringA: Vec3[] = [], ringB: Vec3[] = [], normalA: Vec3[] = [], normalB: Vec3[] = [];
    for (let i = 0; i <= segments; i++) {
      const angle = (i / segments) * Math.PI * 2;
      const radial = add3(mul3(u, Math.cos(angle)), mul3(v, Math.sin(angle)));
      ringA.push(add3(start, mul3(radial, startRadius)));
      ringB.push(add3(end, mul3(radial, endRadius)));
      normalA.push(normalize3(add3(mul3(radial, Math.max(startRadius, 0.001)), mul3(axis, startRadius - endRadius))));
      normalB.push(normalize3(add3(mul3(radial, Math.max(endRadius, 0.001)), mul3(axis, startRadius - endRadius))));
    }
    for (let i = 0; i < segments; i++) {
      this.triangle(ringA[i], ringB[i], ringA[i + 1], material, [normalA[i], normalB[i], normalA[i + 1]]);
      this.triangle(ringA[i + 1], ringB[i], ringB[i + 1], material, [normalA[i + 1], normalB[i], normalB[i + 1]]);
      if (cap) {
        this.triangle(start, ringA[i + 1], ringA[i], material, [mul3(axis, -1), mul3(axis, -1), mul3(axis, -1)]);
        this.triangle(end, ringB[i], ringB[i + 1], material, [axis, axis, axis]);
      }
    }
  }

  addLineTube(points: Vec3[], radius: number, material: SurfaceMaterial, segments = 12): void {
    for (let i = 0; i < points.length - 1; i++) {
      this.addCylinder(points[i], points[i + 1], radius, radius, material, segments, true);
    }
  }
}

const mat = (color: Vec3, roughness: number, metallic: number): SurfaceMaterial => ({ color, roughness, metallic });

export function buildDisplayModel(): Float32Array {
  const g = new GeometryBuilder();
  // Subdued finishes separate coated metal, bare steel, polymer and rubber visually.
  const receiver = mat([0.048, 0.056, 0.063], 0.44, 0.72);
  const receiverEdge = mat([0.074, 0.083, 0.091], 0.38, 0.76);
  const polymer = mat([0.018, 0.021, 0.022], 0.84, 0.025);
  const polymerEdge = mat([0.032, 0.037, 0.038], 0.72, 0.04);
  const steel = mat([0.105, 0.118, 0.128], 0.34, 0.88);
  const darkSteel = mat([0.031, 0.037, 0.042], 0.39, 0.82);
  const rubber = mat([0.010, 0.012, 0.013], 0.93, 0.005);
  const accent = mat([0.13, 0.116, 0.091], 0.62, 0.24);
  const floor = mat([0.035, 0.043, 0.049], 0.82, 0.12);
  const plinth = mat([0.075, 0.084, 0.088], 0.48, 0.48);

  // A restrained museum-style plinth anchors the static display object.
  g.addRoundedBox([0, -0.93, 0], [6.1, 0.15, 2.05], 0.09, floor, 0, 6);
  g.addRoundedBox([0, -0.83, 0], [5.72, 0.08, 1.72], 0.045, plinth, 0, 5);
  g.addRoundedBox([0, -0.775, 0], [5.48, 0.025, 1.48], 0.012, darkSteel, 0, 4);

  // Main exterior silhouette — deliberately solid and non-operational.
  g.addRoundedBox([0.02, 0.10, 0], [1.26, 0.27, 0.39], 0.055, receiver, 0, 8);
  g.addRoundedBox([0.00, -0.115, 0], [0.82, 0.22, 0.36], 0.045, receiverEdge, 0, 7);
  g.addRoundedBox([-0.18, -0.115, 0], [0.36, 0.235, 0.365], 0.035, receiver, 0, 6);
  g.addRoundedBox([0.47, 0.055, 0], [0.19, 0.17, 0.405], 0.035, receiverEdge, 0, 6);

  // Fixed rear extension and one-piece stock silhouette.
  g.addCylinder([-0.59, 0.10, 0], [-1.20, 0.10, 0], 0.105, 0.105, darkSteel, 32);
  g.addRoundedBox([-1.20, 0.085, 0], [0.82, 0.35, 0.39], 0.085, polymer, -0.015, 8);
  g.addRoundedBox([-1.59, 0.075, 0], [0.105, 0.385, 0.405], 0.045, rubber, -0.015, 8);
  g.addRoundedBox([-1.22, 0.085, 0.205], [0.43, 0.16, 0.025], 0.012, polymerEdge, -0.015, 5);
  g.addRoundedBox([-1.22, 0.085, -0.205], [0.43, 0.16, 0.025], 0.012, polymerEdge, -0.015, 5);
  g.addRoundedBox([-1.18, -0.035, 0], [0.35, 0.055, 0.34], 0.02, rubber, -0.015, 5);
  // Fine molded texture on the fixed stock and butt pad; purely cosmetic.
  for (let i = 0; i < 6; i++) {
    const y = -0.075 + i * 0.052;
    g.addRoundedBox([-1.647, y, 0], [0.008, 0.018, 0.265], 0.003, polymerEdge, -0.015, 3);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = -1.49 + i * 0.085;
      g.addRoundedBox([x, 0.085, side * 0.205], [0.012, 0.115, 0.007], 0.003, rubber, -0.015, 3);
    }
  }

  // Softly raised stock-side panels add a sculpted, molded-plastic finish.
  for (const side of [-1, 1]) {
    g.addRoundedBox([-1.22, 0.205, side * 0.222], [0.46, 0.035, 0.009], 0.012, polymerEdge, -0.015, 6);
    g.addRoundedBox([-1.22, 0.177, side * 0.228], [0.31, 0.006, 0.004], 0.002, rubber, -0.015, 3);
    g.addRoundedBox([-1.49, -0.015, side * 0.205], [0.12, 0.07, 0.012], 0.018, polymerEdge, -0.015, 5);
  }

  // Rounded, ribbed fore-end shell. The geometry is a closed visual prop, not a usable assembly.
  g.addCylinder([0.70, 0.075, 0], [1.73, 0.075, 0], 0.198, 0.198, polymer, 48, false);
  g.addCylinder([0.70, 0.075, 0], [0.745, 0.075, 0], 0.207, 0.207, polymerEdge, 40, true);
  g.addCylinder([1.685, 0.075, 0], [1.73, 0.075, 0], 0.207, 0.207, polymerEdge, 40, true);
  for (let i = 0; i < 14; i++) {
    const x = 0.79 + i * 0.063;
    g.addCylinder([x, 0.075, 0], [x + 0.019, 0.075, 0], 0.211, 0.211, polymerEdge, 36, true);
  }
  // Shallow dark inlays break up the curved shell visually; these are surface decoration only.
  for (const side of [-1, 1]) {
    for (let row = 0; row < 2; row++) {
      const y = row === 0 ? 0.125 : 0.025;
      for (let i = 0; i < 7; i++) {
        const x = 0.86 + i * 0.112;
        g.addRoundedBox([x, y, side * 0.196], [0.054, 0.026, 0.009], 0.006, darkSteel, 0, 4);
        g.addRoundedBox([x, y - 0.019, side * 0.201], [0.032, 0.004, 0.004], 0.0015, receiverEdge, 0, 3);
      }
    }
  }

  g.addCylinder([1.55, 0.075, 0], [2.53, 0.075, 0], 0.052, 0.052, darkSteel, 40);
  g.addCylinder([2.50, 0.075, 0], [2.64, 0.075, 0], 0.072, 0.062, steel, 40);
  g.addCylinder([2.64, 0.075, 0], [2.69, 0.075, 0], 0.062, 0.062, darkSteel, 40);

  // Top spine and repeated shallow ribs are decorative surface geometry only.
  g.addRoundedBox([0.57, 0.265, 0], [1.26, 0.065, 0.20], 0.015, steel, 0, 6);
  for (let i = 0; i < 27; i++) {
    const x = 0.00 + i * 0.055;
    if (x > 1.91) continue;
    g.addRoundedBox([x, 0.307, 0], [0.027, 0.018, 0.235], 0.006, darkSteel, 0, 3);
  }

  // Static grip and solid display magazine; neither has an interior or moving parts.
  g.addRoundedBox([-0.23, -0.465, 0], [0.28, 0.58, 0.29], 0.055, polymer, -0.20, 8);
  g.addRoundedBox([-0.23, -0.48, 0.153], [0.19, 0.39, 0.018], 0.012, polymerEdge, -0.20, 5);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const x = -0.29 + i * 0.019;
      g.addRoundedBox([x, -0.48, side * 0.165], [0.007, 0.27, 0.006], 0.002, rubber, -0.20, 3);
    }
  }
  g.addRoundedBox([0.37, -0.39, 0], [0.31, 0.70, 0.30], 0.055, polymer, 0.05, 8);
  g.addRoundedBox([0.37, -0.746, 0], [0.34, 0.055, 0.325], 0.022, rubber, 0.05, 5);
  g.addRoundedBox([0.37, -0.38, 0.158], [0.22, 0.47, 0.014], 0.008, polymerEdge, 0.05, 5);
  g.addRoundedBox([0.37, -0.38, -0.158], [0.22, 0.47, 0.014], 0.008, polymerEdge, 0.05, 5);
  // Broad, shallow molded bands add material breakup to the solid display magazine.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const x = 0.29 + i * 0.023;
      g.addRoundedBox([x, -0.38, side * 0.168], [0.006, 0.40, 0.006], 0.002, rubber, 0.05, 3);
    }
  }

  // Simple curved guard-shaped display loop, permanently closed and non-functional.
  g.addLineTube([
    [0.12, -0.245, 0.0], [0.13, -0.44, 0.0], [0.18, -0.49, 0.0],
    [0.50, -0.49, 0.0], [0.56, -0.44, 0.0], [0.57, -0.245, 0.0]
  ], 0.022, receiverEdge, 10);

  // Low-detail fixed sight silhouettes: recognizable from a distance, with no working internals.
  g.addRoundedBox([0.67, 0.365, 0], [0.18, 0.105, 0.25], 0.018, darkSteel, 0, 5);
  g.addRoundedBox([0.67, 0.438, 0], [0.075, 0.055, 0.09], 0.015, steel, 0, 5);
  g.addRoundedBox([1.88, 0.36, 0], [0.16, 0.31, 0.17], 0.025, darkSteel, 0, 6);
  g.addRoundedBox([1.88, 0.53, 0], [0.08, 0.055, 0.105], 0.016, steel, 0, 5);
  g.addRoundedBox([1.88, 0.28, 0], [0.24, 0.075, 0.21], 0.018, receiverEdge, 0, 5);

  // Side rails and broad recessed-looking panels on both sides of the fore-end.
  for (const side of [-1, 1]) {
    const z = side * 0.222;
    g.addRoundedBox([1.20, 0.075, z], [0.88, 0.105, 0.035], 0.012, receiverEdge, 0, 5);
    for (let i = 0; i < 10; i++) {
      const x = 0.82 + i * 0.078;
      g.addRoundedBox([x, 0.075, side * 0.246], [0.034, 0.13, 0.018], 0.004, steel, 0, 3);
    }
    g.addRoundedBox([0.02, 0.095, side * 0.207], [0.65, 0.085, 0.018], 0.012, darkSteel, 0, 5);
    g.addRoundedBox([0.02, -0.09, side * 0.193], [0.47, 0.045, 0.016], 0.008, receiver, 0, 4);
    // Tiny recessed-style panel accents, not controls.
    for (let i = 0; i < 4; i++) {
      g.addRoundedBox([-0.20 + i * 0.105, 0.10, side * 0.218], [0.065, 0.012, 0.008], 0.003, accent, 0, 3);
    }
  }

  // Generic inset identification plates; no controls or internal mechanisms are modeled.
  for (const side of [-1, 1]) {
    g.addRoundedBox([-0.02, 0.142, side * 0.224], [0.28, 0.045, 0.008], 0.008, darkSteel, 0, 5);
    g.addRoundedBox([-0.02, 0.142, side * 0.23], [0.19, 0.006, 0.004], 0.002, accent, 0, 3);
    for (let i = 0; i < 3; i++) {
      g.addCylinder([-0.115 + i * 0.095, 0.112, side * 0.225], [-0.115 + i * 0.095, 0.112, side * 0.232], 0.008, 0.008, steel, 12, true);
    }
  }

  // Small flush fastener details and subtle edge highlights.
  const fasteners: Array<[number, number, number]> = [
    [-0.43, 0.16, 0.202], [-0.04, 0.16, 0.202], [0.39, 0.16, 0.202], [0.58, -0.13, 0.188],
    [-0.43, 0.16, -0.202], [-0.04, 0.16, -0.202], [0.39, 0.16, -0.202], [0.58, -0.13, -0.188],
    [0.88, 0.08, 0.245], [1.55, 0.08, 0.245], [0.88, 0.08, -0.245], [1.55, 0.08, -0.245]
  ];
  for (const [x, y, z] of fasteners) {
    const sign = Math.sign(z);
    g.addCylinder([x, y, z], [x, y, z + sign * 0.012], 0.022, 0.022, steel, 16, true);
  }

  // Thin inlaid seams add surface breakup without reproducing internal assemblies.
  for (const side of [-1, 1]) {
    const z = side * 0.206;
    g.addRoundedBox([-0.13, 0.215, z], [0.56, 0.009, 0.008], 0.003, steel, 0, 3);
    g.addRoundedBox([0.95, -0.045, side * 0.22], [0.55, 0.008, 0.008], 0.003, darkSteel, 0, 3);
  }

  // Soft-edged floor contact markers keep the scene grounded in the viewport.
  g.addRoundedBox([0, -0.999, 0], [4.7, 0.012, 0.72], 0.006, rubber, 0, 4);
  return g.vertexData;
}
