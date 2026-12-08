import { writeFileSync, mkdirSync } from 'node:fs'
import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, PlaneGeometry, Shape, ShapeGeometry, Quaternion, Vector3, IcosahedronGeometry, CylinderGeometry, DoubleSide, TorusGeometry, Group, Mesh, MeshStandardMaterial, Scene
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
  const geometry = new BoxGeometry(width, height, depth)
  if (materials[material].vertexColors) {
    const position = geometry.getAttribute('position')
    const colors = []
    for (let vertex = 0; vertex < position.count; vertex++) {
      const top = position.getY(vertex) > 0
      const tint = new Color(top ? '#e9f4ff' : '#8a9c91')
      colors.push(tint.r, tint.g, tint.b)
    }
    geometry.setAttribute('color', new BufferAttribute(Uint8Array.from(colors), 3, true))
  }
  mesh(parent, material, geometry, x, y, z)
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

Object.assign(materials, Object.fromEntries(Object.entries({
  limestone: ['#c9bbab', .83, 0], limestoneJoint: ['#aa988a', .86, 0],
  rearStone: ['#a18c80', .82, 0], entryStone: ['#a9826e', .8, 0],
  aluminum: ['#dadfdd', .32, .1], membrane: ['#a9a69d', .92, 0],
  glassSky: ['#81a5bb', .23, .16], glassBlue: ['#54839e', .25, .18],
  glassGarden: ['#47686a', .27, .14], mulch: ['#896444', .98, 0],
  foliage: ['#ffffff', .88, 0], turf: ['#748c4d', .98, 0], oakGreen: ['#476333', .98, 0], oliveGreen: ['#658340', .98, 0],
  sunGreen: ['#82984c', .96, 0], pond: ['#294b43', .21, .26],
  ripple: ['#638e87', .4, .1], spray: ['#bedbd9', .36, 0]
}).map(([name, [color, roughness, metalness]]) => [name, new MeshStandardMaterial({name, color, roughness, metalness})])))

for (const name of ['glassSky', 'glassBlue', 'glassGarden']) materials[name].vertexColors = true

materials.turf.vertexColors = true
materials.foliage.vertexColors = true
materials.foliage.side = DoubleSide
materials.oliveGreen.side = DoubleSide

const building = makeGroup('Building')
// Esri imagery gives a roof footprint of roughly 82 × 36 m.
// The 11-foot unfinished ceilings allow for a floor-to-floor estimate of 4.56 m.
building.scale.set(1.42, 1.25, 1.34)
const rise = 3.65
const glazing = ['glassBlue', 'glassSky', 'glassBlue', 'glassGarden', 'glassBlue']

// Positive Z faces the parking entrance. The garden elevation gets its own bay pattern.
function windowBay(parent, x, z, side, finish, width, height, y, normalAxis = 'z') {
  const pane = (material, offset, w, h, centerY, depth) => {
    if (normalAxis === 'z') box(parent, material, x, centerY, z + side * offset, w, h, depth)
    else box(parent, material, x + side * offset, centerY, z, depth, h, w)
  }
  pane('aluminum', .035, width, height, y, .1)
  pane(finish, .096, width - .12, height - .12, y, .035)
  pane('aluminum', .124, .046, height, y, .032)
  pane('aluminum', .124, width, .046, y - height * .28, .032)
}

function curtainWall(parent, start, end, z, side, floor) {
  const count = Math.round((end - start) / 1.35)
  const bay = (end - start) / count
  const y = rise / 2
  for (let index = 0; index < count; index++) {
    const x = start + (index + .5) * bay
    box(parent, glazing[(index + floor) % glazing.length], x, y, z, bay, rise, .12)
    box(parent, 'aluminum', x - bay / 2, y, z + side * .08, .055, rise, .06)
  }
  box(parent, 'aluminum', end, y, z + side * .08, .055, rise, .06)
  for (const rail of [.06, .76, 2.95]) {
    box(parent, 'aluminum', (start + end) / 2, rail, z + side * .08, end - start, .067, .06)
  }
}

for (let index = 0; index < 4; index++) {
  const floor = makeGroup(`Floor_${index + 1}`, building)
  floor.position.y = index * rise
  const y = rise / 2
  box(floor, 'limestone', 0, y, 0, 57.4, rise, 26.8)

  // Five paired windows on the left and six on the right frame the wide entrance glazing.
  for (const [start, end, count, front] of [[-28.7,-15,5,13.6],[13.9,21.4,3,13.65],[21.4,28.7,3,14.05]]) {
    box(floor, 'limestone', (start + end) / 2, y, 13.1, end - start, rise, (front - 13.1) * 2)
    const bay = (end - start) / count
    for (let column = 0; column < count; column++) {
      const x = start + (column + .5) * bay
      windowBay(floor, x, front, 1, glazing[(column + index) % glazing.length], bay * .67, 2.55, y)
      box(floor, 'limestoneJoint', start + column * bay, y, front + .008, .018, rise, .025)
    }
    for (const rail of [.2, 3.33]) {
      box(floor, 'limestoneJoint', (start + end) / 2, rail, front + .015, end - start, .028, .027)
    }
  }

  if (index >= 2) curtainWall(floor, -15, 13.9, 13.86, 1, index)
  else {
    for (let column = 0; column < 10; column++) {
      const x = -13.55 + column * 2.88
      windowBay(floor, x, 13.4, 1, glazing[(column + index + 2) % glazing.length], 1.89, 3.1, y)
    }
  }
  if (index < 3) {
    for (const x of [1.95, 6.35]) box(floor, 'entryStone', x, y, 14.1, .85, rise, 1.15)
    curtainWall(floor, 2.38, 5.92, 14.16, 1, index)
    if (index === 0) {
      box(floor, 'glassGarden', 4.15, 1.15, 14.28, 2.5, 2.3, .1)
      for (const x of [2.9, 4.15, 5.4]) box(floor, 'aluminum', x, 1.15, 14.36, .055, 2.3, .07)
      box(floor, 'aluminum', 4.15, 2.86, 15.35, 4.85, .29, 2.95)
    }
    if (index === 2) box(floor, 'aluminum', 4.15, 2.62, 14.65, 5.25, 1.06, 1.05)
  }

  for (const side of [-1, 1]) {
    for (let column = 0; column < 10; column++) {
      const z = -11.9 + column * 2.64
      if (column === 4) {
        box(floor, 'glassSky', side * 28.77, y, z, .14, rise, 1.23)
        for (const offset of [-.61, 0, .61]) box(floor, 'aluminum', side * 28.86, y, z + offset, .05, rise, .047)
        box(floor, 'aluminum', side * 28.86, .12, z, .05, .08, 1.24)
      } else {
        windowBay(floor, side * 28.7, z, side, glazing[(column + index) % glazing.length], 1.65, 2.55, y, 'x')
        box(floor, 'limestoneJoint', side * 28.71, y, z - 1.27, .025, rise, .023)
      }
    }
  }

  for (const [start, end, count] of [[-26,-12,6],[9,23.5,6]]) {
    box(floor, 'rearStone', (start + end) / 2, y, -13.4, end - start, rise, .78)
    const bay = (end - start) / count
    for (let column = 0; column < count; column++) {
      const x = start + (column + .5) * bay
      const middle = index === 1 || index === 2
      windowBay(floor, x, -13.79, -1, glazing[(column + index) % glazing.length],
        bay * .69, middle ? rise - (index === 1 ? .36 : .47) : 2.62,
        middle ? y + (index === 1 ? .18 : -.235) : y)
      box(floor, 'limestoneJoint', start + column * bay, y, -13.803, .023, rise, .024)
    }
  }
  for (const [start, end] of [[-28.7,-26],[-12,9],[23.5,28.7]]) {
    curtainWall(floor, start, end, -13.53, -1, index)
  }
  if (index !== 2) box(floor, 'rearStone', 0, .19, -13.64, 57.4, .38, .24)
  batch(floor)
}

