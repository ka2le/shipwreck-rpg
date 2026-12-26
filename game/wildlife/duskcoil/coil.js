import {
  BufferGeometry, CatmullRomCurve3, DynamicDrawUsage, Float32BufferAttribute,
  Mesh, MeshStandardMaterial, RepeatWrapping, Sphere, SRGBColorSpace, Texture, TextureLoader, Vector3
} from 'three';
import {clamp,curve,smooth,TAU} from '../../../prototypes/valley-01/util.js';
import {spine} from './spine.js';

const {cos,sin,exp,max}=Math;

export function scales(phone,roaming) {
  const pending=[];
  function layer(url,pixel,srgb=false) {
    if(typeof document==='undefined') return null;
    const texture=new Texture(new ImageData(Uint8ClampedArray.from([...pixel,255]),1,1));
    if(srgb) texture.colorSpace=SRGBColorSpace;
    texture.wrapS=texture.wrapT=RepeatWrapping;
    texture.flipY=false;
    texture.anisotropy=phone ? 1 : 4;
    texture.needsUpdate=true;
    pending.push(new TextureLoader().loadAsync(url.href).then(async map=>{
      if(phone && map.image.height>512 && globalThis.createImageBitmap) {
        map.image=await createImageBitmap(map.image,{
          resizeWidth:384,resizeHeight:512,resizeQuality:'high',
          colorSpaceConversion:'none',premultiplyAlpha:'none'
        }).catch(()=>map.image);
      }
      // The grove can draw a frame before the maps arrive. Drop any
      // immutable one-pixel allocation before uploading the complete image.
      texture.dispose();
      texture.source=map.source;
      texture.needsUpdate=true;
    },()=>{}));
    return texture;
  }
  const map=layer(new URL('./color.webp',import.meta.url),[68,44,74],true);
  const normalMap=layer(new URL('./normal.webp',import.meta.url),[128,128,255]);
  const metals=layer(new URL('./orm.webp',import.meta.url),[255,130,38]);
  const leaf=!roaming && layer(new URL('./alder.webp',import.meta.url),[194,179,161],true);
  const skin=new MeshStandardMaterial({
    name:'Duskcoil hide',map,normalMap,metalnessMap:metals,roughnessMap:metals,
    vertexColors:true,metalness:1,roughness:1
  });
  return {skin,leaf,ready:Promise.all(pending)};
}

// x, height above the litter, z, girth. Three stacked runs at the crossover.
// Lay the tail over the outer haunch and thread it back through the leaves.
const rest=[
  [.11,.61,.96,.188],[-.34,.69,.68,.215],[-.69,.75,.24,.25],
  [-.52,.807,-.31,.284],[.17,.771,-.56,.307],[.87,.583,-.43,.322],
  [1.36,.326,.032,.331],[1.24,.311,.561,.337],[.62,.31,.627,.345],
  [-.32,.306,.25,.341],[-1.10,.299,.455,.338],[-1.74,.284,.23,.317],
  [-1.94,.27,-.427,.3],[-1.46,.255,-1.03,.286],[-.53,.237,-1.31,.267],
  [.32,.22,-1.11,.244],[.563,.2,-.627,.217],[.102,.182,-.22,.195],
  [-.72,.159,-.40,.168],[-1.155,.221,-.29,.135],[-1.367,.521,-.021,.12],
  [-1.39,.702,.311,.108],[-1.24,.551,.693,.091],[-1.05,.125,.942,.08],
  [-.497,.065,1.04,.056],[-.315,.039,1.373,.032],
  [-.436,.014,1.64,.003]
];

