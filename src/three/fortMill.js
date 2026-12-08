import {createWalkRoute} from './walkRouting.js'

// Aerial footprint of the three-storey medical office and the outline visible in the CBRE leasing plan.
export const fortMillWidth=54
export const fortMillDepth=37
export const fortMillRise=4.22
const perimeter=[[-27,-18.5],[27,-18.5],[27,-7.1],[30,-7.1],[30,1.8],[27,1.8],[27,18.5],[-27,18.5]]

const floorPrograms=[
  [
    ['north-west','Northwest clinic',-17,-10.4,17,13.5],
    ['north-middle','North medical suite',-3,-10.4,10,13.5],
    ['north-east','Northeast suite',14,-10.4,20,13.5],
    ['south-west','Southwest clinic',-20,9.2,12,15],
    ['south-middle','South medical suite',-3.8,10.3,18,13.4],
    ['entry','Main lobby',23,12.4,7.3,9.6],
  ],
  [
    ['north-west','Northwest clinic',-18,-10.4,15,13.5],
    ['north-middle','North clinic',-1.7,-10.4,15.9,13.5],
    ['north-east','Northeast suite',16,-10.4,17.8,13.5],
    ['south-west','Southwest suite',-16.6,9.6,18.2,15.2],
    ['south-middle','South clinic',.2,11,14.4,12.4],
    ['south-east','Southeast suite',19.9,12.2,11,10.9],
  ],
  [
    ['north-west','Northwest suite',-16.9,-10.6,17.8,14],
    ['north-middle','North medical suite',1,-10.6,17,14],
    ['north-east','Northeast clinic',19.2,-10.6,12,14],
    ['south-west','Southwest clinic',-16.4,9,18.5,15.8],
    ['south-middle','South clinic',.4,10.7,14.6,12.3],
    ['south-east','Southeast suite',19.7,12.1,11,10.9],
  ]
]

function buildLevel(number,program) {
  const walls=[],doors=[],features=[],furniture=[],rooms=[]
  function h(from,to,z){walls.push([(from+to)/2,z,to-from,.16])}
  function v(x,from,to){walls.push([x,(from+to)/2,.16,to-from])}
  function opening(from,to,z,x,direction) {
    h(from,x-.77,z)
    h(x+.77,to,z)
    doors.push([x,z,direction])
  }
  const arrival={x:21.8,z:number===1 ? 15.5 : .2,yaw:0,pitch:0}
  rooms.push({id:'corridor',label:'Main corridor',x:1,z:-1.8,yaw:Math.PI/2,
    bounds:[1,-1.8,48,3.3],detail:'The public circulation spine connects the clinic entrances and lift lobby.'})
  const support=[13.9,4.43,12.1,6]
  const [coreX,coreZ,coreWidth,coreDepth]=support
  opening(coreX-coreWidth/2,coreX+coreWidth/2,coreZ-coreDepth/2,15.45,1)
  h(coreX-coreWidth/2,coreX+coreWidth/2,coreZ+coreDepth/2)
  v(coreX-coreWidth/2,coreZ-coreDepth/2,coreZ+coreDepth/2)
  v(coreX+coreWidth/2,coreZ-coreDepth/2,coreZ+coreDepth/2)
  const lift=[16.6,3.1,3.55,1.05]
  features.push({kind:'lift',bounds:lift},{kind:'stairs',bounds:[28.2,-2.6,2.4,6.15]})
  rooms.push({id:'lift',label:'Lift lobby',x:15.45,z:2.05,yaw:-.6,bounds:[15.55,2.95,7,3.15],
    detail:'The floor plan places the lift and building service core on the east side of the main corridor.'})
  for(const [id,label,x,z,w,d] of program) {
    const minX=x-w/2,maxX=x+w/2,minZ=z-d/2,maxZ=z+d/2
    if(id==='entry'){
      rooms.push({id,label,x:22.9,z:13,yaw:0,bounds:[x,z,w,d],detail:'The entrance canopy opens to a medical office reception and waiting zone.'})
      furniture.push(['lounge',25.1,13.6,1],['lounge',25.1,16.3,1])
      continue
    }
    const north=z<0
    const doorX=x+w*.15
    const southEast=id==='south-east'
    opening(minX,maxX,north ? maxZ : minZ,doorX,north ? -1 : 1)
    v(minX,minZ,maxZ)
    v(maxX,minZ,maxZ)
    if(north) h(minX,maxX,minZ)
    else h(minX,maxX,maxZ)
    if(w>=10){
      features.push({kind:'exam',bounds:[x-w*.25,z+(north ? -1.95 : 1.95),.8,2.1]})
      furniture.push(['island',x+w*.22,z+(north ? -2.65 : 2.65),1],['lounge',x-w*.22,z+(north ? 2.65 : -2.65),north ? -1 : 1])
      if(!southEast && w>13) {
        v(x,z-d/2+.2,z-d/2+3.85)
        furniture.push(['bench',x+w*.24,z-d/2+2.1,1])
      }
    }
    rooms.push({id,label,x:doorX,z:north ? maxZ-1.8 : minZ+(id==='south-middle' && number>1 ? 4.2 : 1.65),yaw:north ? 0 : Math.PI,
      bounds:[x,z,w,d],detail:'Suite boundary follows the public leasing plan. The medical office fit-out is illustrative.'})
  }
  // The published plan shows the common route around the south/east side of the building core.
  if(number===1) v(18.9,10.5,18.2)
  const blockers=[...walls,...features.map(feature=>feature.bounds),...furniture.map(([kind,x,z])=>[x,z,...{
    lounge:[1.55,1.05],island:[2.3,1.17],bench:[2.7,2.45]
  }[kind]])]
  const canWalk=(x,z)=> Math.abs(x)<26.64 && Math.abs(z)<18.14 &&
    !blockers.some(([ox,oz,w,d])=>Math.abs(x-ox)<w/2+.22 && Math.abs(z-oz)<d/2+.22)
  return {width:57,depth:fortMillDepth,perimeter,center:[1.5,0],walls,doors,features,furniture,rooms,
    stairCenters:[],liftCenters:[],arrival,canWalk,route:createWalkRoute(canWalk)}
}
export const fortMillLevels=Object.fromEntries(floorPrograms.map((program,index)=>[index+1,buildLevel(index+1,program)]))
