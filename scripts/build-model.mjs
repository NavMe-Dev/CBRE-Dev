import { writeFileSync, mkdirSync } from 'node:fs'
import {
  BoxGeometry, IcosahedronGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, Scene
} from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// The exporter uses FileReader in browsers. Node supplies the same Blob data through arrayBuffer.
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer()
    this.onloadend?.()
  }
}

const scene = new Scene()
const materials = Object.fromEntries(Object.entries({
  stone: ['#9f9a91', .78, 0], stoneLight: ['#bbb5a8', .82, 0], stoneDark: ['#7f7d76', .82, 0],
  roof: ['#65685f', .76, 0], metal: ['#9da8a7', .28, .38],
  glass: ['#3c6a81', .16, .68], glassLight: ['#59879b', .2, .56],
  glassShade: ['#244755', .22, .49], bronze: ['#695b53', .45, .31],
  road: ['#666964', .94, 0], stripes: ['#e1dbc1', .9, 0],
  lawn: ['#839369', .95, 0], lawnLight: ['#a1ac83', .9, 0],
  walks: ['#c0b5a0', .93, 0], wood: ['#716557', .95, 0],
  leaves: ['#4d6d47', .95, 0], leavesLight: ['#769657', .95, 0]
}).map(([name, [color, roughness, metalness]]) => [name, new MeshStandardMaterial({name, color, roughness, metalness})]))

function makeGroup(name, parent = scene) {
  const group = new Group()
  group.name = name
  parent.add(group)
  return group
}

function mesh(parent, material, geometry, x, y, z) {
  geometry.translate(x, y, z)
  parent.add(new Mesh(geometry, materials[material]))
}
function box(parent, material, x, y, z, width, height, depth) {
  mesh(parent, material, new BoxGeometry(width, height, depth), x, y, z)
}

function batch(group) {
  const batches = new Map()
  for (const child of [...group.children]) {
    if (!child.isMesh) continue
    if (!batches.has(child.material)) batches.set(child.material, [])
    batches.get(child.material).push(child.geometry)
    group.remove(child)
  }
  for (const [material, geometries] of batches) {
    const compatible = geometries.some(geometry => geometry.index === null)
      ? geometries.map(geometry => geometry.index ? geometry.toNonIndexed() : geometry)
      : geometries
    const item = new Mesh(mergeGeometries(compatible), material)
    item.name = material.name
    group.add(item)
  }
}

const building = makeGroup('Building')
const levels = 4
const rise = 3.65
const wingCenters = [-21.4,21.4]
const glassFinishes = ['glass', 'glassLight', 'glass', 'glassShade', 'glass']