const roof = makeGroup('Roof', building)
box(roof, 'membrane', 0, 14.68, 0, 57.45, .19, 27.7)
for (const x of [-28.65, 28.65]) box(roof, 'limestone', x, 14.89, 0, .26, .56, 27.7)
for (const [start, end, z, height, finish] of [
  [-28.7,-15,13.59,.56,'limestone'], [-15,13.9,13.86,.77,'aluminum'],
  [13.9,21.4,13.64,.56,'limestone'], [21.4,28.7,14.04,.6,'limestone'],
  [-28.7,28.7,-13.74,.52,'rearStone']
]) {
  box(roof, finish, (start + end) / 2, 14.6 + height / 2, z, end - start, height, .26)
}
// The taller central roof enclosure sits behind the fourth-floor curtain wall.
const raisedRoof = makeGroup('Raised_Central_Roof', roof)
const enclosure = {x:-1.1, z:-.65, width:31.6, depth:8.4, base:14.7, height:1.62}
const top = enclosure.base + enclosure.height
box(raisedRoof, 'limestone', enclosure.x, enclosure.base + enclosure.height / 2, enclosure.z,
  enclosure.width, enclosure.height, enclosure.depth)
box(raisedRoof, 'membrane', enclosure.x, top + .04, enclosure.z,
  enclosure.width - .14, .10, enclosure.depth - .14)
for (const sign of [-1, 1]) {
  const edge = enclosure.z + sign * enclosure.depth / 2
  box(raisedRoof, 'aluminum', enclosure.x, top + .11, edge, enclosure.width + .12, .17, .14)
  box(raisedRoof, 'aluminum', enclosure.x + sign * enclosure.width / 2, top + .11, enclosure.z,
    .14, .17, enclosure.depth + .12)
  for (let panel = 1; panel < 13; panel++) {
    const x = enclosure.x + enclosure.width * (panel / 13 - .5)
    box(raisedRoof, 'limestoneJoint', x, enclosure.base + enclosure.height / 2, edge + sign * .011,
      .026, enclosure.height, .028)
  }
}
batch(raisedRoof)
for (const [x,z] of [[-20,5],[-8,6],[8,6],[17,-6],[23,4]]) {
  box(roof, 'membrane', x, 15.04, z, 2.75, .55, 1.72)
  box(roof, 'aluminum', x, 15.34, z, 2.82, .09, 1.79)
}
batch(roof)

function oval(group, finish, x, y, z, width, depth, thickness, segments = 24) {
  const shape = new CylinderGeometry(1, 1, thickness, segments).scale(width / 2, 1, depth / 2)
  mesh(group, finish, shape, x, y, z)
}

function seededRandom(seed) {
  let value = seed >>> 0
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0
    return value / 4294967296
  }
}

function branch(group, start, end, width, tipWidth) {
  const direction = new Vector3().subVectors(end, start)
  const geometry = new CylinderGeometry(tipWidth, width, direction.length(), 6)
  geometry.applyQuaternion(new Quaternion()
    .setFromUnitVectors(new Vector3(0, 1, 0), direction.normalize()))
  const center = new Vector3().addVectors(start, end).multiplyScalar(.5)
  mesh(group, 'wood', geometry, center.x, center.y, center.z)
}

const leafColors = ['#354c25', '#4e652c', '#586e32', '#687d3d', '#748748', '#8c9855']
  .map(tone => new Color(tone))

