import {Group,MathUtils} from 'three';
import {createModel} from './model.js';
import {createWake} from './wake.js';
import {createTrail} from './trail.js';
import {randomStream,smoothstep as step} from './sculpt.js';
import {settle,delta,distance,facing} from './body.js';
import {guard,shoveStep} from '../pursuit.js';
import {strength} from '../might.js';

const {sin,cos,hypot,atan2,abs,min,max,ceil,PI}=Math;
const {clamp,damp}=MathUtils;

// Metres from the site. It never swims beyond the territory, takes interest
// a little inside it and gives up a little outside, so the edge is stable.
export const territory=18;
const notice=16.5,hearing=20,escape=territory+1.5;
const flanks=[0,-.5,.5],spine=[0],widths=[flanks,spine];
const bends=[0,.35,.7,1.1,1.6,2.2,2.8];
const alert=.84;  // from the first wake in the snow to the breach
const lock=.37;   // the line freezes this long before it
const veer=.6;    // the longest it can wait to finish turning
const wide=1.2;   // half the width of a breach

// Full world: patrol, chase, circle, commit to a line, breach, lie exposed.
// Posture still comes from the study's states; `intent` is the reason for
// the current swim.
export function createHunter(ctx,site) {
  const {player,height}=ctx, power=strength(ctx,site);
  const root=new Group(),model=createModel(ctx.quality);
  const wake=createWake(ctx,site,root),trail=createTrail(ctx,root,loose);
  root.add(model.mesh);
  const target={id:site.id+'-swimmer',kind:'snowkeel',maxHp:power.hp,hit,
    // The wake may keep turning even after the usual approach time.
    get lockIn(){return locked ? 0 : max(.01,b.duration-lock-b.age);}, lockDelay:veer,
    // Diving to circle is part of the same fight. Keep the player from
    // healing until the hunter loses interest or is defeated.
    get engaged(){return this.hp>0 && b.intent!=='prowl';}
  };
  const b={},from={},seen={},mark={},goal={},start={},end={};
  const rig={model,wake,target};
  const brow=guard(b,alert-lock);
  // Head on it wears the crust like a helmet. Lying on the snow after a miss it has none.
  target.guard=(...blow)=>(b.state==='windup' || b.state==='lunge') && brow(...blow);
  const c=cos(site.yaw),s=sin(site.yaw);
  const feeding=[-1,1].map(side=>site.point(side*2.66,-side*1.005));
  let random,locked,spent,landed,hits,attacks;

  const fromSite=p=>distance(p,site);
  function crust(x,z) {
    const dx=x-site.x,dz=z-site.z;
    return hypot((c*dx-s*dz)/6.7,(s*dx+c*dz)/5.3);
  }
  function loose(x,z) {return ctx.snow ? step(crust(x,z),.95,1.1) : 1;}

  // Swimmable snow stays in the territory and on walkable ground, is not a
  // rock face, and has nothing solid across it. Every move passes this.
  function open(ax,az,bx,bz) {
    if(hypot(bx-site.x,bz-site.z)>territory) return false;
    const p=ctx.constrain(bx,bz);
    if(hypot(p.x-bx,p.z-bz)>.06) return false;
    if(abs(height(bx,bz)-height(ax,az))>.15+1.1*hypot(bx-ax,bz-az)) return false;
    return ctx.clearPath(ax,az,bx,bz);
  }
  function lane(x,z,yaw,reach,sides) {
    const sx=sin(yaw),sz=cos(yaw);
    for(const side of sides) {
      const px=x+sz*side,pz=z-sx*side;
      if(!open(px,pz,px+sx*reach,pz+sz*reach)) return false;
    }
    return true;
  }
  // Bend around rocks with room for the paddles, then for the spine alone.
  // Remembering the side keeps it from dithering in front of a boulder.
  function course(yaw,reach) {
    for(const sides of widths) for(const bend of bends) for(let n=0;n<(bend?2:1);n++) {
      const side=n?-b.veer:b.veer,way=yaw+side*bend;
      if(!lane(b.x,b.z,way,reach,sides)) continue;
      if(bend) b.veer=side;
      return way;
    }
    return facing(b,site);
  }
  // Clear distance along a breach, stopping a body length short of rock.
  function runway(yaw,reach) {
    const sx=sin(yaw),sz=cos(yaw);
    for(let far=0;far<reach;far+=.5)
      if(!lane(b.x+sx*far,b.z+sz*far,yaw,min(.5,reach-far),flanks)) return max(0,far-.9);
    return reach;
  }
  function glide(dt) {
    if(b.cruise<.01) return;
    const sx=sin(b.yaw),sz=cos(b.yaw),x=b.x+sx*b.cruise*dt,z=b.z+sz*b.cruise*dt;
    // A surfaced body does not shoulder into the player between attacks.
    const gap=hypot(player.x-x,player.z-z);
    const crowded=b.depth>-.6 && gap<1.35 && gap<distance(b,player);
    if(crowded || !open(b.x,b.z,x+sx*.9,z+sz*.9)) b.cruise=damp(b.cruise,0,16,dt);
    else {b.x=x; b.z=z;}
  }
  function travel(yaw,speed,turn,dt) {
    const way=course(yaw,max(1.5,speed*.5));
    b.yaw+=clamp(delta(way-b.yaw),-turn*dt,turn*dt);
    // Slow into a hard turn so it carves round instead of orbiting its mark.
    const carve=1-.45*min(1,abs(delta(way-b.yaw))/1.4);
    b.cruise=damp(b.cruise,speed*carve,4.5,dt);
    glide(dt);
  }

  function enter(state,duration=0) {
    b.age=0;
    b.duration=duration;
    target.state=b.state=state;
    if(state!=='lunge') locked=false;
    b.hold=0;
  }
  function reset() {
    random=randomStream(site.seed+277);
    Object.assign(b,feeding[0],{yaw:site.yaw+atan2(.8,.6),time:0,turn:0,phase:0,speed:0,
      depth:-.038,flinch:0,side:1,roll:0,pitch:0,stroke:0,bite:0,warning:0,
      cruise:0,spray:0,calm:0,poise:0,patience:0,timer:0,veer:1,orbit:1,leg:0,shove:null,
      sweep:site.yaw,feed:false,intent:'prowl',away:false,arc:.7,crest:.17,lean:.5});
    hits=attacks=0;
    locked=spent=landed=false;
    seen.vx=seen.vz=0;
    target.hp=target.maxHp;
    enter('graze',1.4);
    wake.reset(b);
    trail.reset(b);
    update(0);
  }

  // Footsteps carry through snow, so standing behind a rock hides nobody.
  const noticed=()=>ctx.hostile() && b.calm<=0 && fromSite(player)<notice &&
    distance(b,player)<hearing*(ctx.gear?.has('moss') ? .5 : 1);
  const lost=()=>!ctx.hostile() || fromSite(player)>escape;
  function sense(dt) {
    if(dt) {
      let vx=(player.x-seen.x)/dt,vz=(player.z-seen.z)/dt;
      // A respawn is not a sprint.
      if(!(hypot(vx,vz)<9)) vx=vz=0;
      const k=1-Math.exp(-dt*8);
      seen.vx+=(vx-seen.vx)*k;
      seen.vz+=(vz-seen.vz)*k;
    }
    seen.x=player.x; seen.z=player.z;
  }
  function lead(seconds) {
    const far=hypot(seen.vx,seen.vz)*seconds,most=.9*distance(b,player);
    const t=far>most?seconds*most/far:seconds;
    mark.x=player.x+seen.vx*t;
    mark.z=player.z+seen.vz*t;
  }

  function rouse() {
    b.intent='chase';
    b.patience=14;
    b.calm=0;
    if(b.state==='graze'||b.state==='surface') enter('dive',.79);
  }
  function leave(calm=0) {
    b.intent='prowl';
    b.calm=calm;
    wander();
    if(b.state!=='swim') enter('dive',.79);
  }
  function hit({damage,heavy,side,impulse,dx,dz,knockback}) {
    if(!target.hp || !ctx.hostile() || b.depth<-.67) return 'miss';
    target.hp=max(0,target.hp-damage);
    b.flinch=heavy?1:.72;
    b.side=Math.sign(side)||1;
    if(!target.hp) {
      b.cruise=min(5,b.speed);
      enter('dead');
    } else if(impulse || heavy && b.state==='windup' && b.poise<=0) {
      if(impulse) b.shove={vx:dx*knockback,vz:dz*knockback};
      // One heavy blow can break a breach. Poise stops a chain of them.
      b.poise=14;
      b.cruise=0;
      b.intent='circle';
      enter('recover',1);
    } else if(b.intent==='prowl') rouse();
    return 'hit';
  }

  // Patrol legs swing round the site, favouring the side a visitor is on.
  // Every fourth leg comes up to feed at one of the two fungus patches.
  function wander() {
    b.leg++;
    b.timer=9;
    b.feed=b.leg%4===0;
    if(b.feed) {
      const patch=feeding[b.leg/4%2];
      goal.x=patch.x; goal.z=patch.z;
      return;
    }
    const guard=ctx.hostile() && fromSite(player)<24;
    b.sweep=guard ? facing(site,player)+(random()-.5)*1.6 : b.sweep+1.7+random()*.9;
    const r=5.5+random()*7.5;
    goal.x=site.x+sin(b.sweep)*r;
    goal.z=site.z+cos(b.sweep)*r;
  }
  function prowl(dt) {
    b.timer-=dt;
    const there=distance(b,goal)<1.3;
    if(there && b.feed) return enter('surface',.77);
    if(there || b.timer<=0) wander();
    travel(facing(b,goal),2.4,1.8,dt);
  }
  function circle(seconds) {
    b.intent='circle';
    b.timer=seconds;
    // Keep going round the way the body already points.
    b.orbit=cos(b.yaw-facing(player,b)-PI/2)<0?-1:1;
    if(b.state!=='swim') enter('swim');
  }
  function circling(dt) {
    b.timer-=dt;
    if(b.timer<=0) {
      b.intent='chase';
      // Following the fin at sword's reach should provoke a breach too.
      if(distance(b,player)<=2.6) return enter('windup',alert);
      return chase(dt);
    }
    const a=facing(player,b)+b.orbit*.8;
    goal.x=player.x+sin(a)*5.1;
    goal.z=player.z+cos(a)*5.1;
    travel(facing(b,goal),3.7,2.6,dt);
  }
  function chase(dt) {
    const d=distance(b,player),way=facing(b,player);
    if(d<2.1) return circle(.5);
    if(d<5.2 && abs(delta(way-b.yaw))<.5) {
      if(runway(way,d)<=d-1.5) return circle(.8);
      return enter('windup',alert);
    }
    lead(.5);
    travel(facing(b,mark),d>7?6.9:5.8,3.1,dt);
  }

  // It surfaces and runs at the player while tracking. Then the yaw freezes,
  // the snow cracks along the line and nothing bends the breach after that.
  function windup(dt) {
    const left=b.duration-b.age;
    if(locked) b.cruise=damp(b.cruise,0,7,dt);
    else {
      if(lost()) return leave();
      const d=distance(b,player);
      lead(left+.24);
      const off=delta(facing(b,mark)-b.yaw);
      b.yaw+=clamp(off,-4.2*dt,4.2*dt);
      b.cruise=damp(b.cruise,d>3.4?6.2:d>2.6?2.2:0,6,dt);
      // It does not commit to a line that misses. The wake shows how it still comes round.
      if(left<=lock && abs(off)>.12 && b.hold<veer) {
        b.hold+=dt;
        b.age-=dt;
      } else if(left<=lock) {
        const reach=runway(b.yaw,clamp(distance(b,mark)+1.4,3.8,8.8));
        if(reach<2) {
          b.intent='circle';
          return enter('dive',.6);
        }
        locked=true;
        end.x=b.x+sin(b.yaw)*reach;
        end.z=b.z+cos(b.yaw)*reach;
        trail.mark(b,end,b.yaw);
      }
    }
    glide(dt);
    if(left>0) return;
    attacks++;
    spent=landed=false;
    b.spray=1;
    start.x=b.x; start.z=b.z;
    enter('lunge',.34+distance(b,end)*.038);
  }
  function breach() {
    const f=min(1,b.age/b.duration),u=f-.56*sin(2*PI*f)/(2*PI);
    b.x=start.x+(end.x-start.x)*u;
    b.z=start.z+(end.z-start.z)*u;
    const dx=player.x-b.x,dz=player.z-b.z;
    const forward=sin(b.yaw)*dx+cos(b.yaw)*dz;
    const across=cos(b.yaw)*dx-sin(b.yaw)*dz;
    if(!spent && f>.1 && f<.97 && forward>-.3 && forward<1.4 && abs(across)<wide &&
        ctx.hostile() && abs(player.y-height(b.x,b.z)-1.6)<1 &&
        ctx.clearPath(b.x,b.z,player.x,player.z)) {
      spent=true;
      const result=ctx.hurt({source:target,kind:'plow',x:b.x,z:b.z,damage:power.damage,knockback:7.2});
      if(result==='hit') {hits++; landed=true;}
    }
    if(f<1) return;
    b.cruise=2.8;
    b.spray=1;
    b.intent='circle';
    b.patience=14;
    // A dodged breach leaves it beached for longer.
    enter('recover',landed?.8:1.05);
  }

  function live(dt) {
    shoveStep(b,dt,(dx,dz)=>{
      if(open(b.x,b.z,b.x+dx,b.z+dz)) { b.x+=dx; b.z+=dz; }
    });
    b.age+=dt;
    b.time+=dt;
    b.calm=max(0,b.calm-dt);
    b.poise=max(0,b.poise-dt);
    b.spray=max(0,b.spray-dt*2.6);
    if(b.state!=='dead' && b.intent==='prowl' && noticed()) rouse();
    switch(b.state) {
      case 'dead':
        b.cruise=damp(b.cruise,0,5,dt);
        glide(dt);
        break;
      case 'windup': windup(dt); break;
      case 'lunge': breach(); break;
      case 'graze':
        b.cruise=0;
        if(b.age>=b.duration) enter('dive',.79);
        break;
      case 'recover':
      case 'surface':
        b.cruise=damp(b.cruise,0,5,dt);
        glide(dt);
        if(b.age<b.duration) break;
        if(b.state==='surface') enter('graze',3.2);
        else enter('dive',b.intent==='prowl' ? .79 : .52);
        break;
      case 'dive':
        travel(b.intent==='chase'?facing(b,player):b.yaw,2.6,1.6,dt);
        if(b.age<b.duration) break;
        if(b.intent==='prowl') wander();
        // Wounded, it comes round again sooner.
        if(b.intent==='circle') circle((.55+.6*random())*(target.hp<target.maxHp*.5?.3:.5));
        else enter('swim');
        break;
      case 'swim':
        if(b.intent!=='prowl') {
          b.patience-=dt;
          if(lost()) leave();
          else if(b.patience<=0) leave(6);
        }
        if(b.intent==='prowl') prowl(dt);
        else if(b.intent==='circle') circling(dt);
        else chase(dt);
        break;
    }
  }
  function update(dt) {
    if(!target.hp && b.state!=='dead') {
      enter('dead');
      b.age=4; b.depth=-1.65; b.cruise=0;
    }
    if(b.state==='dead' && b.age>20) return;
    if(ctx.ring?.safe && target.hp && b.intent!=='prowl') {
      spent=true;
      b.cruise=0;
      trail.reset(b);
      leave();
    }
    sense(dt);
    from.x=b.x; from.z=b.z; from.yaw=b.yaw;
    // Distant habitats tick slowly. Short steps keep the line, contact and
    // rock checks the same at any rate.
    const steps=ceil(dt*30-.001);
    for(let i=0;i<steps;i++) live(dt/steps);
    b.away=crust(b.x,b.z)>1.6;
    settle(ctx,rig,b,from,dt);
    trail.update(b,dt);
  }
  function state() {
    const {x,z,yaw,age,depth,intent}=b;
    return {x,z,yaw,age,depth,state:b.state,intent,hp:target.hp,engaged:target.engaged,
      locked:locked&&target.engaged,attacks,hits,destination:b.leg};
  }
  reset();
  // Player distance from the site within which every frame should be ticked.
  return {root,targets:[target],reset,update,state,activeRadius:26};
}
