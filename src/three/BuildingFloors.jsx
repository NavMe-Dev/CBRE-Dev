export default function BuildingFloors({property,level,onLevel,onEnter,inline=false}) {
  const levels = [0,...Array.from({length:property.floorCount},(_,index)=>property.floorCount-index)].map(floor=>
    <button key={floor} aria-pressed={floor===level} onClick={()=>onLevel(floor)}>{floor ? `Floor ${floor}` : 'All floors'}</button>
  )
  return <div className={inline ? 'building-floor-controls' : 'building-levels overlay-panel'} aria-label="Building floors">
    <strong>Building floors</strong>
    {inline ? <div className="building-floor-buttons">{levels}</div> : levels}
    {(inline || level>0) && property.interiorModel && <button className="platform-primary" onClick={onEnter}>{inline ? 'Explore Interior' : `Enter Floor ${level}`}</button>}
  </div>
}
