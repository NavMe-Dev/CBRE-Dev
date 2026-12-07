import {useEffect,useId,useRef,useState} from 'react'
import {ArrowLeft,ChevronDown,ChevronRight,Globe2,Menu,Search,X} from 'lucide-react'
import NavigationFeatures from './NavigationFeatures'

const sections = [
  {
    title:'Services',
    summary:'Real estate advisory, leasing, design and operations for owners and occupiers.',
    groups:[
      ['Needs',[
        'Invest, Finance & Value',
        'Plan, Lease & Occupy',
        'Design & Build',
        'Manage Properties & Portfolios',
        'Transform Business Outcomes',
        'Energy & Sustainability',
        'View All Services',
      ]],
      ['Property Types',[
        'Office',
        'Retail',
        'Industrial',
        'Multifamily',
        'Hotels',
        'See All Property Types',
      ]],
      ['Industries',[
        'Data Center',
        'Life Sciences',
        'Banking & Financial Services',
        'Tech, Media & Telecommunications',
        'Healthcare',
        'See All Industries',
      ]],
    ],
  },
  {
    title:'Insights & Research',
    summary:'Commercial real estate research, market trends and analysis.',
    groups:[
      ['Research',[
        'Market Reports',
        'U.S. Market Outlook',
        'Global Office Rent Tracker',
      ]],
      ['Perspectives',[
        'Latest Insights',
        'The Weekly Take',
      ]],
    ],
  },
  {
    title:'Properties',
    summary:'Browse commercial properties for lease and sale, or explore the Charlotte portfolio.',
    groups:[
      ['For Lease',[
        'Properties for Lease',
        'Charlotte Property Explorer',
      ]],
      ['For Sale',[
        'Properties for Sale',
        'Investment Properties for Sale',
      ]],
    ],
  },
  {
    title:'People & Offices',
    summary:'Find a commercial real estate professional or a local office.',
    groups:[
      ['People',[
        'Find a Broker in the United States',
        'Find a CBRE Employee',
        'John Christenbury',
      ]],
      ['Office Locations',[
        'Find a CBRE Office in the United States',
        'Charlotte Office',
      ]],
    ],
  },
  {
    title:'Careers',
    summary:'Explore roles in commercial real estate and learn about working at CBRE.',
    groups:[
      ['Working at CBRE',[
        'Interview Accommodations',
        'FAQs',
        'Our Benefits',
        'Our Values-Driven Culture',
        'Military',
        'Search Jobs',
      ]],
      ['Career Opportunities',[
        'Sales & Consulting',
        'Digital & Technology',
        'Building Operations & Management',
        'Project Management',
        'Corporate',
        'Investment Management',
        'Students & Grads',
      ]],
      ['Learn More',[
        'Careers Blog',
        'Join our Talent Community',
        'Meet Our Leaders',
        'Our Culture',
        'What We Do',
      ]],
    ],
  },
  {
    title:'About Us',
    summary:'Learn about the company, its leadership and its approach to commercial real estate.',
    groups:[
      ['Company',[
        'Global Executive Leadership',
        'Board of Directors',
        'Newsroom',
      ]],
      ['Business',[
        'Corporate Responsibility',
        'Investor Relations',
        'Data & Technology',
      ]],
      ['Culture & Partners',[
        'Culture & History',
        'Supply Chain',
      ]],
    ],
  },
]
const regions = {
  title:'Country or region',
  groups:[['Regions',[
    'United States','Canada','United Kingdom',
  ]]],
}

