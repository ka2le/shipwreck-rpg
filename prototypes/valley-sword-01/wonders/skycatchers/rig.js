import { Color, DoubleSide, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { Geo, TAU, lerp, sweep } from '../../../valley-01/util.js';
import { AIR } from '../../../valley-01/materials.js';
import { GUST } from '../../environment/leaf.js';

const {cos,sin}=Math;
export const wood=0x774425, iron=0x352a2a, brass=0xeaa044, rope=0xd9ab72,
  linen=0xffe6ad, tar=0x232332, sea=0x127478, coral=0xd63e26;

// One indexed surface per moving part. Keep the grain on the object when
// the wheel turns and the sailcloth flutters.
export class Rig extends Geo {
  constructor() {super({color:3});}
  tube(points,radius,dye,sides=7) {
    const {r,g,b}=new Color(dye);
    sweep(this,points.map(p=>new Vector3(...p)),typeof radius==='number'?()=>radius:radius,
      sides,(t,u,d)=>[u,d*.31],(t,a)=>{
        const k=.91+.14*cos(a*3+2*t);
        return [[r*k,g*k,b*k]];
      });
  }
  hoop(point,radius,dye,segments=32) {
    this.tube(Array.from({length:segments+1},(_,i)=>point(i*TAU/segments)),radius,dye);
  }
  // Sample both the profile and the pigment on the same curved grid.
  skin(n,m,point,dye,closed=false) {
    const count=closed?m:m+1, p=[], color=new Color();
    for(let i=0;i<=n;i++) for(let j=0;j<count;j++) p.push(...point(i/n,j/m));
    this.surface(n+1,count,p,closed,(i,j)=>[j/m,i/n],(i,j)=>[
      color.set(typeof dye==='number'?dye:dye(i/n,j/m)).toArray()
    ]);
  }
  bead(x,y,z,r,h,d,dye) {
    this.skin(8,14,(u,v)=>{
      const a=(u-.5)*Math.PI;
      return [x+r*cos(a)*sin(TAU*v),y+h*sin(a),z+d*cos(a)*cos(TAU*v)];
    },dye,true);
  }
  mesh(parent,material,cast=false) {
    const mesh=new Mesh(this.build(),material);
    mesh.castShadow=cast;
    mesh.receiveShadow=true;
    parent.add(mesh);
    return mesh;
  }
}

// A spar saved from the ship. Tarred foot below the turf, rope turns just
// above each joint and remnants of the old blue paint.
export function mast(rig,top,girth) {
  const size=y=>lerp(girth,girth*.66,y/top);
  const post=(y,h,r,dye)=>rig.tube([[0,y,0],[0,y+h,0]],r,dye,12);
  rig.tube(Array.from({length:11},(_,i)=>[0,(top+.4)*i/10-.4,0]),
    (t,a)=>girth*(1.09-.43*t+.042*cos(5*a+3*t)),wood,13);
  post(-.34,.73,girth*1.155,iron);
  for(const [y,h] of [[.42,.52],[top-.52,.4]]) {
    post(y,h,size(y)*1.16,sea);
    for(const a of [y,y+h-.04]) post(a,.04,size(y)*1.23,brass);
    rig.tube(Array.from({length:55},(_,i)=>{
      const a=i/54*TAU*4,r=size(y)*1.19;
      return [r*cos(a),y+.08+.0024*i,r*sin(a)];
    }),.019,rope,5);
  }
  rig.bead(0,top,0,girth*.82,.115,girth*.82,brass);
}

export function paint(shared,tex,cloth=false) {
  const material=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.8});
  material.customProgramCacheKey=()=>cloth?'skycatcher-cloth':'skycatcher-spar';
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,shared,{uTimber:{value:tex.bark}});
    shader.vertexShader='varying vec2 grain;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n grain=uv;');
    if(cloth) {
      // The bridle pins the mouth. The moving front in the meadow lifts
      // the free end. A travelling fold follows it out to the ribbons.
      shader.vertexShader='uniform float uTime;\n'+GUST+'\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float d=max(0.,position.x-.68);
        float gust=groveGust(modelMatrix[3].xz);
        float wave=uTime*4.1-3.3*d+position.z*.85;
        transformed.y+=d*(.19*min(1.3,gust)-.13+.057*sin(wave)+.038*sin(wave*.52));
        transformed.z+=d*(.094*cos(wave*.74)+.05*sin(2.1*uTime)+.025*sin(2.*wave));
      `);
    }
    shader.fragmentShader=AIR+'\nvarying vec2 grain; uniform sampler2D uNoise,uTimber;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 wear=texture2D(uNoise,grain*vec2(1.,.8)).rgb;
        vec4 fibre=texture2D(uTimber,grain*vec2(1.,.35)+wear.gb*.02);
        float stain=smoothstep(.55,.74,wear.b*.71+wear.g*.29);
        float scuff=smoothstep(.54,.71,wear.r*.75+fibre.a*.25);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.39,.27,.15),scuff*.53);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.55,.48,.41),stain);
        diffuseColor.rgb*=.32+.68*fibre.r+.46*wear.g;
      `)
      .replace('#include <tonemapping_fragment>',`
        gl_FragColor.rgb=groveAir(gl_FragColor.rgb,cameraPosition-vViewPosition*mat3(viewMatrix));
        #include <tonemapping_fragment>
      `);
  };
  return material;
}
