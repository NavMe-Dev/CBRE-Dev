import {useEffect,useRef,useState} from 'react'
import {Minus,Plus,RotateCcw} from 'lucide-react'
import {fixedWalls,objects,rooms} from './layout'

const home = {x:0,y:0,zoom:1}
export const roomBounds = {
  arrival:[0,4.15,14.8,3.1],
  reception:[0,1.35,14.8,2.65],
  workplace:[-5.16,-2.99,5.65,5.9],
  meeting:[5.16,-2.99,5.65,5.9],
}

export function FloorViewToolbar({name,onZoom,onReset,atMin=false,atMax=false}) {
  return <div className="plan-toolbar overlay-panel" role="group" aria-label={`${name} view controls`}>
    <button type="button" aria-label={`Zoom in on ${name}`} onClick={()=>onZoom(1)} disabled={atMax}><Plus size={17}/></button>
    <button type="button" aria-label={`Zoom out of ${name}`} onClick={()=>onZoom(-1)} disabled={atMin}><Minus size={17}/></button>
    <button type="button" aria-label={`Reset ${name} view`} onClick={onReset}><RotateCcw size={17}/></button>
  </div>
}

function PlanFixtures({layout}) {
  return <>
    {layout.furniture.map(([type,x,z,facing])=><g key={`${x}:${z}`} transform={`translate(${x} ${z})`}>
      {type==='bench' ? <>
        <rect className="plan-furniture" x="-1.34" y="-.62" width="2.68" height="1.24" rx=".08"/>
        <path className="plan-fixture-line" d="M -1.32 0 H 1.32 M 0 -.62 V .62"/>
        {[-.68,.68].map(seat=><g key={seat}>
          <rect className="plan-chair" x={seat-.23} y="-1.16" width=".46" height=".46" rx=".12"/>
          <rect className="plan-chair" x={seat-.23} y=".7" width=".46" height=".46" rx=".12"/>
          <path className="plan-fixture-line" d={`M ${seat-.2} -.18 h .4 M ${seat-.2} .18 h .4`}/>
        </g>)}
      </> : type==='meeting' ? <>
        <rect className="plan-furniture" x="-.56" y="-1.12" width="1.12" height="2.24" rx=".15"/>
        {[-.82,.82].map(seat=><g key={seat}>
          <rect className="plan-chair" x={seat-.23} y="-.84" width=".46" height=".46" rx=".12"/>
          <rect className="plan-chair" x={seat-.23} y=".38" width=".46" height=".46" rx=".12"/>
        </g>)}
      </> : type==='lounge' ? <>
        <rect className="plan-furniture" x="-.76" y="-.36" width="1.52" height=".72" rx=".12"/>
        <rect className="plan-furniture" x="-.4" y={-facing*.53-.22} width=".8" height=".44" rx=".08"/>
      </> : <rect className="plan-furniture" x="-1.12" y="-.45" width="2.24" height=".9" rx=".1"/>}
    </g>)}
    {layout.features?.map(({kind,bounds:[x,z,w,d]})=><g key={kind} className="plan-core">
      <rect x={x-w/2} y={z-d/2} width={w} height={d}/>
      {kind==='lift' && <path d={`M ${x-w/2} ${z-d/2} l ${w} ${d} M ${x-w/2} ${z+d/2} l ${w} ${-d} M ${x} ${z-d/2} v ${d}`}/>}
      {kind==='stairs' && <path d={Array.from({length:7},(_,index)=>{
        const step=x-w/2+(index+1)*w/8
        return `M ${step} ${z-d/2} V ${z+d/2}`
      }).join(' ')}/>}
    </g>)}
    {layout.stairCenters.map(x=><g key={x} className="plan-core" transform={`translate(${x} -3.15)`}>
      <rect x="-.675" width="1.35" height="2.32"/>
      <path d={Array.from({length:7},(_,index)=>`M -.675 ${(index+1)*.29} H .675`).join(' ')}/>
      <path d="M 0 1.99 V .35 m -.19 .27 .19 -.27 .19 .27"/>
    </g>)}
    {layout.liftCenters.map(x=>[-.6,.6].map(z=><g key={`${x}:${z}`} className="plan-core" transform={`translate(${x} ${z})`}>
      <rect x={x<0 ? -1.16 : 0} y="-.55" width="1.16" height="1.1"/>
      <path d={x<0 ? 'M -1.16 -.55 L 0 .55 M -1.16 .55 L 0 -.55' : 'M 0 -.55 L 1.16 .55 M 0 .55 L 1.16 -.55'}/>
    </g>))}
  </>
}

