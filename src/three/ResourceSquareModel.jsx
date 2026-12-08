import {useLayoutEffect,useMemo,useRef} from 'react'
import {Matrix4,Quaternion,Vector3} from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {furniture,liftCenters,perimeter,stairCenters,wallHeight,walls} from './resourceSquare'
import {applyOfficeFinish,officeFinish} from './officeFinishes'

const materials = {
  plaster:['#edece8',.81], ceiling:['#efefed',.92,0,1,.16], carpet:['#858d87',.94],
  tile:['#c9c1b2',.65], trim:['#2a2b2c',.52], desk:['#d8bd96',.5],
  chrome:['#a7a8a9',.31,.55], fabric:['#536e75',.92], mesh:['#464648',.89],
  screen:['#18191b',.27], glass:['#c5d9e2',.16,.05,.25], light:['#ffffff',.43,0,1,.62],
  planter:['#d0d0ce',.86], leaves:['#4d6c4b',.85],
}
const rotation = new Quaternion()
const axis = new Vector3(0,1,0)

function Batch({boxes,material,rounded=false}) {
  const mesh=useRef(null)
  const surface=useRef(null)
  const [color,roughness,metalness=0,opacity=1,emissiveIntensity=0]=materials[material]
  const shape=useMemo(()=>rounded ? new RoundedBoxGeometry(1,1,1,2,.08) : null,[rounded])
  useLayoutEffect(()=>{
    const finish=officeFinish(material)
    if (finish) {
      applyOfficeFinish(surface.current,finish)
      surface.current.needsUpdate=true
    }
    const matrix=new Matrix4(), position=new Vector3(), scale=new Vector3()
    boxes.forEach(([x,y,z,w,h,d,angle=0],index)=>{
      matrix.compose(position.set(x,y,z),rotation.setFromAxisAngle(axis,angle),scale.set(w,h,d))
      mesh.current.setMatrixAt(index,matrix)
    })
    mesh.current.instanceMatrix.needsUpdate=true
    mesh.current.computeBoundingSphere()
  },[boxes,material])
  return <instancedMesh ref={mesh} args={[shape ?? undefined,undefined,boxes.length]} castShadow={material!=='glass' && material!=='ceiling' && material!=='light'} receiveShadow>
    {!shape && <boxGeometry/>}
    <meshStandardMaterial ref={surface} {...{color,roughness,metalness,opacity,emissive:color,emissiveIntensity}} transparent={opacity<1} depthWrite={opacity===1}/>
  </instancedMesh>
}

