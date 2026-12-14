import * as T from 'three'
import { Model, type Vec, pi, wood, metal, matte, lit, glow, beam, paint } from './visuals'
import { Voyage } from './voyage'
import { helm } from './helm'
import { passengers } from './rescue'

import { teal, deep, red, cream, teak, honey, tar, wire, brass, cord, ivory } from './finishes'
const tyre = matte('#11151b'),
  orange = matte('#ff430d')
const lamp = lit('#ffb34a', 6),
  port = lit('#ff2509', 6),
  starboard = lit('#04ff89', 5)
const turquoise = wood('#0e989f')
const sideGlass = new T.MeshBasicMaterial({
  color: 0xad5819,
  side: T.DoubleSide,
  transparent: true,
  depthWrite: false,
})
const windowMat = lit('#ffac45', 1.75)
const rim = metal('#899398')

function hull(m: Model) {
  const outline = [
    [-6.5, 0.03, 0.61],
    [-5.9, 0.94, 0.49],
    [-4.9, 1.62, 0.35],
    [-3.45, 2.03, 0.21],
    [-1, 2.32, 0],
    [1.8, 2.34, 0],
    [4.35, 2.17, 0.11],
    [5.48, 1.9, 0.26],
  ]
  const rail = (p: number[], s: number, y: number): Vec => [
    s * p[1] * (1 + Math.min(0, y - 1) * 0.23),
    y + p[2],
    p[0],
  ]
  function board(a: Vec, b: Vec, h: number, thick: number, mat: T.Material) {
    const [x, y, z] = a,
      dx = b[0] - x,
      dy = b[1] - y,
      dz = b[2] - z
    const geo = new T.BoxGeometry(Math.hypot(dx, dz) + 0.025, h, thick)
    geo.rotateZ(Math.atan2(dy, Math.hypot(dx, dz)))
    geo.rotateY(-Math.atan2(dz, dx))
    m.part(geo, mat, [x + dx / 2, y + dy / 2, z + dz / 2])
  }
  const paintwork = [
    red,
    red,
    red,
    red,
    red,
    red,
    red,
    red,
    deep,
    cream,
    teal,
    turquoise,
    teal,
    teal,
    red,
    honey,
  ]
  paintwork.forEach((material, k) => {
    const y = -1.53 + k * 0.205
    const thick = k === 15 ? 0.26 : 0.154
    for (let i = 1; i < outline.length; i++) {
      for (const s of [-1, 1])
        board(rail(outline[i - 1], s, y), rail(outline[i], s, y), 0.208, thick, material)
    }
    const end = outline.at(-1)!
    board(rail(end, -1, y), rail(end, 1, y), 0.203, thick, material)
  })
  m.rod(red, [0, 1, -6.3], [0, 2.54, -6.7], 0.21, 0.12)
  m.rod(honey, [0, 2.52, -6.66], [0, 2.61, -6.72], 0.15)
  for (let i = 1; i < outline.length; i++) {
    const [z0, w0] = outline[i - 1],
      [z1, w1] = outline[i]
    const n = Math.ceil((z1 - z0) / 0.28)
    for (let j = 0; j < n; j++) {
      const width = 2 * T.MathUtils.lerp(w0, w1, (j + 0.5) / n)
      m.box(
        j % 3 === 1 ? honey : teak,
        [0, i < 4 ? 1.34 : 0.91, z0 + ((z1 - z0) * (j + 0.5)) / n],
        [width, 0.155, (z1 - z0) / n - 0.012],
      )
    }
  }
  for (const s of [-1, 1]) {
    for (let i = 3; i < outline.length; i++) {
      const [z, w, h] = outline[i]
      m.box(teal, [s * (w - 0.12), 1.36 + h, z], [0.16, 0.81, 0.15])
      if (i > 3) board(rail(outline[i - 1], s, 1.45), rail(outline[i], s, 1.45), 0.082, 0.24, deep)
    }
    for (const [z, x] of [
      [-2.8, 2.24],
      [0.27, 2.54],
      [3.65, 2.39],
    ]) {
      m.ring(tyre, [s * x, 0.98, z], 0.39, 0.162, [0, pi / 2, 0])
      m.ring(tar, [s * (x + 0.145), 0.98, z], 0.42, 0.021, [0, pi / 2, 0])
      for (const dz of [-0.13, 0.13])
        m.rod(cord, [s * (x - 0.38), 1.68, z + dz], [s * (x + 0.08), 1.35, z], 0.048)
    }
    m.box(teal, [s * 1.77, 1.57, 5.23], [0.26, 1.27, 0.25])
    m.rod(wire, [s * 1.77, 2.16, 5.19], [s * 1.77, 2.28, 5.19], 0.2)
    for (let j = 0; j < 5; j++) m.ring(cord, [s * 1.77, 1.83 + j * 0.065, 5.19], 0.21, 0.045, [pi / 2, 0, 0])
    for (let j = 0; j < 6; j++) m.ball(brass, [s * 1.56, 0.71 + 0.21 * j, 5.57], 0.037)
  }
  const name = paint(768, 132, (c) => {
    c.fillStyle = '#062e36'
    c.fillRect(0, 0, 768, 132)
    c.strokeStyle = '#e7b568'
    c.lineWidth = 6
    c.strokeRect(4, 4, 760, 124)
    c.font = 'bold 102px monospace'
    c.fillStyle = '#fff3c6'
    c.textAlign = 'center'
    c.fillText('TRG  3187', 384, 102)
  })
  m.box(new T.MeshStandardMaterial({ map: name }), [0, 1.375, 5.59], [2.05, 0.36, 0.05])
}

