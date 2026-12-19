import * as T from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export function build(scene){
 const graphite=0x303946,top=0x495362,steel=0x677384,ink=0x0b111a;
 const mats=new Map(), geos=new Map();
 function mesh(p,g,c,x,y,z){
  if(!c.isMaterial&&!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,metalness:.22,roughness:.63}));
  const o=new T.Mesh(g,c.isMaterial?c:mats.get(c));o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;p.add(o);return o
 }
 function box(p,w,h,d,c,x=0,y=0,z=0,r=.018){
  const k=[w,h,d,r].join();if(!geos.has(k))geos.set(k,new RoundedBoxGeometry(w,h,d,1,r));
  return mesh(p,geos.get(k),c,x,y,z)
 }
 function cyl(p,r,h,c,x,y,z){return mesh(p,new T.CylinderGeometry(r,r,h,56),c,x,y,z)}
 function rod(p,a,b,r,c){
  const A=new T.Vector3(...a),B=new T.Vector3(...b),D=B.clone().sub(A);
  const o=mesh(p,new T.CylinderGeometry(r,r,D.length(),10),c,...A.lerp(B,.5).toArray());
  o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),D.normalize());return o
 }
 const group=p=>{const g=new T.Group();p.add(g);return g}
 const units=Array.from({length:5},()=>group(scene));
 function base(p,w){
  const a=group(p);a.rotation.y=Math.PI/4;
  box(a,w-.16,.12,w-.16,ink,0,.08,0,.05);
  box(a,w,.35,w,graphite,0,.29,0,.07);
  box(a,w-.02,.055,w-.02,top,0,.465,0,.024);
  for(const dx of [-1,1])for(const dz of [-1,1]){
   const u=(w/2-.145)*dx,v=(w/2-.145)*dz;
   cyl(a,.05,.023,ink,u,.496,v);cyl(a,.038,.021,steel,u,.504,v);box(a,.047,.006,.009,ink,u,.516,v)
  }
  for(let j=0;j<4;j++){
   const wall=group(a);wall.rotation.y=j*Math.PI/2;
   for(let i=-3;i<=3;i++)box(wall,.034,.135,.012,ink,i*.072,.305,w/2,.005);
   for(const i of [-1,1])box(wall,.18,.09,.012,ink,i*(w*.32),.23,w/2,.006)
  }
  return a
 }
 const [guard,event,watch,s3,db]=units;
 const chip=base(guard,2.24);
 box(chip,1.87,.11,1.87,ink,0,.54,0,.05);
 box(chip,1.77,.13,1.77,steel,0,.637,0,.06);
 box(chip,1.72,.09,1.72,graphite,0,.707,0,.045);
 for(let j=0;j<4;j++){
  const edge=group(chip);edge.rotation.y=j*Math.PI/2;
  for(let i=-4;i<=4;i++)box(edge,.075,.041,.153,ink,i*.135,.501,1,.008)
 }
 const lambda=new T.Shape();lambda.moveTo(-.39,-.57);
 for(const [x,y] of [[-.07,-.57],[.31,.14],[.44,.14],[.44,.32],[.19,.32],[.01,-.03],[-.21,.32],[-.43,.32],[-.1,-.24],[-.18,-.39],[-.39,-.39]])lambda.lineTo(x,y);
 const logo=mesh(guard,new T.ExtrudeGeometry(lambda,{depth:.063,bevelSize:.012,bevelThickness:.01,bevelSegments:2}),new T.MeshStandardMaterial({color:0xff8c12,emissive:0x813400}),0,.776,-.225);
 logo.rotation.x=-Math.PI/2;logo.scale.y=-1;
 base(event,1.62);
 const e=group(event);e.rotation.y=Math.PI/4;
 for(let i=0;i<8;i++){
  const x=(i&1)?.377:-.377,y=(i&2)?1.57:.77,z=(i&4)?.377:-.377;
  box(e,.275,.275,.275,0x9587c9,x,y,z,.021);
  if(x<0)rod(e,[x,y,z],[-x,y,z],.036,steel);
  if(z<0)rod(e,[x,y,z],[x,y,-z],.036,steel);
  if(y<1)rod(e,[x,y,z],[x,1.57,z],.036,steel)
 }
 base(watch,1.62);
 const w=group(watch);w.rotation.y=-.52;
 box(w,.8,.065,.47,ink,0,.54,0);box(w,.26,.42,.19,graphite,0,.74,0);
 box(w,1.47,1.03,.21,graphite,0,1.36,0,.061);
 box(w,1.303,.872,.029,ink,0,1.36,.109);
 for(let i=-5;i<=5;i++)box(w,.006,.86,.006,0x344054,i*.115,1.36,.126);
 for(let i=-3;i<=3;i++)box(w,1.29,.006,.006,0x344054,0,1.36+i*.115,.126);
 const pts=[0,.15,.07,.32,.16,.22,.02,.1,.32,.38,.16,.24,.08,.31];
 const pink=new T.MeshBasicMaterial({color:0xc45386});
 for(let i=1;i<pts.length;i++)rod(w,[-.64+(i-1)*.098,1.14+pts[i-1],.143],[-.64+i*.098,1.14+pts[i],.143],.02,pink);
 const shell=new T.MeshStandardMaterial({color:0x10452e,roughness:.68,metalness:.13});
 const cap=new T.MeshStandardMaterial({color:0x286449,roughness:.55});
 base(s3,1.68);
 cyl(s3,.681,1.21,shell,0,1.13,0);
 for(let i=0;i<32;i++){
  const a=i*Math.PI/16;
  box(s3,.025,1.12,.038,shell,.68*Math.sin(a),1.13,.68*Math.cos(a),.005).rotation.y=a
 }
 for(let y of [.58,1.73])cyl(s3,.733,.117,cap,0,y,0);
 cyl(s3,.72,.024,shell,0,1.67,0);
 const white=new T.MeshBasicMaterial({color:0xeffffa});
 for(const [x,y] of [[0,1.31],[-.135,1.095],[.135,1.095]]){
  const line=(a,b)=>rod(s3,[x+a[0],y+a[1],.717],[x+b[0],y+b[1],.717],.009,white);
  const path=[[0,.15],[.129,.075],[.129,-.075],[0,-.15],[-.129,-.075],[-.129,.075],[0,.15]];
  path.slice(1).forEach((p,i)=>line(path[i],p));for(let j of [1,3,5])line([0,0],path[j])
 }
 const stack=base(db,1.68);
 const blue=new T.MeshBasicMaterial({color:0x4baffc});
 for(let i=0;i<3;i++){
  const y=.72+i*.373;
  box(stack,1.19,.16,1.19,ink,0,y-.138,0,.055);
  box(stack,1.38,.336,1.38,graphite,0,y,0,.129);
  box(stack,1.27,.038,1.27,top,0,y+.152,0,.016);
  box(stack,.19,.037,.013,blue,.19,y,.691)
 }
 for(let i=0;i<3;i++)mesh(db,new T.CylinderGeometry(.21,.21,.047,6),new T.MeshStandardMaterial({color:0x399fee,emissive:0x0a3264}),0,1.658+i*.089,0);
 return {units,paint:bad=>{shell.color.setHex(bad?0x972e31:0x10452e);cap.color.setHex(bad?0xf2604e:0x286449)}}
}
