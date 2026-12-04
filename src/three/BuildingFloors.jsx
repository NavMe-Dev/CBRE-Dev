export default function BuildingFloors({property,level,onLevel,onEnter}) {
  return <div className="building-levels overlay-panel" aria-label="Building floors">
    <strong>Building floors</strong>
    {[0,...Array.from({length:property.floorCount},(_,index)=>property.floorCount-index)].map(floor=>
      <button key={floor} aria-pressed={floor===level} onClick={()=>onLevel(floor)}>{floor ? `Floor ${floor}` : 'All floors'}</button>
    )}
    {level>0 && property.interiorModel && <button className="platform-primary" onClick={onEnter}>Enter Floor {level}</button>}
  </div>
}