export function coil(site,phone,skin,height) {
  const samples=phone?5:9, rows=(rest.length-1)*samples, cols=phone?16:28;
  const points=rest.map(([x,h,z])=>new Vector3(x,site.point(x,z).y+h,z));
  const base=points.map(p=>p.clone());
  const line=new CatmullRomCurve3(points);
  const size=curve(rest.map((p,i)=>[i,p[3]]));
  const g=new BufferGeometry(), indices=[], uv=[];
  function buffer(name) {
    const attr=new Float32BufferAttribute(new Float32Array((rows+1)*(cols+1)*3),3);
    attr.setUsage(DynamicDrawUsage);
    g.setAttribute(name,attr);
    return attr;
  }
  const position=buffer('position'),normal=buffer('normal'),color=buffer('color');
  const sections=[];
  const sides=Array.from({length:cols+1},(_,j)=>{
    const angle=(j/cols-.5)*TAU, y=cos(angle);
    // Flatten the belly where the scutes contact the ground.
    return {x:sin(angle)*(1-.066*y),y:y*(.944+.061*y),ny:y-.056,
      tint:1-.23*smooth(.28,-.85,y)};
  });
  let v=.203, distance=0;
  for(let i=0;i<=rows;i++) {
    const radius=size(i/samples), p=line.getPoint(i/rows);
    if(i>0) {
      const d=p.distanceTo(sections[i-1].p);
      v+=d/(1.46+2.55*radius);
      distance+=d;
    }
    sections.push({p,radius,distance});
    for(let j=0;j<=cols;j++) {
      uv.push(j/cols,v);
      if(i<rows && j<cols) {
        const a=i*(cols+1)+j, b=a+cols+1;
        indices.push(a,a+1,b,b,a+1,b+1);
      }
    }
  }
  g.setIndex(indices);
  g.setAttribute('uv',new Float32BufferAttribute(uv,2));
  g.boundingSphere=new Sphere(new Vector3(0,base[0].y,0),4.3);
  const mesh=new Mesh(g,skin);
  mesh.name='Copper rings';
  mesh.castShadow=!phone;
  const trail=height && spine(site,height,sections,samples);
  const tangent=new Vector3(),right=new Vector3(),up=new Vector3();
  function planted(a) {
    const {x,y,z,yaw,ready,out,time}=a;
    const X=sin(yaw), Z=cos(yaw);
    points[0].set(x,y,z);
    for(let i=1;i<points.length;i++) points[i].copy(base[i]);
    // The top S straightens first. The large coil remains planted and
    // provides the reaction force, drawing the neck back along its track.
    const brace=max(ready,out);
    const stretch=brace*smooth(.42,2.23,Math.sqrt(x*x+(z-.69)**2));
    const tuck=brace-stretch;
    const lift=y-base[0].y;
    const left=smooth(.01,-.96,X);
    const offset=.38+.1*stretch;
    points[1].set(x-X*offset-.18*(1-brace),y+.036-.121*stretch,z-Z*offset+.053*(1-brace));
    // On the left flank the bend changes handedness. Lead with the next
    // two vertebrae so a close sidestep doesn't hinge the nape back on itself.
    points[2].x+=tuck*(.19+.71*left+.37*x)+stretch*(.51+.5*x);
    points[2].z+=tuck*clamp(z-.91-.23*left,-.23,.14)+stretch*(.32+.41*(z-.69));
    points[2].y+=.47*lift+.04*tuck;
    points[3].x+=tuck*(.056+.32*left)+stretch*(.52+.22*x);
    points[3].z+=tuck*(.022-.09*left)+stretch*(.39+.31*(z-.69));
    points[3].y+=.26*lift+.027*brace;
    points[4].x+=.19*stretch+.10*tuck;
    points[4].z+=tuck*(.017-.089*left)+stretch*(.29+.17*(z-.69));
    points[4].y+=.062*brace;
    points[5].z+=.047*ready;
    points[6].x-=.086*tuck;
    points[7].x-=.109*tuck;
    points[8].z-=.12*tuck;
    points.at(-3).x+=.014*sin(time*.78);
    points.at(-2).x+=.028*sin(time*.78-.65);
    points.at(-1).x+=.043*sin(time*.78-1.15);
  }
  function pose(a,eyeX,eyeY,eyeZ,anchor) {
    const {ready,out,time,down}=a;
    if(trail) {
      trail.bend(points,a,anchor);
      g.boundingSphere.setFromPoints(points);
      g.boundingSphere.radius+=.7;
    } else planted(a);
    // A short-lived contraction runs from the outer turn to the skull.
    // The scales tilt towards the light as the contracting muscle rises.
    for(let i=0;i<=rows;i++) {
      const s=sections[i];
      const pulse=s.pulse=a.tension*exp(-(((s.distance-a.wave)*1.76)**2))*smooth(0,.63,s.distance);
      line.getPoint(i/rows,s.p);
      s.p.y+=.17*pulse;
      s.p.x-=.09*pulse;
    }
    let at=0;
    for(let i=0;i<=rows;i++) {
      const {p,radius,distance,pulse}=sections[i];
      tangent.subVectors(sections[max(0,i-1)].p,sections[Math.min(rows,i+1)].p).normalize();
      right.set(tangent.z,0,-tangent.x).normalize();
      up.crossVectors(tangent,right);
      const breath=.018*sin(time*1.52-distance*.7)*(1-down);
      const r=radius*(1+breath+.125*pulse-.045*out*smooth(4.3,.62,distance));
      const tone=(1+.073*sin(distance*5.7)-.14*down)*(.98+.23*ready*smooth(5,.54,distance));
      // Shift through violet at an oblique angle. Work in the same frame
      // as the bent spine so the sheen follows the moving copper bands.
      const dx=eyeX-p.x,dy=eyeY-p.y,dz=eyeZ-p.z;
      const length=Math.sqrt(dx*dx+dy*dy+dz*dz)||1;
      const vx=(dx*right.x+dz*right.z)/length;
      const vy=(dx*up.x+dy*up.y+dz*up.z)/length;
      for(const side of sides) {
        const {x,y,ny,tint}=side;
        const view=ny*vy+x*vx;
        const sheen=.29*max(0,1-7*(view-.42)**2);
        position.setXYZ(at,p.x+r*(right.x*x+up.x*y),p.y+r*up.y*y,p.z+r*(right.z*x+up.z*y));
        normal.setXYZ(at,right.x*x+up.x*ny,up.y*ny,right.z*x+up.z*ny);
        color.setXYZ(at,tone*tint+2.2*pulse,tone*tint+1.6*pulse+.26*sheen,tone*tint+1.05*pulse+sheen);
        at++;
      }
    }
    position.needsUpdate=normal.needsUpdate=color.needsUpdate=true;
  }
  return {mesh,pose,trail};
}
