import * as T from 'three'
import { Model, paint, pi, type Vec, glow, lit } from './visuals'
import { Voyage } from './voyage'
import { teak, honey, deep, brass, wire, tar } from './finishes'

function dial(compass: boolean) {
  const map = paint(512, 512, (c) => {
    c.fillStyle = '#16191c'
    c.fillRect(0, 0, 512, 512)
    c.translate(256, 256)
    c.strokeStyle = '#ffd683'
    c.lineWidth = 4
    c.beginPath()
    c.arc(0, 0, 234, 0, 2 * pi)
    c.stroke()
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    for (let j = 0; j < 72; j++) {
      const index = j % 9 === 0
      c.fillStyle = j === 0 || (!compass && j >= 22 && j <= 26) ? '#ff5329' : '#ffcc6f'
      if (compass || j < 27 || j > 45) c.fillRect(-3, -225, index ? 7 : 4, index ? 32 : 14)
      if (index) {
        c.font = 'bold ' + (j % 18 ? 29 : 50) + 'px sans-serif'
        if (compass) c.fillText(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][j / 9], 0, -156)
        else if (j !== 36) c.fillText(String((j / 9 + 3) % 8), 0, -156)
      }
      c.rotate(pi / 36)
    }
    if (compass) {
      for (let i = 0; i < 8; i++) {
        c.fillStyle = i === 0 ? '#ff5823' : '#ffa447'
        c.beginPath()
        c.moveTo(-14, 0)
        c.lineTo(0, i % 2 ? -72 : -112)
        c.lineTo(14, 0)
        c.fill()
        c.rotate(pi / 4)
      }
    } else {
      c.font = 'bold 40px monospace'
      c.fillStyle = '#ffc876'
      c.fillText('RPM', 0, 101)
    }
  })
  const mat = new T.MeshBasicMaterial({ map })
  mat.color.setScalar(1.8)
  return new T.Mesh(new T.CircleGeometry(0.18, 64), mat)
}
export function helm() {
  const group = new Model()
  group.box(teak, [0, 1.77, -2.54], [3.18, 0.78, 0.69])
  group.box(honey, [0, 2.16, -2.54], [3.22, 0.085, 0.75])
  group.box(deep, [0, 1.967, -2.16], [3.07, 0.36, 0.064])
  group.box(wire, [0, 3.48, -2.71], [3.13, 0.11, 0.038])
  for (const s of [-1, 1]) {
    group.box(honey, [s * 0.618, 2.82, -2.714], [0.063, 1.26, 0.08])
    for (const y of [2.28, 3.3]) group.ball(brass, [s * 0.618, y, -2.66], 0.023)
  }
  const wheel = new Model()
  wheel.position.set(0, 2.107, -2.045)
  wheel.rotation.x = -0.31
  wheel.ring(teak, [0, 0, 0], 0.395, 0.049)
  wheel.ring(brass, [0, 0, 0.046], 0.395, 0.009)
  for (let j = 0; j < 8; j++) {
    const a = (j * pi) / 4
    const p = (r: number): Vec => [Math.sin(a) * r, Math.cos(a) * r, 0]
    wheel.rod(honey, p(0.053), p(0.404), 0.03, 0.021)
    wheel.rod(brass, p(0.306), p(0.367), 0.026, 0.04)
    wheel.rod(teak, p(0.419), p(0.517), 0.034, 0.024)
    wheel.ball(honey, p(0.53), 0.031)
    wheel.ball(brass, [...p(0.395).slice(0, 2), 0.052] as Vec, 0.015)
  }
  wheel.rod(brass, [0, 0, -0.15], [0, 0, 0.035], 0.084, 0.097)
  wheel.rod(teak, [0, 0, 0.035], [0, 0, 0.05], 0.074)
  wheel.ball(brass, [0, 0, 0.051], 0.04)
  group.add(wheel.finish())
  const compass = dial(true),
    rpm = dial(false)
  const needle = new Model()
  for (const [i, m] of [compass, rpm].entries()) {
    const pod = new Model()
    pod.position.set(i ? 0.52 : -0.52, 2.343, -2.474)
    pod.rotation.x = -0.543
    pod.rod(brass, [0, 0, -0.126], [0, 0, 0], 0.208)
    pod.ring(brass, [0, 0, 0.007], 0.193, 0.021)
    m.position.z = 0.01
    pod.add(m)
    if (i === 1) {
      needle.rod(lit('#ff3905', 3), [0, 0, 0.022], [0, 0.151, 0.022], 0.012, 0.004)
      needle.ball(brass, [0, 0, 0.024], 0.026)
      pod.add(needle.finish())
    } else pod.box(lit('#ff5c1c', 2), [0, 0.191, 0.032], [0.014, 0.045, 0.016])
    group.add(pod.finish())
  }
  const throttle = new Model()
  throttle.position.set(0.881, 2.173, -2.373)
  throttle.rod(brass, [0, 0, 0], [0, 0.341, 0], 0.023)
  throttle.rod(teak, [-0.08, 0.317, 0], [0.08, 0.317, 0], 0.054)
  throttle.ball(brass, [-0.08, 0.317, 0], 0.042)
  group.add(throttle.finish())
  group.box(tar, [0.88, 2.202, -2.38], [0.156, 0.066, 0.47])
  const panel = lit('#ff8913', 2)
  for (let i = 0; i < 7; i++) {
    group.box(i > 3 ? panel : lit('#71ebad', 2), [-0.957 + i * 0.107, 2.065, -2.124], [0.064, 0.028, 0.016])
    group.rod(brass, [-0.957 + i * 0.107, 1.94, -2.124], [-0.957 + i * 0.107, 1.96, -2.07], 0.02)
  }
  glow(group, [-0.415, 2.168, -2.027], '#ff9811', 0.66, 0.21)
  const cabinLight = new T.PointLight('#ffad55', 2.51, 2.86)
  cabinLight.position.set(-0.05, 2.78, -1.34)
  group.add(cabinLight)
  const wipers = [-1, 1].map((s) => {
    const arm = new Model()
    arm.position.set(0.55 * s, 2.224, -2.864)
    arm.rod(wire, [0, 0.018, 0], [0, 0.917, 0], 0.013)
    arm.rod(tar, [0, 0.315, 0.015], [0, 1.06, 0.015], 0.02)
    arm.ball(wire, [0, 0, 0], 0.078)
    group.add(arm.finish())
    return arm
  })
  const glassMat = new T.ShaderMaterial({
    uniforms: { t: { value: 0 }, angle: { value: 0 } },
    vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v;uniform float t,angle;
    float hash(vec2 a){return fract(sin(dot(a,vec2(127.1,311.7)))*43758.5);}
    float drops(vec2 p,float speed){
      p.y+=hash(floor(p.xx))*191.+t*speed;
      vec2 cell=floor(p);
      vec2 d=fract(p)-.5+vec2(hash(cell)*.4,0.);
      float r=length(d*vec2(1.,2.2));
      return ((1.-smoothstep(.045,.16,r))+.75*(1.-smoothstep(.1,.21,r))*smoothstep(.06,.135,r))*
       smoothstep(.41,.76,hash(cell+3.))*(.45+.52*cos(d.y*42.+.75));
    }
    void main(){
      vec2 p=v*vec2(3.2,1.27);
      vec2 rel=vec2(abs(p.x-1.6)-.55,p.y);
      float diff=abs(atan(rel.x,rel.y)-angle);
      float a=drops(p*vec2(40.,16.),2.4)+drops(p*vec2(83.,35.),1.5);
      a*=mix(.19,1.,smoothstep(.06,.84,diff));
      gl_FragColor=vec4(.37,.63,.78,a*.54+.013);
    }`,
    transparent: true,
    depthWrite: false,
  })
  const glass = new T.Mesh(new T.PlaneGeometry(3.2, 1.27), glassMat)
  glass.position.set(0, 2.84, -2.835)
  group.add(glass)
  function update(v: Voyage) {
    wheel.rotation.z = -v.rudder * 2.4
    compass.rotation.z = v.heading
    needle.rotation.z = 1.93 - v.throttle * 3.84 + Math.sin(v.time * 24) * 0.044
    throttle.rotation.x = 0.64 - v.throttle * 1.29
    panel.color.setRGB(2 + Math.sin(v.time * 21) * 0.42, 0.52, 0.06)
    const a = Math.sin(v.time * 3.7) * 0.69 + 0.21
    wipers[0].rotation.z = a
    wipers[1].rotation.z = -a
    glassMat.uniforms.angle.value = a
    glassMat.uniforms.t.value = v.time
  }
  return { group: group.finish(), update }
}
