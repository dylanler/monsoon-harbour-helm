import '@fontsource/barlow-condensed/latin-700.css'
import '@fontsource/barlow/latin-600.css'
import '@fontsource/barlow/latin-700.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import './style.css'
import { MathUtils, PerspectiveCamera, Vector3 } from 'three'
import { flareMarker } from './guidance'
import { Voyage, buoys, rocks, finish, clamp, light, castaways, warningTime, braceWindow, safeSpeed } from './voyage'

const icons = {
  pause: '<path fill="currentColor" stroke="none" d="M5.5 4h4.4v16H5.5zM14.1 4h4.4v16h-4.4z"/>',
  audio:
    '<path d="M11 4 5.5 9H2v6h3.5l5.5 5z" fill="currentColor" stroke="none"/><path d="M15 8a6 6 0 0 1 0 8M18 5a10 10 0 0 1 0 14"/>',
  mute: '<path d="M11 4 5.5 9H2v6h3.5l5.5 5z" fill="currentColor" stroke="none"/><path d="m16 9 6 6m0-6-6 6"/>',
  speed: '<path d="M2 18a10.5 10.5 0 1 1 20 0H2ZM12 4v2M5 7l1.5 1.5M2 13h2"/><path d="m11 13 7-5-5 7-2-2z"/>',
  hull: '<path d="M4 17 2 11l10-3 10 3-2 6M6 10V5h12v5M12 8v8M10 5V2h4v3M2 20q2.5-2 5 0 2.5 2 5 0 2.5-2 5 0 2.5 2 5 0"/>',
  throttle: '<path d="M3 19h18v3H3zM6 18v-3q0-3 3-3h4q3 0 3 3v3M13 12l4-6"/><circle cx="18" cy="4" r="2.5"/>',
  camera: '<path d="M2 7h5l2-3h6l2 3h5v13H2z"/><circle cx="12" cy="13" r="3.5"/>',
  up: '<path d="m5 15 7-7 7 7"/>',
  down: '<path d="m5 9 7 7 7-7"/>',
  left: '<path d="m15 5-7 7 7 7"/>',
  right: '<path d="m9 5 7 7-7 7"/>',
}
function svg(key: keyof typeof icons) {
  return (
    '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
    icons[key] +
    '</svg>'
  )
}
const titles = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
const norm = (deg: number) => ((deg % 360) + 360) % 360
const bearing = (deg: number) => String(norm(Math.round(deg))).padStart(3, '0')
const rad = Math.PI / 180
function $(id: string) {
  return document.getElementById(id)!
}
function radar(canvas: HTMLCanvasElement) {
  canvas.width = canvas.height = 440
  const ctx = canvas.getContext('2d')!
  ctx.scale(2, 2)
  ctx.translate(110, 110)
  function circle(x: number, y: number, r: number, color: string | CanvasGradient, stroke = false, w = 1) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    if (stroke) {
      ctx.strokeStyle = color
      ctx.lineWidth = w
      ctx.stroke()
    } else {
      ctx.fillStyle = color
      ctx.fill()
    }
  }
  function line(x: number, y: number, X: number, Y: number, color: string, width = 1) {
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(X, Y)
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.stroke()
  }
  const r = 86
  const grd = ctx.createRadialGradient(0, 0, 0, 0, 0, 104)
  grd.addColorStop(0, 'rgba(7,51,44,.89)')
  grd.addColorStop(0.79, 'rgba(1,27,28,.9)')
  grd.addColorStop(1, 'rgba(0,10,16,.86)')
  return function draw(v: Voyage) {
    ctx.clearRect(-110, -110, 220, 220)
    circle(0, 0, 106, grd)
    circle(0, 0, 106, '#badcd674', true, 1.3)
    circle(0, 0, 86, '#83e1b197', true, 1.1)
    for (let j = 1; j < 4; j++) circle(0, 0, (r * j) / 4, '#76ffbc50', true, 0.91)
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4
      line(0, 0, Math.sin(a) * r, Math.cos(a) * r, j % 2 ? '#75ecc022' : '#75ecc056')
    }
    for (let j = 0; j < 120; j++) {
      const a = j * 3 * rad - v.heading,
        s = Math.sin(a),
        c = Math.cos(a)
      if (j % 30 === 0) {
        ctx.fillStyle = j === 0 ? '#ffbe51' : '#ebfff9'
        ctx.font = 'bold 13px Barlow, sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(titles[j / 15], s * 96, -c * 96)
      } else if (Math.min(j % 30, 30 - (j % 30)) > 1) {
        const l = j % 5 === 0 ? 8 : 3
        line(91 * s, -91 * c, (91 + l) * s, -(91 + l) * c, j % 5 === 0 ? '#c2d7daaa' : '#c5e5d87a')
      }
    }
    ctx.save()
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, 2 * Math.PI)
    ctx.clip()
    const angle = v.time * 0.96 - 0.82
    const sweep = ctx.createConicGradient(angle - 1.32, 0, 0)
    sweep.addColorStop(0, 'rgba(27,255,134,0)')
    sweep.addColorStop(0.206, 'rgba(50,255,143,.4)')
    sweep.addColorStop(0.21, 'rgba(30,255,145,.14)')
    sweep.addColorStop(0.212, 'rgba(30,255,145,0)')
    sweep.addColorStop(1, 'rgba(30,255,145,0)')
    ctx.fillStyle = sweep
    ctx.fillRect(-r, -r, 2 * r, 2 * r)
    line(0, 0, Math.cos(angle) * r, Math.sin(angle) * r, '#64ffac', 1.5)
    if (v.front.w > 0 && v.waveDistance > -18) {
      ctx.save()
      ctx.rotate(Math.atan2(v.front.y, v.front.x) - v.heading)
      const offset = -v.waveDistance * 0.66
      line(offset, -r, offset, r, '#73eaff', 2)
      for (let y = -80; y <= 80; y += 16) {
        line(offset - 4, y - 3, offset, y, '#73eaff')
        line(offset - 4, y + 3, offset, y, '#73eaff')
      }
      ctx.restore()
    }
    function mark(px: number, pz: number, color: string, radius: number, rescue = false, shoal = 0) {
      const dx = px - v.x,
        dz = pz - v.z
      const x = (dx * Math.cos(v.heading) + dz * Math.sin(v.heading)) * 0.66
      const y = (dz * Math.cos(v.heading) - dx * Math.sin(v.heading)) * 0.66
      if (shoal) {
        circle(x, y, shoal * 0.66, '#ffad4226')
        circle(x, y, shoal * 0.66, '#ffad42ae', true)
      }
      ctx.shadowColor = color
      ctx.shadowBlur = 12
      if (rescue) {
        circle(x, y, 6 + (v.time % 1) * 5, '#ff769657', true, 1.7)
        circle(x, y, radius, color, true, 2.8)
        circle(x, y, 1.6, '#fff')
      } else circle(x, y, radius, color)
      ctx.shadowBlur = 0
    }
    for (const [x, z, size] of rocks) mark(x, z, '#ffac48', 2.5, false, size)
    buoys.forEach(([x, z], j) => mark(x, z, j % 2 ? '#53ffb6' : '#ff604d', 2.85))
    mark(light.x, light.z, '#fff9c2', 2)
    castaways.forEach(([x, z], i) => {
      if (!v.rescued.has(i)) mark(x, z, '#ff548a', 4.7, true)
    })
    ctx.rotate(v.bearing - v.heading)
    const goal = Math.min(v.distance * 0.66, 77)
    ctx.translate(0, -goal)
    ctx.rotate(Math.PI / 4)
    ctx.strokeStyle = '#ffca5e'
    ctx.lineWidth = 2
    ctx.strokeRect(-3.5, -3.5, 7, 7)
    ctx.restore()
    ctx.beginPath()
    ctx.moveTo(0, -10)
    ctx.lineTo(6, 7)
    ctx.lineTo(0, 4)
    ctx.lineTo(-6, 7)
    ctx.closePath()
    ctx.fillStyle = '#e6ffef'
    ctx.fill()
  }
}

