import * as T from 'three'
import { Model, glow, lit, matte, pi, random } from './visuals'
import { castaways, flareRange, Voyage, waterHeight } from './voyage'

// Leave a physical record of each pickup on the sheltered aft deck.
export function passengers(boat: T.Group) {
  const suit = matte('#ffbb2e')
  const vest = matte('#ee5815')
  const tape = lit('#ffefc3', 1.25)
  const boots = matte('#172333')
  const crew = [-1.23, 0.54, -0.34].map((x) => {
    const body = new Model()
    for (const side of [-1, 1]) {
      const foot = 0.16 * side
      body.rod(boots, [foot, 0, 0], [foot, 0.34, 0], 0.105)
      body.rod(suit, [foot, 0.31, 0], [foot * 0.8, 0.85, 0], 0.12, 0.14)
      body.rod(suit, [side * 0.22, 1.23, 0], [side * 0.31, 0.93, -0.15], 0.1)
      body.rod(boots, [side * 0.31, 0.93, -0.15], [side * 0.24, 1, -0.34], 0.085)
    }
    body.rod(vest, [0, 0.76, 0], [0, 1.34, 0], 0.26, 0.29)
    body.ring(boots, [0, 0.91, 0], 0.264, 0.034, [pi / 2, 0, 0])
    body.ring(tape, [0, 1.21, 0], 0.278, 0.04, [pi / 2, 0, 0])
    body.ball(suit, [0, 1.5, 0], 0.209, [1, 1.16, 1.06])
    body.ball(boots, [0, 1.49, -0.145], 0.146)
    body.position.set(x, 1, x < 0 ? 3.41 : 3.31)
    boat.add(body.finish())
    return body
  })
  return (v: Voyage) => {
    crew.forEach((body, i) => {
      body.visible = i < v.rescued.size
      if (!body.visible) return
      const climb = i === v.rescued.size - 1 ? T.MathUtils.smoothstep(v.pickup, 1.9, 2.6) : 0
      body.position.y = 1 - 1.6 * climb
      body.rotation.set(-0.1 - v.pitch * 0.38, -body.position.x * 0.43, -v.roll * 0.61 + 0.04 * Math.sin(v.time * 2 + i))
    })
  }
}

// A single point cloud for both incandescent sparks and windblown smoke.
function plume() {
  const rand = random(193)
  const seeds = Array.from({ length: 144 * 3 }, () => rand())
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(seeds, 3))
  const material = new T.ShaderMaterial({
    uniforms: { time: { value: 0 }, size: { value: 500 } },
    vertexShader: `
      uniform float time,size;
      varying float strength,spark;
      void main() {
        spark=step(.27,position.z);
        float age=fract(position.x+time*mix(.33,1.5,spark));
        float angle=position.y*6.283;
        vec3 drift=vec3(-6.,13.,3.)*age;
        drift.x+=sin(age*11.-time*2.)*age;
        vec3 spit=vec3(-1.,3.-age*3.,.6)*age;
        vec3 pos=mix(drift,spit,spark)+vec3(cos(angle),0.,sin(angle))*age*1.6;
        vec4 p=modelViewMatrix*vec4(pos,1.);
        gl_Position=projectionMatrix*p;
        float radius=mix(.75+age*4.,.08,spark);
        gl_PointSize=clamp(size*radius/-p.z,1.,112.);
        strength=(1.-age)*mix(.22,1.,spark);
      }`,
    fragmentShader: `
      varying float strength,spark;
      void main() {
        float falloff=1.-smoothstep(.0,.5,length(gl_PointCoord-.5));
        gl_FragColor=vec4(mix(vec3(.9,.025,.13),vec3(4.,1.4,.68),spark),strength*falloff);
      }`,
    depthWrite: false,
    blending: T.AdditiveBlending,
    transparent: true,
  })
  const cloud = new T.Points(geo, material)
  cloud.frustumCulled = false
  return cloud
}

export function distress(scene: T.Scene) {
  const oilskin = lit('#ffae19', 1.4)
  const rubber = matte('#28212a')
  const tape = lit('#fff2d8', 1.4)
  const lantern = lit('#ff265e', 9)
  const rafts = castaways.map(([x, z]) => {
    const raft = new Model()
    raft.ring(rubber, [0, 0, 0], 1.11, 0.4, [pi / 2, 0, 0])
    raft.ring(oilskin, [0, 0.22, 0], 1.11, 0.26, [pi / 2, 0, 0])
    for (let i = 0; i < 6; i++) {
      const a = i * pi / 3
      raft.box(tape, [Math.sin(a) * 1.11, 0.32, Math.cos(a) * 1.11], [0.28, 0.32, 0.51], [0, a, 0])
    }
    raft.rod(oilskin, [0, 0, 0], [0, 1, 0], 0.32, 0.27)
    raft.ring(tape, [0, 0.85, 0], 0.28, 0.06, [pi / 2, 0, 0])
    raft.ball(rubber, [0, 1.24, 0], 0.21)
    raft.ball(oilskin, [0, 1.31, -0.05], 0.23)
    raft.rod(oilskin, [-0.2, 0.91, 0], [-0.87, 0.45, 0.43], 0.11)
    raft.rod(oilskin, [0.2, 0.91, 0], [0.64, 1.61, 0], 0.11)
    raft.rod(rubber, [0.64, 1.56, 0], [0.77, 2, 0], 0.06)
    raft.ball(lantern, [0.77, 2, 0], 0.15)
    const cloud = plume()
    cloud.position.set(0.77, 2, 0)
    raft.add(cloud)
    const halo = glow(raft, [0.77, 2, 0], '#ff1958', 12, 2)
    glow(raft, [0.77, 2, 0], '#ffe0ba', 2.8, 4)
    scene.add(raft.finish())
    return { x, z, raft, halo, cloud }
  })
  return (v: Voyage) => {
    rafts.forEach(({ x, z, raft, halo, cloud }, i) => {
      const range = Math.hypot(v.x - x, v.z - z)
      raft.visible = !v.rescued.has(i) && range < flareRange
      if (!raft.visible) return
      const y = waterHeight(x, z, v.time, v.front)
      raft.position.set(x, y + 0.21, z)
      raft.rotation.z = 0.14 * Math.sin(2.6 * v.time + i)
      halo.material.opacity = 1.9 + Math.sin(v.time * 9 + i) * 0.46
      halo.scale.setScalar(10 + range * 0.13)
      cloud.material.uniforms.time.value = v.time + i
      cloud.material.uniforms.size.value = innerHeight
    })
  }
}
