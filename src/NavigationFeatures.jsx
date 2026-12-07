import {useState} from 'react'
import {Building2,ChevronRight,MapPin,Search,UserRound} from 'lucide-react'

const brokers = [
  {name:'John Christenbury',last:'Christenbury',role:'Executive Vice President',service:'Tenant Representation',phone:'+1 704 330 9988',detail:'Advises office tenants on leasing and workplace decisions in Charlotte.'},
  {name:'Joe Franco',last:'Franco',role:'Executive Vice President',service:'Investor Leasing',phone:'+1 704 331 1241',detail:'Focuses on office leasing and property marketing for owners in the Charlotte market.'},
  {name:'Spencer Hawkins',last:'Hawkins',role:'First Vice President',service:'Tenant Representation',phone:'+1 704 331 1252',detail:'Represents office tenants in Charlotte and across the United States.'},
]
const brokerServices = ['Debt and Structured Finance','Investment Properties','Investor Leasing','Tenant Representation']
const propertyTypes = ['Data Center','Healthcare','Hotel','Industrial and Logistics','Land','Life Sciences','Multifamily','Office','Retail']
const careerPaths = [
  ['Sales & Consulting','Leasing, transactions, and occupier strategy'],
  ['Digital & Technology','Research tools, analytics, and property technology'],
  ['Building Operations & Management','Facilities, maintenance, and workplace operations'],
  ['Project Management','Construction, fit-out, scheduling, and cost'],
  ['Corporate','People, finance, governance, and business operations'],
  ['Investment Management','Portfolio strategy, underwriting, and asset performance'],
  ['Students & Grads','Early-career paths across real estate disciplines'],
]
const serviceSteps = {
  'Invest, Finance & Value':['Compare property facts','Review the neighbourhood','Prepare a property enquiry'],
  'Plan, Lease & Occupy':['Explore floor layouts','Check nearby transport and services','Prepare a leasing enquiry'],
  'Design & Build':['Inspect the exterior','Review the conceptual floor plan','Record layout requirements'],
  'Manage Properties & Portfolios':['Compare both buildings','Review access and location','Record operating requirements'],
  'Energy & Sustainability':['Inspect the building at different times of day','Review access to nearby transit','Record building performance questions'],
}
const matches = (query,...fields) => fields.join(' ').toLowerCase().includes(query.trim().toLowerCase())

function BrokerFinder({initialName='',onExplore}) {
  const [query,setQuery]=useState('')
  const [service,setService]=useState('')
  const [type,setType]=useState('')
  const [sort,setSort]=useState('asc')
  const [selected,setSelected]=useState(initialName)
  const filtered=brokers.filter(broker=>matches(query,broker.name,broker.role,broker.service,'Charlotte') &&
    (!service || broker.service===service) && (!type || type==='Office'))
    .sort((a,b)=>a.last.localeCompare(b.last)*(sort==='asc' ? 1 : -1))

  function reset() {
    setQuery('')
    setService('')
    setType('')
    setSort('asc')
    setSelected('')
  }

  return <section className="directory-tool" aria-label="Broker finder">
    <div className="directory-filters">
      <label>Search brokers<input type="search" placeholder="Name, service, or city" value={query} onChange={event=>setQuery(event.target.value)}/></label>
      <label>Browse by service<select value={service} onChange={event=>setService(event.target.value)}>
        <option value="">All services</option>{brokerServices.map(item=><option key={item}>{item}</option>)}
      </select></label>
      <label>Browse by property type<select value={type} onChange={event=>setType(event.target.value)}>
        <option value="">All property types</option>{propertyTypes.map(item=><option key={item}>{item}</option>)}
      </select></label>
      <label>Sort by<select value={sort} onChange={event=>setSort(event.target.value)}><option value="asc">Last name A–Z</option><option value="desc">Last name Z–A</option></select></label>
    </div>
    <div className="directory-results-heading"><span role="status">{filtered.length} Charlotte {filtered.length===1 ? 'broker' : 'brokers'}</span><button type="button" className="text-link" onClick={reset}>Reset filters</button></div>
    {filtered.length>0 ? <ul className="directory-results">{filtered.map(broker=><li key={broker.name}>
      <button className="directory-result" type="button" aria-expanded={selected===broker.name} onClick={()=>setSelected(selected===broker.name ? '' : broker.name)}>
        <UserRound size={20} aria-hidden="true"/><span><strong>{broker.name}</strong><small>{broker.role} · {broker.service}</small></span><ChevronRight size={17} aria-hidden="true"/>
      </button>
      {selected===broker.name && <div className="directory-profile">
        <p>{broker.detail}</p><p><strong>Office:</strong> Charlotte, NC</p><p><strong>Phone:</strong> {broker.phone}</p>
        <button type="button" className="button dark" onClick={()=>onExplore()}>View Charlotte properties</button>
      </div>}
    </li>)}</ul> : <p>No brokers in this directory match your filters.</p>}
  </section>
}

