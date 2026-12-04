import { lazy, Suspense, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Building2, CarFront, ChevronLeft, ChevronRight, Dumbbell, Expand, Layers3, MapPin, Menu, X } from 'lucide-react'
import { amenities, brochure, directions, hero, listing, photos, sublease } from './data'

const Viewer = lazy(() => import('./Viewer'))
const navigation = [['Overview', 'overview'], ['Explore 3D', 'explore'], ['Amenities', 'amenities'], ['Gallery', 'gallery'], ['Location', 'location']]
const categories = ['All', ...photos.map(photo => photo.category)]
const amenityIcons = [Building2, CarFront, Dumbbell]

function Gallery() {
  const [category, setCategory] = useState('All')
  const [selected, setSelected] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)
  const active = photos[selected]
  const visible = photos.filter(photo => category === 'All' || category === photo.category)
  const step = (direction: number) => {
    const index = visible.indexOf(active)
    setSelected(photos.indexOf(visible[(index + direction + visible.length) % visible.length]))
  }
  function onKey(event: KeyboardEvent) {
    if (event.key === 'ArrowLeft') step(-1)
    if (event.key === 'ArrowRight') step(1)
  }

  return <section id="gallery" className="section shell">
    <div className="section-heading"><div><p className="eyebrow">Property photography</p><h2>Architectural gallery</h2></div>
      <div className="pills" aria-label="Gallery filters">{categories.map(item => <button key={item} aria-pressed={category === item} onClick={() => setCategory(item)}>{item}</button>)}</div>
    </div>
    <div className="gallery-grid">{visible.map(photo => <figure key={photo.src}>
      <button className="gallery-image" aria-label={`Enlarge ${photo.title}`} onClick={() => {setSelected(photos.indexOf(photo)); dialog.current?.showModal()}}>
        <img src={photo.src} alt={photo.title} loading="lazy" /><span><Expand size={18} /></span>
      </button>
      <figcaption><strong>{photo.title}</strong><a href={photo.url} target="_blank" rel="noreferrer">{photo.credit}</a></figcaption>
    </figure>)}</div>
    <dialog ref={dialog} onKeyDown={onKey} aria-label="Full-screen property photograph">
      <div className="lightbox">
        <button className="close-photo" aria-label="Close photograph" onClick={() => dialog.current?.close()}><X /></button>
        <img src={active.src} alt={active.title} />
        <div className="lightbox-caption">
          <button aria-label="Previous photograph" disabled={visible.length < 2} onClick={() => step(-1)}><ChevronLeft /></button>
          <span>{active.title} · {active.credit}</span>
          <button aria-label="Next photograph" disabled={visible.length < 2} onClick={() => step(1)}><ChevronRight /></button>
        </div>
      </div>
    </dialog>
  </section>
}

function Enquiry() {
  const [status, setStatus] = useState('')
  function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const content = ['Three Resource Square', '10815 David Taylor Drive, Charlotte, NC 28262', '', ...Array.from(fields, ([label, value]) => `${label}: ${value}`)].join('\n')
    const url = URL.createObjectURL(new Blob([content], {type:'text/plain;charset=utf-8'}))
    const link = document.createElement('a')
    link.href = url
    link.download = 'three-resource-square-enquiry.txt'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    setStatus('Your enquiry draft is ready. Use the official CBRE listing to send it.')
  }
  return <section className="contact" id="contact"><div className="section shell contact-grid">
    <div><p className="eyebrow">Leasing enquiries</p><h2>Plan your next visit.</h2>
      <p>Request property information or arrange a tour through the CBRE listing contacts, Joe Franco and Addison Stratton.</p>
      <a className="button light" href={listing} target="_blank" rel="noreferrer">Contact CBRE</a>
      <a className="profile" href="https://www.cbre.com/people/john-christenbury" target="_blank" rel="noreferrer">John Christenbury · CBRE tenant representation</a>
    </div>
    <form onSubmit={prepare} className="enquiry">
      <label>Full name<input required name="Full name" autoComplete="name" maxLength={120} /></label>
      <label>Email address<input required type="email" name="Email address" autoComplete="email" maxLength={254} /></label>
      <label>Phone number<input type="tel" name="Phone number" autoComplete="tel" maxLength={40} /></label>
      <label>Company<input name="Company" autoComplete="organization" maxLength={120} /></label>
      <label className="wide">Enquiry type<select name="Enquiry type"><option>Request property information</option><option>Request a property tour</option><option>General enquiry</option></select></label>
      <label className="wide">Message<textarea required name="Message" rows={4} maxLength={4000} /></label>
      <div className="wide"><p className="form-note">The form downloads a draft to your device. Submit it through CBRE’s official listing.</p><button className="button light" type="submit">Download enquiry draft</button><p className="form-status" role="status">{status}</p></div>
    </form>
  </div></section>
}

