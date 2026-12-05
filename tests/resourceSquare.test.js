import assert from 'node:assert/strict'
import test from 'node:test'
import {arrival,canWalk,rooms} from '../src/three/resourceSquare.js'

test('the walkthrough starts inside the South arrival highlight',()=>{
  const room=rooms.find(item=>item.id==='arrival')
  const [x,z,width,depth]=room.bounds

  assert(canWalk(arrival.x,arrival.z))
  assert(Math.abs(arrival.x-x)<=width/2)
  assert(Math.abs(arrival.z-z)<=depth/2)
})