function tree(group, x, z, height, seed) {
  const random = seededRandom(7919 + seed * 913 + Math.round(x * x + z * z))
  const positions = []
  const colors = []
  const indices = []
  const origin = new Vector3(x, 0, z)
  const top = new Vector3(x + .24 - random() * .48, height * .88, z + .26 - random() * .52)
  const fork = origin.clone().lerp(top, .56)
  branch(group, origin, fork, height * .027, height * .017)
  branch(group, fork, top, height * .017, height * .004)
  for (let limb = 0; limb < 11; limb++) {
    const angle = limb * 2.4 + random() * .4
    const spread = height * (.16 + random() * .17)
    const start = origin.clone().lerp(top, .42 + random() * .34)
    const end = new Vector3(x + Math.cos(angle) * spread, height * (.61 + random() * .34), z + Math.sin(angle) * spread)
    branch(group, start, end, height * .009, height * .0016)
    for (let twig = 0; twig < 7; twig++) {
      const direction = random() * Math.PI * 2
      const base = start.clone().lerp(end, .52 + random() * .45)
      const tip = base.clone().add(new Vector3(
        Math.cos(direction) * height * .095, height * (.04 + random() * .075), Math.sin(direction) * height * .095
      ))
      branch(group, base, tip, height * .0024, height * .0008)
      for (let index = 0; index < 23; index++) {
        const yaw = random() * Math.PI * 2
        const radius = Math.sqrt(random()) * height * .104
        const cy = tip.y + (random() - .5) * height * .14
        const cx = tip.x + Math.cos(yaw) * radius
        const cz = tip.z + Math.sin(yaw) * radius
        const length = .12 + random() * .16
        const width = length * (.35 + random() * .4)
        const dx = Math.cos(yaw) * length
        const dz = Math.sin(yaw) * length
        const wx = -Math.sin(yaw) * width
        const wz = Math.cos(yaw) * width
        const rise = length * (random() - .46)
        const offset = positions.length / 3
        positions.push(cx-dx, cy-rise, cz-dz, cx+wx, cy+.025, cz+wz,
          cx+dx, cy+rise, cz+dz, cx-wx, cy, cz-wz)
        const color = leafColors[Math.floor(random() * leafColors.length)]
        for (let corner = 0; corner < 4; corner++) colors.push(Math.round(color.r * 255), Math.round(color.g * 255), Math.round(color.b * 255))
        indices.push(offset, offset+1, offset+2, offset, offset+2, offset+3)
      }
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(Float32Array.from(positions), 3))
  geometry.setAttribute('color', new BufferAttribute(Uint8Array.from(colors), 3, true))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  mesh(group, 'foliage', geometry, 0, 0, 0)
}

const planting = makeGroup('Foundation_Planting')
planting.scale.set(1.42, 1, 1.34)
const streetTrees = [[-26,16.7,4.4],[-18,16.6,4.8],[-10,16.6,4.3],[-3,16.6,4.4],[11.5,16.9,4.9],[19,16.8,4.4],[26.5,16.8,4.7]]
streetTrees.forEach(([x,z,height], index) => {
  oval(planting, 'mulch', x, .052, z, 3.8, 2.45, .07)
  tree(planting, x, z, height, index)
})
for (const side of [-1, 1]) {
  for (let index = 0; index < 5; index++) tree(planting, side * 31, -10 + index * 5.6, 4.4 + index % 3, index)
}
for (let x = -27; x <= 27; x += 1.65) {
  const shape = new IcosahedronGeometry(.94, 1).scale(1.06, .61, .62)
  mesh(planting, 'oakGreen', shape.clone(), x, .34, -14.6)
  if (x < 1 || x > 7.3) mesh(planting, 'oliveGreen', shape, x, .34, 14.86)
}
batch(planting)

const landscape = makeGroup('Garden_and_Pond')
landscape.scale.set(1.42, 1, 1.34)
const turf = new PlaneGeometry(205, 178, 82, 72).rotateX(-Math.PI / 2)
const terrain = turf.attributes.position
const grassColors = []
for (let vertex = 0; vertex < terrain.count; vertex++) {
  const x = terrain.getX(vertex)
  const z = terrain.getZ(vertex) - 8
  const gardenEdge = Math.max(0, Math.min(1, (Math.abs(x) - 29) / 22)) *
    Math.max(0, Math.min(1, (Math.abs(z) - 18) / 13))
  const variation = Math.sin(x * .29 + z * .16) * Math.sin(z * .34) + .32 * Math.cos(x * 1.8 - z * 2.1)
  terrain.setY(vertex, -.034 + .18 * gardenEdge * variation)
  const tone = .87 + .095 * variation
  grassColors.push(tone, tone + .04, tone - .09)
}
turf.setAttribute('color', new BufferAttribute(Float32Array.from(grassColors), 3))
turf.computeVertexNormals()
mesh(landscape, 'turf', turf, 0, 0, -8)
const pondCenter = [1.8, -33]
function shoreline(material, y, width, depth) {
  const outline = new Shape()
  for (let index = 0; index < 80; index++) {
    const angle = index / 80 * Math.PI * 2
    const contour = 1 + .06 * Math.sin(angle * 3 + .5) + .04 * Math.cos(angle * 5)
    const x = Math.cos(angle) * width * contour / 2
    const z = Math.sin(angle) * depth * contour / 2
    if (index === 0) outline.moveTo(x, z)
    else outline.lineTo(x, z)
  }
  outline.closePath()
  mesh(landscape, material, new ShapeGeometry(outline).rotateX(-Math.PI / 2), pondCenter[0], y, pondCenter[1])
}
shoreline('lawn', .004, 45.5, 19.4)
shoreline('pond', .014, 44, 18)
oval(landscape, 'ripple', pondCenter[0], .043, pondCenter[1], .66, .66, .04)
for (const radius of [.7, 1.12, 1.7, 2.35]) {
  mesh(landscape, 'ripple', new TorusGeometry(radius, .018, 5, 44).rotateX(-Math.PI / 2), pondCenter[0], .038, pondCenter[1])
}
const fountain = makeGroup('Fountain_Spray', landscape)
fountain.position.set(pondCenter[0], .057, pondCenter[1])
for (let jet = 0; jet < 18; jet++) {
  const angle = jet * 2.4
  const height = 1.4 + (jet % 6) * .41
  const reach = .35 + (jet % 4) * .23
  for (let drop = 1; drop <= 16; drop++) {
    const t = drop / 16
    const distance = reach * t
    const y = height * Math.sin(t * Math.PI)
    const geometry = new IcosahedronGeometry(.023 + (drop % 4) * .007, 0).scale(1, 1.8, 1)
    mesh(fountain, 'spray', geometry, Math.cos(angle) * distance, y, Math.sin(angle) * distance)
  }
}
batch(fountain)
for (let index = 0; index < 105; index++) {
  const angle = index * 2.4
  const distance = .78 + (index % 7) * .024
  const x = pondCenter[0] + Math.cos(angle) * 19.1 * distance
  const z = pondCenter[1] + Math.sin(angle) * 7.7 * distance
  oval(landscape, index % 3 ? 'oliveGreen' : 'oakGreen', x, .032, z, .24 + index % 5 * .052, .24, .008, 7)
}
for (const [x,z,height] of [[-14,-18,6.3],[-2,-19,7.4],[1,-18,7],[3.7,-19,6.4],[23,-17,7.5]]) {
  mesh(landscape, 'wood', new CylinderGeometry(.085,.15,height,8), x,height/2,z)
  const palm = makeGroup('Palm', landscape)
  const positions = []
  for (let index = 0; index < 13; index++) {
    const angle = index * 2.4 + x
    const forward = new Vector3(Math.cos(angle), 0, Math.sin(angle))
    const side = new Vector3(-forward.z, 0, forward.x)
    const reach = 1.25 + (index % 4) * .28
    const point = t => new Vector3(x, height + t * (.75 - t * 1.22), z).addScaledVector(forward, t * reach)
    for (let leaf = 0; leaf < 15; leaf++) {
      const t = .14 + .85 * leaf / 15
      const base = point(t)
      const next = point(t + .04)
      for (const sign of [-1, 1]) {
        const width = Math.sin(t * Math.PI) * .38
        const end = base.clone().addScaledVector(side, width * sign).addScaledVector(forward, .23)
        end.y -= width * .5
        positions.push(...base, ...next, ...end)
      }
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(Float32Array.from(positions), 3))
  geometry.computeVertexNormals()
  mesh(palm, 'oliveGreen', geometry, 0, 0, 0)
}
const gardenTrees = [[-30,-38,8.5],[28,-40,9.2],[-43,-33,7.6],[-36,-36,7.1],[-26,-36,6],[-22,-23,4.8],[-11,-22,5.1],[6,-21,4.3],[17,-23,5.2],[24,-30,6.4],[33,-38,7],[41,-29,8],[39,12,6],[-43,8,7],[-44,26,7],[44,27,6]]
gardenTrees.forEach(([x,z,height], index) => tree(landscape, x, z, height, index + 10))
batch(landscape)

const parking = makeGroup('Parking')
parking.scale.set(1.42, 1, 1.34)
box(parking, 'road', 0, -.011, 27, 84, .04, 14)
box(parking, 'road', -39, -.011, 7, 7.2, .04, 29)
box(parking, 'walks', 0, .055, 19.4, 72, .11, 1.35)
box(parking, 'walks', 4.15, .056, 17.75, 4.25, .11, 3.1)
for (const x of [-24,-10,15,27]) oval(parking, 'lawnLight', x, .042, 26.8, 6.1, 2.3, .08)
for (let x = -36; x < 38; x += 2.65) {
  for (const z of [22.45,31.55]) box(parking, 'stripes', x, .016, z, .075, .014, 4.2)
}
batch(parking)

mkdirSync('public/models', {recursive:true})
async function exportScene(name, content) {
  const buffer = await new GLTFExporter().parseAsync(content, {binary:true})
  writeFileSync(`public/models/${name}.glb`,Buffer.from(buffer))
}
await exportScene('three-resource-square', scene)

// Local planting adds depth to the mapped view without covering aerial roads or terrain.
const overlay = new Scene()
overlay.add(building.clone(true), planting.clone(true))
await exportScene('three-resource-square-building', overlay)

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

const {campGround,campMezzanine}=await import('../src/three/campNorthEnd.js')
Object.assign(materials,Object.fromEntries(Object.entries({
  campSteel:['#45494a',.78,.15], campRib:['#656661',.83,.1], campRoof:['#d8d5c7',.92,0],
  campBrick:['#916b54',.94,0], campTimber:['#947d60',.87,0], campOak:['#be9060',.66,0],
  campPaving:['#aca89b',.97,0], campGlass:['#57869e',.26,.21], campNavy:['#233d52',.81,0],
  campBlue:['#2d5c80',.9,0], campSeat:['#a79b6d',.88,0], campRug:['#686a65',.97,0],
  campWhite:['#e6ded0',.91,0], campGrass:['#908355',.97,0], campRust:['#a35d37',.89,0],
  campLight:['#ffdda3',.66,0], campStageScreen:['#283b57',.41,.05]
}).map(([name,[color,roughness,metalness]])=>[name,new MeshStandardMaterial({name,color,roughness,metalness})])))
materials.campLight.emissive.set('#ffc882')
materials.campLight.emissiveIntensity=.2

function campBeam(group,finish,a,b,thickness,depth=thickness) {
  const start=new Vector3(...a),end=new Vector3(...b)
  const direction=end.clone().sub(start)
  const center=start.addScaledVector(direction,.5)
  const geometry=new BoxGeometry(thickness,direction.length(),depth)
  geometry.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0,1,0),direction.normalize()))
  mesh(group,finish,geometry,center.x,center.y,center.z)
}