export function hud() {
  $('hud').innerHTML = `
    <div class="brand"><img src="/helm.svg" alt=""><div><small id="waters">Laut China Selatan</small><h1>Monsoon Helm</h1></div></div>
    <div id="compass">
      <div class="scale"><div id="strip"></div></div>
      <b class="index"></b><span id="degrees">000°</span>
    </div>
    <nav>
      <button id="view" class="mobile" aria-label="Change camera">${svg('camera')}</button>
      <button id="sound" title="Toggle sound (M)" aria-label="Mute sound">${svg('audio')}</button>
      <button id="pause" title="Pause (Esc)" aria-label="Pause game">${svg('pause')}</button>
    </nav>
    <div id="goal"><span id="distance"></span><i></i></div>
    <div id="impact"></div>
    <div id="flare" hidden><i></i><span id="flare-bearing"></span><b id="flare-range"></b></div>
    <canvas id="radar" aria-label="Marine radar"></canvas>
    <div class="instruments">
      <div class="speed">${svg('speed')}<strong id="knots">0.0</strong> <span>kn</span></div>
      <div class="stat throttle">${svg('throttle')}Throttle <b id="power">0%</b></div>
      <div class="meter"><i id="powerbar"></i></div>
      <div class="stat hull">${svg('hull')}Hull integrity <b id="health">100%</b></div>
      <div class="meter"><i id="healthbar"></i></div>
    </div>
    <div class="guide">
      <div><kbd>W</kbd><kbd>S</kbd>Throttle</div>
      <div><kbd>A</kbd><kbd>D</kbd>Steer</div>
      <button id="swap" title="Switch camera (V)"><kbd>V</kbd>Camera</button>
    </div>
    <div class="controls mobile">
      <button data-key="a" aria-label="Steer left">${svg('left')}</button>
      <button data-key="d" aria-label="Steer right">${svg('right')}</button>
      <button id="thumb-brace" hidden aria-label="Brace for cross-wave">Brace</button>
      <button data-key="s" aria-label="Throttle down">${svg('down')}</button>
      <button data-key="w" aria-label="Throttle up">${svg('up')}</button>
    </div>
    <div id="signals">
      <div id="alert" role="status"></div>
      <button id="brace" hidden aria-label="Brace for cross-wave (Space)">
        <span class="wave-title"><span id="wave"></span><b id="eta"></b></span>
        <span class="track"><i></i><b id="needle"></b></span>
        <span id="command"></span>
      </button>
      <div id="radio" role="status"></div>
    </div>
    <div id="curtain" hidden>
      <article role="dialog" aria-modal="true" aria-labelledby="state">
        <img src="/helm.svg" alt="">
        <small>Musim Tengkujuh</small>
        <h2 id="state"></h2>
        <p id="brief"></p>
        <button id="continue">Resume</button>
        <button id="restart">Restart voyage</button>
      </article>
    </div>
  `
  const strip = $('strip')
  for (let i = -36; i <= 108; i++) {
    const tick = document.createElement('span')
    tick.style.left = i * 24 + 'px'
    tick.className = i % 9 === 0 ? 'major' : i % 3 === 0 ? 'minor' : ''
    tick.textContent = i % 9 === 0 ? titles[norm(i * 5) / 45] : i % 3 === 0 ? bearing(i * 5) : ''
    strip.appendChild(tick)
  }
  const drawRadar = radar($('radar') as HTMLCanvasElement)
  const goal = $('goal'),
    wp = new Vector3()
  const flare = $('flare')
  const stats = ['degrees', 'distance', 'knots', 'power', 'health', 'alert'].map($)
  const brace = $('brace')
  const thumbBrace = $('thumb-brace')
  const radio = $('radio')
  const waters = $('waters')
  const needle = $('needle')
  brace.style.setProperty('--window', (braceWindow / warningTime) * 100 + '%')
  const touch = matchMedia('(max-width: 760px), (pointer: coarse)')
  function setText(el: HTMLElement, label: string) {
    if (el.textContent !== label) el.textContent = label
  }
  function signals(v: Voyage, flareDistance: number) {
    const tally = v.rescued.size + '/' + castaways.length
    const label = v.underway ? tally + ' rescued' : 'Laut China Selatan'
    setText(waters, label)
    waters.classList.toggle('rescue', v.underway)
    brace.hidden = !v.incoming
    thumbBrace.hidden = !v.incoming
    if (v.incoming) {
      const timing = v.eta <= braceWindow
      thumbBrace.classList.toggle('ready', timing && !v.braced)
      setText(thumbBrace, v.braced ? 'Set' : timing ? 'Ride' : 'Brace')
      const action = touch.matches ? 'Tap' : 'Space'
      setText($('wave'), v.front.x > 0 ? '››  Brace for wave' : 'Brace for wave  ‹‹')
      setText($('eta'), v.eta.toFixed(1) + ' s')
      needle.style.left = 100 * Math.max(0, 1 - v.eta / warningTime) + '%'
      brace.classList.toggle('ready', timing || v.braced === 'timed')
      brace.classList.toggle('set', !!v.braced)
      let command = action + ' on teal · or slow to 12 kn'
      if (v.speed <= safeSpeed) command = 'Safe speed · ' + action + ' on teal to ride'
      if (timing) command = action + ' now to ride'
      if (v.braced) command = v.braced === 'timed' ? 'Locked on crest' : 'Braced · Hull protected'
      setText($('command'), command)
    }
    let call = ''
    if (!v.underway) call = 'Mayday · Rescue 3 fishermen at the pink flares'
    else if (v.pickup > 0) call = 'Selamat!  ·  ' + tally + ' aboard'
    else if (v.feedback > 0) {
      if (v.crossing === 'surf') call = 'Crest ride  ·  Speed boost'
      if (v.crossing === 'braced') call = 'Braced  ·  Speed reduced'
      if (v.crossing === 'safe') call = 'Wave cleared'
      if (v.crossing === 'hit') call = 'Cross-wave  ·  Brace or slow to 12 kn'
    } else if (flareDistance < 65 && !v.rescued.size) {
      call = 'Pass within 10 m to rescue'
    } else if (v.elapsed < 2.5) call = 'Mayday · Follow pink flares to rescue fishermen'
    radio.classList.toggle('success', v.pickup > 0 || (v.feedback > 0 && v.crossing !== 'hit'))
    setText(radio, call)
    radio.hidden = v.incoming || !!v.warning || v.hit > 0.4
  }
  function update(v: Voyage, camera: PerspectiveCamera, first: boolean, keys: Set<string>) {
    const deg = norm(v.heading / rad)
    strip.style.transform = 'translateX(' + -deg * 4.8 + 'px)'
    const marker = flareMarker(v, camera, innerWidth, innerHeight)
    flare.hidden = !marker
    if (marker) {
      flare.style.left = marker.x + 'px'
      flare.style.top = marker.y + 'px'
      flare.classList.toggle('port', marker.edge < 0)
      flare.classList.toggle('starboard', marker.edge > 0)
      setText($('flare-bearing'), bearing(marker.bearing / rad) + '°')
      setText($('flare-range'), Math.ceil(marker.distance) + ' m')
    }
    wp.set(v.targetX, 5 + Math.min(44, 0.18 * v.distance), finish).project(camera)
    const relative = MathUtils.euclideanModulo(v.bearing - v.heading + Math.PI, Math.PI * 2) - Math.PI
    const x = wp.z > 1 ? Math.sign(relative) : wp.x
    goal.hidden = v.distance < 8
    goal.style.left = clamp((x * 0.5 + 0.5) * innerWidth, 66, innerWidth - 66) + 'px'
    const minGoal = first ? innerHeight * (camera.aspect < 1 ? 0.318 : 0.235) : 110
    const goalY = clamp((0.5 - wp.y * 0.5) * innerHeight, minGoal, innerHeight * 0.38)
    goal.style.top = Math.max(goalY, marker ? marker.y + 49 : 0) + 'px'
    goal.classList.toggle('edge', Math.abs(x) > 0.97)
    goal.style.setProperty('--direction', relative < 0 ? '-135deg' : '45deg')
    const content = [
      bearing(deg) + '°',
      Math.round(v.distance) + ' m',
      (v.speed * 1.94384).toFixed(1),
      Math.round(v.throttle * 100) + '%',
      v.hull + '%',
      v.hit > 0.4 ? 'Hull impact' : v.warning === 'Cross-wave' ? '' : v.warning,
    ]
    stats.forEach((el, i) => setText(el, content[i]))
    $('powerbar').style.width = content[3]
    $('healthbar').style.width = content[4]
    $('hud').classList.toggle('danger', v.hull < 38)
    $('impact').style.opacity = String(v.hit)
    for (const key of document.querySelectorAll('kbd'))
      key.classList.toggle('held', keys.has(key.textContent!.toLowerCase()))
    drawRadar(v)
    signals(v, marker?.distance ?? Infinity)
  }
  function menu(v: Voyage, paused: boolean) {
    const result = v.outcome
    const arrived = result === 'arrived',
      done = result !== 'sailing'
    $('curtain').hidden = !(paused || done)
    $('continue').hidden = done
    $('restart').classList.toggle('primary', done)
    const allSafe = v.rescued.size === castaways.length
    const welcome = allSafe ? 'Semua selamat' : 'Safe harbour'
    $('state').textContent = done ? (arrived ? welcome : 'Vessel lost') : 'Voyage paused'
    const time = Math.floor(v.elapsed / 60) + ':' + String(Math.floor(v.elapsed % 60)).padStart(2, '0')
    $('brief').innerHTML = done
      ? arrived
        ? (allSafe ? 'Everyone is home in Kuala Terengganu.' : 'You reached Kuala Terengganu Harbour.') +
          '<br>' + v.rescued.size + ' of 3 rescued · ' + v.rides + (v.rides === 1 ? ' crest ride' : ' crest rides') +
          '<br>' + time + ' at sea · ' + v.hull + '% hull remaining'
        : 'Your hull gave way ' +
          Math.round(v.distance) +
          ' m from Kuala Terengganu. Watch for amber shoals on the radar.'
      : 'Reach <strong>Kuala Terengganu</strong> through the drawbridge. Avoid amber shoals and lit buoys. Pass within 10 m of pink flares to rescue fishermen.<br><br>Slow to 12 kn or brace for a wave (' +
        (touch.matches ? 'tap Brace or the gauge' : 'Space') + '). Brace early to trade speed for safety, or hit the teal zone to ride the crest.'
    if (!$('curtain').hidden) $(done ? 'restart' : 'continue').focus()
  }
  function audio(on: boolean) {
    $('sound').innerHTML = svg(on ? 'audio' : 'mute')
    $('sound').setAttribute('aria-label', on ? 'Mute sound' : 'Enable sound')
  }
  return { update, menu, audio }
}
