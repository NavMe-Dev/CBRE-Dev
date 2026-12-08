import {createWalkRoute} from './walkRouting.js'

// Suite 310's furniture plan is traced as simplified geometry at approximately 0.046 m per sheet pixel.
const scale=.046
const point=(x,z)=>[(x-606)*scale,(z-875)*scale]
const groundOutline=[[248,443],[965,443],[965,1308],[248,1308]]
const mezzOutline=[[544,724],[706,724],[706,878],[937,878],[937,954],[544,954]]
const toBounds=(x1,z1,x2,z2)=>[...point((x1+x2)/2,(z1+z2)/2),(x2-x1)*scale,(z2-z1)*scale]

function layout(outline, elevation, start, partitions, furniture, destinations, features=[]) {
  const perimeter=outline.map(([x,z])=>point(x,z))
  const walls=[], doors=[]
  for(const [x1,z1,x2,z2,entry] of partitions) {
    const horizontal=z1===z2
    const add=(from,to)=>{
      if(to<=from) return
      const a=horizontal ? point(from,z1) : point(x1,from)
      const b=horizontal ? point(to,z2) : point(x2,to)
      walls.push([(a[0]+b[0])/2,(a[1]+b[1])/2,horizontal ? b[0]-a[0] : .16,horizontal ? .16 : b[1]-a[1]])
    }
    if(entry) {
      const [offset,direction]=entry
      const halfDoor=14
      add(horizontal ? x1 : z1,offset-halfDoor)
      add(offset+halfDoor,horizontal ? x2 : z2)
      doors.push([...point(horizontal ? offset : x1,horizontal ? z1 : offset),direction,horizontal ? 0 : 90])
    } else add(horizontal ? x1 : z1,horizontal ? x2 : z2)
  }
  const furnitureBounds=furniture.map(([kind,x,z])=>[x,z,...{
    bench:[2.7,2.4],meeting:[2.25,2.6],lounge:[1.6,1.4],island:[2.3,1.15]
  }[kind]])
  const blockers=[...walls,...furnitureBounds,...features.map(feature=>feature.bounds)]
  function canWalk(x,z) {
    return [[-.25,0],[.25,0],[0,-.25],[0,.25]].every(([dx,dz])=>{
      let inside=false
      const tx=x+dx,tz=z+dz
      for(let index=0;index<perimeter.length;index++) {
        const [ax,az]=perimeter[index], [bx,bz]=perimeter[(index+1)%perimeter.length]
        if((az>tz)!==(bz>tz) && tx<(bx-ax)*(tz-az)/(bz-az)+ax) inside=!inside
      }
      return inside
    }) && !blockers.some(([ox,oz,w,d])=>Math.abs(x-ox)<w/2+.23 && Math.abs(z-oz)<d/2+.23)
  }
  const rooms=destinations.map(([id,label,target,bounds,yaw,detail])=>{
    const [x,z]=point(...target)
    return {id,label,x,z,yaw,detail,bounds:toBounds(...bounds)}
  })
  const [x,z]=point(...start)
  const center=point((Math.min(...outline.map(item=>item[0]))+Math.max(...outline.map(item=>item[0])))/2,
    (Math.min(...outline.map(item=>item[1]))+Math.max(...outline.map(item=>item[1])))/2)
  return {perimeter,walls,doors,furniture,furnitureBounds,features,rooms,elevation,center,
    width:(Math.max(...outline.map(item=>item[0]))-Math.min(...outline.map(item=>item[0])))*scale,
    depth:(Math.max(...outline.map(item=>item[1]))-Math.min(...outline.map(item=>item[1])))*scale,
    stairCenters:[],liftCenters:[],arrival:{x,z,yaw:0,pitch:0},canWalk,route:createWalkRoute(canWalk)}
}