function PropertyFinder({properties,listings=[],listingSnapshot,onExplore,initialSale,initialName=''}) {
  const [query,setQuery]=useState(initialName)
  const [type,setType]=useState('')
  const [transaction,setTransaction]=useState(initialSale ? 'sale' : '')
  const [sort,setSort]=useState('name')
  const [layout,setLayout]=useState('grid')
  const [selectedId,setSelectedId]=useState('')
  const inventory=listings.length ? listings : properties.map(item=>({...item,propertyType:item.type,dealType:'lease'}))
  const selected=inventory.find(item=>item.id===selectedId)
  const types=[...new Set(inventory.map(item=>item.propertyType))]
  const filtered=inventory.filter(item=>
    (!type || item.propertyType===type) &&
    (transaction==='' || transaction==='lease' && ['lease','sale-lease'].includes(item.dealType) ||
      transaction==='sale' && ['sale','sale-lease'].includes(item.dealType)) &&
    matches(query,item.name,item.address,item.area ?? '')).sort((a,b)=>{
      if(sort==='space') {
        const area=item=>Number((item.space??'').replaceAll(',','').match(/\d+/)?.[0] ?? 0)
        return area(b)-area(a)
      }
      return a.name.localeCompare(b.name)
    })

  if(selected) return <section className="directory-tool listing-detail" aria-label={`${selected.name} listing details`}>
    <button type="button" className="text-link" onClick={()=>setSelectedId('')}>← Back to property listings</button>
    <p className="eyebrow">{selected.propertyType} · {selected.dealType==='sale-lease'?'For sale or lease':`For ${selected.dealType}`}</p>
    <h2>{selected.name}</h2>
    <p>{selected.address}</p>
    <dl>
      {selected.space && <div><dt>Available space</dt><dd>{selected.space}</dd></div>}
      {selected.salePrice && <div><dt>Sale price</dt><dd>{selected.salePrice}</dd></div>}
      {selected.leasePrice && <div><dt>Lease pricing</dt><dd>{selected.leasePrice}</dd></div>}
      {selected.pricing && <div><dt>Pricing</dt><dd>{selected.pricing}</dd></div>}
      {selected.brokers?.length>0 && <div><dt>CBRE contacts shown</dt><dd>{selected.brokers.join(', ')}</dd></div>}
    </dl>
    {selected.highlights?.length>0 && <ul>{selected.highlights.map(item=><li key={item}>{item}</li>)}</ul>}
    {listingSnapshot && <p className="listing-snapshot">{listingSnapshot}</p>}
    {selected.propertyId && <button type="button" className="button dark" onClick={()=>onExplore(selected.propertyId)}>Explore this building in 3D</button>}
  </section>

  return <section className="directory-tool" aria-label="Property finder">
    <div className="directory-filters">
      <label>Search properties<input type="search" placeholder="Name, address, or neighbourhood" value={query} onChange={event=>setQuery(event.target.value)}/></label>
      <label>Transaction type<select value={transaction} onChange={event=>setTransaction(event.target.value)}>
        <option value="">All transaction types</option><option value="lease">Lease enquiries</option><option value="sale">For sale</option>
      </select></label>
      <label>Property type<select value={type} onChange={event=>setType(event.target.value)}><option value="">All property types</option>{types.map(item=><option key={item}>{item}</option>)}</select></label>
      <label>Sort by<select value={sort} onChange={event=>setSort(event.target.value)}><option value="name">Name A–Z</option><option value="space">Largest space first</option></select></label>
    </div>
    <div className="directory-results-heading">
      <span role="status">{filtered.length} {filtered.length===1 ? 'property' : 'properties'}</span>
      <div className="pills" aria-label="Results layout">
        <button type="button" aria-pressed={layout==='grid'} onClick={()=>setLayout('grid')}>Grid</button>
        <button type="button" aria-pressed={layout==='list'} onClick={()=>setLayout('list')}>List</button>
        <button type="button" onClick={()=>{setQuery('');setType('');setTransaction('');setSort('name');setSelectedId('')}}>Reset filters</button>
      </div>
    </div>
    {listingSnapshot && <p className="listing-snapshot">{listingSnapshot}</p>}
    {filtered.length>0 ? <ul className={`property-directory-results ${layout}`}>{filtered.map(item=>{
      const photo=properties.find(property=>property.id===item.propertyId)?.photo
      return <li key={item.id}><button type="button" onClick={()=>setSelectedId(item.id)}>
      {photo && <img src={photo} alt="" loading="lazy"/>}
      <span><strong>{item.name}</strong><small>{item.address}</small><small>{item.propertyType} · {item.dealType==='sale-lease'?'For sale or lease':`For ${item.dealType}`}</small>{item.space && <small>{item.space}</small>}{item.pricing && <small>{item.pricing}</small>}</span><ChevronRight size={18} aria-hidden="true"/>
    </button></li>})}</ul> : <p>{transaction==='sale' ? 'No sale listings match your filters.' : 'No properties match your filters.'}</p>}
  </section>
}