function campSlab(group,finish,outline,y) {
  const shape=new Shape(outline.map(([x,z])=>({x,y:-z})))
  shape.closePath()
  mesh(group,finish,new ShapeGeometry(shape).rotateX(-Math.PI/2),0,y,0)
}

function truss(group,x,z,span,bottom,peak) {
  const left=z-span/2,right=z+span/2
  campBeam(group,'campTimber',[x,bottom,left],[x,bottom,right],.22)
  for(const edge of [left,right]) {
    campBeam(group,'campTimber',[x,bottom,edge],[x,peak,z],.25)
    for(const fraction of [.25,.5,.75]) {
      const tip=edge+(z-edge)*fraction
      campBeam(group,'campTimber',[x,bottom,tip],[x,bottom+(peak-bottom)*fraction,tip],.13)
      campBeam(group,'campTimber',[x,bottom,tip],[x,bottom+(peak-bottom)*(fraction+.25),tip+(z-edge)*.25],.13)
    }
  }
}

const campExterior=new Scene()
const gamaGoat=makeGroup('Building',campExterior)
const shell=makeGroup('Floor_1',gamaGoat)
const exteriorLength=190, exteriorDepth=42
box(shell,'campSteel',0,4.05,0,exteriorLength,8.1,exteriorDepth)
for(const side of [-1,1]) {
  const z=side*21
  box(shell,'campBrick',0,.85,z+side*.11,190,1.7,.3)
  box(shell,'campSteel',0,7.4,z+side*.09,190,1.32,.3)
  for(let bay=0;bay<35;bay++) {
    const x=-92+bay*5.38
    box(shell,'campRib',x-2.43,4.35,z+side*.21,.29,6.87,.25)
    const big=side===1 || bay%4!==2
    const height=big ? 4.55 : 2.54
    if(big || bay%2===0) {
      box(shell,'campRib',x,4,z+side*.14,4.07,height+.14,.22)
      box(shell, bay%5===1 ? 'glassShade' : 'campGlass',x,4,z+side*.29,3.93,height,.09)
      for(const offset of [-1.3,0,1.3]) box(shell,'campSteel',x+offset,4,z+side*.35,.068,height,.085)
      box(shell,'campSteel',x,4+.25*height,z+side*.35,3.95,.075,.07)
    }
    for(let rib=0;rib<8;rib++) {
      const ribX=x-2.5+rib*.63
      box(shell,'campRib',ribX,7.45,z+side*.25,.035,.95,.055)
      box(shell,'campRib',ribX,1.41,z+side*.25,.035,.83,.055)
    }
  }
  for(const x of [-95,95]) for(let bay=0;bay<7;bay++) {
    const bayZ=-17.6+bay*5.8
    if(x>0 && side===-1) continue
    if(x<0 && side===1) continue
    box(shell,'campRib',x+Math.sign(x)*.11,4.3,bayZ,.19,7,.25)
    box(shell,'campGlass',x+Math.sign(x)*.14,3.96,bayZ+.68,.09,4,3.2)
    for(const offset of [-.4,.67,1.72]) box(shell,'campSteel',x+Math.sign(x)*.2,3.96,bayZ+offset,.065,4,.056)
  }
}
const upper=makeGroup('Floor_2',gamaGoat)
box(upper,'campSteel',54,6.25,19.96,42,1.88,2)
for(let index=0;index<9;index++) box(upper,'campGlass',35.6+index*4.6,6.23,21.04,3.68,1.47,.08)
batch(shell)
batch(upper)
const gamaRoof=makeGroup('Roof',gamaGoat)
for(const side of [-1,1]) {
  // Keep the roof skin continuous along the length with a shallow pitch.
  const panel=new BoxGeometry(190,.15,21.07).rotateX(side*Math.atan2(1.63,21))
  mesh(gamaRoof,'campRoof',panel,0,8.94,side*10.5)
  for(let index=0;index<28;index++) {
    const x=-92+index*6.8
    campBeam(gamaRoof,'campPaving',[x,8.22,side*21],[x,9.84,0],.032,.065)
  }
  for(const x of [-63,-18,33,70]) box(gamaRoof,'campRib',x,8.9,side*15,3.5,.65,2.15)
}
box(gamaRoof,'campRoof',0,10.1,0,158,.72,5.8)
for(const side of [-1,1]) {
  box(gamaRoof,'campGlass',0,9.75,side*2.91,157,.63,.08)
  for(let index=0;index<27;index++) box(gamaRoof,'campSteel',-77+index*5.85,9.78,side*2.96,.11,.84,.12)
}
batch(gamaRoof)