const firstFloorWalls=[
  [409,443,409,698],[248,698,409,698],
  [544,443,544,531],[701,443,701,531],[544,531,701,531,[675,1]],
  [778,443,778,548,[525,1]],[778,548,778,659,[630,1]],[778,548,943,548],[778,659,943,659],
  [540,725,705,725,[640,1]],[540,725,540,955,[754,1]],[540,799,610,799],[540,875,817,875],
  [610,725,610,875],[705,725,705,875],[540,875,540,955],[610,875,610,955],
  [677,875,677,955],[747,875,747,955],[817,875,817,955],
  [540,955,610,955,[562,-1]],[610,955,677,955,[634,-1]],[677,955,747,955,[700,-1]],
  [747,955,817,955,[770,-1]],[854,875,943,875],[854,875,854,955],[854,955,943,955,[894,-1]],
  [248,1190,425,1190],[425,1190,425,1308],[526,1228,526,1308],[620,1228,620,1308],
  [745,1228,745,1308],[854,1104,854,1308],[854,1104,943,1104],[854,1176,943,1176],
  [526,1228,620,1228,[545,1]],[620,1228,745,1228,[645,1]],[745,1228,854,1228,[767,1]]
]
const furnitureAt=(kind,x,z,angle=1)=>[kind,...point(x,z),angle]
const stageFeatures=[
  {kind:'stairs',bounds:toBounds(755,728,807,868)},
  {kind:'platform',bounds:toBounds(820,742,929,791)},
  {kind:'bar',bounds:toBounds(616,750,635,856)}
]
const firstFurniture=[]
for(const x of [305,378,452]) for(const z of [746,827,909,994,1080,1141]) firstFurniture.push(furnitureAt('bench',x,z))
for(const x of [575,650,729,791]) for(const z of [1030,1150]) firstFurniture.push(furnitureAt('bench',x,z))
for(const [x,z] of [[622,485],[858,490],[858,590],[571,1260],[681,1260],[797,1260],[900,1240]]) firstFurniture.push(furnitureAt('meeting',x,z))
for(const [x,z] of [[558,602],[618,600],[707,612],[474,1270]]) firstFurniture.push(furnitureAt('lounge',x,z))
firstFurniture.push(furnitureAt('island',466,611))
export const campGround=layout(groundOutline,0,[473,1243],firstFloorWalls,firstFurniture,[
  ['arrival','Main entrance',[473,1243],[429,1194,514,1301],0,'The front entry opens towards the south work area.'],
  ['south-work','South open office',[713,1091],[525,980,839,1203],0,'Bench desks and wide circulation form the south work area.'],
  ['west-work','West open office',[490,923],[264,703,509,1187],1.25,'The longer workstation field follows the west wall.'],
  ['break','Break area',[666,670],[415,543,760,702],0,'A coffee island and soft seating sit outside the north meeting rooms.'],
  ['podcast','Podcast room',[662,507],[545,445,700,529],.9,'Enclosed recording room on the north wall.'],
  ['pub','Speakeasy pub',[674,795],[612,731,703,870],1.55,'A compact bar occupies the room beside the Stairatorium.'],
  ['stage','Center Stage',[880,826],[809,725,936,873],0,'The timber seating steps rise beside the presentation area.'],
  ['huddle','South huddle room',[711,1273],[623,1231,742,1305],1.55,'A small meeting room faces the south work area.']
],stageFeatures)

const mezzFurniture=[
  furnitureAt('meeting',606,767),furnitureAt('meeting',606,835),
  furnitureAt('lounge',737,913),furnitureAt('lounge',873,914),furnitureAt('island',657,929)
]
export const campMezzanine=layout(mezzOutline,3.45,[693,914],[],mezzFurniture,[
  ['landing','Mezzanine landing',[693,914],[644,879,707,952],-1.6,'The upper level overlooks Center Stage and its tiered seating.'],
  ['mezz-work','Upper work area',[669,805],[548,728,703,876],1.55,'Shared tables occupy the wider portion of the mezzanine.'],
  ['mezz-lounge','Mezzanine lounge',[812,912],[710,881,934,951],-1.6,'Soft seating follows the upper gallery above the open office.']
])

export const campLevels = {1:campGround,2:campMezzanine}