const topicDescriptions = {
  'Invest, Finance & Value':'Evaluate a property using its income, comparable transactions, asset condition, and financing costs.',
  'Plan, Lease & Occupy':'Compare floor layouts, workplace needs, access, parking, and lease terms before selecting a space.',
  'Design & Build':'A fit-out plan brings together the floor layout, building systems, approvals, and construction schedule.',
  'Manage Properties & Portfolios':'Operating budgets, maintenance schedules, and lease milestones help owners plan across multiple buildings.',
  'Transform Business Outcomes':'A workplace strategy connects real estate decisions to how teams use space and how the business operates.',
  'Energy & Sustainability':'Energy use, lighting, ventilation, and equipment schedules all influence how a building performs.',
  Office:'Explore the floor layouts, amenities, and surrounding areas of the two Charlotte office buildings in this portfolio.',
  Retail:'Access, storefront visibility, foot traffic, and parking shape how a retail location serves customers.',
  Industrial:'Clear height, loading access, truck circulation, and proximity to major routes are important in industrial property.',
  Multifamily:'Residential property evaluation typically includes unit mix, occupancy, resident amenities, and operating costs.',
  Hotels:'Room mix, location, access, and operating performance help define a hotel property.',
  'Data Center':'Power availability, redundancy, cooling, and network connectivity are essential site considerations.',
  'Life Sciences':'Lab and research facilities often require specialist ventilation, utility capacity, and flexible work areas.',
  'Banking & Financial Services':'Financial workplaces may need secure areas, resilient building systems, and reliable connectivity.',
  'Tech, Media & Telecommunications':'Connectivity, power capacity, and flexible workspaces are common considerations for technology and media occupiers.',
  Healthcare:'Clinical property planning involves accessibility, patient circulation, and specialist facilities.',
  'Market Reports':'Vacancy, leasing activity, net absorption, and asking rents help explain how an office market is changing.',
  'U.S. Market Outlook':'National trends can provide context. Compare them with local office supply, tenant demand, and building quality.',
  'Global Office Rent Tracker':'Office rent comparisons depend on what is included. Compare quoted rent, incentives, and operating expenses on the same basis.',
  'Latest Insights':'Use local property facts and neighbourhood context when assessing an office location.',
  'The Weekly Take':'Discussion topics include how financing, workplace decisions, and changing occupier demand affect commercial real estate.',
  'Properties for Lease':'Browse 13 locally captured listings associated with John Christenbury; availability and terms may have changed.',
  'Properties for Sale':'Browse locally captured sale listing details. Availability and terms may have changed since capture.',
  'Investment Properties for Sale':'Use the property facts and location views for initial research. Current investment sale inventory is not listed here.',
  'Find a Broker in the United States':'The Charlotte portfolio features John Christenbury, whose work focuses on tenant representation.',
  'Find a CBRE Employee':'This explorer features John Christenbury. The home page includes his professional introduction.',
  'John Christenbury':'John Christenbury is an Executive Vice President in CBRE Tenant Representation, based in Charlotte, North Carolina.',
  'Find a CBRE Office in the United States':'The portfolio in this explorer is focused on Charlotte, North Carolina.',
  'Charlotte Office':'The two buildings in this explorer sit in the University Research Park and Northlake areas of Charlotte.',
  'Search Jobs':'This explorer includes career-area information. It does not host live vacancies or accept applications.',
  'Interview Accommodations':'Interview accommodations are adjustments to a hiring process. Use the contact instructions in the job posting or interview invitation.',
  FAQs:'This explorer covers career areas and the local property portfolio. Application status, compensation, and hiring timelines depend on the role.',
  'Our Benefits':'Benefits vary by position and location and should be confirmed during the hiring process.',
  'Sales & Consulting':'Sales and consulting roles commonly work with clients on leasing, transactions, workplace strategy, or market analysis.',
  'Digital & Technology':'Technology roles can support products, analytics, operations, and the systems used to manage real estate.',
  'Building Operations & Management':'Building operations covers facilities, maintenance, and the day-to-day performance of workplaces.',
  'Project Management':'Project management teams coordinate scope, schedule, cost, and delivery across construction and fit-outs.',
  Corporate:'Corporate functions support the people, finances, systems, and governance behind real estate work.',
  'Investment Management':'Investment management work includes research, asset strategy, portfolio construction, and performance monitoring.',
  'Students & Grads':'Early-career roles can introduce graduates and students to brokerage, research, operations, or project delivery.',
  'View All Services':'Explore advisory, finance, leasing, project delivery, operations, and sustainability from the Services menu.',
  'See All Property Types':'The Property Types menu covers office, retail, industrial, multifamily, and hospitality. The Charlotte tour focuses on office buildings.',
  'See All Industries':'Real estate needs differ across data centers, research, healthcare, financial services, and technology. Browse the industry topics in the Services menu.',
  'Our Values-Driven Culture':'Workplace culture shapes how teams share responsibility, serve clients, and make decisions.',
  Military:'Skills in operations, logistics, leadership, and planning can carry over from military service to commercial real estate roles.',
  'Careers Blog':'Explore the career topics here for examples of work in consulting, facilities, technology, and project management.',
  'Join our Talent Community':'Browse career areas to identify roles that fit your interests. This site does not collect candidate registrations.',
  'Meet Our Leaders':'Leadership in commercial real estate spans advisory, operations, investment, technology, and corporate functions.',
  'Our Culture':'Commercial real estate work brings together clients, property teams, specialists, and local communities.',
  'What We Do':'Commercial real estate work includes advising occupiers and investors, managing properties, and delivering projects.',
  'Global Executive Leadership':'Executive leadership oversees the business areas that deliver advisory, investment, property, and workplace services.',
  'Board of Directors':'A board oversees company strategy, leadership, risk, and governance on behalf of shareholders.',
  Newsroom:'Explore the property pages for the Charlotte portfolio information available on this site.',
  'Corporate Responsibility':'Corporate responsibility in real estate includes energy performance, safe workplaces, and relationships with communities and suppliers.',
  'Investor Relations':'Investor relations communicates company performance, strategy, and public disclosures to investors.',
  'Data & Technology':'Property teams use mapping, building records, and market data to compare sites and communicate decisions.',
  'Culture & History':'The local property views bring together building history, architecture, and neighbourhood context.',
  'Supply Chain':'Property operations rely on suppliers for maintenance, cleaning, equipment, materials, and fit-outs.',
  'United States':'The properties featured here are in Charlotte, North Carolina.',
  Canada:'The current portfolio covers Charlotte, North Carolina. Canadian listings are not included.',
  'United Kingdom':'The current portfolio covers Charlotte, North Carolina. UK listings are not included.',
}

