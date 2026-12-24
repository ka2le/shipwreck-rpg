// The floor of the lower wood. ecology() is one description of damp, shade and wear, shared by the
// ground and by everything that grows on it, so moss, needles, gravel and plants agree about a place.
import { clamp, smooth } from '../../../prototypes/valley-01/util.js';

export function ecology({ height, pathDist, trunkDist, pond }, { n2 }, valleyFloor) {
  return (x, z, y=height(x,z)) => {
    const d=pathDist(x,z), trunk=trunkDist(x,z), q=pond(x,z);
    const moist=clamp(.47+.34*n2(x*.085+11,z*.085)+.13*n2(x*.31,z*.31-5)+.5*smooth(2.1,1.05,q)-.15*clamp(y-valleyFloor(z),-.6,3),0,1);
    const shade=clamp(.46+.52*n2(x*.072-9,z*.076+4)+.12*n2(x*.27,z*.29+8)+.34*smooth(3.8,.5,trunk),0,1);
    const path=1-smooth(.40,1.34,d+.39*n2(x*.92,z*.88));
    // Feet push leaves to the sides of a trail and trunks catch what blows past.
    const drift=clamp(.62*Math.exp(-(((d-1.2)/.55)**2))+.5*Math.exp(-Math.max(0,trunk)/.55)+.42*n2(x*.23+31,z*.21)-.12,0,1)*smooth(1.02,1.2,q);
    const needles=smooth(.50,.76,shade+.16*n2(x*.47+3,z*.47))*smooth(.70,.44,moist)*(1-path*.7);
    // Rain washes stones out of the steeper trail. The pool sorts its own into bars.
    const gravel=clamp(.92*smooth(1.27,1.08,q)+path*(.30+.52*n2(x*.33+2,z*.35))+.5*smooth(.30,.55,n2(x*.12+5,z*.13)),0,1);
    return { d, trunk, q, moist, shade, path, drift, needles, gravel };
  };
}

