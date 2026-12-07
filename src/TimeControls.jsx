import {useEffect,useMemo,useState} from 'react'
import {dayEvents,localDate,solarTime,timelineStart,wrapMinute} from './solar'
import {atmosphereFor} from './three/atmosphere'

const maxMinute = 1440

export function useSolarTimeline(property) {
  const [date] = useState(() => {
    const {year,month,day}=localDate(property.timezone)
    return `${year}-${month}-${day}`
  })
  const sunEvents = useMemo(()=>dayEvents(date,property),[date,property])
  const start = timelineStart(sunEvents)
  const [elapsed,setElapsed] = useState(() => wrapMinute(14*60+23-start))
  useEffect(() => setElapsed(wrapMinute(14*60+23-start)),[property.id,date,start])
  const minute = wrapMinute(start+elapsed)
  const solar = useMemo(()=>solarTime(date,start+elapsed,property),[date,start,elapsed,property])
  return {solar,elapsed,setElapsed,minute,...sunEvents}
}

export function SatelliteGrade({solar}) {
  const grade = atmosphereFor(solar)
  return <div className="satellite-grade" aria-hidden="true" style={{
    '--cool-grade':(1-Math.max(grade.dusk,grade.dawn))*(.16+.32*grade.twilight+.12*(1-grade.daylight)),
    '--warm-grade':Math.max(grade.dawn*.68,grade.dusk*.9)
  }}/>
}

function HorizonIcon({setting}) {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2 17h20M4 21h16M6.5 17a5.5 5.5 0 0 1 11 0M4.5 10l1.5 1.5m13.5-1.5L18 11.5"/>
    {setting ? <path d="M12 2v6m-2.5-2.5L12 8l2.5-2.5"/> : <path d="M12 8V2M9.5 4.5 12 2l2.5 2.5"/>}
  </svg>
}

export function TimeControls({elapsed,setElapsed,minute,sunrise,sunset}) {
  const time = [Math.floor(minute/60),minute%60].map(value=>String(value).padStart(2,'0')).join(':')
  const event = minute===sunrise ? 'Sunrise' : minute===sunset ? 'Sunset' : ''
  return <section className="time-strip" aria-label="24-hour lighting" style={{'--time-position':`${elapsed/maxMinute*100}%`}}>
    <input aria-label="Time of day" aria-valuetext={event ? `${time}, ${event}` : time} type="range" min={0} max={maxMinute} step={1} value={elapsed} onChange={change=>setElapsed(Number(change.target.value))}/>
    <output className="time-readout" aria-hidden="true">
      {event && <span className="time-event"><HorizonIcon setting={event==='Sunset'}/></span>}
      {time}
    </output>
  </section>
}