function PropertyComparison({properties,onExplore}) {
  return <section className="directory-tool" aria-label="Charlotte property comparison">
    <h2>Compare Charlotte properties</h2>
    <div className="directory-table-wrap"><table className="directory-table">
      <thead><tr><th scope="col">Property</th><th scope="col">Area</th><th scope="col">Floors</th><th scope="col">Year built</th></tr></thead>
      <tbody>{properties.map(item=><tr key={item.id}><th scope="row"><button className="text-link" type="button" onClick={()=>onExplore(item.id)}>{item.name}</button></th><td>{item.area}</td><td>{item.floorCount}</td><td>{item.built}</td></tr>)}</tbody>
    </table></div>
  </section>
}

function CareerFinder() {
  const [query,setQuery]=useState('')
  const filtered=careerPaths.filter(([label,description])=>matches(query,label,description))
  return <section className="directory-tool" aria-label="Career paths">
    <label>Filter career areas<input type="search" value={query} onChange={event=>setQuery(event.target.value)}/></label>
    <p role="status">{filtered.length} career areas</p>
    {filtered.map(([label,description])=><details key={label}><summary>{label}</summary><p>{description}</p></details>)}
  </section>
}

function OfficeDirectory() {
  const [query,setQuery]=useState('')
  const found=matches(query,'Charlotte North Carolina South Tryon')
  return <section className="directory-tool" aria-label="Office directory">
    <label>Search offices<input type="search" placeholder="City or address" value={query} onChange={event=>setQuery(event.target.value)}/></label>
    {found ? <article className="directory-profile"><MapPin size={20} aria-hidden="true"/><h2>Charlotte office</h2><p>1120 South Tryon Street, Suite 200<br/>Charlotte, NC 28203</p><p>+1 704 376 7979</p></article> : <p role="status">No offices in this directory match your search.</p>}
  </section>
}

export default function NavigationFeatures({topic,section,properties,listings,listingSnapshot,onExplore,onTopic}) {
  if (topic==='Charlotte Office' || topic==='Find a CBRE Office in the United States') return <OfficeDirectory/>
  if (section==='People & Offices') return <BrokerFinder initialName={topic} onExplore={onExplore}/>
  if (section==='Properties' || topic==='Office' || topic==='See All Property Types' || topic==='United States') {
    return <PropertyFinder {...{properties,listings,listingSnapshot}} initialName={section==='Properties'?topic:''} initialSale={/for sale/i.test(topic)} onExplore={onExplore}/>
  }
  if (section==='Insights & Research') return <PropertyComparison properties={properties} onExplore={onExplore}/>
  if (section==='Careers') return <CareerFinder/>
  if (section==='Services') {
    const steps=serviceSteps[topic] ?? ['Compare property information','Review nearby destinations','Prepare your requirements']
    return <section className="directory-tool" aria-label="Property planning checklist">
      <h2>Property planning checklist</h2>
      <ul className="directory-checklist">{steps.map(step=><li key={step}><label><input type="checkbox"/> {step}</label></li>)}</ul>
      <button type="button" className="button dark" onClick={()=>onTopic('Properties for Lease')}><Building2 size={17}/> Browse properties</button>
    </section>
  }
  if (section==='About Us') return <div className="directory-tool"><button type="button" className="button dark" onClick={()=>onTopic('Charlotte Office')}><MapPin size={17}/> Find the Charlotte office</button></div>
  return null
}
