import * as T from 'three'
import { Voyage, light, chop, waves, gate, towerX, castaways } from './voyage'
import { random } from './visuals'

function boltMap() {
  const el = document.createElement('canvas')
  el.width = el.height = 1024
  const ctx = el.getContext('2d')!
  const texture = new T.CanvasTexture(el)
  function strike(seed: number) {
    const rand = random(seed)
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, 1024, 1024)
    ctx.globalCompositeOperation = 'lighter'
    function path(x: number, y: number, dx: number, dy: number, steps: number, width: number, depth: number) {
      const points = [x, y]
      for (let j = 0; j < steps; j++) {
        const a = rand() * 2 - 1
        x += dx + dy * a * 1.6
        y += dy * (rand() * 2.3 - 0.21)
        points.push(x, y)
        if (depth && rand() < 0.072 && j < steps * 0.85)
          path(
            x,
            y,
            (rand() - 0.5) * 10 + dx,
            dy * 0.55,
            Math.round((steps - j) * (0.6 + rand() * 0.43)),
            width * 0.36,
            depth - 1,
          )
      }
      for (const [w, alpha] of [
        [10, 0.045],
        [3, 0.16],
        [1, 0.95],
      ]) {
        ctx.strokeStyle = 'rgba(255,255,255,' + alpha * Math.min(width * 0.42, 1) + ')'
        ctx.lineWidth = width * w
        ctx.lineJoin = 'round'
        ctx.beginPath()
        for (let k = 0; k < points.length; k += 2) ctx.lineTo(points[k], points[k + 1])
        ctx.stroke()
      }
    }
    path(466, 5, 0.75, 5, 240, 3.25, 3)
    ctx.globalCompositeOperation = 'source-over'
    texture.needsUpdate = true
  }
  strike(107)
  return { texture, strike }
}