export default function App() {
  const [menu, setMenu] = useState(false)
  const [experience, setExperience] = useState(false)
  const [focus, setFocus] = useState('')
  function inspect(id: string) {
    setFocus(id)
    setExperience(true)
    document.getElementById('explore')?.scrollIntoView()
  }

  return <>
    <a href="#main" className="skip">Skip to content</a>
    <header className="header">
      <div className="header-inner">
        <a className="brand" href="#" aria-label="Three Resource Square home"><img src="/images/cbre.svg" alt="CBRE" /><span>Property experience</span></a>
        <button className="menu-button" aria-label={menu ? 'Close navigation' : 'Open navigation'} aria-controls="navigation" aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? <X /> : <Menu />}</button>
        <nav id="navigation" className={menu ? 'open' : ''} aria-label="Main navigation">{navigation.map(([label, id]) => <a href={`#${id}`} key={id} onClick={() => setMenu(false)}>{label}</a>)}<a className="button dark" href="#contact" onClick={() => setMenu(false)}>Enquire</a></nav>
      </div>
    </header>
    <main id="main">
      <section className="hero" aria-labelledby="property-title">
        <img className="hero-photo" src={hero} srcSet="/images/arrival-small.jpg 960w, /images/arrival.jpg 1920w" sizes="100vw" fetchPriority="high" alt="Three Resource Square’s four-story office building and landscaped entrance" />
        <div className="hero-content shell"><p className="eyebrow">University Research Park · Charlotte, NC</p>
          <h1 id="property-title">Three Resource<br />Square<span>.</span></h1>
          <p className="hero-description">Explore a Class A office property in Charlotte’s University Research Park.</p>
          <p className="address"><MapPin size={17} />10815 David Taylor Drive, Charlotte, NC 28262</p>
          <div className="hero-actions"><a className="button light" href="#explore"><Layers3 size={18} /> Explore Property</a><a className="button outline" href="#overview">View Property Details</a></div>
        </div>
        <a className="hero-credit" href={photos[0].url} target="_blank" rel="noreferrer">Property photograph · CoStar</a>
      </section>
      <section id="overview" className="shell section">
        <div className="overview"><div><p className="eyebrow">Property overview</p><h2>A Class A office in<br />University Research Park.</h2></div>
        <div><p>Three Resource Square is a four-story office building with a glass-fronted arrival, surface parking and an on-site fitness facility. The property sits near UNC Charlotte.</p><a className="text-link" href={listing} target="_blank" rel="noreferrer">View the official CBRE listing</a></div></div>
        <dl className="facts"><div><dd>~126,500 <small>SF</small></dd><dt>Building area · buyer-reported</dt></div><div><dd>4</dd><dt>Office floors</dt></div><div><dd>1999</dd><dt>Year built · listing records</dt></div><div><dd>6.5 <small>/ 1,000 SF</small></dd><dt>Parking ratio · CBRE listing</dt></div></dl>
      </section>
      <section id="explore" className="explore"><div className="shell section">
        <p className="eyebrow">Interactive property tour</p><h2>Explore the building in 3D.</h2>
        <p className="intro">Orbit the exterior, visit the entrance and parking hotspots, or isolate one of the four floors.</p>
        {experience ? <Suspense fallback={<div className="viewer-loading" role="status">Loading the interactive viewer…</div>}><Viewer focus={focus} onFocus={setFocus} /></Suspense> :
          <div className="viewer-intro"><img src="/images/property.jpg" alt="Three Resource Square property exterior" loading="lazy" /><button className="button light" onClick={() => setExperience(true)}><Layers3 size={19} /> Launch 3D viewer</button></div>}
        <p className="model-note">Conceptual reconstruction from public exterior references. Geometry, scale and site details are approximate.</p>
        <div id="floor-explorer" className="floor-reference"><div><p className="eyebrow">Floor explorer</p><h3>Floor-plan references</h3></div>
          <div><p>Historical leasing material shows selected suites. Use the 3D floor controls to isolate each conceptual building level.</p>
          <a href={`${brochure}#page=2`} target="_blank" rel="noreferrer">Floor 1 suite plans</a>
          <a href={sublease} target="_blank" rel="noreferrer">Floors 3 and 4 historical flyer listing</a></div>
        </div>
      </div></section>
      <section id="amenities" className="shell section">
        <p className="eyebrow">On site</p><h2>Property amenities</h2>
        <div className="amenity-grid">{amenities.map((amenity, i) => {const Icon = amenityIcons[i]; return <article key={amenity.id}>
          <Icon size={27} strokeWidth={1.5} /><h3>{amenity.title}</h3><p>{amenity.body}</p>
          {amenity.id === 'fitness' ? <a className="text-link" href={listing} target="_blank" rel="noreferrer">View listing details</a> : <button className="text-link" onClick={() => inspect(amenity.id)}>Locate in 3D</button>}
        </article>})}</div>
      </section>
      <Gallery />
      <section id="location" className="location"><div className="shell section location-grid"><div>
        <p className="eyebrow">Charlotte, North Carolina</p><h2>University Research Park</h2>
        <p>10815 David Taylor Drive<br />Charlotte, NC 28262</p>
        <p>The surrounding University area includes UNC Charlotte and retail near Mallard Creek Church Road. Interstate 85 serves the broader area.</p>
        <a className="button dark" href={directions} target="_blank" rel="noreferrer">Open in Google Maps</a>
      </div><iframe title="Interactive map of Three Resource Square" src="https://www.google.com/maps?q=10815%20David%20Taylor%20Drive%2C%20Charlotte%2C%20NC%2028262&z=15&output=embed" loading="lazy" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen /></div></section>
      <Enquiry />
    </main>
    <footer><div className="shell footer-inner"><div><strong>Three Resource Square</strong><span>Independent property demonstration</span></div><span>Powered by <strong>MetaDigi Labs</strong></span></div></footer>
  </>
}