const porch=makeGroup('Keswick_Canopy_and_Porch',campExterior)
for(const x of [-119,-114,-109,-104,-99]) {
  truss(porch,x,0,7.23,9.73)
}
for(const z of [-21,-14,-7,0,7,14,21]) {
  const y=9.73-Math.abs(z)*2.5/21
  campBeam(porch,'campTimber',[-121,y,z],[-95,y,z],.18)
}
for(const x of [-119,-104]) for(const z of [-20.5,20.5]) {
  box(porch,'campPaving',x,.36,z,.93,.72,.98)
  box(porch,'campSteel',x,3.87,z,.34,6.42,.34)
}
box(porch,'campPaving',-104,.16,20.4,19,.32,4.25)
for(let step=0;step<3;step++) box(porch,'campPaving',-103,.11+step*.074,22.9-step*.31,8,.16,.46)
for(const side of [-1,1]) {
  box(porch,'campPaving',-112,.36,side*25.8,17,.72,2.2)
  box(porch,'mulch',-112,.73,side*25.8,16.75,.1,1.95)
  for(let clump=0;clump<24;clump++) {
    const x=-120+clump*.68
    const spread=Math.sin(clump*2.4)*.63
    for(let blade=0;blade<4;blade++) {
      const lean=Math.sin(clump+blade*2.37)*.23
      campBeam(porch,'campGrass',[x,.76,side*25.8+spread],[x+lean,1.04+(blade%3)*.19,side*25.8+spread+lean],.022)
    }
  }
}
for(const [x,z,tilt] of [[-119,28,-.24],[-115.2,29,.47]]) {
  const sculpture=new CylinderGeometry(.88,1.03,3.8,24,1,true).rotateZ(tilt)
  materials.campRust.side=DoubleSide
  mesh(porch,'campRust',sculpture,x,1.9,z)
}
for(let index=0;index<7;index++) {
  const x=-117+index*3.4
  box(porch,'campSteel',x,6.3,16.3,.06,1.65,.06)
  mesh(porch,'campSteel',new CylinderGeometry(.08,.32,.23,12),x,5.37,16.3)
  mesh(porch,'campLight',new CylinderGeometry(.24,.25,.035,12),x,5.25,16.3)
}
batch(porch)
await exportScene('camp-north-end-overlay',campExterior)
const campGrounds=makeGroup('Grounds',campExterior)
box(campGrounds,'campPaving',-10,-.18,0,255,.35,97)
box(campGrounds,'road',-9,-.015,45,254,.06,11)
box(campGrounds,'campBrick',-120,-.035,11,7,.11,36)
for(const [index,[x,z,height]] of [[-108,32,5.5],[-72,-29,6.5],[-40,33,5.8],[8,34,6.4],[54,-28,7],[92,31,5.5]].entries()) tree(campGrounds,x,z,height,index)
batch(campGrounds)
await exportScene('camp-north-end',campExterior)

