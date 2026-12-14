import * as T from 'three'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'
import { Voyage } from './voyage'
import { random, paint } from './visuals'

const vert = `varying vec2 tex;
  void main(){tex=uv; gl_Position=vec4(position.xy,0.,1.);}`
export function renderer(canvas: HTMLCanvasElement) {
  const gl = new T.WebGLRenderer({
    canvas,
    alpha: false,
    antialias: false,
    powerPreference: 'high-performance',
  })
  gl.toneMapping = T.ACESFilmicToneMapping
  gl.toneMappingExposure = 1.13
  const hdr = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType })
  const bloom = [0, 1, 2].map(
    () => new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false }),
  )
  const quad = new FullScreenQuad()
  const pass = (uniforms: Record<string, T.IUniform>, fragmentShader: string) =>
    new T.ShaderMaterial({
      vertexShader: vert,
      depthTest: false,
      depthWrite: false,
      uniforms,
      fragmentShader,
    })
  const bright = pass(
    { src: { value: hdr.texture }, offset: { value: new T.Vector2() } },
    `
    uniform sampler2D src;uniform vec2 offset;varying vec2 tex;
    vec3 bright(vec2 uv){
      vec3 c=texture2D(src,uv).rgb;
      return c*smoothstep(.75,1.65,max(c.r,max(c.g,c.b)));
    }
    void main(){
      vec2 q=offset*vec2(-1.,1.);
      gl_FragColor=vec4((bright(tex+offset)+bright(tex-offset)+bright(tex+q)+bright(tex-q))*.25,1.);
    }`,
  )
  const blur = pass(
    { src: { value: bloom[0].texture }, offset: { value: new T.Vector2() } },
    `
    uniform sampler2D src;uniform vec2 offset;varying vec2 tex;
    void main(){
      vec3 c=texture2D(src,tex).rgb*.227;
      c+=.316*(texture2D(src,tex+offset*1.385).rgb+texture2D(src,tex-offset*1.385).rgb);
      c+=.0705*(texture2D(src,tex+offset*3.23).rgb+texture2D(src,tex-offset*3.23).rgb);
      gl_FragColor=vec4(c,1.);
    }`,
  )
  const final = pass(
    { src: { value: hdr.texture }, halo: { value: bloom[2].texture } },
    `
    uniform sampler2D src,halo;varying vec2 tex;
    void main(){
      vec3 c=texture2D(src,tex).rgb+texture2D(halo,tex).rgb*.45;
      vec2 p=tex-.5;
      c*=1.-.68*dot(p,p);
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      gl_FragColor.rgb+=(noise-.5)*.021;
    }`,
  )
  function resize(quality: number) {
    const w = innerWidth,
      h = innerHeight
    gl.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(3520000 / (w * h))) * quality)
    gl.setSize(w, h, false)
    const sw = canvas.width,
      sh = canvas.height
    hdr.setSize(sw, sh)
    for (const buffer of bloom) buffer.setSize(Math.ceil(sw / 3), Math.ceil(sh / 3))
    bright.uniforms.offset.value.set(0.8 / sw, 0.8 / sh)
  }
  function draw(scene: T.Scene, camera: T.Camera) {
    function screen(target: T.WebGLRenderTarget | null, mat: T.ShaderMaterial) {
      quad.material = mat
      gl.setRenderTarget(target)
      quad.render(gl)
    }
    gl.setRenderTarget(hdr)
    gl.render(scene, camera)
    screen(bloom[0], bright)
    blur.uniforms.src.value = bloom[0].texture
    blur.uniforms.offset.value.set(1 / bloom[0].width, 0)
    screen(bloom[1], blur)
    blur.uniforms.src.value = bloom[1].texture
    blur.uniforms.offset.value.set(0, 1 / bloom[1].height)
    screen(bloom[2], blur)
    screen(null, final)
  }
  return { resize, draw }
}

