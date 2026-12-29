// Distances are measured along the road centreline in metres. Only the two
// end points are in the parking bays. The two sector markers work both ways.
export const gateDistances = length => [34, Math.round(length*.345), Math.round(length*.536), length - 34]
export const sampleEvery = 10 // physics runs at 120 Hz, record at 12 Hz
export const stride = 6
export const ghostSeconds = 15 * 60
const traceTicks = ghostSeconds * 120

export function clock(seconds) {
  if (!Number.isFinite(seconds)) return '—:—.——'
  const t = Math.round(Math.abs(seconds) * 100)
  return Math.floor(t / 6000) + ':' + String(Math.floor(t / 100) % 60).padStart(2, '0') +
    '.' + String(t % 100).padStart(2, '0')
}

function empty() {
  return { time: null, points: 0, splits: [], ghost: [] }
}

function readRecord(storage, key) {
  try {
    const data = JSON.parse(storage.getItem(key))
    if (!(Number.isFinite(data?.time) && data.time > 0) ||
        !Number.isSafeInteger(data.points) || data.points < 0 ||
        !Array.isArray(data.splits) || data.splits.length !== 3 || data.splits[2] !== data.time ||
        !data.splits.every((s,i) => Number.isFinite(s) && s > (data.splits[i-1] || 0))) return empty()
    if (!Array.isArray(data.ghost) || data.ghost.length % stride ||
        data.ghost.length > stride * (traceTicks/sampleEvery+1) || !data.ghost.every(Number.isFinite) ||
        data.ghost.length && Math.abs(data.ghost.length / stride - data.time * 12) > 2) data.ghost = []
    return data
  } catch {
    return empty()
  }
}