const campOffice=new Scene()
const officeShell=makeGroup('Interior_Shell',campOffice)
campSlab(officeShell,'concrete',campGround.perimeter,0)
for(const [x,z,w,d] of campGround.walls) {
  const finish=(x>0 && z<1) || z<-15 ? 'campNavy' : 'campWhite'
  box(officeShell,finish,x,1.57,z,w,3.14,d)
  box(officeShell,'campSteel',x,.055,z,w+.018,.11,d+.018)
}
const [left,back]=campGround.perimeter[0], [right,front]=campGround.perimeter[2]
for(const x of [left,right]) {
  box(officeShell,'campBrick',x,.6,0,.25,1.2,campGround.depth)
  box(officeShell,'campWhite',x,4.7,0,.24,1.3,campGround.depth)
  box(officeShell,'campBrick',x,7.02,0,.24,1.5,campGround.depth)
  for(let index=0;index<15;index++) {
    const z=back+1.44+index*2.65
    box(officeShell,'campGlass',x,2.79,z,.13,3.2,2.52)
    box(officeShell,'campGlass',x,5.92,z,.12,1.08,2.52)
    box(officeShell,'campSteel',x,3.95,z-1.31,.23,5.65,.15)
    box(officeShell,'campSteel',x,2.88,z,.2,.08,2.57)
  }
}
for(const z of [back,front]) {
  box(officeShell,'campWhite',0,4.68,z,campGround.width,1.1,.24)
  box(officeShell,'campBrick',0,7.1,z,campGround.width,1.48,.24)
  for(let index=0;index<12;index++) {
    const x=left+1.45+index*2.75
    box(officeShell,'campGlass',x,2.38,z,2.57,4.28,.12)
    box(officeShell,'campGlass',x,5.92,z,2.57,1.2,.1)
    box(officeShell,'campSteel',x-1.34,3.98,z,.16,5.64,.24)
  }
}
batch(officeShell)

const overhead=makeGroup('Roof_Structure',campOffice)
for(let index=0;index<8;index++) {
  const z=back+2.5+index*5.05
  const frame=makeGroup('Timber_Truss',overhead)
  truss(frame,0,0,campGround.width,6.4,8.6)
  batch(frame)
  frame.rotation.y=Math.PI/2
  frame.position.z=z
  for(const x of [-10.2,10.2]) {
    box(overhead,'campSteel',x,3.17,z,.3,6.36,.3)
  }
  for(const x of [-9,0,9]) {
    box(overhead,'campSteel',x,5.46,z,.04,1.58,.04)
    mesh(overhead,'campSteel',new CylinderGeometry(.15,.36,.23,16),x,4.65,z)
    mesh(overhead,'campLight',new CylinderGeometry(.28,.29,.033,16),x,4.53,z)
  }
}
const ceiling=makeGroup('Ceiling',campOffice)
box(ceiling,'ceiling',0,8.67,0,campGround.width,.18,campGround.depth)
for(const x of [-6,6]) mesh(overhead,'metal',new CylinderGeometry(.42,.42,39.4,14).rotateX(Math.PI/2),x,7.42,0)
batch(overhead)

function campFurniture(parent,plan) {
  const group=makeGroup('Furniture',parent)
  function chair(x,z,side,finish='campBlue') {
    box(group,finish,x,.46,z,.49,.12,.48)
    box(group,finish,x,.74,z+side*.19,.47,.47,.10)
    box(group,'campSteel',x,.24,z,.08,.44,.09)
    box(group,'campSteel',x,.07,z,.42,.075,.41)
  }
  for(const [kind,x,z,direction] of plan.furniture) {
    if(kind==='lounge') {
      chair(x-.55,z,direction,'campSeat')
      chair(x+.55,z,direction,'campSeat')
      box(group,'campOak',x,.33,z-.51*direction,.83,.075,.42)
    } else if(kind==='island') {
      box(group,'campNavy',x,.49,z,2.12,.98,.84)
      box(group,'campOak',x,1.02,z,2.3,.085,1.1)
    } else {
      const bench=kind==='bench'
      box(group,'campOak',x,.76,z,bench ? 2.68 : 1.16,.09,bench ? 1.24 : 2.25)
      box(group,'campSteel',x,.35,z,.12,.7,bench ? .9 : 1.75)
      for(const side of [-1,1]) for(const offset of [-.65,.65]) {
        if(bench) {
          chair(x+offset,z+side*.92,side)
          box(group,'screen',x+offset,.99,z+side*.18,.44,.27,.049)
          box(group,'campSteel',x+offset,.86,z+side*.18,.086,.15,.09)
        } else chair(x+side*.82,z+offset,1)
      }
    }
  }
  batch(group)
}

campFurniture(campOffice,campGround)
const mezzDeck=makeGroup('Mezzanine',campOffice)
mezzDeck.position.y=campMezzanine.elevation
campSlab(mezzDeck,'campRug',campMezzanine.perimeter,.014)
for(let index=0;index<campMezzanine.perimeter.length;index++) {
  const [ax,az]=campMezzanine.perimeter[index], [bx,bz]=campMezzanine.perimeter[(index+1)%campMezzanine.perimeter.length]
  campBeam(mezzDeck,'campSteel',[ax,-.15,az],[bx,-.15,bz],.28)
  campBeam(mezzDeck,'campWhite',[ax,1.07,az],[bx,1.07,bz],.056)
  campBeam(mezzDeck,'campWhite',[ax,.57,az],[bx,.57,bz],.041)
  const posts=Math.ceil(Math.hypot(bx-ax,bz-az)/1.04)
  for(let post=0;post<posts;post++) {
    const t=post/posts
    box(mezzDeck,'campWhite',ax+(bx-ax)*t,.53,az+(bz-az)*t,.045,1.075,.045)
  }
}
batch(mezzDeck)
campFurniture(mezzDeck,campMezzanine)

