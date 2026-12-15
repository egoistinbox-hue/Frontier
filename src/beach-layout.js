/** Campaign geometry stays in metres; vehicles have not been enlarged. */
export const BATTLEFIELD=Object.freeze({width:400,start:94,shore:78,finish:-1120,minX:-200,maxX:200});
export const CHECKPOINTS=Object.freeze([
 {id:1,z:-110,name:'Shingle breach',label:'SHINGLE LINE'},
 {id:2,z:-300,name:'Battery approach',label:'BATTERY APPROACH'},
 {id:3,z:-500,name:'Trench crossroads',label:'CROSSROADS'},
 {id:4,z:-700,name:'Ridge redoubt',label:'RIDGE REDOUBT'},
 {id:5,z:-900,name:'Inner defenses',label:'INNER DEFENSES'},
 {id:6,z:-1120,name:'Command seawall',label:'COMMAND WALL'},
].map(c=>Object.freeze({...c,captureZ:c.z+(c.id===6?9:-9)})));
export const LANE_CENTERS=Object.freeze([-56,0,56]);
export function sectorAt(z){return Math.min(5,Math.max(0,CHECKPOINTS.findIndex(c=>z>c.z-10)===-1?5:CHECKPOINTS.findIndex(c=>z>c.z-10)));}
export const SECTORS=Object.freeze(CHECKPOINTS.map((cp,i)=>Object.freeze({index:i,front:i?CHECKPOINTS[i-1].z-12:78,end:cp.z,center:((i?CHECKPOINTS[i-1].z:78)+cp.z)/2})));
export function laneOffset(z){
 if(z>78||z< -1120)return 0;
 const s=SECTORS[sectorAt(z)],length=s.front-s.end,u=Math.max(0,Math.min(1,(s.front-z)/length));
 // Continuous open turns; every checkpoint gateway returns to the lane centre.
 const p=[[0,0],[.12,0],[.28,-14],[.40,-14],[.55,14],[.67,14],[.82,-10],[.91,-10],[1,0]];
 for(let i=1;i<p.length;i++)if(u<=p[i][0]){const t=(u-p[i-1][0])/(p[i][0]-p[i-1][0]);return p[i-1][1]+(p[i][1]-p[i-1][1])*t*t*(3-2*t);}
 return 0;
}
export const laneX=(base,z)=>base+laneOffset(z);
export const laneHeading=(base,z)=>Math.atan2(laneX(base,z-.3)-laneX(base,z+.3),.6);
function segment(a,b,sector,id){const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);return {id,sector,x:(a[0]+b[0])/2,z:(a[1]+b[1])/2,hx:length/2,hz:3.5,yaw:-Math.atan2(dz,dx),length,height:2.65,type:'parapet',from:a,to:b};}
export const DEFENSE_RUNS=[];
export const MAZE_BARRIERS=(()=>{
 const out=[];
 for(const s of SECTORS){
  const d=s.front-s.end;
  // Each transverse row is a connected angled defensive line, broken only at wide gates.
  for(const [row,f] of [.31,.60,.86].entries()){
   const z=s.front-d*f,offset=laneOffset(z),gaps=LANE_CENTERS.map(x=>[x+offset-12,x+offset+12]);let left=-132;
   for(const [a,b] of [...gaps,[132,132]]){
    if(a>left+2){const mid=(left+a)/2,bend=(row%2?1:-1)*6;
     const points=[[left,z],[mid-2,z+bend],[a,z]];DEFENSE_RUNS.push({sector:s.index,points});
     for(let j=1;j<points.length;j++)out.push(segment(points[j-1],points[j],s.index,`sector-${s.index}-wall-${out.length}`));
    }left=b;
   }
  }
  // Real checkpoint walls: three passable vehicle gates, with a solid final command wall.
  const gaps=s.index===5?[]:LANE_CENTERS.map(x=>[x-14,x+14]);let left=-204;
  for(const [a,b] of [...gaps,[204,204]]){if(a>left){const wall=segment([left,s.end],[a,s.end],s.index,`checkpoint-${s.index}-${left}`);out.push({...wall,height:3.4,type:'checkpoint'});}left=b;}
  // Long flank fortifications and return corridors form sizeable connected redoubts.
  for(const side of [-1,1]){
   const x=side*(146+(s.index%2)*6),points=[[side*108,s.front-18],[x,s.front-31],[x+side*8,s.center+8],[x,s.end+29],[side*111,s.end+15]];
   DEFENSE_RUNS.push({sector:s.index,points});for(let j=1;j<points.length;j++)out.push(segment(points[j-1],points[j],s.index,`flank-${s.index}-${side}-${j}`));
  }
 }
 return Object.freeze(out.map(Object.freeze));
})();
Object.freeze(DEFENSE_RUNS);
export const SAND_MOUNDS=Object.freeze(SECTORS.flatMap(s=>[
 {x:-94,z:s.front-22,rx:15,rz:11,h:3.8},{x:96,z:s.front-12,rx:18,rz:9,h:3.2},
 {x:-108,z:s.center+10,rx:11,rz:20,h:4.5},{x:110,z:s.center-22,rx:13,rz:16,h:4.0},
 {x:-166,z:s.end+36,rx:18,rz:12,h:5.5},{x:165,z:s.end+25,rx:16,rz:16,h:5.0},
].map(m=>Object.freeze({...m,sector:s.index}))));
export function moundHeight(x,z){let y=0;for(const m of SAND_MOUNDS){if(Math.abs(x-m.x)>m.rx||Math.abs(z-m.z)>m.rz)continue;const d=((x-m.x)/m.rx)**2+((z-m.z)/m.rz)**2;if(d<1)y+=m.h*(1-d)**2;}return y;}
export const PILLBOXES=Object.freeze(SECTORS.flatMap(s=>[-1,1].map(side=>Object.freeze({x:side*148,z:s.center-5,hx:5,hz:4.5,height:3,sector:s.index}))));
export const BUNKER_POSITIONS=Object.freeze(CHECKPOINTS.flatMap((cp,sector)=>[-95,0,95].map(x=>Object.freeze({x,z:cp.z-30,sector}))));
export function staticBoxes(heightAt){return [...MAZE_BARRIERS,...PILLBOXES].map(b=>({...b,y:heightAt(b.x,b.z)+b.height/2,hy:b.height/2}));}
export function insideBarrier(x,z,pad=1.2){
 return [...MAZE_BARRIERS,...PILLBOXES].some(b=>{const dx=x-b.x,dz=z-b.z,c=Math.cos(b.yaw||0),s=Math.sin(b.yaw||0),lx=dx*c-dz*s,lz=dx*s+dz*c;return Math.abs(lx)<b.hx+pad&&Math.abs(lz)<b.hz+pad;});
}

export function ridgeHeight(z){let h=0;for(const cp of CHECKPOINTS){const d=Math.abs(z-(cp.z-34))/39;if(d<1)h+=2.8*(1-d*d)**2;}return h;}