// A run only pays for new distance. Reversing, spinning on the spot, or
// crossing a finish line backwards cannot earn points or bank a record.
export class Stage {
  constructor(points, storage) {
    this.length = points.at(-1).s
    this.spawn = points[10].s
    this.distance = this.length - 34 - this.spawn
    this.gates = gateDistances(this.length)
    this.storage = storage
    this.keys = ['riva.pass.2.up', 'riva.pass.2.down']
    this.records = this.keys.map(k => readRecord(storage, k))
    this.reset(false)
  }
  reset(reverse, compete = false, sector = null) {
    this.reverse = reverse
    this.best = this.records[+reverse]
    this.phase = compete ? 'countdown' : 'practice'
    this.countdown = compete ? 3 : 0
    this.elapsed = this.progress = this.highWater = 0
    this.angle = this.points = this.pending = this.combo = this.gap = 0
    this.chainMetres = this.longest = this.driftMetres = this.peak = 0
    this.topSpeed = this.hits = this.impactCooldown = this.wrongWay = 0
    this.splits = []
    this.flash = null
    this.trace = []
    this.ticks = 0
    this.result = null
    this.marks = reverse ? this.gates.slice(0,3).reverse() : this.gates.slice(1)
    this.next = this.marks[0]
    this.drill = null
    if (!compete && Number.isInteger(sector) && sector >= 0 && sector < 3) {
      const start = sector ? this.along(this.marks[sector-1]) : 0
      const entry = Math.max(0,start-45)
      this.next = this.marks[sector]
      this.drill = {
        sector, start, end: this.along(this.next), done: false,
        spawn: reverse ? this.length-this.spawn-entry : this.spawn+entry
      }
      this.progress = entry
      this.highWater = start
    }
  }
  get active() { return this.phase === 'racing' }
  get locked() { return this.phase === 'countdown' || this.phase === 'finish' }
  along(s) { return (this.reverse ? this.length - s : s) - this.spawn }
  ready(dt) {
    if (this.phase !== 'countdown') return
    this.countdown = Math.max(0, this.countdown - dt)
    if (this.countdown < 1e-6) {
      this.countdown = 0
      this.phase = 'racing'
    }
  }
  message(kind, value, duration = 1.6) {
    this.flash = {kind, value, until: this.elapsed + duration}
  }
  endChain(bank) {
    if (this.pending >= 1) {
      if (bank) {
        this.points += Math.floor(this.pending)
        this.longest = Math.max(this.longest, this.chainMetres)
      }
      if (this.flash?.kind !== 'split') this.message(bank ? 'bank' : 'lost', Math.floor(this.pending), 1.25)
    }
    this.combo = this.pending = this.chainMetres = this.gap = 0
  }
  tick(dt, sample, state, hit, pose) {
    if (this.locked || !sample) return
    const before = this.progress
    this.progress = this.along(sample.s)
    const advance = this.progress - before
    const fresh = Math.max(0, Math.min(this.progress, this.drill?.end ?? this.distance) - this.highWater)
    this.highWater = Math.max(this.highWater, this.progress)
    const speed = Math.hypot(state.u, state.v)
    this.topSpeed = Math.max(this.topSpeed, speed * 3.6)
    this.angle = state.u > 1 ? Math.atan2(-state.v, state.u) * 180/Math.PI : 0
    if (this.drill?.done) return
    const angle = Math.abs(this.angle)
    if (this.active && this.ticks % sampleEvery === 0 && this.ticks <= traceTicks) {
      // Only save the best time. Keep steering dynamics out of the replay.
      const round = Math.round
      this.trace.push(round(pose.x*100), round(pose.y*100), round(pose.z*100),
        round(pose.yaw*10000), round(pose.pitch*10000), round(pose.roll*10000))
    }
    this.ticks++
    this.elapsed += dt
    if (this.flash && this.elapsed >= this.flash.until) this.flash = null
    this.wrongWay = advance < -dt*2 ? this.wrongWay + dt : Math.max(0,this.wrongWay-dt*3)
    this.impactCooldown = Math.max(0,this.impactCooldown-dt)
    if (hit && this.impactCooldown === 0) this.hits++
    if (hit) this.impactCooldown = .42
    const invalid = hit || angle > 70 || state.u < 0 || sample.edge > 0 || this.wrongWay > .25
    if (invalid) {
      this.endChain(false)
    } else if (fresh > 0 && speed * 3.6 >= 22 && angle >= 10 && !this.impactCooldown) {
      const metres = Math.min(fresh, speed * dt * 1.2)
      this.chainMetres += metres
      this.driftMetres += metres
      this.peak = Math.max(this.peak, angle)
      this.gap = 0
      this.combo = 1 + Math.min(4, Math.floor(this.chainMetres/20)) * .5
      this.pending += metres * Math.min(angle,50) * .54 * Math.min(1.7,speed/14) * this.combo
    } else if (this.pending) {
      this.gap += dt
      if (this.gap > 1.15) this.endChain(true)
    }
    if (this.drill) {
      if (before < this.drill.end && this.progress >= this.drill.end && sample.edge <= 0) {
        this.endChain(true)
        this.flash = null
        this.drill.done = true
      }
      return
    }
    if (!this.active) return
    const gate = this.along(this.next)
    if (before < gate && this.progress >= gate && sample.edge <= 0) {
      const time = this.elapsed - dt*(this.progress-gate)/advance
      const index = this.splits.length
      this.splits.push(time)
      this.next = this.marks[index+1]
      if (this.next == null) {
        this.endChain(true)
        this.finish(time)
      } else {
        this.message('split', {index, time, delta: this.best.splits.length ? time-this.best.splits[index] : null}, 2.8)
      }
    }
  }
  finish(time) {
    this.phase = 'finish'
    this.elapsed = time
    const old = this.best
    const faster = old.time === null || time < old.time
    const higher = this.points > old.points
    this.result = { faster, higher, previous: old, saved: true }
    if (!faster && !higher) return
    const record = {
      time: faster ? time : old.time, points: Math.max(old.points, this.points),
      splits: faster ? this.splits : old.splits,
      ghost: faster ? (time <= ghostSeconds ? this.trace : []) : old.ghost
    }
    this.records[+this.reverse] = record
    const key = this.keys[+this.reverse]
    try {
      this.storage.setItem(key, JSON.stringify(record))
    } catch {
      try {
        this.storage.setItem(key, JSON.stringify({...record, ghost: []}))
      } catch {
        this.result.saved = false
      }
    }
  }
}
