import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Building2, CarFront, Dumbbell, Layers3, MapPin, Menu, X } from 'lucide-react'
import { amenities, brochure, hero, listing, photos as originalPhotos, sublease } from './data'

const Viewer = lazy(() => import('./Viewer'))
const navigation = [['Overview', 'overview'], ['Explore 3D', 'explore'], ['Amenities', 'amenities'], ['Gallery', 'gallery'], ['Location', 'location']]
const originalProperty = {
  id:'three-resource-square',name:'Three Resource Square',area:'University Research Park',
  address:'10815 David Taylor Drive, Charlotte, NC 28262',type:'Class A office',floorCount:4,built:'1999',size:'~126,500 SF',
  photo:hero,source:listing,exterior:'/models/three-resource-square.glb',overlay:'/models/three-resource-square-building.glb',
  heading:-18,cameraHeading:252,overlayScale:[1.4,1.4],floorRise:3.65,interiorModel:'/models/concept-office.glb',
  timezone:'America/New_York',lat:35.33692818,lng:-80.76713113,
}
const amenityIcons = [Building2, CarFront, Dumbbell]

function Gallery({photos,onInspect}) {
  const categories = ['All', ...photos.map(photo => photo.category)]
  const [category, setCategory] = useState('All')
  const visible = photos.filter(photo => category === 'All' || category === photo.category)

  return <section id="gallery" className="section shell">
    <div className="section-heading"><div><p className="eyebrow">Property photography</p><h2>Architectural gallery</h2></div>
      {photos.length>1 && <div className="pills" aria-label="Gallery filters">{categories.map(item => <button key={item} aria-pressed={category === item} onClick={() => setCategory(item)}>{item}</button>)}</div>}
    </div>
    <div className="gallery-grid">{visible.map(photo => <figure key={photo.src}>
      <button className="gallery-image" aria-label={`Explore ${photo.title} in 3D`} onClick={()=>onInspect(photo.focus ?? '')}>
        <img src={photo.src} alt={photo.title} loading="lazy"/><span><Layers3 size={17} aria-hidden="true"/> View in 3D</span>
      </button>
      <figcaption><strong>{photo.title}</strong><a href={photo.url} target="_blank" rel="noreferrer">{photo.credit}</a></figcaption>
    </figure>)}</div>

  </section>
}

function Enquiry({property,original}) {
  const [status, setStatus] = useState('')
  function prepare(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const content = [property.name,property.address,'', ...Array.from(fields, ([label, value]) => `${label}: ${value}`)].join('\n')
    const url = URL.createObjectURL(new Blob([content], {type:'text/plain;charset=utf-8'}))
    const link = document.createElement('a')
    link.href = url
    link.download = `${property.id}-enquiry.txt`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    setStatus('Your enquiry draft is ready. Use the property contact details to send it.')
  }
  return <section className="contact" id="contact"><div className="section shell contact-grid">
    <div><p className="eyebrow">Leasing enquiries</p><h2>Plan your next visit.</h2>
      <p>{original ? 'Request property information or arrange a tour through the CBRE listing contacts, Joe Franco and Addison Stratton.' : 'Prepare an enquiry and use the property source to find the listed contact details.'}</p>
      <a className="button light" href={original ? listing : property.source} target="_blank" rel="noreferrer">{original ? 'Contact CBRE' : 'View property source'}</a>
      <a className="profile" href="https://www.cbre.com/people/john-christenbury" target="_blank" rel="noreferrer">John Christenbury · CBRE tenant representation</a>
    </div>
    <form onSubmit={prepare} className="enquiry">
      <label>Full name<input required name="Full name" autoComplete="name" maxLength={120} /></label>
      <label>Email address<input required type="email" name="Email address" autoComplete="email" maxLength={254} /></label>
      <label>Phone number<input type="tel" name="Phone number" autoComplete="tel" maxLength={40} /></label>
      <label>Company<input name="Company" autoComplete="organization" maxLength={120} /></label>
      <label className="wide">Enquiry type<select name="Enquiry type"><option>Request property information</option><option>Request a property tour</option><option>General enquiry</option></select></label>
      <label className="wide">Message<textarea required name="Message" rows={4} maxLength={4000} /></label>
      <div className="wide"><p className="form-note">The form downloads a draft to your device. Use the property contact details to submit it.</p><button className="button light" type="submit">Download enquiry draft</button><p className="form-status" role="status">{status}</p></div>
    </form>
  </div></section>
}

