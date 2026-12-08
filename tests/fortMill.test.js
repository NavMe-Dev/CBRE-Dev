import assert from 'node:assert/strict'
import test from 'node:test'
import {fortMillLevels} from '../src/three/fortMill.js'

test('Fort Mill has separate navigable layouts for all three medical office floors',()=>{
  assert.deepEqual(Object.keys(fortMillLevels),['1','2','3'])
  for(const plan of Object.values(fortMillLevels)) {
    assert(plan.canWalk(plan.arrival.x,plan.arrival.z))
    for(const room of plan.rooms) assert(plan.route(plan.arrival,room).length>0,room.label)
  }
  assert(fortMillLevels[1].rooms.some(room=>room.id==='entry'))
  assert(!fortMillLevels[3].rooms.some(room=>room.id==='entry'))
})