for (let index = 0; index < levels; index++) {
  const floor = makeGroup(`Floor_${index + 1}`, building)
  floor.position.y = index * rise
  const facade = makeGroup(`Facade_${index + 1}`, floor)
  const windows = makeGroup(`Windows_${index + 1}`, floor)
  const y = rise / 2
  box(facade, 'stoneDark', 0, y, -13.82, 57.4, rise+.04, .12)
  box(floor, 'stone', 0, .2, 0, 57.4, .4, 27)
  for (const center of wingCenters) {
    box(facade, 'stone', center, y, 0, 15, rise, 26.8)
    for (let bay = 0; bay < 6; bay++) {
      const x = center - 6.25 + bay * 2.5
      for (const z of [-13.45,13.45]) {
        box(windows, 'metal', x, y + .12, z, 1.85, 2.56, .12)
        box(windows, glassFinishes[(bay + index) % 5], x, y + .12, z + Math.sign(z) * .08, 1.68, 2.39, .10)
        box(windows, 'metal', x, y + .12, z + Math.sign(z) * .15, .055, 2.45, .04)
      }
    }
  }
  for (let bay = 0; bay < 10; bay++) {
    const z = -11.7 + bay * 2.6
    for (const x of [-28.93,28.93]) {
      box(windows, 'metal', x, y + .12, z, .17, 2.55, 1.84)
      box(windows, glassFinishes[(bay + index) % 5], x + Math.sign(x) * .11, y + .12, z, .07, 2.38, 1.67)
    }
  }

  box(facade, 'stone', 0, y, -1.07, 28.5, rise, 24.15)
  box(facade, 'stoneLight', -28.72, y, 0, .20, rise+.12, 27.2)
  box(facade, 'stoneLight', 28.72, y, 0, .20, rise+.12, 27.2)
  const upper = index > 1
  if (!upper) box(facade, 'stoneLight', 0, y, 12.85, 28.6, rise, 1.05)
  for (let bay = 0; bay < 18; bay++) {
    const x = -13.65 + bay * 1.6
    box(windows, 'metal', x, y, 13.5, upper ? 1.605 : 1.13, upper ? rise : 2.66, .16)
    box(windows, glassFinishes[(bay + 2 * index) % 5], x, y, 13.6, upper ? 1.51 : 1, upper ? rise - .11 : 2.5, .09)
    for (const offset of upper ? [-.86,.86] : [0]) {
      box(windows, 'metal', x, y + offset, 13.67, upper ? 1.6 : 1.12, .065, .05)
    }
    box(windows, glassFinishes[(bay + index) % 5], x, y, -13.48, 1.18, 2.48, .16)
  }
  box(facade, 'stone', 0, y, -13.27, 28.75, rise, .3)
  if (index < 3) {
    const entry = makeGroup(`Entrance_${index + 1}`, floor)
    for (const x of [3.2,8.2]) box(entry, 'bronze', x, y, 13.86, .74, rise, .9)
    if (index === 0) {
      box(entry, 'glassShade', 5.7, 1.4, 13.99, 3.1, 2.8, .38)
      for (const x of [4.25,5.7,7.15]) box(entry, 'metal', x, 1.45, 14.26, .075, 2.88, .08)
      box(entry, 'metal', 5.7, 3.16, 15.0, 4.75, .28, 2.65)
    }
    if (index === 2) box(entry, 'metal', 5.7, 2.65, 14.42, 5.8, 1.16, .95)
    batch(entry)
  }
  batch(floor)
  batch(facade)
  batch(windows)
}

const roof = makeGroup('Roof', building)
box(roof, 'roof', 0, 14.69, 0, 57.72, .2, 27.2)
for (const x of wingCenters) box(roof, 'stoneLight', x, 14.85, 0, 15.2, .55, 27.2)
for (const z of [-13.52,13.52]) box(roof, 'metal', 0, 14.9, z, 28.7, .52, .27)
box(roof, 'stone', -2.8, 15.05, -4, 15.6, .6, 8.4)
box(roof, 'stoneDark', -20.2, 15.02, 0, 4.8, .82, 19.6)
box(roof, 'stoneDark', 20.2, 15.02, 0, 4.8, .82, 19.6)
for (const [x,z] of [[-9,8],[-5,8],[9,-7],[15,-7],[24,5],[-24,5]]) {
  box(roof, 'roof', x,15.42,z,3.8,.62,2.2)
  box(roof, 'metal', x,15.75,z,3.55,.08,1.95)
}
batch(roof)

const landscape = makeGroup('Landscaping')
box(landscape, 'lawn', 0, -.62, 0, 94, 1.05, 68)
for (const [x,z] of [[-36,12],[-36,-11],[35,-11],[37,7],[20,-20],[8,-22],[-15,-21],[-24,17],[-12,17],[15,17],[28,16],[-38,27],[38,27],[-35,-26],[33,-26]]) {
  const height = 2.9 + Math.abs(Math.sin(x * z)) * 2.9
  mesh(landscape, 'wood', new CylinderGeometry(.10,.16,height*.67,6), x,height*.32,z)
  for (const [dx,dy,dz,radius] of [[0,.75,0,.36],[-.18,.67,.04,.24],[.17,.69,.10,.25],[.06,.9,-.09,.24],[.07,.67,-.17,.23]]) {
    const crown = new IcosahedronGeometry(height * radius, 1).scale(1, .9, .86)
    mesh(landscape, dy > .8 ? 'leavesLight' : 'leaves', crown, x + dx * height, dy * height, z + dz * height)
  }
}
for (let x = -25; x <= 25; x += 2.6) {
  if (x > 2 && x < 10) continue
  box(landscape, 'leaves', x,.28,14.33,2.4,.65,.95)
}
batch(landscape)

