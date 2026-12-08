// Proportions and zoning are interpreted from the supplied plan. Dimensions are illustrative.
export const width = 68
export const depth = 39
export const wallHeight = 3.15
export const arrival = {x:0,z:13,yaw:0,pitch:0}
export const walls = []
export const furniture = []
export const doors = []
export const stairCenters = [-17,17]
export const liftCenters = [-2.49,2.49]

function horizontal(x1,x2,z) {walls.push([(x1+x2)/2,z,x2-x1,.16])}
function vertical(x,z1,z2) {walls.push([x,(z1+z2)/2,.16,z2-z1])}
function enclosure(x,z,w,d,doorOnSouth) {
  const north=z-d/2, south=z+d/2, west=x-w/2, east=x+w/2
  vertical(west,north,south)
  vertical(east,north,south)
  horizontal(west,east,doorOnSouth ? north : south)
  horizontal(west,x-.65,doorOnSouth ? south : north)
  horizontal(x+.65,east,doorOnSouth ? south : north)
  doors.push([x,doorOnSouth ? south : north,doorOnSouth ? -1 : 1])
}

// Twin service cores frame the central circulation spine.
for (const side of [-1,1]) {
  const x=side*11
  enclosure(x,0,17,9,true)
  for (const offset of [-6,-2,2,6]) vertical(x+offset,-4.5,1.9)
  for (const edge of [-1,1]) {
    for (const offset of [22,26.6,31.2]) {
      const cx=side*offset, z=edge*15.25
      enclosure(cx,z,4.6,5.3,edge===-1)
      furniture.push(['meeting',cx,z,edge])
    }
  }
  enclosure(side*4,-15,5,5.4,true)
  furniture.push(['meeting',side*4,-15,1])
  enclosure(side*4,14.9,5,5.5,false)
  furniture.push(['meeting',side*4,14.9,-1])
  for (const z of [-12,-8,8.5,12.7]) {
    for (const offset of [9,13,17]) furniture.push(['bench',side*offset,z,1])
  }
  for (const z of [-10,-6,-2,2,6,10]) {
    for (const offset of [23,27,31]) furniture.push(['bench',side*offset,z,1])
  }
  furniture.push(['lounge',side*3.5,-8.8,side])
  furniture.push(['lounge',side*4.2,9.2,side])
}
furniture.push(['island',0,-11.7,1])
// The stepped glazing line follows the plan at the north and south edges.
export const perimeter = [[-34,-18],[-19,-18],[-19,-19.5],[19,-19.5],[19,-18],[34,-18],[34,18],[19,18],[19,19.5],[-19,19.5],[-19,18],[-34,18]]

export const rooms = [
  {id:'arrival',label:'South arrival',x:0,z:13,yaw:0,detail:'Glazed arrival between meeting rooms, looking into the central aisle.',bounds:[0,15.5,2.8,7]},
  {id:'core',label:'Central spine',x:0,z:0,yaw:0,detail:'The central passage runs between the two service cores.',bounds:[0,0,4.9,9]},
  {id:'west',label:'West workstations',x:-21,z:5.9,yaw:1.2,detail:'Open office bench seating beyond the west service core.',bounds:[-26,0,14,25]},
  {id:'east',label:'East workstations',x:21,z:5.9,yaw:-1.2,detail:'Open office bench seating beyond the east service core.',bounds:[26,0,14,25]},
  {id:'meeting',meeting:true,label:'North meeting room',x:4,z:-13.05,yaw:0,detail:'An enclosed meeting room beside the shared breakout area.',bounds:[4,-15,5,5.4]},
  {id:'south-meeting',meeting:true,label:'South meeting room',x:-4,z:12.65,yaw:Math.PI,detail:'A meeting room next to the south arrival.',bounds:[-4,14.9,5,5.5]},
  {id:'breakout',label:'North breakout',x:0,z:-9.5,yaw:0,detail:'A shared touchdown and lounge area on the central axis.',bounds:[0,-10,5,6]},
]

export const furnitureBounds = furniture.map(([kind,x,z])=>[x,z,...(kind==='bench' ? [2.7,2.5] : kind==='meeting' ? [2.2,2.6] : kind==='island' ? [2.3,1.15] : [1.55,1.4])])
const blockers=[...walls,...furnitureBounds]
export function canWalk(x,z) {
  const limit=Math.abs(x)>18.75 ? 17.7 : 19.2
  return Math.abs(x)<33.7 && Math.abs(z)<limit &&
    !blockers.some(([ox,oz,w,d])=>Math.abs(x-ox)<w/2+.24 && Math.abs(z-oz)<d/2+.24)
}

function clearLine(x,z,toX,toZ) {
  const steps=Math.max(1,Math.ceil(Math.hypot(toX-x,toZ-z)/.16))
  for(let i=1;i<=steps;i++) if(!canWalk(x+(toX-x)*i/steps,z+(toZ-z)*i/steps)) return false
  return true
}

export function route(from,destination) {
  const {x,z}=destination
  if(clearLine(from.x,from.z,x,z)) return [[x,z]]
  const step=.5
  const key=(cx,cz)=>`${cx},${cz}`
  const roots=[]
  for(let dx=-1;dx<=1;dx++) for(let dz=-1;dz<=1;dz++) {
    const cx=Math.round(from.x/step)+dx, cz=Math.round(from.z/step)+dz
    if(clearLine(from.x,from.z,cx*step,cz*step)) roots.push({cx,cz})
  }
  const visited=new Set(roots.map(({cx,cz})=>key(cx,cz)))
  for(let index=0;index<roots.length;index++) {
    const node=roots[index], nx=node.cx*step, nz=node.cz*step
    if(Math.hypot(nx-x,nz-z)<.85 && clearLine(nx,nz,x,z)) {
      const points=[[x,z]]
      for(let parent=node;parent;parent=parent.parent) points.unshift([parent.cx*step,parent.cz*step])
      const segments=[]
      let current=[from.x,from.z]
      for(let i=0;i<points.length;) {
        let last=i
        while(last+1<points.length && clearLine(...current,...points[last+1])) last++
        current=points[last]
        segments.push(current)
        i=last+1
      }
      return segments
    }
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const cx=node.cx+dx, cz=node.cz+dz, id=key(cx,cz)
      if(visited.has(id) || !clearLine(nx,nz,cx*step,cz*step)) continue
      visited.add(id)
      roots.push({cx,cz,parent:node})
    }
  }
  return []
}

export const resourceSquare = {width,depth,arrival,walls,doors,stairCenters,liftCenters,furniture,furnitureBounds,perimeter,rooms,canWalk,route}
