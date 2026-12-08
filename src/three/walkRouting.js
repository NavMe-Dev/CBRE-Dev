export function createWalkRoute(canWalk) {
  function clearLine(x,z,toX,toZ) {
    const steps=Math.max(1,Math.ceil(Math.hypot(toX-x,toZ-z)/.16))
    for(let i=1;i<=steps;i++) if(!canWalk(x+(toX-x)*i/steps,z+(toZ-z)*i/steps)) return false
    return true
  }

  return function route(from,destination) {
    const {x,z}=destination
    if(clearLine(from.x,from.z,x,z)) return [[x,z]]
    const step=.5
    const key=(cx,cz)=>`${cx},${cz}`
    const roots=[]
    for(let dx=-1;dx<=1;dx++) for(let dz=-1;dz<=1;dz++) {
      const cx=Math.round(from.x/step)+dx, cz=Math.round(from.z/step)+dz
      if(clearLine(from.x,from.z,cx*step,cz*step)) roots.push({cx,cz})
    }
    const visited=new Set(roots.map(({cx,cz})=>key(cx,cz)))
    for(let index=0;index<roots.length;index++) {
      const node=roots[index], nx=node.cx*step, nz=node.cz*step
      if(Math.hypot(nx-x,nz-z)<.85 && clearLine(nx,nz,x,z)) {
        const points=[[x,z]]
        for(let parent=node;parent;parent=parent.parent) points.unshift([parent.cx*step,parent.cz*step])
        const segments=[]
        let current=[from.x,from.z]
        for(let i=0;i<points.length;) {
          let last=i
          while(last+1<points.length && clearLine(...current,...points[last+1])) last++
          current=points[last]
          segments.push(current)
          i=last+1
        }
        return segments
      }
      for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        const cx=node.cx+dx, cz=node.cz+dz, id=key(cx,cz)
        if(visited.has(id) || !clearLine(nx,nz,cx*step,cz*step)) continue
        visited.add(id)
        roots.push({cx,cz,parent:node})
      }
    }
    return []
  }
}
