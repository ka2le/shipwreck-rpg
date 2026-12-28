import * as T from 'three';
import { Geo, Rand, lerp, smooth, TAU } from '../valley-01/util.js';
import { mineral, stoneShape } from '../valley-sword-01/environment/valley/mineral.js';
import { width, start, end, path, ground, angle, lip, top, vertical } from '../looped-hill-01/profile.js';

const {abs}=Math;

// Work in the unrolled hillside, so the gravel, veins of clay and leaf
// litter stay the same size as the walker goes around the bend.
function trailMaterial(tex) {
  const mat=new T.MeshLambertMaterial({vertexColors:true,map:tex.earth});
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{moss:{value:tex.moss},litter:{value:tex.litter},
      relief:{value:tex.litterN},grain:{value:tex.noise}});
    shader.fragmentShader='uniform sampler2D moss,litter,relief,grain;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec2 st=vMapUv;
        vec4 speck=texture2D(grain,st*.098);
        vec2 uv=st*.79+speck.gb*.32;
        vec4 dirt=texture2D(map,uv), grit=texture2D(map,uv.yx*2.35);
        vec4 mossy=texture2D(moss,uv*1.53);
        vec4 dead=texture2D(litter,st*.43);
        vec2 veins=texture2D(relief,st*.43).gb;
        float turf=smoothstep(.35,.71,vColor.x+(speck.g-.5)*.81+(mossy.a-.45)*.55-(grit.a-.44)*.37);
        float drift=smoothstep(.53,.73,dead.a+.28*(speck.r-.43)+.24*vColor.z);
        vec3 clay=mix(vec3(.047,.025,.013),vec3(.39,.228,.106),dirt.r*.77+grit.r*.52);
        clay*=.65+.65*grit.a+.32*speck.g;
        vec3 green=mix(vec3(.009,.027,.014),mix(vec3(.085,.18,.04),vec3(.232,.275,.047),speck.b),mossy.r);
        vec3 floorColour=mix(clay,green,turf);
        diffuseColor.rgb=mix(floorColour,dead.rgb*vec3(1.43,1.19,.88),drift)*vColor.y;
        vec2 bumps=mix(mix((dirt.gb-.5)*1.6+(grit.gb-.5)*1.04,(mossy.gb-.5)*1.68,turf),2.*veins-1.,drift);
        diffuseColor.rgb*=clamp(.99+dot(bumps,vec2(.26,.47)),.63,1.4);
      `)
      .replace('#include <color_fragment>','')
      .replace('#include <normal_fragment_maps>',`
        vec3 p=-vViewPosition;
        vec3 b=cross(dFdy(p),normal), a=cross(normal,dFdx(p));
        vec2 u=dFdx(st),v=dFdy(st);
        vec3 tangent=b*u.x+a*v.x, bitangent=b*u.y+a*v.y;
        float scale=inversesqrt(max(max(dot(tangent,tangent),dot(bitangent,bitangent)),1.e-16));
        normal=normalize(normal+scale*(tangent*bumps.x+bitangent*bumps.y));
      `);
  };
  return mat;
}

export function formation({root,noise,mats,tex},trunks,foliage) {
  const r=Rand(672), rows=483, cols=97;
  const g=new Geo({color:3}), points=[];
  const X=i=>width*(i*2/(cols-1)-1), S=j=>lerp(start,end,j/(rows-1));
  for(let j=0;j<rows;j++) for(let i=0;i<cols;i++) {
    const x=X(i),s=S(j),h=.027*noise.n2(x*2.16,s*2.31);
    points.push(...ground(x,s,h));
  }
  g.surface(rows,cols,points,false,(j,i)=>[X(i),S(j)],(j,i)=>{
    const x=X(i),s=S(j),grain=noise.fbm(.8*x,s*.89,3);
    const d=abs(x-path(s)), turf=smooth(.49,1.67,d+grain*.84);
    let contact=1;
    for(const tree of trunks) {
      if(abs(s-tree.s)>4 || abs(x-tree.x)>4) continue;
      const h=Math.hypot(s-tree.s,x-tree.x)/tree.radius;
      contact*=.39+.34*smooth(.28,2.4,h)+.27*smooth(1.3,6.9,h);
    }
    const halfLight=.97+.61*grain+.39*noise.n2(x*.36,s*.4)-.43*smooth(9,width,abs(x));
    return [[turf+.34*grain,halfLight*contact,smooth(.1,1,d)*smooth(2.4,.8,d)]];
  });
  const hill=new T.Mesh(g.build(),trailMaterial(tex));
  hill.castShadow=hill.receiveShadow=true;
  hill.renderOrder=-3;
  root.add(hill);

  const rock=mineral(mats.rock);
  rock.side=T.DoubleSide;
  const bed=new Geo({aFault:4}), rubble=[], gravel=[];
  const put=(list,p,a,yaw,x,y,z)=>{
    const q=new T.Quaternion().setFromEuler(new T.Euler(a,yaw,r.range(-.17,.17)));
    list.push(new T.Matrix4().compose(p,q,new T.Vector3(x,y,z)));
  };
  // Interrupted shelves run *around* the profile. A darker, recessed
  // cross-section behind the shelves closes the middle of the bluff.
  for(const sign of [-1,1]) {
    const contour=[], side=[], faults=[];
    const layers=[[-.42,-.22],[.06,.02],[.41,.14],[.53,.39],[.36,.52],[.55,.61],
      [.61,.84],[.58,1.08],[.39,1.22],[.54,1.44],[.21,1.69],[-.44,1.8]];
    for(let j=0;j<rows;j++) {
      const s=S(j), v=ground(sign*width,s);
      contour.push(new T.Vector2(v.z,v.y));
      const spur=.48+noise.fbm(s*.24,sign,3)*.65;
      const tip=smooth(4,.3,abs(s-(top+lip)/2));
      for(const [w,d] of layers) {
        const seam=noise.n2(.46*s,d*.8);
        const t=d*(1+.27*seam-.36*tip);
        const p=ground(sign*width,s,-t);
        side.push(sign*(width+w*(1+spur)+d*.14*seam),p.y,p.z);
        faults.push([t*1.91,.54*seam+.2-.6*w,.35+spur*.26,.4+w*.56]);
      }
    }
    bed.surface(rows,layers.length,side,false,()=>[0,0],(i,j)=>[faults[i*layers.length+j]]);
    contour.push(new T.Vector2(contour.at(-1).x,-5),new T.Vector2(contour[0].x,-5));
    const section=new T.ShapeGeometry(new T.Shape(contour));
    section.rotateY(-Math.PI/2);
    section.translate(sign*width,0,0);
    const wall=new T.Mesh(section,mats.rock);
    wall.material.side=T.DoubleSide;
    wall.castShadow=wall.receiveShadow=true;
    root.add(wall);
    // Thin, overlapping flakes are pulled away from the outer turn.
    for(let s=start;s<end;s+=r.range(.5,1.45)) {
      const b=r.range(.42,1.24), x=sign*(width+r.range(-.54,.12));
      const p=ground(x,s,-.18);
      put(rubble,p,angle(s),r.range(-.36,.36),b,b*.54,b*r.range(1.1,1.91));
      if(s>vertical && s<top+2) foliage.hang(p,r.range(.53,2.45));
    }
    for(let i=0;i<270;i++) {
      const z=r.range(-27,-start),k=r.range(.24,1.46);
      put(rubble,new T.Vector3(sign*(width+r()**2*5.2),-1.11,z),0,r()*TAU,k,k*.68,k*1.55);
    }
    for(let s=2;s<35;s+=r.range(1.13,2.9)) {
      const reach=r.range(3.4,8.3), k=r.range(.7,1.79);
      for(let d=2;d<reach+6;d+=r.range(1.02,2.7)){
        const p=ground(sign*width,s,-d);
        if(p.y>23.34 || p.y<-.7 || p.z< -24.4) continue;
        put(rubble,p,angle(s),r.range(-.39,.33),k*r.range(.63,1.47),r.range(1,2.6),k*1.72);
        if(r()<.6) {
          p.x+=sign*k*.82;
          foliage.hang(p,r.range(1.1,3.54));
        }
      }
    }
    // Moss runs down the same fissures as the tucked-in stone shelves.
    for(let i=0;i<78;i++) {
      const s=r.range(14,end);
      if(s>lip+1 && s<top+2) continue;
      const p=ground(sign*(width+.71),s,-.63);
      const length=r.range(.73,2.77);
      for(let j=0;j<4;j++) {
        const q=p.clone().add(new T.Vector3(0,r.gauss()*.19,r.gauss()*.39));
        foliage.hang(q,length*r.range(.58,1.15));
      }
    }
  }
  const strata=new T.Mesh(bed.build(),rock);
  strata.castShadow=strata.receiveShadow=true;
  root.add(strata);
  const back=ground(0,end);
  const cliff=new T.Mesh(new T.BoxGeometry(width*2,back.y+4.4,2),mats.rock);
  cliff.position.set(0,(back.y-5)/2,back.z+1);
  root.add(cliff);
  for(let i=0;i<165;i++){
    const x=r.range(-width,width),k=r.range(1.17,2.55);
    put(rubble,new T.Vector3(x,r.range(-1,23.5),back.z+.4),0,r.range(-.4,.37),k,k*.71,k);
  }
  for(let i=0;i<570;i++) {
    const u=r.range(start,end),x0=path(u)+r.sign()*r.range(.95,6);
    for(let j=0;j<7;j++){
      const x=x0+r.gauss()*.84,s=u+r.gauss()*.7;
      if(abs(x)>width || s<start || s>end) continue;
      const k=r.range(.019,.104)*(abs(path(s)-x)>1.86?r.range(1.54,4.35):.76);
      put(gravel,ground(x,s,-.13*k),angle(s),r()*TAU,k,k*.46,k*.73);
    }
  }
  for(const [list,mesh] of [[rubble,stoneShape(noise,699,6,9)],[gravel,stoneShape(noise,567,4,5)]]) {
    const batch=new T.InstancedMesh(mesh,rock,list.length);
    list.forEach((m,i)=>batch.setMatrixAt(i,m));
    batch.castShadow=batch.receiveShadow=true;
    root.add(batch);
  }
}