// The valley's ground, with what its first walk did not need: stones on the shore, a bed under clear
// water, needles below the spruces, drifted leaves, and a second cut of the litter that hides its tile.
// Everything comes in south of the old lip, where the two grounds have to match.
export function woodFloor(ground, { rock, water }, waterY, fine) {
  const m=ground.clone();
  m.customProgramCacheKey=()=>ground.customProgramCacheKey()+'-wood-floor'+(fine?'':'-light');
  m.onBeforeCompile=(shader,renderer)=>{
    ground.onBeforeCompile(shader,renderer);
    const swap=(stage,from,to)=>{
      if (!shader[stage].includes(from)) console.warn(`[grove] floor hook "${from}" not found`);
      shader[stage]=shader[stage].replace(from,()=>to);
    };
    shader.uniforms.uSlab={value:rock}; shader.uniforms.uWater={value:water};
    shader.vertexShader='attribute vec4 aFloor; varying vec4 vF;\n'+shader.vertexShader;
    swap('vertexShader','vG = aGround;','vG = aGround; vF = aFloor;');
    shader.fragmentShader=`varying vec4 vF; uniform sampler2D uSlab, uWater;\n#define WATER (${waterY.toFixed(2)})\n`+shader.fragmentShader;

    swap('fragmentShader','vec4 gLit = texture2D(uLitter, gp*.416), gLN = texture2D(uLitterN, gp*.416);',`
      float wild=1.-smoothstep(-23.5,-19.8,gp.y);
      vec4 gFar=texture2D(uNoise,gp*.019+.21);
      ${fine ? `
      vec2 gA=gp*.416, gB=vec2(dot(gp,vec2(.799,.602)),dot(gp,vec2(-.602,.799)))*.341+.37;
      vec2 gAx=dFdx(gA), gAy=dFdy(gA), gBx=dFdx(gB), gBy=dFdy(gB);
      bool turned=(gFar.r+(texture2D(uNoise,gp*.61).a-.5)*.24)*wild>.5;
      vec2 gU=turned?gB:gA, gX=turned?gBx:gAx, gY=turned?gBy:gAy;
      vec4 gLit=textureGrad(uLitter,gU,gX,gY), gLN=textureGrad(uLitterN,gU,gX,gY);
      if (turned) { vec2 t=gLN.gb-.5; gLN.gb=vec2(dot(t,vec2(.799,-.602)),dot(t,vec2(.602,.799)))+.5; }` : `
      vec4 gLit=texture2D(uLitter,gp*.416), gLN=texture2D(uLitterN,gp*.416);`}`);

    swap('fragmentShader','float mosW = ',`litW=clamp(litW+vF.w*wild*.6*(1.-vG.x*.55),0.,1.);
      float mosW = `);

    swap('fragmentShader','vec3 cL = gLit.rgb*mix(.72, 1.2, gMac.b);',`vec3 cL = gLit.rgb*mix(.72, 1.2, gMac.b);
      { float grit=gEa.r*.55+gLit.a*.45;
        cL=mix(cL,mix(vec3(.026,.016,.010),vec3(.165,.094,.046),grit*grit),vF.z*wild*.86);
        cL*=mix(vec3(1.),mix(vec3(1.38,1.,.68),vec3(1.2,1.16,.76),gFar.g),vF.w*wild*.8); }`);

    swap('fragmentShader','cG *= mix(1., .56, dampW);',`
      vec4 gPb=${fine ? 'texture2D(uEarth,gp*.335+.17)' : 'gEa'};
      float stones=smoothstep(.34,.60,vF.y*wild+(gPb.a-.47)*.95-(gLit.a-.5)*litW*.25), above=vWP.y-WATER, byPool=1.-smoothstep(1.15,1.34,vF.x);
      vec3 cP=mix(vec3(.019,.018,.016),mix(vec3(.205,.180,.150),vec3(.185,.195,.190),gFar.b),gPb.r*gPb.r*1.2);
      stones*=1.-mosW*.55; cG=mix(cG,cP,stones);
      cG*=mix(vec3(1.),mix(vec3(.80,.85,.90),vec3(1.17,1.10,.98),gFar.a*.4+gMac.r*.6),wild);
      // The packed middle of the trail stays a little paler than what it crosses.
      cG*=1.+.20*wild*vG.x*(1.-dampW);
      // Water has just been here.
      float lap=byPool*(1.-smoothstep(.015,.15,above+(gMac.r-.5)*.09));
      dampW=max(dampW,lap*.95);
      cG *= mix(1., .56, dampW);
      // Under the surface: silt between the stones, and red light the first to go. The rim ends it, since
      // the ground beyond falls below the level of the pool.
      float bed=1.-smoothstep(1.01,1.06,vF.x), under=bed*smoothstep(0.,.05,-above), deep=max(-above,0.);
      cG=mix(cG,mix(mix(vec3(.026,.027,.014),vec3(.092,.084,.048),gEa.r),cP*vec3(.92,1.,.86),stones),under*.9);
      cG*=mix(vec3(1.),exp(-deep*vec3(3.8,1.35,1.8)),bed);
      dampW*=1.-under; pud*=1.-under;`);

    // Red iron seams in the flatter stone over the hot spring.
    swap('fragmentShader','#include <normal_fragment_begin>',`
      float shelf = 1.-smoothstep(4.3, 7.3, length(gp+vec2(12.,60.))+(gMac.b-.5)*3.);
      vec4 slab=texture2D(uSlab,gp*.7);
      float seam=sin(dot(gp,vec2(3.2,5.)) + slab.r*4. + gMac.g*8.);
      vec3 basalt=mix(vec3(.021,.017,.016),vec3(.20,.17,.13),slab.r);
      basalt+=vec3(.058,.021,.006)*smoothstep(.72,1.,seam)*slab.a;
      diffuseColor.rgb=mix(diffuseColor.rgb,basalt,shelf);
      #include <normal_fragment_begin>`);
    swap('fragmentShader','gN2 *=','gN2=mix(mix(gN2,gPb.gb*2.-1.,stones),slab.gb*2.-1.,shelf); gN2 *=');

    // Ripples gather the sun into a moving net on the bed.
    swap('fragmentShader','#include <lights_fragment_end>',`#include <lights_fragment_end>
      if (under>.01) {
        float lod=log2(max(vViewPosition.z*.24,1.)), focus=under*smoothstep(.02,.16,deep);
        float net=5.*min(textureLod(uWater,gp*.36+uTime*vec2(.026,.017),lod).a,textureLod(uWater,gp*.43-uTime*vec2(.019,.028)+.4,lod).a);
        reflectedLight.directDiffuse*=mix(1.,.32+1.5*net,focus); reflectedLight.indirectDiffuse*=mix(1.,.80+.42*net,focus);
      }`);
  };
  return m;
}
