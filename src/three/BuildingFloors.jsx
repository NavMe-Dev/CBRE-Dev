export default function BuildingFloors({property,level,onLevel,onFloorEnter,onEnter,inline=false}) {
  const levels = [0,...Array.from({length:property.floorCount},(_,index)=>index+1)].map(floor=>
    <button key={floor} aria-pressed={floor===level} onClick={()=>floor && property.interiorModel && onFloorEnter ? onFloorEnter(floor) : onLevel(floor)}>{floor ? property.floorLabels?.[floor] ?? `Floor ${floor}` : 'All floors'}</button>
  )
  return <div className={inline ? 'building-floor-controls' : 'building-levels overlay-panel'} aria-label="Building floors">
    <strong>Building floors</strong>
    {inline ? <div className="building-floor-buttons">{levels}</div> : levels}
    {(inline || level>0) && property.interiorModel && <button className="platform-primary" onClick={onEnter}>{inline ? 'Explore Interior' : `Enter Floor ${level}`}</button>}
  </div>
}
