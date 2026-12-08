import assert from 'node:assert/strict'
import test from 'node:test'
import {arrival,canWalk,depth,rooms,route,walls,width} from '../src/three/resourceSquare.js'

test('the walkthrough starts inside the South arrival highlight',()=>{
  const room=rooms.find(item=>item.id==='arrival')
  const [x,z,width,depth]=room.bounds

  assert(canWalk(arrival.x,arrival.z))
  assert(Math.abs(arrival.x-x)<=width/2)
  assert(Math.abs(arrival.z-z)<=depth/2)
})

test('partitions fit inside the stepped footprint and room destinations stay reachable',()=>{
  for(const [x,z,w,d] of walls) {
    const edgeX=Math.abs(x)+w/2
    const edgeZ=Math.abs(z)+d/2
    assert(edgeX<=width/2 && edgeZ<=(edgeX>19 ? 18 : depth/2), `Partition at ${x}, ${z}`)
  }
  for(const room of rooms) assert(route(arrival,room).length>0, room.label)
})