const amenities=makeGroup('Center_Stage_and_Pub',campOffice)
const stair=campGround.features.find(feature=>feature.kind==='stairs').bounds
for(let step=0;step<8;step++) {
  const [x,z,w,d]=stair
  const height=(8-step)*campMezzanine.elevation/8
  box(amenities,'campOak',x+(step-3.5)*w/8,height/2,z,w/8+.006,height,d)
  if(step%2===0) box(amenities,'campBlue',x+(step-3.5)*w/8,height+.07,z-.66,.27,.14,1.75)
}
const [stageX,stageZ,stageW,stageD]=campGround.features.find(feature=>feature.kind==='platform').bounds
box(amenities,'campOak',stageX,.15,stageZ,stageW,.3,stageD)
box(amenities,'campNavy',stageX,1.8,stageZ-stageD/2,stageW,3.6,.19)
box(amenities,'campStageScreen',stageX,2.03,stageZ-stageD/2+.13,3.62,1.89,.12)
const [barX,barZ,barW,barD]=campGround.features.find(feature=>feature.kind==='bar').bounds
box(amenities,'campNavy',barX,.52,barZ,barW,1.04,barD)
box(amenities,'campOak',barX,1.09,barZ,barW+.12,.095,barD+.18)
for(const dz of [-1.6,-.55,.55,1.6]) {
  mesh(amenities,'campSeat',new CylinderGeometry(.21,.23,.09,14),barX+.77,.73,barZ+dz)
  mesh(amenities,'campSteel',new CylinderGeometry(.045,.09,.67,10),barX+.77,.34,barZ+dz)
}
batch(amenities)
await exportScene('camp-north-end-suite-310',campOffice)

const {fortMillWidth,fortMillDepth,fortMillRise,fortMillLevels}=await import('../src/three/fortMill.js')
Object.assign(materials,Object.fromEntries(Object.entries({
  millBrick:['#985d47',.88,0], millBrickShade:['#835344',.9,0],
  millStone:['#c9bdab',.87,0], millTrim:['#d8d5c8',.76,0],
  millFrame:['#555855',.51,.19], millRoof:['#deded6',.9,0],
  millGlass:['#7099a5',.25,.16], millGlassShade:['#517c88',.25,.17],
  millWall:['#eee8de',.91,0], millBlue:['#356b7c',.85,0], millOak:['#bb976f',.71,0],
  millSeat:['#71939b',.83,0], millVinyl:['#b9b5a8',.88,0], millAccent:['#8ba694',.87,0],
  millDoor:['#809ba2',.58,0], millLight:['#fff0ce',.71,0]
}).map(([name,[color,roughness,metalness]])=>[name,new MeshStandardMaterial({name,color,roughness,metalness})])))
materials.millLight.emissive.set('#fff0d2')
materials.millLight.emissiveIntensity=.35

function millPane(group,x,y,z,w,h,axis,sign,index) {
  const piece=(mat,offset,span,height,depth,yMid=y,along=0)=>{
    if(axis==='front') box(group,mat,x+along,yMid,z+offset*sign,span,height,depth)
    else box(group,mat,x+offset*sign,yMid,z+along,depth,height,span)
  }
  piece('millTrim',.05,w+.15,h+.13,.13)
  piece(index%5===1 ? 'millGlassShade' : 'millGlass',.132,w,h,.055)
  for(const along of [-w/2,0,w/2]) piece('millFrame',.164,.047,h+.03,.054,y,along)
  piece('millFrame',.167,w,.048,.053,y-h*.26)
}

const millSite=new Scene()
const millBuilding=makeGroup('Building',millSite)
for(let index=0;index<3;index++) {
  const floor=makeGroup(`Floor_${index+1}`,millBuilding)
  floor.position.y=index*fortMillRise
  const ground=index===0
  const finish=ground ? 'millStone' : 'millBrick'
  const y=fortMillRise/2
  const halfW=fortMillWidth/2,halfD=fortMillDepth/2
  box(floor,finish,0,y,0,fortMillWidth,fortMillRise,fortMillDepth)
  box(floor,'millBrickShade',27.1,y,-2.6,2.9,fortMillRise,8.05)
  box(floor,'millBrick',24.8,y,18.55,4.2,fortMillRise,.31)
  for(const sign of [-1,1]) {
    for(let column=0;column<10;column++) {
      const x=-24.4+column*5.02
      if(sign===1 && column>7) continue
      millPane(floor,x,y+.31,sign*halfD,ground ? 4.18 : 3.37,ground ? 2.83 : 1.94,'front',sign,column+index)
    }
    for(let column=0;column<7;column++) {
      const z=-15.9+column*5.19
      if(sign===1 && column===2) continue
      millPane(floor,sign*halfW,y+.29,z,ground ? 3.25 : 2.66,ground ? 2.68 : 1.9,'side',sign,column+index)
    }
    for(const section of [.32,3.67]) {
      box(floor,'millTrim',0,section,sign*18.56,53.85,.075,.065)
      box(floor,'millTrim',sign*27.06,section,0,.065,.075,36.85)
    }
  }
  const portal=makeGroup('Entrance_Glazing',floor)
  box(portal,'millBrickShade',19.05,y,18.67,7,fortMillRise,.28)
  for(let column=0;column<4;column++) {
    const x=16.5+column*1.61
    millPane(portal,x,ground ? 1.58 : y+.18,18.84,1.5,ground ? 3.03 : 2.82,'front',1,column)
  }
  if(ground) {
    box(portal,'millTrim',19,3.34,21.1,12.3,.43,5.9)
    box(portal,'millFrame',19,3.09,21.4,12.16,.11,5.3)
    for(const x of [13.5,24.4]) box(portal,'millStone',x,1.58,23.61,.38,3.17,.4)
    for(const x of [15.1,18.7,22.6]) box(portal,'millLight',x,3.015,22.2,.69,.04,.22)
    box(portal,'millTrim',19,.075,23.25,13.9,.15,7.6)
  }
  batch(portal)
  batch(floor)
}
const millRoof=makeGroup('Roof',millBuilding)
const roofY=3*fortMillRise
box(millRoof,'millRoof',0,roofY+.08,0,53.85,.19,36.88)
for(const x of [-27,27]) box(millRoof,'millBrick',x,roofY+.44,0,.27,.73,37.12)
for(const z of [-18.53,18.53]) box(millRoof,'millBrick',0,roofY+.44,z,54.25,.73,.27)
box(millRoof,'millBrickShade',1,roofY+.74,-1.8,28.8,1.4,21)
box(millRoof,'millRoof',1,roofY+1.46,-1.8,29,.14,21.1)
for(const [x,z] of [[-8,1],[-2,1],[4,1],[10,-5],[-10,-6]]) {
  box(millRoof,'millFrame',x,roofY+1.68,z,3.1,.84,1.9)
  box(millRoof,'millTrim',x,roofY+2.12,z,3.2,.09,1.98)
}
batch(millRoof)