export function weather(scene: T.Scene) {
  const rand = random(765)
  const count = 12500,
    points = []
  for (let i = 0; i < count; i++) {
    const x = rand() * 60,
      y = rand() * 30,
      z = rand() * 60
    points.push(x, y, z, x, y, z)
  }
  const rainGeo = new T.BufferGeometry()
  rainGeo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  const rainMat = new T.ShaderMaterial({
    uniforms: { time: { value: 0 }, density: { value: 1 } },
    vertexShader: `
      uniform float time;
      varying float alpha;
      void main(){
        float head=mod(float(gl_VertexID),2.);
        vec3 vel=vec3(-5.-position.z*.02,-19.-position.x*.09,4.);
        vec3 dim=vec3(60.,30.,60.);
        vec3 point=mod(position+time*vel-cameraPosition,dim)-dim*.5;
        float dist=length(point);
        alpha=(.2+head*.8)*smoothstep(1.6,6.,dist)*(1.-smoothstep(13.,31.,dist));
        point+=head*vel*(.021+position.x*.00032);
        vec3 world=point+cameraPosition;
        alpha*=smoothstep(-1.,.4,world.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader: `
      varying float alpha;uniform float density;
      void main(){gl_FragColor=vec4(.44,.71,.92,alpha*.22*density);}
    `,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  const rain = new T.LineSegments(rainGeo, rainMat)
  rain.frustumCulled = false
  scene.add(rain)
  // Layers of wind-blown rain beyond the individual near-field droplets.
  const veilMap = paint(1024, 128, (ctx) => {
    for (let x = 0; x < 1024; x++) {
      for (let y = 0; y < 128; y += 4) {
        ctx.fillStyle = 'rgba(255,255,255,' + rand() + ')'
        ctx.fillRect(x, y, 1, 4)
      }
    }
  })
  veilMap.wrapS = veilMap.wrapT = T.RepeatWrapping
  const veilMat = new T.ShaderMaterial({
    uniforms: { ...rainMat.uniforms, veil: { value: veilMap } },
    transparent: true,
    depthWrite: false,
    side: T.BackSide,
    vertexShader: `
      varying vec3 world;
      void main(){
        world=position+vec3(cameraPosition.x,0.,cameraPosition.z);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader: `
      uniform sampler2D veil;
      uniform float time,density;
      varying vec3 world;
      void main(){
        vec3 p=world-vec3(-4.8,-19.,3.)*time;
        vec2 uv=vec2(p.x-.25*p.y+.31*p.z,p.y+.27*p.z);
        float fine=texture2D(veil,uv*vec2(.006,.0013)).a;
        float mist=texture2D(veil,(uv+time*vec2(2.,7.))*vec2(.00021,.00057)).a;
        float band=smoothstep(-3.,2.,world.y)*(1.-smoothstep(5.,37.,world.y));
        float alpha=band*(.013+.18*fine*mist*mist)*density;
        gl_FragColor=vec4(.124,.222,.316,alpha);
      }`,
  })
  for (const radius of [44, 126, 235]) {
    const layer = new T.Mesh(
      new T.CylinderGeometry(radius, radius, 48, 44, 1, true).translate(0, 15, 0),
      veilMat,
    )
    layer.frustumCulled = false
    layer.renderOrder = -radius
    scene.add(layer)
  }
  const N = 2200,
    sprayGeo = new T.BufferGeometry(),
    xyz = new Float32Array(N * 3)
  const vel = new Float32Array(N * 3),
    life = new Float32Array(N)
  const pos = new T.BufferAttribute(xyz, 3).setUsage(T.DynamicDrawUsage)
  const age = new T.BufferAttribute(life, 1).setUsage(T.DynamicDrawUsage)
  sprayGeo.setAttribute('position', pos)
  sprayGeo.setAttribute('life', age)
  const foam = new T.Points(
    sprayGeo,
    new T.ShaderMaterial({
      uniforms: { size: { value: 500 } },
      vertexShader: `
      attribute float life; varying float alpha;uniform float size;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        alpha=smoothstep(0.,.6,life);
        gl_PointSize=clamp(size*(.016+.085*fract(float(gl_VertexID)*.2346))/-p.z,1.,15.);
        gl_Position=projectionMatrix*p;
      }`,
      fragmentShader: `
      varying float alpha;void main(){
        float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(.61,.8,.9,(1.-smoothstep(.04,.5,d))*alpha*.89);
      }`,
      transparent: true,
      depthWrite: false,
    }),
  )
  foam.frustumCulled = false
  scene.add(foam)
  let cursor = 0
  function update(v: Voyage, dt: number, flash: number) {
    rainMat.uniforms.time.value = v.time
    rainMat.uniforms.density.value = (0.35 + v.intensity * 0.65) * (1 + flash * 0.9)
    foam.material.uniforms.size.value = innerHeight
    const s = Math.sin(v.heading),
      c = Math.cos(v.heading)
    const crest = Math.max(0, 1 - Math.abs(v.waveDistance) / 7) * Math.min(1, v.front.w)
    const spray = v.spray + crest * 0.68 + 0.25 * Math.min(1, v.boost)
    for (let i = 0; i < (350 + spray * 3750) * dt; i++) {
      const j = cursor % N,
        k = j * 3
      cursor++
      const dir = rand() > 0.5 ? -1 : 1
      const astern = rand() < 0.24
      const z = astern ? 5.68 : rand() * 8.5 - 4.8,
        x = dir * (astern ? rand() * 1.87 : 2.15 + rand() * 0.25 - 0.21 * Math.max(0, -z - 2))
      xyz[k] = v.x + c * x - s * z
      xyz[k + 1] = v.y + v.roll * x - v.pitch * z + 0.1
      xyz[k + 2] = v.z + s * x + c * z
      const strength = spray * (z < 0 ? 1 : 0.38)
      const a = dir * (0.6 + rand() * (1 + strength * 4)),
        b = astern ? 1.1 + rand() : rand() * 2.5 - v.speed * 0.31
      vel[k] = c * a - s * b - 1
      vel[k + 1] = 1.5 + rand() * 2.35 + rand() * 6 * strength + v.vertical * 0.69
      vel[k + 2] = s * a + c * b
      life[j] = 0.8 + rand() * 0.25
    }
    for (let i = 0; i < N; i++) {
      if (life[i] <= 0) continue
      const k = i * 3
      life[i] -= dt
      vel[k + 1] -= dt * 12.7
      xyz[k] += vel[k] * dt
      xyz[k + 1] += vel[k + 1] * dt
      xyz[k + 2] += vel[k + 2] * dt
    }
    pos.needsUpdate = age.needsUpdate = true
  }
  function reset() {
    life.fill(0)
    xyz.fill(0)
    cursor = 0
  }
  return { update, reset }
}
