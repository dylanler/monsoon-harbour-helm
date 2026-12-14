import * as T from 'three'
import { light, gate, towerX, rocks, buoys, Voyage, waterHeight } from './voyage'
import { distress } from './rescue'
import { Model, matte, metal, lit, glow, beam, random, pi, type Vec } from './visuals'
const dark = matte('#223142'),
  concrete = matte('#acbaca'),
  trim = matte('#142232')
const gold = lit('#ffbf64', 2.1),
  blue = lit('#6bb6ff', 1.37),
  white = lit('#ffe3b5', 2.12)
const red = lit('#ff2710', 4),
  green = lit('#05ff80', 5),
  steel = metal('#394655')
const rand = random(824)

function drawbridge(m: Model) {
  const litStone = lit('#829ab9', 0.68),
    glass = lit('#152c4a', 0.87)
  for (const s of [-1, 1]) {
    const x = s * towerX
    const shape = new T.Shape()
    shape.moveTo(0, 0)
    shape.lineTo(35, 0)
    shape.lineTo(35, -7)
    shape.bezierCurveTo(28, 0, 7, 0, 0, -7)
    shape.lineTo(0, 0)
    for (let i = 0; i < 8; i++) {
      const x0 = x + (16 + i * 35) * s
      m.box(concrete, [x0, 5, gate], [4, 19, 19])
      m.box(dark, [x0, 1, gate], [7, 4, 23])
      m.part(
        new T.ExtrudeGeometry(shape, { depth: 17, bevelEnabled: false }),
        litStone,
        [x0, 13, gate - 8.5 * s],
        [0, s < 0 ? pi : 0, 0],
      )
    }
    m.box(concrete, [s * 191, 14, gate], [277, 3, 19])
    m.box(blue, [s * 191, 13.61, gate + 9.61], [277, 0.38, 0.37])
    m.box(gold, [s * 191, 16, gate + 9.61], [277, 0.21, 0.36])
    for (let i = 0; i < 17; i++) {
      const u = x + s * (11 + 16 * i)
      m.rod(steel, [u, 15, gate + 8], [u, 21, gate + 8], 0.14)
      m.ball(white, [u, 21, gate + 8], 0.38)
      glow(m, [u, 21, gate + 8], '#ffab44', 9, 0.62)
    }
    m.box(dark, [x, 1, gate], [29, 5, 47])
    for (let i = -3; i <= 3; i++) {
      m.box(steel, [x - 14.35 * s, 1.49, gate + i * 6.5], [1.4, 5.9, 1.21])
      m.ball(gold, [x - 14.6 * s, 4.58, gate + i * 6.5], 0.295)
      m.box(dark, [x - 10.5 * s, 8, gate + i * 4.53], [1.24, 9, 1])
    }
    m.box(blue, [x - 11 * s, 12.44, gate], [0.48, 0.39, 32])
    m.box(concrete, [x, 8, gate], [21, 12, 31])
    m.box(glass, [x, 61, gate], [9, 9, 35])
    for (let j = 0; j < 3; j++) m.box(j === 2 ? gold : blue, [x, 57 + 4 * j, gate], [10, 0.58, 39])
    for (const off of [-16, 16]) {
      const z = gate + off
      m.box(litStone, [x, 34, z], [8.8, 63, 8.8])
      m.box(concrete, [x, 8, z], [11, 13, 11])
      m.box(glass, [x, 37, z + 4.51], [4, 57, 0.25])
      for (let j = 0; j < 21; j++) m.box(blue, [x, 8 + 2.4 * j, z + 4.77], [1.61, 0.36, 0.22])
      for (const o of [-1, 1]) {
        m.box(white, [x + o * 3.2, 31, z + 4.55], [0.59, 54, 0.4])
        m.box(blue, [x + o * 4.53, 30, z], [0.35, 55, 1.16])
      }
      m.box(trim, [x, 63.7, z], [10.3, 12, 10.3])
      m.box(gold, [x, 60, z], [10.57, 2.9, 10.57])
      m.box(white, [x, 69.52, z], [11, 0.61, 11])
      for (const i of [-3, -1, 1, 3]) {
        m.box(dark, [x + i, 60, z + 5.36], [0.18, 2.96, 0.21])
        m.box(white, [x + i * 0.6, 65.36, z + 5.26], [0.48, 4.14, 0.3])
      }
      m.rod(litStone, [x, 70, z], [x, 78, z], 4, 0.53, 4)
      m.rod(steel, [x, 77, z], [x, 86.5, z], 0.28, 0.11)
      m.ball(red, [x, 80, z], 0.58)
      glow(m, [x, 80, z], '#ff2513', 9, 0.84)
      glow(m, [x, 60, z + 5.5], '#ffd07e', 24, 0.46)
      glow(m, [x, 14, z + 5.5], '#96aeff', 25, 0.4)
    }
    const leaf = new Model()
    leaf.position.set(x - s * 8, 14, gate)
    leaf.rotation.z = -s * 0.91
    leaf.box(litStone, [-s * 20, 0, 0], [40, 2.38, 18.7])
    leaf.box(blue, [-s * 20, -1.1, 9.4], [40, 0.46, 0.21])
    leaf.box(white, [-s * 20, 1.3, 9.4], [40, 0.44, 0.3])
    for (let j = 0; j < 13; j++) leaf.box(dark, [-s * j * 3.23, -1, 0], [0.52, 2.34, 19])
    leaf.ball(s === 1 ? green : red, [-s * 40, 0, 9.55], 0.91)
    m.add(leaf.finish())
  }
}