const connector=makeGroup('Hospital_Connector',millSite)
box(connector,'millStone',-18.6,.48,-23.15,5.9,.95,10)
box(connector,'millRoof',-18.6,4.1,-23.15,6.05,.32,10)
for(const side of [-1,1]) {
  box(connector,'millGlass',-18.6+side*2.87,2.57,-23.15,.16,2.74,9.9)
  for(let index=0;index<7;index++) box(connector,'millFrame',-18.6+side*2.97,2.57,-27.8+index*1.52,.082,2.9,.087)
}
batch(connector)
await exportScene('fort-mill-on-campus-overlay',millSite)
const millLandscape=makeGroup('Arrival_and_Parking',millSite)
box(millLandscape,'lawn',0,-.19,12.5,110,.34,112)
box(millLandscape,'road',0,-.014,38,88,.08,25)
box(millLandscape,'campPaving',0,.08,26.1,64,.16,2.7)
for(let index=0;index<22;index++) {
  const x=-38+index*3.48
  for(const z of [30.5,45.4]) box(millLandscape,'stripes',x,.032,z,.075,.018,4.89)
}
for(const [index,[x,z,height]] of [[-28,22,4.5],[-18,23.9,3.65],[32,22,4.25],[-39,-14,5.2],[35,-14,4.9]].entries()) tree(millLandscape,x,z,height,index)
batch(millLandscape)
await exportScene('fort-mill-on-campus',millSite)

function millChair(group,x,z,finish='millSeat') {
  box(group,finish,x,.47,z,.52,.13,.51)
  box(group,finish,x,.72,z-.22,.49,.43,.09)
  for(const dx of [-.18,.18]) for(const dz of [-.17,.17]) box(group,'millFrame',x+dx,.22,z+dz,.045,.41,.047)
}

for(const [number,plan] of Object.entries(fortMillLevels)) {
  const interior=new Scene()
  const shell=makeGroup('Interior_Shell',interior)
  campSlab(shell,'millVinyl',plan.perimeter,0)
  for(const [x,z,w,d] of plan.walls) {
    box(shell,'millWall',x,1.49,z,w,2.98,d)
    box(shell,'millAccent',x,.055,z,w+.016,.11,d+.016)
  }
  for(let index=0;index<plan.perimeter.length;index++) {
    const [ax,az]=plan.perimeter[index], [bx,bz]=plan.perimeter[(index+1)%plan.perimeter.length]
    const width=Math.hypot(bx-ax,bz-az)
    const angle=-Math.atan2(bz-az,bx-ax)
    const panel=new BoxGeometry(width,.74,.27).rotateY(angle)
    mesh(shell,'millStone',panel,(ax+bx)/2,.37,(az+bz)/2)
    const glass=new BoxGeometry(width,2.22,.14).rotateY(angle)
    mesh(shell,'millGlass',glass,(ax+bx)/2,1.85,(az+bz)/2)
    const count=Math.ceil(width/2.6)
    for(let bar=0;bar<=count;bar++) {
      const t=bar/count
      box(shell,'millFrame',ax+(bx-ax)*t,1.87,az+(bz-az)*t,.071,2.24,.071)
    }
  }
  batch(shell)
  const floortop=makeGroup('Ceiling',interior)
  box(floortop,'ceiling',0,3.04,0,54,.14,37)
  for(let column=-3;column<=3;column++) for(let row=-3;row<=3;row++) {
    box(floortop,'lamp',column*7.2,2.955,row*4.7,1.34,.035,.31)
  }
  batch(floortop)
  const fitout=makeGroup('Furniture',interior)
  for(const [kind,x,z] of plan.furniture) {
    if(kind==='lounge') {
      millChair(fitout,x-.52,z)
      millChair(fitout,x+.52,z)
    } else {
      const island=kind==='island'
      box(fitout,'millTrim',x,.48,z,island ? 2.13 : 2.5,.92,.9)
      box(fitout,'millOak',x,.97,z,island ? 2.3 : 2.66,.09,1.17)
      if(island) {
        box(fitout,'millDoor',x+.73,1.018,z,.36,.03,.34)
        box(fitout,'millFrame',x+.73,1.14,z-.15,.051,.23,.057)
      } else {
        for(const side of [-1,1]) {
          millChair(fitout,x+side*.65,z+.96)
          box(fitout,'screen',x+side*.65,1.18,z-.24,.43,.27,.05)
        }
      }
    }
  }
  for(const {kind,bounds:[x,z,w,d]} of plan.features) {
    if(kind==='exam') {
      box(fitout,'millFrame',x,.26,z,.43,.52,d*.68)
      box(fitout,'millBlue',x,.55,z,w,.18,d)
      box(fitout,'millWall',x,.657,z+d*.24,w*.93,.065,d*.47)
    } else if(kind==='lift') {
      for(const offset of [-.83,.83]) {
        box(fitout,'millTrim',x+offset,1.11,z,1.52,2.22,.35)
        box(fitout,'millDoor',x+offset,1.09,z-.2,1.32,2.1,.08)
        box(fitout,'millFrame',x+offset,1.09,z-.25,.024,2.05,.021)
      }
    } else if(kind==='stairs') {
      for(let step=0;step<10;step++) {
        const height=(step+1)*.168
        box(fitout,'millStone',x,height/2,z-d/2+(step+.5)*d/10,w,height,d/10+.012)
      }
    }
  }
  if(number==='1') {
    box(fitout,'millBlue',24.8,.49,9.45,2.35,.98,.57)
    box(fitout,'millOak',24.8,1.02,9.45,2.55,.08,.68)
  }
  batch(fitout)
  await exportScene(`fort-mill-floor-${number}`,interior)
}