const parking = makeGroup('Parking')
box(parking, 'road', 0, -.09, 25, 83, .12, 15)
box(parking, 'road', -36.25, -.09, 1, 7.4, .12, 40)
box(parking, 'walks', 0, -.01, 17.9, 69, .15, 1.3)
box(parking, 'walks', 5.7, -.01, 16.3, 4.5, .18, 4.4)
for (const x of [-18,-7.5,16,27]) box(parking, 'lawnLight', x,.08,22.8,7.2,.16,2.3)
for (let x = -36; x < 37; x += 2.6) {
  for (const z of [20.2,30.35]) box(parking, 'stripes', x, -.021, z, .075, .024, 4.05)
}
batch(parking)

mkdirSync('public/models', {recursive:true})
const glb = await new GLTFExporter().parseAsync(scene, {binary:true})
writeFileSync('public/models/three-resource-square.glb', Buffer.from(glb))

// Export an overlay with the landscape omitted so Google remains the source of the surroundings.
async function exportScene(name, content) {
  const buffer = await new GLTFExporter().parseAsync(content, {binary:true})
  writeFileSync(`public/models/${name}.glb`,Buffer.from(buffer))
}
const overlay = new Scene()
overlay.add(building.clone(true))
await exportScene('three-resource-square-building',overlay)

const harris = new Scene()
const harrisBuilding = makeGroup('Building',harris)
for (let index = 0; index < 5; index++) {
  const floor = makeGroup(`Floor_${index+1}`,harrisBuilding)
  floor.position.y = index * 3.7
  box(floor,'stoneLight',0,1.85,0,51,3.7,26)
  for (const zSign of [-1,1]) {
    const z = zSign * 13.09
    for (const wingSign of [-1,1]) {
      box(floor,'glass',wingSign*23,1.82,z,3.25,3.65,.18)
      for (let bay=0; bay<6; bay++) {
        const x = wingSign*(5.2+bay*2.7)
        box(floor,'glass',x,1.83,z,1.7,2.9,.17)
        box(floor,'metal',x,1.83,z+zSign*.1,.048,2.9,.05)
      }
    }
    box(floor,'bronze',0,.21,z,51,.26,.22)
  }
  for (const sign of [-1,1]) for (let bay=0; bay<8; bay++) {
    box(floor,'glassLight',sign*25.56,1.8,-11.3+bay*3.23,.14,2.85,1.74)
  }
  box(floor,'stoneLight',0,1.85,13.46,6.1,3.7,1.2)
  box(floor,'glass',0,1.83,14.24,4.1,3.64,.39)
  for (const x of [-1.91,-.95,0,.95,1.91]) box(floor,'metal',x,1.83,14.48,.06,3.67,.05)
  if (!index) box(floor,'bronze',0,3.24,14.52,5.9,.37,1.9)
  batch(floor)
}
const harrisRoof = makeGroup('Roof',harrisBuilding)
box(harrisRoof,'roof',0,18.64,0,51.3,.28,26.35)
box(harrisRoof,'stoneLight',0,19.04,13.38,7.2,1.1,1.7)
batch(harrisRoof)
await exportScene('harris-corners-three',harris)

const {fixedWalls} = await import('../src/three/layout.js')
Object.assign(materials,Object.fromEntries(Object.entries({
  plaster:['#dfd9cd',.89,0], ceiling:['#deddd5',.87,0], oak:['#79523c',.64,0],
  concrete:['#b1a38c',.78,0], rug:['#636e67',.98,0], textile:['#406b5c',.99,0],
  leather:['#a36447',.76,0], dark:['#243833',.72,.2], paper:['#e9d9b2',.7,0],
  screen:['#1d2d3b',.35,.1], art:['#9b7659',.72,0], lamp:['#fff1c9',.65,0]
}).map(([name,[color,roughness,metalness]])=>[name,new MeshStandardMaterial({name,color,roughness,metalness})])))
materials.lamp.emissive.set('#f9c98d')
materials.lamp.emissiveIntensity=.2

