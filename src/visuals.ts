import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export type Vec = [number, number, number]
export const pi = Math.PI
export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export const timberMap = new T.TextureLoader().load('/timber.webp')
timberMap.wrapS = timberMap.wrapT = T.RepeatWrapping
timberMap.colorSpace = T.SRGBColorSpace
timberMap.anisotropy = 4
export const matte = (color: string) => new T.MeshStandardMaterial({ color, roughness: 0.77 })
export const wood = (color: string) =>
  new T.MeshStandardMaterial({ color, map: timberMap, bumpMap: timberMap, bumpScale: 0.023, roughness: 0.54 })
export const metal = (color: string) =>
  new T.MeshStandardMaterial({ color, roughness: 0.38, metalness: 0.37 })
export const lit = (color: string, gain = 1) =>
  new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(gain), fog: false })
export function paint(width: number, height: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d')!)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

export const glowMap = paint(128, 128, (c) => {
  const grd = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [p, a] of [
    [0, 1],
    [0.1, 0.53],
    [0.25, 0.19],
    [0.5, 0.047],
    [0.8, 0.01],
    [1, 0],
  ])
    grd.addColorStop(p, 'rgba(255,255,255,' + a + ')')
  c.fillStyle = grd
  c.fillRect(0, 0, 128, 128)
})
export function glow(parent: T.Object3D, pos: Vec, tint: string, size: number, alpha = 1) {
  const sprite = new T.Sprite(
    new T.SpriteMaterial({
      map: glowMap,
      color: tint,
      opacity: alpha,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  )
  sprite.position.set(...pos)
  sprite.scale.setScalar(size)
  parent.add(sprite)
  return sprite
}
export function beam(
  parent: T.Object3D,
  pos: Vec,
  color: string,
  length: number,
  width: number,
  density: number,
) {
  const geometry = new T.ConeGeometry(width, length, 24, 1, true)
  geometry.translate(0, -length * 0.5, 0)
  geometry.rotateX(-pi / 2)
  const mat = new T.ShaderMaterial({
    uniforms: { tint: { value: new T.Color(color).multiplyScalar(density) } },
    vertexShader: `varying vec2 coord; varying vec3 n,v;
    void main(){
      vec4 p=modelViewMatrix*vec4(position,1.);
      n=normalMatrix*normal;
      coord=uv;v=-p.xyz;gl_Position=projectionMatrix*p;
    }`,
    fragmentShader: `uniform vec3 tint; varying vec2 coord; varying vec3 n,v;
    void main(){
      float rim=abs(dot(normalize(n),normalize(v)));
      float alpha=pow(coord.y,2.4)*smoothstep(0.,.95,rim)*rim;
      gl_FragColor=vec4(tint,alpha);
    }`,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    depthWrite: false,
    transparent: true,
  })
  const obj = new T.Mesh(geometry, mat)
  obj.position.set(...pos)
  parent.add(obj)
  return obj
}

// Batch static parts by material. Moving parts use their own local assembly.
export class Model extends T.Group {
  private parts = new Map<T.Material, T.BufferGeometry[]>()
  part(geometry: T.BufferGeometry, mat: T.Material, pos: Vec = [0, 0, 0], rot: Vec = [0, 0, 0]) {
    geometry.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot)))
    geometry.translate(...pos)
    if (!this.parts.has(mat)) this.parts.set(mat, [])
    this.parts.get(mat)!.push(geometry.index ? geometry.toNonIndexed() : geometry)
  }
  box(mat: T.Material, pos: Vec, size: Vec, rot?: Vec) {
    this.part(new T.BoxGeometry(...size), mat, pos, rot)
  }
  ball(mat: T.Material, pos: Vec, r: number, scale: Vec = [1, 1, 1]) {
    this.part(new T.SphereGeometry(r, 14, 10).scale(...scale), mat, pos)
  }
  rod(mat: T.Material, a: Vec, b: Vec, r: number, r2 = r, segments = 10) {
    const v = new T.Vector3(...b).sub(new T.Vector3(...a))
    const geo = new T.CylinderGeometry(r2, r, v.length(), segments)
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize()))
    this.part(geo, mat, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2])
  }
  rope(mat: T.Material, path: Vec[], radius: number) {
    const line = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)))
    this.part(new T.TubeGeometry(line, path.length * 4, radius, 6, false), mat)
  }
  ring(mat: T.Material, pos: Vec, r: number, tube: number, rot?: Vec) {
    this.part(new T.TorusGeometry(r, tube, 9, 40), mat, pos, rot)
  }
  finish() {
    for (const [mat, parts] of this.parts) {
      const geo = parts.length === 1 ? parts[0] : mergeGeometries(parts)
      this.add(new T.Mesh(geo, mat))
    }
    this.parts.clear()
    return this
  }
}
