// Model coordinates in metres for the reusable conceptual office. Each plan uses these same collision boundaries.
export const rooms = [
  {id:'arrival',label:'Arrival',x:0,z:4.35,yaw:0,detail:'Glazed arrival and a clear view toward the reception area.'},
  {id:'reception',label:'Reception',x:0,z:1.7,yaw:.12,detail:'An illustrative reception desk and waiting area.'},
  {id:'workplace',label:'Workplace',x:-4.25,z:-2.8,yaw:.92,detail:'A sample office arrangement showing shared workstations.'},
  {id:'meeting',meeting:true,label:'Meeting room',x:4.05,z:-2.8,yaw:-.65,detail:'A sample meeting space with perimeter glazing and a conference table.'},
]
export const fixedWalls = [
  [0,-6.05,16.25,.18],[-8.05,0,.18,12],[8.05,0,.18,12],[0,6.05,16.25,.18],
  [-2.25,-4.95,.16,2.2],[-2.25,-.94,.16,2.1],
  [2.25,-4.95,.16,2.2],[2.25,-.94,.16,2.1],
]
export const objects = [
  [-4.8,2.8,2.8,1.12],[4.85,2.65,2.9,1.05],
  [3.95,4.45,1.25,.63],[-4.65,4.37,1.16,.62],
  [-5.75,-4.4,2.74,.92],[-5.75,-1.25,2.74,.92],
  [5.95,-2.7,2.04,1.1],[7.15,-5.3,1.04,.68],[-7.2,5.1,.6,.6],[7.2,5.1,.6,.6],
]