function buildFloor(view) {
  const batches=new Map()
  function box(name,x,y,z,w,h,d,angle=0) {
    if(!batches.has(name)) batches.set(name,[])
    batches.get(name).push([x,y,z,w,h,d,angle])
  }
  const isWalk=view==='walk'
  const height=view==='dollhouse' ? 1.22 : wallHeight
  box('carpet',0,-.15,0,68,.3,36)
  for(const side of [-1,1]) box('carpet',0,-.15,side*18.75,38,.3,1.5)
  box('tile',0,.006,0,3.55,.012,38.8)
  for(const z of [-5.6,5.6]) box('tile',0,.008,z,44,.013,2.05)
  if(isWalk) {
    box('ceiling',0,3.27,0,68,.22,36)
    for(const side of [-1,1]) box('ceiling',0,3.27,side*18.75,38,.22,1.5)
    for(let x=-30;x<=30;x+=4) for(let z=-15;z<=15;z+=3.75) {
      box('trim',x,3.141,z,1.85,.036,.36)
      box('light',x,3.116,z,1.77,.025,.29)
    }
  }
  for(let z=-18;z<=18;z+=1.2) box('desk',0,.013,z,3.52,.004,.014)
  for(const x of [-1.16,0,1.16]) box('desk',x,.013,0,.014,.004,38.5)
  for(const x of liftCenters) {
    const side=Math.sign(x)
    for(const z of [-.6,.6]) {
      box('trim',x,.115,z,.07,.23,1.16)
      box('chrome',x+side*.012,Math.min(1.14,height/2),z,.08,Math.min(2.28,height),1.12)
      box('trim',x-side*.034,Math.min(1.14,height/2),z,.018,Math.min(2.28,height),.019)
    }
  }
  for(const x of stairCenters) {
    for(let step=0;step<8;step++) {
      const h=(step+1)*.16
      box('tile',x,h/2,-3+step*.29,1.35,h,.29)
    }
    box('chrome',x+Math.sign(x)*.66,.86,-1.99,.052,.052,2.4)
    box('plaster',x,1.18,-3.15,1.35,.18,.46)
  }
  for(const [x,z,w,d] of walls) {
    box('plaster',x,height/2,z,w,height,d)
    box('trim',x,.05,z,w+.025,.1,d+.025)
  }
  for(let i=0;i<perimeter.length;i++) {
    const [x,z]=perimeter[i], [toX,toZ]=perimeter[(i+1)%perimeter.length]
    const length=Math.hypot(toX-x,toZ-z), angle=Math.atan2(z-toZ,toX-x)
    const cx=(x+toX)/2, cz=(z+toZ)/2
    box('plaster',cx,.21,cz,length,.42,.24,angle)
    if(isWalk) {
      box('glass',cx,1.62,cz,length,2.4,.025,angle)
      box('plaster',cx,2.99,cz,length,.32,.24,angle)
      for(const y of [.44,2.82]) box('trim',cx,y,cz,length,.055,.095,angle)
      const count=Math.ceil(length/1.32)
      for(let frame=0;frame<=count;frame++) box('trim',x+(toX-x)*frame/count,1.63,z+(toZ-z)*frame/count,.052,2.38,.082)
    }
  }

  function chair(x,z,direction) {
    box('fabric',x,.48,z,.48,.11,.47)
    box('mesh',x,.78,z+direction*.19,.46,.48,.09)
    box('chrome',x,.24,z,.06,.38,.06)
    box('trim',x,.085,z,.48,.047,.074)
    box('trim',x,.085,z,.074,.047,.48)
    for(const side of [-1,1]) box('mesh',x+side*.24,.65,z,.055,.047,.34)
  }
  for(const [type,x,z,direction] of furniture) {
    if(type==='bench') {
      box('desk',x,.75,z,2.68,.07,1.24)
      for(const side of [-1,1]) box('chrome',x+side*1.22,.36,z,.06,.72,1.08)
      box('fabric',x,.94,z,2.67,.35,.042)
      for(const row of [-1,1]) for(const column of [-1,1]) {
        const seatX=x+column*.68
        chair(seatX,z+row*.93,row)
        box('screen',seatX,.98,z+row*.18,.42,.28,.045)
        box('chrome',seatX,.83,z+row*.2,.055,.12,.06)
        box('trim',seatX,.797,z+row*.45,.31,.018,.106)
        box('plaster',seatX+.23,.798,z+row*.45,.075,.021,.095)
      }
    } else if(type==='meeting' || type==='island') {
      const meeting=type==='meeting'
      box('desk',x,.75,z,meeting ? 1.12 : 2.24,.085,meeting ? 2.25 : .9)
      box('trim',x,.36,z,.28,.72,meeting ? 1.25 : .6)
      if(meeting) {
        for(const side of [-1,1]) {
          chair(x+side*.82,z-.61,1)
          chair(x+side*.82,z+.61,-1)
        }
        if(isWalk) box('screen',x,1.65,z-direction*2.41,1.06,.63,.075)
      }
    } else {
      box('fabric',x,.33,z,1.52,.36,.72)
      box('fabric',x,.68,z+direction*.3,1.52,.45,.17)
      box('desk',x,.34,z-direction*.53,.79,.08,.44)
      box('trim',x,.16,z-direction*.53,.16,.34,.16)
    }
  }
  for(const z of [-17,17]) for(const x of [-16,-7,7,16]) {
    box('planter',x,.27,z,.45,.54,.45)
    for(let leaf=0;leaf<5;leaf++) box('leaves',x+Math.cos(leaf*2.4)*.15,.65+leaf*.07,z+Math.sin(leaf*2.4)*.15,.22,.23,.18,leaf)
  }
  return batches
}

export default function ResourceSquareModel({view}) {
  const batches=useMemo(()=>buildFloor(view),[view])
  return <group>
    {[...batches].map(([material,boxes])=><Batch key={material} {...{material,boxes}} rounded={['fabric','desk','leaves'].includes(material)}/>)}
  </group>
}