const skyVertex = `
varying vec3 dir;
void main(){
 dir=position;
 vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
 gl_Position=p.xyww;
}`
const skyFragment = `
varying vec3 dir;
uniform sampler2D clouds,bolt;
uniform float time,flash,boltAngle,afterglow,storm;
uniform vec3 mist;
void main(){
 vec3 v=normalize(dir);
 float angle=atan(v.x,-v.z);
 float alt=asin(v.y);
 vec2 uv=vec2(.5+(angle+.59+sin(time*.015)*.07)/3.14159,max(.001,alt/0.94248));
 float density=texture2D(clouds,uv).r;
 float d=atan(sin(angle-boltAngle),cos(angle-boltAngle));
 float lit=exp(-d*d*16.-pow(abs(alt-.22)*4.8,2.));
 vec3 col=mix(vec3(.004,.01,.023),vec3(.098,.201,.312),density*density);
 col*=1.-.62*smoothstep(.18,.57,alt);
 col+=vec3(.48,.73,1.)*flash*(lit*1.6+.22)*(.16+density);
 vec2 bUV=vec2(.5+d/.53,alt/.49);
 float b=(1.-smoothstep(.36,.5,abs(bUV.x-.5)))*texture2D(bolt,bUV).r*(1.-smoothstep(.23,.48,alt))*smoothstep(.0,.04,alt);
 col+=vec3(.51,.78,1.)*(b*(afterglow+flash*9.)+lit*.011);
 // The first break in the cloud bank over Kuala Terengganu.
 float dawn=(1.-storm)*exp(-abs(alt-.075)*5.)*max(0.,.36-.64*v.z);
 col+=dawn*vec3(.9,.29,.13)*(.22+density*density*1.8);
 col=mix(mist,col,smoothstep(-.03,.08,alt));
 gl_FragColor=vec4(col,1.);
}`
const seaVertex = `
uniform float time;
uniform vec4 waves[7],ship,front;
uniform vec3 hullPose;
varying vec3 world,normalW;
varying float crest,rogue;
void main(){
 vec2 p=position.xz+cameraPosition.xz;
 vec3 pos=vec3(p.x,0.,p.y);
 float scale=.09+.91*smoothstep(${gate - 12}.,${gate + 120}.,p.y);
 vec2 gradient=vec2(0.);
 float peak=0.;
 for(int i=0;i<7;i++){
    vec4 w=waves[i];
    float phase=dot(p,w.xy)*w.w-time*sqrt(9.81*w.w)+float(i)*1.7;
    float a=w.z*scale*(1.-smoothstep(75.,175.,length(position.xz))*float(i)/6.);
    float sn=sin(phase), cs=cos(phase);
    pos.y+=sn*a;
    pos.xz+=cs*w.xy*a*${chop};
    gradient+=cs*w.xy*a*w.w;
    peak+=sn*a*w.w;
 }
 float u=dot(pos.xz,front.xy)-front.z;
 float k=front.w*scale;
 rogue=k*(1.-smoothstep(0.,14.,abs(u)));
 pos.y+=rogue;
 float q=clamp(abs(u)/14.,0.,1.);
 gradient-=front.xy*k*sign(u)*6.*q*(1.-q)/14.;
 normalW=vec3(-gradient.x,1.-peak*.66,-gradient.y);
 crest=peak+rogue*.25;
 // The narrow band of water pushed up against the planking.
 vec2 rel=pos.xz-ship.xy;
 float stern=dot(rel,vec2(-ship.z,ship.w));
 float side=dot(rel,ship.wz);
 float hullDist=max(abs(side)-1.85,abs(stern)-5.36);
 float waterline=hullPose.x+hullPose.z*side-hullPose.y*stern;
 float contact=1.-smoothstep(-.15,1.24,hullDist);
 pos.y=mix(pos.y,waterline+.18+.14*peak,.68*contact);
 world=pos;
 gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
}`
const seaFragment = `
varying vec3 world,normalW;
varying float crest,rogue;
uniform float time,flash,boltAngle,speed,storm,ride;
uniform sampler2D tide;
uniform vec3 mist;
uniform vec4 ship;
uniform vec3 markers[4];
uniform vec3 flares[${castaways.length}];
uniform vec3 search;
uniform vec2 beam;
float sq(float n){return n*n;}
float glint(vec2 source,vec3 eye,vec3 n,float spread){
 vec2 d=source-world.xz;
 float dist=length(d);
 float h=dot(d/max(dist,.1),eye.xz);
 float sideways=length(d/max(.001,dist)+normalize(eye.xz));
 float shine=smoothstep(0.,.42,n.z*eye.z+n.x*eye.x+.12);
 return (1.-smoothstep(-.8,.62,h))*(.07+shine)/(1.+sq(sideways*spread)+sq(dist*.012));
}
void main(){
 float t=time;
 vec3 eye=cameraPosition-world;
 float dist=length(eye);
 eye/=dist;
 vec2 p=world.xz;
 vec3 a=texture2D(tide,p*.041-vec2(.009,.029)*t).rgb;
 vec3 b=texture2D(tide,p.yx*.084-vec2(.021,-.012)*t+a.rg*.034).rgb;
 vec3 c=texture2D(tide,p*.21-vec2(-.016,.063)*t).rgb;
 float m=a.b*.56+b.b*.29+c.b*.15;
 vec3 n=normalW;
 float strength=.29+.71*storm;
 n.xz+=(a.rg+b.gr*.6+c.rg*.4-1.)*.87*strength;
 n=normalize(n);
 vec3 ref=reflect(-eye,n);
 float fres=pow(1.-max(dot(eye,n),0.),3.);
 float shine=pow(max(.0,dot(ref,normalize(vec3(-.47,.38,-1.)))),8.);
 float light=clamp(.36+crest*.5+n.y*.18+n.z*.33,0.,1.);
 vec3 deep=vec3(.002,.011,.022)*(.4+light*.7);
 vec3 scatter=vec3(.005,.062,.078)*smoothstep(-.22,.68,crest)*(.15+.85*light)*(.4+m);
 vec3 horizon=vec3(.036,.077,.119)*(.28+shine*2.3+max(.0,ref.y)*.44);
 vec3 col=deep+scatter+horizon*(.06+fres*.87);
 col+=vec3(.18,.36,.55)*pow(shine,5.)*(.057+fres*.68);
 float lightning=max(0.,dot(normalize(vec3(sin(boltAngle),.23,-cos(boltAngle))),ref));
 col+=vec3(.45,.73,1.)*flash*(pow(lightning,18.)*.65+fres*.16+light*.08);
 // Wind-torn whitecaps and turbulence astern
 float froth=smoothstep(.53,.79,crest+(m-.53)*1.28);
 vec2 d=p-ship.xy;
 float aft=dot(d,vec2(-ship.z,ship.w));
 float across=abs(dot(d,ship.wz));
 float hull=length(vec2(across,aft*.43));
 float trail=smoothstep(-4.,5.,aft)*(1.-smoothstep(7.,38.,aft));
 float edge=1.35+(aft+4.)*.31;
 float w=exp(-sq((across-edge+(m-.5)*2.)/(.7+max(aft,0.)*.075)));
 float wake=trail*(w*.8+.41*(1.-smoothstep(.01,max(.02,edge),across)))*(.62+speed*.056);
 float churn=exp(-sq((aft-5.3)/3.6)-sq(across/2.7));
 wake+=churn*(.66+.02*speed);
 wake+=(1.-smoothstep(2.,3.31,hull))*.88;
 wake=smoothstep(.34,.89,wake+(m-.53)*2.+(a.r-.5)*.41);
 float foam=max(wake,froth);
 col=mix(col,vec3(.39,.59,.68)*(.32+light*.65+flash*.47)*(.42+1.2*c.b),foam*.96);
 // Turquoise light travels with the breaking lip, then trails in the prop wash.
 float breaker=smoothstep(1.15,3.05,rogue+(m-.5)*1.8);
 col+=vec3(.04,.8,1.1)*breaker*(.18+foam*(.24+c.b));
 col+=vec3(.04,1.,1.45)*ride*wake*(.4+c.b)*smoothstep(-4.,3.,aft);
 col+=vec3(.6,.19,.07)*(1.-storm)*shine*(.2+fres*2.);
 float shadow=1.-smoothstep(.0,1.46,max(across-1.67,abs(aft)-5.13));
 col*=1.-shadow*.63;
 // Harbour, buoy, deck and search light reflections
 vec3 amber=vec3(1.,.49,.16);
 vec2 beacon=vec2(${light.x}.,${light.z}.);
 float sweeping=pow(max(0.,dot(normalize(p-beacon),beam)),80.);
 float spec=.074+smoothstep(.53,.85,b.b)*1.73;
 for(int i=0;i<${castaways.length};i++){
    vec3 flare=flares[i];
    float radius=length(flare.xy-p);
    if(flare.z>0. && radius<42.){
      float pool=2.6/(1.+.13*radius*radius);
      float streak=glint(flare.xy,eye,n,9.)*spec*2.;
      col+=vec3(1.,.022,.18)*flare.z*(pool+streak)*(1.-smoothstep(18.,42.,radius));
    }
 }
 col+=spec*(amber*glint(beacon,eye,n,21.)*(.41+sweeping*.67)
    +vec3(.9,.77,.49)*(glint(vec2(${towerX}.,${gate}.),eye,n,34.)+glint(vec2(-${towerX}.,${gate}.),eye,n,34.))*.89);
 if(p.y<-260.){
    float docks=0.;
    for(int i=-2;i<=2;i++)docks+=glint(vec2(float(i)*20.,-521.),eye,n,26.);
    col+=amber*docks*spec*.34;
 }
 for(int i=0;i<4;i++){
    vec3 mark=markers[i];
    col+=mix(vec3(1.,.023,.005),vec3(.008,1.,.35),mark.z)
      *glint(mark.xy,eye,n,17.)*spec*6./(9.+length(mark.xy-p));
 }
 col+=amber*glint(ship.xy+vec2(-ship.z,ship.w)*2.,eye,n,4.)*spec*1.1/(3.+dot(d,d)*.16);
 float spot=pow(max(0.,dot(normalize(vec3(d.x,world.y-search.z,d.y)),normalize(vec3(search.x,-.29,search.y)))),95.);
 col+=vec3(.85,.77,.52)*spot*(.08+foam*.17)*(1.-smoothstep(6.,40.,length(d)));
 if(hull<1.95 && aft>-5.7 && aft<5.21) discard;
 float fog=1.-exp(-dist*.0055);
 col=mix(col,mist,fog*fog);
 gl_FragColor=vec4(col,1.);
}`
function oceanGrid() {
  const geo = new T.BufferGeometry()
  const vertices = [],
    indices = []
  const slices = 288,
    rings = 208
  for (let i = 0; i <= rings; i++) {
    const r = 0.01 + i * 0.07 + Math.pow(i / rings, 3.8) * 115 + Math.pow(i / rings, 16) * 820
    for (let j = 0; j < slices; j++) {
      const a = (j / slices) * Math.PI * 2
      vertices.push(Math.cos(a) * r, 0, Math.sin(a) * r)
      const k = i * slices + j,
        l = i * slices + ((j + 1) % slices)
      if (i > 0) indices.push(k, l, k - slices, l, l - slices, k - slices)
    }
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setIndex(indices)
  return geo
}
export function ocean(scene: T.Scene, mist: T.Color) {
  const loader = new T.TextureLoader()
  const clouds = loader.load('/monsoon.webp')
  clouds.wrapS = T.MirroredRepeatWrapping
  const tide = loader.load('/tide.webp')
  tide.wrapS = tide.wrapT = T.RepeatWrapping
  const bolt = boltMap()
  const uniforms = {
    clouds: { value: clouds },
    tide: { value: tide },
    bolt: { value: bolt.texture },
    time: { value: 0 },
    flash: { value: 0 },
    boltAngle: { value: -0.59 },
    afterglow: { value: 1 },
    mist: { value: mist },
    waves: { value: waves },
    ship: { value: new T.Vector4() },
    front: { value: new T.Vector4() },
    ride: { value: 0 },
    flares: { value: castaways.map(([x,z]) => new T.Vector3(x,z,1)) },
    hullPose: { value: new T.Vector3() },
    speed: { value: 0 },
    storm: { value: 1 },
    markers: { value: Array.from({ length: 4 }, () => new T.Vector3()) },
    search: { value: new T.Vector3() },
    beam: { value: new T.Vector2() },
  }
  const sky = new T.Mesh(
    new T.SphereGeometry(2, 32, 16),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: skyVertex,
      fragmentShader: skyFragment,
      side: T.BackSide,
      depthWrite: false,
    }),
  )
  sky.frustumCulled = false
  const sea = new T.Mesh(
    oceanGrid(),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: seaVertex,
      fragmentShader: seaFragment,
      side: T.DoubleSide,
    }),
  )
  sea.frustumCulled = false
  scene.add(sky, sea)
  let next = 4.7,
    age = 0,
    lastWave = 0
  function update(v: Voyage, lamp: number, beam: number) {
    const t = v.time
    let thunder = false
    const breakerStrike = v.eta < 1.15 && v.waveNumber !== lastWave
    if (breakerStrike || (t >= next && !v.incoming)) {
      age = t
      next = t + 8 + Math.sin(t) * 1.6
      if (breakerStrike) lastWave = v.waveNumber
      const side = breakerStrike ? -v.front.x : Math.sin(t * 6.3)
      uniforms.boltAngle.value = v.heading + side * Math.min(0.64, innerWidth / innerHeight * 0.41)
      bolt.strike(Math.floor(t * 105))
      thunder = true
    } else if (age > t) {
      age = 0
      lastWave = 0
      next = 4.7
      uniforms.boltAngle.value = -0.59
      bolt.strike(107)
    }
    if (age === 0) uniforms.boltAngle.value = innerWidth / innerHeight < 1 ? -0.139 : -0.59
    const elapsed = t - age
    const flash =
      v.intensity * (Math.exp(-elapsed * 5) * 0.66 + 0.74 * Math.exp(-Math.abs(elapsed - 0.31) * 19))
    uniforms.flash.value = flash
    uniforms.afterglow.value = age === 0 ? 1.65 * smoothFade(t) : 2.4 * Math.exp(-elapsed * 1.4)
    uniforms.time.value = t
    uniforms.speed.value = v.speed
    uniforms.front.value.copy(v.front)
    uniforms.ride.value = T.MathUtils.smoothstep(v.boost, 0, 1.25)
    uniforms.flares.value.forEach((point, i) => {
      point.z = v.rescued.has(i) ? 0 : 1.1 + Math.sin(t * 9 + i) * 0.19
    })
    uniforms.storm.value = v.intensity
    uniforms.hullPose.value.set(v.y, v.pitch, v.roll)
    uniforms.ship.value.set(v.x, v.z, Math.sin(v.heading), Math.cos(v.heading))
    uniforms.search.value.set(Math.sin(lamp), -Math.cos(lamp), v.y + 4.9)
    uniforms.beam.value.set(Math.sin(beam), Math.cos(beam))
    return { flash, thunder }
  }
  return { update, markers: uniforms.markers.value }
}
const smoothFade = (t: number) => 1 - T.MathUtils.smoothstep(t, 2.8, 4.5)