function lighthouse(m: Model) {
  const { x, z } = light
  const chalk = lit('#babbb1', 0.57),
    stripe = lit('#a92720', 0.67)
  m.rod(dark, [x, 4, z], [x, 7.2, z], 5.2, 4.56)
  for (let j = 0; j < 5; j++) {
    m.rod(j % 2 ? stripe : chalk, [x, 7 + j * 4, z], [x, 11 + j * 4, z], 3.75 - j * 0.3, 3.45 - j * 0.3, 20)
    const r = 3.64 - j * 0.3
    m.box(trim, [x - r * 0.55, 9 + j * 4, z + r * 0.82], [0.78, 1.57, 0.31], [0, -0.6, 0])
    m.box(gold, [x - r * 0.56, 9 + j * 4, z + r * 0.85], [0.36, 1.16, 0.26], [0, -0.6, 0])
  }
  m.rod(trim, [x, 26.5, z], [x, 28, z], 2.27, 3.39, 20)
  m.rod(concrete, [x, 28, z], [x, 28.55, z], 3.46, 3.46, 20)
  m.ring(steel, [x, 29.5, z], 3.28, 0.077, [pi / 2, 0, 0])
  for (let j = 0; j < 14; j++) {
    const a = (j * pi) / 7
    m.box(trim, [x + Math.sin(a) * 3.3, 29, z + Math.cos(a) * 3.3], [0.085, 1.23, 0.085])
  }
  m.rod(trim, [x, 28.5, z], [x, 29.71, z], 2.11)
  m.rod(lit('#ffdf8e', 7), [x, 29.75, z], [x, 32.1, z], 1.86, 1.86, 18)
  m.rod(trim, [x, 32.19, z], [x, 34, z], 2.67, 0.19, 16)
  m.rod(steel, [x, 34, z], [x, 36.41, z], 0.078)
  m.ball(red, [x, 36.4, z], 0.173)
  glow(m, [x - 1, 30.98, z + 2], '#ffbc56', 24, 1.45)
  const lantern = beam(m, [x, 30.98, z], '#ffe4a2', 179, 10, 0.255)
  const shedX = x - 7.1
  m.box(concrete, [shedX, 6.8, z + 1], [8, 6, 6])
  m.box(stripe, [shedX, 10, z + 1], [8.55, 0.72, 6.55])
  for (let i = -1; i <= 1; i++) m.box(gold, [shedX + i * 2.17, 7.72, z + 4.06], [1.17, 1.71, 0.19])
  return lantern
}
function shoreline(m: Model) {
  const rock = matte('#273446'),
    basalt = matte('#172431'),
    distant = matte('#1b2832')
  rock.flatShading = basalt.flatShading = true
  for (const [x, z, r] of rocks) {
    for (let i = 0; i < 18; i++) {
      const a = rand() * pi * 2,
        radius = i === 0 ? 0 : rand() * 0.99
      const geo = new T.DodecahedronGeometry(1, i > 8 ? 0 : 1)
      const size = i === 0 ? r * 0.88 : r * (0.16 + rand() * 0.36) * (1 - radius * 0.53)
      geo.scale(size, size * (0.23 + rand() * 0.39), size * 0.92)
      m.part(
        geo,
        rand() > 0.56 ? rock : basalt,
        [x + r * radius * Math.cos(a), -0.65, z + r * radius * Math.sin(a)],
        [rand() * 0.61, a, rand() * 0.61],
      )
    }
  }
  const amber = lit('#ffac55', 1.17),
    facades = matte('#16202f')
  // Several headlands behind the town fade independently into rain.
  for (let band = 0; band < 3; band++) {
    const ridge = new T.PlaneGeometry(1870, 132, 300, 13)
    const attr = ridge.getAttribute('position')
    for (let i = 0; i < attr.count; i++) {
      const x = attr.getX(i)
      const h =
        26 +
        16 * band +
        Math.sin(x * 0.028 + band * 9) * 12 +
        Math.sin(x * 0.063 + 2 * band) * 6 +
        rand() * 4 +
        Math.min(22, Math.abs(x) * 0.055)
      const f = attr.getY(i) / 132 + 0.5
      attr.setXYZ(i, x, h * f - 3, -596 - 75 * band - f * 35 + rand() * 15)
    }
    ridge.computeVertexNormals()
    m.part(ridge, distant)
  }
  for (let j = 0; j < 146; j++) {
    const x = (j - 73) * 7.3 + rand() * 4
    const z = -530 - rand() * 38 + Math.max(Math.abs(x) - 102, 0) * 0.41
    const h = (7 + rand() ** 3 * 36) * (Math.abs(x) < 71 ? 0.5 : 1)
    m.box(facades, [x, h * 0.5, z], [9, h, 10])
    for (let floor = 3; floor < h - 1; floor += 3) {
      for (let w = -3; w <= 3; w += 2) {
        if (rand() > 0.43) continue
        m.box(rand() < 0.76 ? amber : blue, [x + w, floor, z + 5.052], [1.09, 1.31, 0.14])
      }
    }
    if (h > 37) m.ball(red, [x, h + 0.8, z], 0.33)
  }
  for (let i = -48; i <= 48; i++) {
    if (Math.abs(i) < 8) continue
    const x = i * 9.3,
      z = -472 + Math.abs(x) * 0.22
    m.box(dark, [x, 1.04, z], [10, 2.94, 6])
    m.rod(steel, [x, 1, z], [x, 6, z], 0.073)
    m.ball(amber, [x, 6, z], 0.43)
  }
  // A lit quay, pitched-roof timber houses and domes across the river mouth.
  const stone = matte('#847569'),
    roof = matte('#733127'),
    jade = metal('#157e76')
  const facade = lit('#ffbd58', 0.63)
  for (let i = -7; i <= 7; i++) {
    const x = i * 10
    const z = -520 + Math.abs(x) * 0.35
    m.box(dark, [x, 1.23, z], [11, 3.05, 12])
    if (Math.abs(i) > 1) {
      const h = 5 + rand() * 3
      m.box(i % 2 ? facades : stone, [x, h * 0.5 + 2, z], [8, h, 8])
      m.rod(roof, [x, 2 + h, z], [x, 6 + h, z], 6.52, 0.36, 4)
      for (let w = -1; w <= 1; w++) m.box(amber, [x + w * 2.1, 5.2, z + 4.1], [1.07, 1.93, 0.13])
    }
    m.rod(steel, [x, 2, z + 5], [x, 5.3, z + 5], 0.088)
    m.ball(white, [x, 5.4, z + 5], 0.286)
    glow(m, [x, 5.4, z + 5.3], '#ffa951', 8, 0.89)
  }
  m.box(stone, [0, 7, -524], [29, 14, 14])
  m.box(facade, [0, 13, -524], [29.5, 0.57, 14.5])
  for (let x = -12; x <= 12; x += 3) {
    m.box(amber, [x, 7, -516.92], [1.26, 7, 0.25])
    m.ball(amber, [x, 10.48, -516.92], 0.63)
  }
  for (const x of [-9, 0, 9]) {
    const r = x ? 3.45 : 6.22
    m.ball(jade, [x, 14, -523], r)
    m.rod(amber, [x, 14 + r, -523], [x, 17 + r, -523], 0.17, 0.04)
    m.ring(amber, [x, 14, -523], r, 0.11, [pi / 2, 0, 0])
  }
  for (const s of [-1, 1]) {
    const x = s * 16
    m.rod(stone, [x, 0, -521], [x, 26, -521], 1.79, 1.1)
    for (const h of [12, 19, 25]) {
      m.rod(facade, [x, h, -521], [x, h + 0.69, -521], 1.72)
      m.rod(dark, [x, h + 0.7, -521], [x, h + 1.2, -521], 1.91)
    }
    m.rod(jade, [x, 26, -521], [x, 30, -521], 1.41, 0.04)
    m.ball(gold, [x, 30, -521], 0.21)
    m.box(dark, [s * 28, 1, -480], [4.89, 2.31, 46])
    for (let j = 0; j < 7; j++) {
      const z = -458 - j * 7
      m.rod(steel, [s * 26, -0.7, z], [s * 26, 3.31, z], 0.29)
      m.ball(amber, [s * 26, 3.44, z], 0.23)
      glow(m, [s * 26, 3.54, z], '#ffbf51', 4, 0.86)
    }
  }
}
export function harbour(scene: T.Scene) {
  const m = new Model()
  shoreline(m)
  drawbridge(m)
  const lantern = lighthouse(m)
  scene.add(m.finish())
  const signals = distress(scene)
  const floats = buoys.map((p, i) => {
    const b = new Model()
    const paint = matte(i % 2 ? '#05b081' : '#ff321e'),
      lamp = i % 2 ? green : red
    b.rod(trim, [0, -1, 0], [0, 0.21, 0], 0.69, 1)
    b.rod(paint, [0, 0.16, 0], [0, 0.687, 0], 1, 0.86)
    b.rod(concrete, [0, 0.68, 0], [0, 0.868, 0], 0.86, 0.84)
    b.rod(paint, [0, 0.86, 0], [0, 1.24, 0], 0.84, 0.56)
    for (let j = 0; j < 4; j++) {
      const a = j * pi * 0.5
      const point = (h: number, r: number): Vec => [Math.cos(a) * r, h, Math.sin(a) * r]
      b.rod(paint, point(1.14, 0.54), point(2.95, 0.24), 0.068)
    }
    b.rod(paint, [0, 2.86, 0], [0, 3, 0], 0.39)
    b.rod(lamp, [0, 3, 0], [0, 3.47, 0], 0.21)
    b.rod(trim, [0, 3.46, 0], [0, 3.61, 0], 0.29, 0.14)
    const halo = glow(b, [0, 3.24, 0.13], i % 2 ? '#06ff9f' : '#ff2007', 4.8, 1.4)
    scene.add(b.finish())
    return { b, halo, x: p[0], z: p[1], index: i }
  })
  function update(v: Voyage, angle: number, markers: T.Vector3[]) {
    signals(v)
    lantern.rotation.set(0.011, angle, 0, 'YXZ')
    const nearest = floats
      .map(({ b, halo, x, z, index }) => {
        const y = waterHeight(x, z, v.time, v.front)
        b.position.set(x, y, z)
        b.rotation.set(
          (y - waterHeight(x, z + 1, v.time, v.front)) * 0.67,
          0,
          (waterHeight(x + 1, z, v.time, v.front) - y) * 0.68,
        )
        halo.material.opacity = 0.84 + 0.74 * Math.sin(v.time * 2.52 + index) ** 4
        return { x, z, index, d: (v.x - x) ** 2 + (v.z - z) ** 2 }
      })
      .sort((a, b) => a.d - b.d)
    for (let j = 0; j < 4; j++) markers[j].set(nearest[j].x, nearest[j].z, nearest[j].index % 2)
  }
  return update
}