function ResourceItem({label,onSelect}) {
  return <button type="button" onClick={()=>onSelect(label)}>{label}<ChevronRight size={15} aria-hidden="true"/></button>
}

export default function SiteNavigation({onHome,onBack,onExplore,properties=[],listings=[],listingSnapshot='',credit=false}) {
  const [menu,setMenu] = useState(false)
  const [active,setActive] = useState(null)
  const [query,setQuery] = useState('')
  const [topic,setTopic] = useState('')
  const root = useRef(null)
  const panelRef = useRef(null)
  const destination = useRef(null)
  const trigger = useRef(null)
  const panelId = useId()
  const menuButton = useRef(null)
  const panel = active==='region' ? regions : sections[active]
  const terms = query.trim().toLowerCase()
  const results = terms ? [...new Set(sections.flatMap(section=>[section.title,...section.groups.flatMap(([,labels])=>labels)]))]
    .filter(label=>label.toLowerCase().includes(terms)) : []
  const topicSection = sections.find(section=>section.title===topic || section.groups.some(([,labels])=>labels.includes(topic)))
  const topicDescription = topicDescriptions[topic] ?? topicSection?.summary


  useEffect(()=>{
    if ((!menu && active===null) || topic) return
    if (active===null) root.current?.querySelector('.site-navigation-links button')?.focus({preventScroll:true})
    else if (active!=='search') panelRef.current?.focus({preventScroll:true})
    function dismiss(event) {
      if (!root.current?.contains(event.target)) {setActive(null);setMenu(false)}
    }
    function escape(event) {
      if (event.key!=='Escape') return
      event.preventDefault()
      setActive(null)
      setMenu(false)
      const focusTarget = menu ? menuButton.current : trigger.current
      focusTarget?.focus()
    }
    document.addEventListener('pointerdown',dismiss)
    document.addEventListener('keydown',escape,true)
    return ()=>{
      document.removeEventListener('pointerdown',dismiss)
      document.removeEventListener('keydown',escape,true)
    }
  },[active,topic,menu])

  useEffect(()=>{
    const dialog = destination.current
    if (topic) {
      if (!dialog.open) dialog.showModal()
      dialog.scrollTop=0
      dialog.querySelector('h1')?.focus({preventScroll:true})
    } else if (dialog.open) dialog.close()
  },[topic])

  function toggle(event,section) {
    trigger.current = event.currentTarget
    setTopic('')
    setActive(active===section ? null : section)
    if (section==='search') setQuery('')
  }

  function close() {
    setActive(null)
    setTopic('')
    setMenu(false)
    const focusTarget = menu ? menuButton.current : trigger.current
    focusTarget?.focus()
  }

  function browseProperties(propertyId) {
    close()
    onExplore(propertyId)
  }

  function selectTopic(label) {
    if (label==='Charlotte Property Explorer') browseProperties()
    else setTopic(label)
  }

  return <header className="site-navigation" ref={root}>
    <div className="site-navigation-identity">
      {onBack && <button className="site-navigation-back" type="button" title="Back" aria-label="Back" onClick={onBack}><ArrowLeft size={19}/></button>}
      <a className="site-navigation-brand" href="/" onClick={onHome ? event=>{event.preventDefault();onHome()} : undefined}>
        <img src="/images/cbre.svg" alt="CBRE"/><span>Property Explorer</span>
      </a>
    </div>
    {credit && <span className="site-navigation-credit">Presented by MetaDigi Labs Inc.</span>}
    <nav id={`${panelId}-links`} data-open={menu && active===null} className="site-navigation-links" aria-label="Main navigation">
      {sections.map(({title},index)=><button key={title} aria-expanded={active===index}
        aria-controls={active===index ? panelId : undefined} onClick={event=>toggle(event,index)}>
        {title}<ChevronDown size={13} aria-hidden="true"/>
      </button>)}
    </nav>
    <div className="site-navigation-tools">
      <button ref={menuButton} type="button" className="site-navigation-menu" aria-label={menu ? 'Close menu' : 'Open menu'} aria-expanded={menu} aria-controls={`${panelId}-links`} onClick={()=>{setMenu(!menu);setActive(null)}}>{menu ? <X size={21}/> : <Menu size={21}/>}</button>
      <button aria-label="Country or region" aria-expanded={active==='region'} aria-controls={active==='region' ? panelId : undefined} onClick={event=>toggle(event,'region')}><Globe2 size={17}/> US</button>
      <button aria-label="Search navigation" aria-expanded={active==='search'} aria-controls={active==='search' ? panelId : undefined} onClick={event=>toggle(event,'search')}><Search size={19}/></button>
    </div>
    {active!==null && !topic && <section id={panelId} ref={panelRef} tabIndex={-1} className="site-navigation-dropdown" aria-label={panel?.title ?? 'Search navigation'}>
      <button className="site-navigation-close" aria-label="Close navigation" onClick={close}><X size={19}/></button>
      <div className="site-navigation-intro">
        <h2>{panel?.title ?? 'Search'}</h2>
        {panel?.summary && <p>{panel.summary}</p>}
        {panel?.summary && !topic && <button type="button" onClick={()=>selectTopic(panel.title)}>Overview <ChevronRight size={15}/></button>}
      </div>
      {panel ? <div className="site-navigation-groups">
        {panel.groups.map(([heading,items])=><section key={heading} className="site-navigation-group">
          <h3>{heading}</h3>
          <ul>{items.map(item=><li key={item}><ResourceItem label={item} onSelect={selectTopic}/></li>)}</ul>
        </section>)}
      </div> : <div className="site-navigation-search">
        <label>Find a topic<input type="search" autoFocus value={query} onChange={event=>setQuery(event.target.value)} placeholder="Search services, properties, or careers"/></label>
        {results.length>0 ? <ul>{results.map(item=><li key={item}><ResourceItem label={item} onSelect={selectTopic}/></li>)}</ul> : query.trim() && <p role="status">No matching links.</p>}
      </div>}
    </section>}
    <dialog ref={destination} className="navigation-destination" aria-labelledby={`${panelId}-destination`} onClose={()=>setTopic('')}>
      {topic && <article aria-label={topic}>
        <header className="navigation-destination-header">
          <button type="button" className="button" onClick={()=>setTopic('')}><ArrowLeft size={17}/> Back to {panel?.title ?? 'search'}</button>
          <button type="button" className="site-navigation-close" aria-label="Close navigation" onClick={close}><X size={19}/></button>
          <h1 id={`${panelId}-destination`} tabIndex={-1}>{topic}</h1>
          {topicDescription && <p>{topicDescription}</p>}
        </header>
        <NavigationFeatures key={topic} {...{topic,properties,listings,listingSnapshot}} section={topicSection?.title} onExplore={browseProperties} onTopic={selectTopic}/>
        {topicSection?.title===topic && <div className="destination-related">
          {topicSection.groups.map(([heading,items])=><section key={heading} className="site-navigation-group"><h2>{heading}</h2>
            <ul>{items.map(item=><li key={item}><ResourceItem label={item} onSelect={selectTopic}/></li>)}</ul>
          </section>)}
        </div>}
      </article>}
    </dialog>
  </header>
}
