import {useRef,useState} from 'react'
import {Minus,Plus,RotateCcw} from 'lucide-react'
import {fixedWalls,objects,rooms} from './layout'

const home = {x:0,y:0,zoom:1}
export const roomBounds = {
  arrival:[0,4.15,14.8,3.1],
  reception:[0,1.35,14.8,2.65],
  workplace:[-5.16,-2.99,5.65,5.9],
  meeting:[5.16,-2.99,5.65,5.9],
}

export default function FloorPlan({level,selected,onSelect,layout}) {
  const [view,setView] = useState(home)
  const pointers = useRef(new Map())
  const moved = useRef(false)
  const changeZoom = step => setView(current=>({...current,zoom:Math.min(3,Math.max(1,current.zoom+step))}))
  const fullWidth = layout ? layout.width+6 : 20
  const fullHeight = layout ? layout.depth+6 : 16
  const width = fullWidth/view.zoom
  const height = fullHeight/view.zoom

  return <section className="floor-plan" aria-label={`Interactive conceptual plan of floor ${level}`}>
    <div className="plan-toolbar overlay-panel">
      <button aria-label="Zoom in on floor plan" onClick={()=>changeZoom(.3)} disabled={view.zoom>=3}><Plus size={17}/></button>
      <button aria-label="Zoom out of floor plan" onClick={()=>changeZoom(-.3)} disabled={view.zoom<=1}><Minus size={17}/></button>
      <button aria-label="Reset floor plan view" onClick={()=>setView(home)}><RotateCcw size={17}/></button>
    </div>
    <svg viewBox={`${view.x-width/2} ${view.y-height/2} ${width} ${height}`} aria-label="Plan of the conceptual office"
      onPointerDown={event=>{
        if(event.button!==0 || pointers.current.size>=2) return
        if(!pointers.current.size) moved.current=false
        pointers.current.set(event.pointerId,{x:event.clientX,y:event.clientY})
        if(pointers.current.size===2) moved.current=true
        event.target.setPointerCapture(event.pointerId)
      }}
      onPointerMove={event=>{
        const active=pointers.current
        const previous=active.get(event.pointerId)
        if(!previous) return
        const next={x:event.clientX,y:event.clientY}
        if(!moved.current && Math.hypot(next.x-previous.x,next.y-previous.y)<5) return
        moved.current=true
        const other=[...active].find(([id])=>id!==event.pointerId)?.[1]
        active.set(event.pointerId,next)
        const bounds=event.currentTarget.getBoundingClientRect()
        if(!bounds.width || !bounds.height) return
        const center={x:bounds.left+bounds.width/2,y:bounds.top+bounds.height/2}
        const before=other ? {x:(previous.x+other.x)/2,y:(previous.y+other.y)/2} : previous
        const after=other ? {x:(next.x+other.x)/2,y:(next.y+other.y)/2} : next
        const ratio=other ? Math.hypot(next.x-other.x,next.y-other.y)/Math.max(1,Math.hypot(previous.x-other.x,previous.y-other.y)) : 1
        setView(current=>{
          const zoom=Math.min(3,Math.max(1,current.zoom*ratio))
          const units=Math.max(fullWidth/bounds.width,fullHeight/bounds.height)
          const x=current.x+(before.x-center.x)*units/current.zoom-(after.x-center.x)*units/zoom
          const y=current.y+(before.y-center.y)*units/current.zoom-(after.y-center.y)*units/zoom
          return {zoom,x:Math.min(fullWidth/2,Math.max(-fullWidth/2,x)),y:Math.min(fullHeight/2,Math.max(-fullHeight/2,y))}
        })
      }}
      onLostPointerCapture={event=>{pointers.current.delete(event.pointerId)}}
      onClickCapture={event=>{if(moved.current && event.detail>0) event.stopPropagation()}}

    >
      {layout ? <polygon points={layout.perimeter.map(point=>point.join(",")).join(" ")} className="plan-background plan-outline"/> : <rect x="-8" y="-6" width="16" height="12" className="plan-background"/>}
      {(layout?.rooms ?? rooms).map(room=>{
        const [x,y,w,d]=room.bounds ?? roomBounds[room.id]
        return <g key={room.id} role="button" tabIndex={0} aria-label={room.label} aria-pressed={selected===room.id}
          onClick={()=>onSelect(room.id)} onKeyDown={event=>{if(['Enter',' '].includes(event.key)){event.preventDefault();onSelect(room.id)}}}>
          <rect x={x-w/2} y={y-d/2} width={w} height={d} rx=".14"/>
          <text x={room.x} y={room.z+.14} textAnchor="middle" style={layout ? {fontSize:".84px",paintOrder:"stroke",stroke:"#fff",strokeWidth:".18px"} : undefined}>{room.label}</text>
        </g>
      })}
      <g pointerEvents="none">
        {(layout?.furnitureBounds ?? objects).map(([x,y,w,d])=><rect key={`${x}:${y}`} x={x-w/2} y={y-d/2} width={w} height={d} className="plan-furniture"/>)}
        {(layout?.walls ?? fixedWalls.slice(4)).map(([x,y,w,d])=><rect key={`${x}:${y}`} x={x-w/2} y={y-d/2} width={w} height={d} className="plan-partition"/>)}
        {!layout && <>
        <path d="M -8 6 V -6 H 8 V 6 M -8 6 H -1 M 1 6 H 8" className="plan-outline"/>
        <path d="M -7.64 5.94 H -1.13 M 1.13 5.94 H 7.64" className="plan-glazing"/>
        <path d="M -2.25 -3.83 h -1.65 a 1.65 1.65 0 0 0 1.65 1.65 M 2.25 -3.83 h 1.65 a 1.65 1.65 0 0 1 -1.65 1.65" className="plan-door"/>
        </>}
      </g>
    </svg>
  </section>
}
