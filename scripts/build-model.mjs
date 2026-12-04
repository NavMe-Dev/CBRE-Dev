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
  stone: ['#b4aca0', .83, 0], stoneLight: ['#c7c0b2', .85, 0],
  roof: ['#706d64', .85, 0], metal: ['#afb7b4', .32, .5],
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
for (let x = -36; x < 37; x += 2.6) {
  for (const z of [20.2,30.35]) box(parking, 'stripes', x, -.021, z, .075, .024, 4.05)
}
batch(parking)

mkdirSync('public/models', {recursive:true})
const glb = await new GLTFExporter().parseAsync(scene, {binary:true})
writeFileSync('public/models/three-resource-square.glb', Buffer.from(glb))