export default function FloorPlan({level,selected,onSelect,layout}) {
  const [view,setView] = useState(home)
  const drawing = useRef(null)
  const pointers = useRef(new Map())
  const moved = useRef(false)
  const changeZoom = direction => setView(current=>({...current,zoom:Math.min(4,Math.max(1,current.zoom+direction*.35))}))
  const fullWidth = layout ? layout.width+6 : 20
  const fullHeight = layout ? layout.depth+6 : 16
  const [centerX,centerY]=layout?.center ?? [0,0]
  const width = fullWidth/view.zoom
  const height = fullHeight/view.zoom

  useEffect(()=>{
    const svg=drawing.current
    function wheel(event) {
      event.preventDefault()
      const bounds=svg.getBoundingClientRect()
      const units=Math.max(fullWidth/bounds.width,fullHeight/bounds.height)
      const x=(event.clientX-bounds.left-bounds.width/2)*units
      const y=(event.clientY-bounds.top-bounds.height/2)*units
      setView(current=>{
        const zoom=Math.min(4,Math.max(1,current.zoom*Math.exp(-event.deltaY*.002)))
        if(zoom===1) return home
        return {zoom,x:current.x+x/current.zoom-x/zoom,y:current.y+y/current.zoom-y/zoom}
      })
    }
    svg.addEventListener('wheel',wheel,{passive:false})
    return ()=>svg.removeEventListener('wheel',wheel)
  },[fullWidth,fullHeight])

  return <section className="floor-plan" aria-label={`Interactive conceptual plan of floor ${level}`}>
    <FloorViewToolbar name="floor plan" onZoom={changeZoom} onReset={()=>setView(home)} atMin={view.zoom<=1} atMax={view.zoom>=4}/>
    <svg ref={drawing} tabIndex={0} viewBox={`${centerX+view.x-width/2} ${centerY+view.y-height/2} ${width} ${height}`}
      aria-label="Floor plan. Select a room, drag to pan, and scroll or pinch to zoom."
      onKeyDown={event=>{
        if (event.key==='+' || event.key==='=') changeZoom(1)
        else if (event.key==='-') changeZoom(-1)
        else if (event.key==='0') setView(home)
        else return
        event.preventDefault()
      }}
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
          const zoom=Math.min(4,Math.max(1,current.zoom*ratio))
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

        </g>
      })}
      <g pointerEvents="none">
        {layout ? <PlanFixtures layout={layout}/> : objects.map(([x,y,w,d])=><rect key={`${x}:${y}`} x={x-w/2} y={y-d/2} width={w} height={d} className="plan-furniture"/>)}
        {(layout?.walls ?? fixedWalls.slice(4)).map(([x,y,w,d])=><rect key={`${x}:${y}`} x={x-w/2} y={y-d/2} width={w} height={d} className="plan-partition"/>)}
        {layout && <g className="plan-service-detail">
          <polygon points={layout.perimeter.map(point=>point.join(",")).join(" ")} className="plan-glazing"/>
          {layout.doors.map(([x,z,direction,angle=0])=><path key={`${x}:${z}`} className="plan-door" transform={angle ? `rotate(${angle} ${x} ${z})` : undefined}
            d={`M ${x-.65} ${z} v ${1.3*direction} a 1.3 1.3 0 0 ${direction<0 ? 1 : 0} 1.3 ${-1.3*direction}`}/>)}
        </g>}
        {!layout && <>
        <path d="M -8 6 V -6 H 8 V 6 M -8 6 H -1 M 1 6 H 8" className="plan-outline"/>
        <path d="M -7.64 5.94 H -1.13 M 1.13 5.94 H 7.64" className="plan-glazing"/>
        <path d="M -2.25 -3.83 h -1.65 a 1.65 1.65 0 0 0 1.65 1.65 M 2.25 -3.83 h 1.65 a 1.65 1.65 0 0 1 -1.65 1.65" className="plan-door"/>
        </>}
      </g>
      <g pointerEvents="none">
        {(layout?.rooms ?? rooms).map(room=>{
          const [x,z,w]=room.bounds ?? roomBounds[room.id]
          const words=room.label.split(' ')
          const lines=layout && w<6 ? [words.slice(0,-1).join(' '),words.at(-1)] : [room.label]
          return <text key={room.id} className={layout ? 'plan-room-name' : undefined} x={x} y={z-(lines.length-1)*.42}
            textAnchor="middle">{lines.map((line,index)=><tspan key={line} x={x} dy={index ? '.91' : 0}>{line}</tspan>)}</text>
        })}
      </g>
    </svg>
  </section>
}