function cabin(m: Model) {
  for (let i = 0; i < 6; i++) {
    const y = 1.105 + i * 0.189
    for (const s of [-1, 1]) m.box(i % 2 === 0 ? turquoise : teal, [s * 1.59, y, -0.88], [0.11, 0.185, 3.92])
    m.box(i % 2 === 0 ? turquoise : teal, [0, y, 1.1], [3.27, 0.185, 0.13])
    m.box(teak, [0, y, -2.82], [3.27, 0.185, 0.12])
  }
  for (const s of [-1, 1]) {
    m.box(red, [s * 1.59, 2.19, -0.88], [0.19, 0.13, 4.06])
    m.box(deep, [s * 1.59, 3.41, -0.88], [0.18, 0.24, 4.05])
    for (const z of [-2.81, -1.59, -0.23, 1.1]) {
      m.box(cream, [s * 1.58, 2.87, z], [0.16, 1.32, 0.148])
    }
    for (const z of [-2.19, -0.91, 0.44]) {
      m.part(new T.PlaneGeometry(1.19, 1.08), sideGlass, [s * 1.565, 2.79, z], [0, pi / 2, 0])
      m.box(teak, [s * 1.61, 3.04, z], [0.08, 0.067, 1.27])
    }
    for (const x of [0.58, 1.5]) {
      m.box(teak, [s * x, 2.83, 1.11], [0.13, 1.29, 0.16])
    }
    m.box(deep, [s * 0.611, 2.83, -2.8], [0.09, 1.4, 0.12])
    m.box(windowMat, [s * 1.04, 2.82, 1.084], [0.971, 1.18, 0.055])
    m.box(cream, [s * 1.04, 3.05, 1.15], [1, 0.061, 0.05])
    m.box(teal, [s * 1.47, 1.69, 1.136], [0.158, 1.48, 0.17])
  }
  m.box(teak, [0, 2.12, 1.176], [3.41, 0.148, 0.21])
  m.box(deep, [0, 2.195, 1.236], [1.13, 2.42, 0.094])
  m.box(teak, [0, 2.13, 1.303], [0.98, 2.19, 0.066])
  m.box(windowMat, [0, 2.709, 1.346], [0.7, 0.83, 0.035])
  m.box(teak, [0, 2.73, 1.385], [0.8, 0.071, 0.048])
  m.ball(brass, [0.36, 2.014, 1.382], 0.084)
  m.box(teal, [0, 3.416, 1.111], [3.5, 0.227, 0.204])
  m.box(teak, [0, 3.57, -0.86], [3.84, 0.17, 4.69])
  m.box(red, [0, 3.68, -0.86], [3.96, 0.14, 4.83])
  for (let i = 0; i < 15; i++)
    m.box(i % 2 ? teal : turquoise, [(i - 7) * 0.255, 3.817, -0.86], [0.254, 0.137, 4.68])
  for (const s of [-1, 1]) {
    m.box(cream, [s * 1.93, 3.776, -0.86], [0.1, 0.088, 4.87])
    m.box(turquoise, [0, 3.81, -0.86 + s * 2.35], [3.94, 0.16, 0.14])
    const bulb = s === 1 ? starboard : port
    const x = s * 1.81
    m.rod(wire, [x, 3.9, 0.89], [x, 4.06, 0.89], 0.142)
    m.rod(bulb, [x, 4.06, 0.89], [x, 4.28, 0.89], 0.103)
    m.rod(tar, [x, 4.28, 0.89], [x, 4.34, 0.89], 0.147)
    glow(m, [x, 4.16, 0.95], s === 1 ? '#04ff8c' : '#ff2107', 1.8, 1.3)
  }
  // Aft life ring, wrapped with four white reflective bands.
  m.ring(orange, [-1.025, 2.12, 1.39], 0.445, 0.123)
  m.ring(cord, [-1.025, 2.12, 1.39], 0.629, 0.019)
  for (let i = 0; i < 4; i++) {
    const a = pi * (0.21 + 0.5 * i)
    m.part(new T.TorusGeometry(0.445, 0.129, 10, 8, 0.33), ivory, [-1.025, 2.12, 1.39], [0, 0, a])
  }
  m.rod(wire, [0.05, 3.55, 1.71], [0.05, 3.32, 1.71], 0.042)
  m.rod(teak, [0.05, 3.38, 1.71], [0.05, 3.51, 1.71], 0.219, 0.09)
  m.ball(lamp, [0.05, 3.25, 1.71], 0.124, [1, 1.37, 1])
  glow(m, [0.05, 3.19, 1.83], '#ff8a1c', 2.95, 1.2)
  const bulb = new T.PointLight('#ff912e', 20, 6, 1.85)
  bulb.position.set(0.05, 3.14, 2.14)
  m.add(bulb)
  return bulb
}
function tackle(m: Model) {
  const barrel = matte('#0868a2')
  for (const [x, z] of [
    [-1.47, 2.43],
    [-0.66, 2.61],
    [1.48, 3.78],
  ]) {
    m.rod(barrel, [x, 1, z], [x, 2.03, z], 0.395)
    m.rod(deep, [x, 2, z], [x, 2.04, z], 0.398)
    for (let j = 0; j < 4; j++) m.ring(tar, [x, 1.069 + j * 0.309, z], 0.398, 0.026, [pi / 2, 0, 0])
    m.ball(rim, [x + 0.18, 2.05, z], 0.064, [1, 0.47, 1])
  }
  // Stack of fish boxes and the trawl net
  for (const [x, y, z] of [
    [0.5, 1.02, 2.3],
    [0.53, 1.51, 2.34],
    [-0.99, 1.02, 4.24],
  ]) {
    m.box(tar, [x, y + 0.041, z], [1.21, 0.09, 0.87])
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        m.box(honey, [x, y + 0.113 + 0.161 * i, z + s * 0.43], [1.22, 0.13, 0.063])
        m.box(teak, [x + s * 0.57, y + 0.113 + 0.16 * i, z], [0.056, 0.144, 0.89])
      }
      for (const b of [-1, 1]) m.box(teak, [x + s * 0.456, y + 0.24, z + b * 0.474], [0.087, 0.48, 0.056])
    }
  }
  for (let i = 0; i < 15; i++)
    m.ring(cord, [0.16 + Math.sin(i) * 0.035, 1.08 + i * 0.032, 4.31], 0.51 - (i % 3) * 0.095, 0.054, [
      pi / 2,
      0,
      0,
    ])
  for (let i = 0; i < 9; i++) {
    m.ball(
      i % 3 ? orange : ivory,
      [1.34 + 0.36 * Math.sin(i * 5), 1.19 + (i % 3) * 0.231, 2.1 + i * 0.15],
      0.19,
    )
  }
  for (const s of [-1, 1]) {
    m.rod(teak, [s * 2, 1, 3.09], [s * 2, 3.89, 3.09], 0.081, 0.06)
    m.rod(cream, [s * 2, 3.91, 3.09], [s * 2, 4.04, 3.09], 0.084)
    m.rope(
      wire,
      [
        [s * 2, 3.97, 3.09],
        [s * 2.1, 2.89, 4.4],
        [s * 1.77, 2.18, 5.28],
      ],
      0.022,
    )
    m.rope(
      cord,
      [
        [s * 2, 3.93, 3.09],
        [s * 1.85, 3.65, 2.27],
        [s * 1.81, 3.93, 1.37],
      ],
      0.022,
    )
  }
  m.rod(teak, [0, 3.84, -0.48], [0, 7.31, -0.48], 0.12, 0.068)
  m.rod(cream, [0, 5.98, -0.48], [0, 7.47, -0.48], 0.071, 0.046)
  m.rod(teak, [-1.51, 5.46, -0.48], [1.51, 5.46, -0.48], 0.072)
  m.rod(wire, [1.29, 3.89, -1.64], [1.53, 6.71, -1.64], 0.029, 0.012)
  for (const s of [-1, 1]) {
    m.rope(
      wire,
      [
        [0, 7.2, -0.48],
        [s * 0.85, 5.95, -0.39],
        [s * 1.48, 5.46, -0.48],
      ],
      0.017,
    )
    m.rope(
      wire,
      [
        [0, 6.95, -0.48],
        [s * 1.22, 5.04, 1.85],
        [s * 2, 4, 3.09],
      ],
      0.026,
    )
    m.rope(
      wire,
      [
        [s * 1.48, 5.46, -0.48],
        [s * 1.61, 4.63, -1.68],
        [s * 1.84, 3.92, -2.96],
      ],
      0.023,
    )
    m.rope(
      cord,
      [
        [s * 0.84, 5.46, -0.48],
        [s * 1.18, 4.54, 0.1],
        [s * 1.45, 3.95, 0.33],
      ],
      0.021,
    )
  }
  m.rod(wire, [0, 7.31, -0.48], [0, 7.51, -0.48], 0.12)
  m.ball(lamp, [0, 7.58, -0.48], 0.106)
  glow(m, [0, 7.6, -0.48], '#ffd48d', 2.11, 0.87)
  const flagTex = paint(512, 256, (c) => {
    for (let j = 0; j < 14; j++) {
      c.fillStyle = j % 2 ? 'white' : '#ef1921'
      c.fillRect(0, (j * 256) / 14, 512, 19)
    }
    c.fillStyle = '#00277d'
    c.fillRect(0, 0, 256, 147)
    c.fillStyle = '#ffde26'
    c.beginPath()
    c.arc(101, 73, 57, 0, pi * 2)
    c.fill()
    c.fillStyle = '#00277d'
    c.beginPath()
    c.arc(115, 73, 51, 0, pi * 2)
    c.fill()
    c.fillStyle = '#ffde26'
    c.beginPath()
    for (let j = 0; j < 28; j++) {
      const a = (pi * j) / 14,
        r = j % 2 ? 19 : 43
      c.lineTo(161 + r * Math.sin(a), 74 + r * Math.cos(a))
    }
    c.fill()
  })
  const flag = new T.Mesh(
    new T.PlaneGeometry(1.94, 0.97, 28, 6),
    new T.MeshStandardMaterial({
      map: flagTex,
      side: T.DoubleSide,
      emissiveMap: flagTex,
      emissive: 0x888888,
    }),
  )
  flag.geometry.translate(0.97, 0, 0)
  flag.position.set(0, 6.76, -0.48)
  flag.rotation.y = pi + 0.26
  m.add(flag)
  return flag
}
export function fishingBoat() {
  const m = new Model()
  hull(m)
  const bulb = cabin(m)
  const fill = new T.PointLight('#ffd99e', 7, 6)
  fill.position.set(1, 3.32, 6.76)
  m.add(fill)
  const flag = tackle(m)
  const aboard = passengers(m)
  const search = new Model()
  m.rod(brass, [0, 3.84, -2.86], [0, 4.34, -2.86], 0.083)
  search.position.set(0, 4.32, -2.86)
  search.rod(wire, [0, 0, 0.3], [0, 0, -0.27], 0.22, 0.333)
  search.rod(lit('#fff4ba', 4), [0, 0, -0.27], [0, 0, -0.29], 0.286)
  search.ring(brass, [0, 0, -0.287], 0.32, 0.048)
  beam(search, [0, 0, -0.28], '#fff2cf', 37, 4.6, 0.56).rotation.y = pi
  m.add(search.finish())
  const inside = helm()
  m.add(inside.group)
  m.finish()
  function update(v: Voyage, first: boolean, lampAngle: number) {
    const t = v.time
    m.position.set(v.x, v.y, v.z)
    m.rotation.set(v.pitch, -v.heading, v.roll, 'YXZ')
    aboard(v)
    bulb.intensity = 19 + Math.sin(t * 29) * 0.56 + Math.sin(t * 37) * 0.37
    search.rotation.set(-0.227, v.heading - lampAngle, 0, 'YXZ')
    const attr = flag.geometry.getAttribute('position')
    for (let i = 0; i < attr.count; i++) {
      const x = attr.getX(i)
      attr.setZ(
        i,
        x * (0.146 * Math.sin(6 * x - 8 * t) + 0.076 * Math.cos(x * 12 - 13 * t + attr.getY(i) * 4)),
      )
    }
    attr.needsUpdate = true
    flag.geometry.computeVertexNormals()
    inside.group.visible = first
    sideGlass.opacity = first ? 0.043 : 0.82
    if (first) inside.update(v)
  }
  return { group: m, update }
}
