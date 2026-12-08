import assert from 'node:assert/strict'
import test from 'node:test'
import {campGround,campMezzanine} from '../src/three/campNorthEnd.js'

test('Suite 310 routes reach each destination on its own level and respect the mezzanine opening',()=>{
  for(const plan of [campGround,campMezzanine]) {
    assert(plan.canWalk(plan.arrival.x,plan.arrival.z))
    for(const room of plan.rooms) assert(plan.route(plan.arrival,room).length>0, room.label)
  }
  assert(campMezzanine.elevation>0)
  assert(!campMezzanine.canWalk(campGround.rooms.find(room=>room.id==='stage').x,campGround.rooms.find(room=>room.id==='stage').z))
})