const interior = new Scene()
const structure = makeGroup('Interior_Shell',interior)
const furniture = makeGroup('Furniture',interior)
const wallAccents = makeGroup('Wall_Accents',interior)
box(structure,'concrete',0,-.06,0,16.2,.12,12.2)
box(structure,'ceiling',0,3.27,0,16.2,.16,12.2)
for (const [x,z,w,d] of fixedWalls.slice(4)) box(structure,'plaster',x,1.62,z,w,3.24,d)
for (const x of [-8,8]) {
  box(structure,'plaster',x,1.6,0,.17,3.24,12.15)
  for (let i=0;i<8;i++) box(structure,'oak',x-Math.sign(x)*.1,1.55,-5.7+i*.26,.08,3.1,.1)
}
box(structure,'plaster',0,1.6,-6,16.2,3.24,.17)
box(structure,'oak',0,1.6,-5.88,3.4,3.2,.18)
for (const x of [-7.9,-6,-4,-2,0,2,4,6,7.9]) box(structure,'dark',x,1.62,6,.08,3.23,.08)
for (const y of [.08,2.22,3.16]) box(structure,'dark',0,y,6,16.05,.08,.07)
for (const z of [-4.2,-1.45,1.3,4.05]) {
  for (const x of [-5.25,0,5.25]) box(structure,'lamp',x,3.16,z,1.85,.035,.105)
  box(structure,'ceiling',0,3.19,z,16.0,.045,.02)
}
for (let i=-7;i<=7;i++) box(structure,'ceiling',i,3.19,0,.02,.045,12)
for (let i=-7;i<=7;i++) box(structure,'plaster',i,.008,0,.012,.011,12)
for (let i=-5;i<=5;i++) box(structure,'plaster',0,.008,i,16,.011,.012)

function seat(x,z,color='textile',width=.55) {
  box(furniture,'dark',x,.25,z,.07,.47,.07)
  box(furniture,color,x,.5,z,width,.11,.51)
  box(furniture,color,x,.73,z-.23,width,.43,.105)
}
function table(x,z,w,d) {
  box(furniture,'oak',x,.78,z,w,.1,d)
  for (const delta of [-.37,.37]) box(furniture,'dark',x+w*delta,.37,z,.08,.73,d*.72)
}
function plant(x,z) {
  mesh(furniture,'art',new CylinderGeometry(.26,.20,.39,12),x,.195,z)
  mesh(furniture,'wood',new CylinderGeometry(.04,.04,.82,8),x,.72,z)
  for (const [dx,dy,dz] of [[0,1.23,0],[.20,1.1,.09],[-.18,1.07,-.08]]) {
    mesh(furniture,'leaves',new IcosahedronGeometry(.28,1).scale(1,.74,.8),x+dx,dy,z+dz)
  }
}
box(furniture,'oak',4.85,.54,2.65,2.9,1.08,.92)
box(furniture,'paper',4.85,1.09,2.65,2.97,.07,1.06)
box(furniture,'screen',5.09,1.28,2.68,.42,.29,.047)
box(furniture,'rug',-5.0,.018,3.5,4.6,.032,3.42)
box(furniture,'textile',-4.8,.24,2.8,2.8,.43,1.12)
box(furniture,'textile',-4.8,.56,2.38,2.8,.55,.26)
for (const x of [-5.72,-4.8,-3.89]) box(furniture,'textile',x,.5,2.88,.86,.15,.65)
for (const x of [-6.10,-3.50]) box(furniture,'textile',x,.55,2.83,.22,.45,1.02)
table(-4.65,4.37,1.16,.62)
table(3.95,4.45,1.25,.63)
for (const z of [-4.4,-1.25]) {
  table(-5.75,z,2.74,.92)
  for (const x of [-6.46,-5.14]) {
    box(furniture,'screen',x,1.05,z-.08,.47,.31,.055)
    box(furniture,'dark',x,.84,z-.09,.22,.04,.23)
    seat(x,z+.68)
  }
}
box(furniture,'rug',5.95,.017,-2.7,3.35,.028,2.8)
table(5.95,-2.7,2.04,1.1)
for (const x of [5.42,6.45]) {
  seat(x,-3.52,'leather')
  seat(x,-1.85,'leather')
}
box(wallAccents,'screen',5.88,1.78,-5.86,2.09,1.16,.068)
box(wallAccents,'paper',-5.7,1.8,-5.86,1.42,1.00,.055)
box(wallAccents,'art',-5.7,1.8,-5.81,1.2,.72,.055)
plant(7.15,-5.3)
plant(-7.2,5.1)
plant(7.2,5.1)
batch(structure)
batch(furniture)
batch(wallAccents)
await exportScene('concept-office',interior)