export default function App({embedded=false,onInspect,viewerBack,property=originalProperty} = {}) {
  const [menu,setMenu] = useState(false)
  const [experience,setExperience] = useState(false)
  const [focus,setFocus] = useState('')
  const [viewRequest,setViewRequest] = useState(0)
  const exploreSection = useRef(null)
  const localViewerBack = useRef(null)
  const returnToExterior = viewerBack ?? localViewerBack
  const original = property.id===originalProperty.id
  const photos = original ? originalPhotos : [{src:property.photo,title:property.name,category:'Exterior',credit:'Property source',url:property.source}].filter(photo=>photo.src)
  const buildingAmenities = original ? amenities : (property.amenities ?? []).map(title=>({id:title,title}))
  function scrollToTour() {
    exploreSection.current?.scrollIntoView({block:'start'})
    exploreSection.current?.focus({preventScroll:true})
  }
  useEffect(()=>{if (embedded && !onInspect) scrollToTour()},[embedded,onInspect])
  function inspect(id) {
    if (onInspect) {onInspect(id); return}
    returnToExterior.current?.()
    setFocus(id)
    setExperience(true)
    setViewRequest(request=>request+1)
    scrollToTour()
  }

  return <>
    <a href="#main" className="skip">Skip to content</a>
    {!embedded && <header className="header">
      <div className="header-inner">
        <a className="brand" href="#" aria-label={`${property.name} home`}><img src="/images/cbre.svg" alt="CBRE" /><span>Property experience</span></a>
        <button className="menu-button" aria-label={menu ? 'Close navigation' : 'Open navigation'} aria-controls="navigation" aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? <X /> : <Menu />}</button>
        <nav id="navigation" className={menu ? 'open' : ''} aria-label="Main navigation">{navigation.map(([label, id]) => <a href={`#${id}`} key={id} onClick={() => setMenu(false)}>{label}</a>)}<a className="button dark" href="#contact" onClick={() => setMenu(false)}>Enquire</a></nav>
      </div>
    </header>}
    <main id="main">
      {!embedded && <section className="hero" aria-labelledby="property-title">
        {property.photo && <img className="hero-photo" src={property.photo} srcSet={original ? '/images/arrival-small.jpg 960w, /images/arrival.jpg 1920w' : undefined} sizes="100vw" fetchPriority="high" alt={`${property.name} exterior`}/>}
        <div className="hero-content shell"><p className="eyebrow">{property.area} · Charlotte, NC</p>
          <h1 id="property-title">{original ? <>Three Resource<br/>Square</> : property.name}<span>.</span></h1>
          <p className="hero-description">Explore a {property.type} property in Charlotte’s {property.area} area.</p>
          <p className="address"><MapPin size={17}/> {property.address}</p>
          <div className="hero-actions"><a className="button light" href="#explore"><Layers3 size={18} /> Explore Property</a><a className="button outline" href="#overview">View Property Details</a></div>
        </div>
        {photos[0] && <a className="hero-credit" href={photos[0].url} target="_blank" rel="noreferrer">{original ? 'Property photograph · CoStar' : 'Property source'}</a>}
      </section>}
      {!onInspect && <section id="explore" className="explore" ref={exploreSection} tabIndex={-1} aria-labelledby="explore-title"><div className="shell section">
        <p className="eyebrow">Interactive property tour</p><h2 id="explore-title">Explore the building in 3D.</h2>
        <p className="intro">Orbit the exterior, highlight a floor, or open the interior tour.</p>
        {experience ? <Suspense fallback={<div className="viewer-loading" role="status">Loading the interactive viewer…</div>}><Viewer {...{focus,property,viewRequest}} viewerBack={returnToExterior} onFocus={setFocus}/></Suspense> :
          <div className="viewer-intro">{property.photo && <img src={original ? "/images/property.jpg" : property.photo} alt={`${property.name} exterior`} loading="lazy"/>}<button className="button light" onClick={() => setExperience(true)}><Layers3 size={19} /> Launch 3D viewer</button></div>}
        <p className="model-note">Conceptual reconstruction from public exterior references. Geometry, scale and site details are approximate.</p>
        {original && <div id="floor-explorer" className="floor-reference"><div><p className="eyebrow">Floor explorer</p><h3>Floor-plan references</h3></div>
          <div><p>Historical leasing material shows selected suites. Use the 3D floor controls to see each conceptual level in context.</p>
          <a href={`${brochure}#page=2`} target="_blank" rel="noreferrer">Floor 1 suite plans</a>
          <a href={sublease} target="_blank" rel="noreferrer">Floors 3 and 4 historical flyer listing</a></div>
        </div>}
      </div></section>}
      {!embedded && <section id="overview" className="shell section">
        <div className="overview"><div><p className="eyebrow">Property overview</p><h2>A {property.type} in<br/>{property.area}.</h2></div>
        <div><p>{original ? 'Three Resource Square is a four-story office building with a glass-fronted arrival, surface parking and an on-site fitness facility. The property sits near UNC Charlotte.' : `${property.name} is a ${property.floorCount}-story office building at ${property.address}.`}</p><a className="text-link" href={original ? listing : property.source} target="_blank" rel="noreferrer">{original ? 'View the official CBRE listing' : 'View property source'}</a></div></div>
        <dl className="facts">
          {property.size && <div><dd>{original ? <>~126,500 <small>SF</small></> : property.size}</dd><dt>Building area{original ? ' · buyer-reported' : ''}</dt></div>}
          <div><dd>{property.floorCount}</dd><dt>Office floors</dt></div>
          <div><dd>{property.built}</dd><dt>Year built · listing records</dt></div>
          {original && <div><dd>6.5 <small>/ 1,000 SF</small></dd><dt>Parking ratio · CBRE listing</dt></div>}
        </dl>
      </section>}
      {!embedded && <section id="amenities" className="shell section">
        <p className="eyebrow">On site</p><h2>Property amenities</h2>
        <div className="amenity-grid">{buildingAmenities.map((amenity, i) => {const Icon = amenityIcons[i % amenityIcons.length]; return <article key={amenity.id}>
          <Icon size={27} strokeWidth={1.5} /><h3>{amenity.title}</h3>{amenity.body && <p>{amenity.body}</p>}
          {original && (amenity.id === 'fitness' ? <a className="text-link" href={listing} target="_blank" rel="noreferrer">View listing details</a> : <button className="text-link" onClick={() => inspect(amenity.id)}>Locate in 3D</button>)}
        </article>})}</div>
      </section>}
      {photos.length>0 && <Gallery photos={photos} onInspect={inspect}/>}
      {!embedded && <section id="location" className="location" aria-labelledby="location-title"><div className="shell section location-grid"><div>
        <p className="eyebrow">Charlotte, North Carolina</p><h2 id="location-title">{property.area}</h2>
        <p>{property.address}</p>
        {original && <p>The surrounding University area includes UNC Charlotte and retail near Mallard Creek Church Road. Interstate 85 serves the broader area.</p>}
        <a className="button dark" href="/?view=map">Open the Esri property map</a>
      </div>{property.photo && <img src={original ? "/images/property.jpg" : property.photo} alt={`${property.name} exterior`} loading="lazy"/>}</div></section>}
      <Enquiry {...{property,original}}/>
    </main>
    <footer><div className="shell footer-inner"><div><strong>{property.name}</strong><span>Independent property demonstration</span></div><span>Powered by <strong>MetaDigi Labs</strong></span></div></footer>
  </>
}
