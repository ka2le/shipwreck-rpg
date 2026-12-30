import { workshop, iron, black, brass, bronze, steel, quarter } from './workshop.js';

const sides=[-1,1];
const grain=[0xe9d5bd,0xf6efda,0xeedecb,0xfffee8,0xe0d5c8,0xf9eacb];

// At the next post the clasps, hinges and bevels are subpixel. Keep the
// same outline, band placement, grain and colours in a much cheaper shell.
function distantCase(w,h,d,strap) {
  const {box,panel,finish}=workshop();
  panel('plank',0xe8dbc7,0,h*.5,0,w-.048,h-.075,d-.048,0,0);
  for(const s of sides) {
    panel('paint',0xffffff,0,s===1?h-.082:.06,0,w,.115,d,0,0);
    panel('paint',0xffffff,s*(w/2-.06),h/2,0,.113,h,d,0,0);
    box(iron,s*strap,h/2,0,.125,h,d+.013);
    box(bronze,s*strap,h-.23,d/2+.011,.12,.225,.033);
    box(black,s*w*.5,h-.44,0,.042,.201,.446);
  }
  box(iron,0,h-.23,0,w-.021,.052,d-.008);
  panel('paint',0xffffff,0,h*.45,d*.5,.27,.27,.052,0,0,quarter*.5);
  return finish().map(part=>({...part,distant:true}));
}

export function cargoCase(long) {
  const {box,plate,panel,pin,facing,finish}=workshop();
  const w=long?2.36:1.64, h=long?1.4:1.11, d=long?.98:1.36;
  const seam=h-.23, strap=w*.31;

  // Blackened steel lining. The gaps between planks and under the lid
  // are real, as are the two levels of the folded lip.
  panel('fitting',black,0,h*.5,0,w-.11,h-.09,d-.11,.035,.01);
  panel('fitting',iron,0,seam,0,w-.035,d-.035,.056,.045,.009,0,-quarter);
  panel('fitting',bronze,0,seam+.015,0,w-.024,d-.024,.019,.05,.004,0,-quarter);
  for(const [y,height] of [[.06,.116],[h-.09,.082]]) {
    panel('paint',0xffffff,0,y,0,w-.021,d-.021,height,.06,.012,0,-quarter);
  }

  // The lid seats inside the rim. Twin iron bands carry the load to
  // the latches and sit just proud of the timber when stacked.
  const n=long?4:6, step=(d-.17)/n;
  for(let i=0;i<n;i++) {
    panel('plank',grain[i],0,h-.058,step*(i-(n-1)/2),w-.2,step-.008,.061,0,.008,0,-quarter);
  }
  for(const sign of sides) {
    const x=sign*strap;
    panel('fitting',black,x,h-.025,0,.128,d-.024,.036,.015,.006,0,-quarter);
    panel('fitting',iron,x,h-.01,0,.101,d-.033,.02,.012,.005,0,-quarter);
    for(const dir of sides) {
      pin(brass,x,h-.002,dir*(d*.5-.124),.022,.013,'y',6);
      box(bronze,x+dir*.036,h+.001,0,.006,.003,d-.33);
    }
    const a=sign*(w/2-.059);
    panel('fitting',iron,a,h-.021,0,.076,d-.11,.035,.013,.008,0,-quarter);
  }

  function bolt(x,y,z,r=.018) {
    pin(black,x,y,z,r*1.35,.008);
    pin(steel,x,y,z+.008,r,.013,'z',6);
  }

  function latch(x,z) {
    // The tongue closes over a square loop. A rolled pin runs through
    // both ears of the hinge, held by the two brass retaining washers.
    const y=seam-.03;
    panel('fitting',black,x,y,z+.011,.193,.346,.031,.034,.006);
    panel('fitting',bronze,x,y+.095,z+.033,.152,.123,.025,.02,.005);
    panel('fitting',iron,x,y-.088,z+.032,.134,.147,.025,.025,.005);
    for(const s of sides) {
      pin(brass,x+s*.043,y+.117,z+.05,.012,.01,'z',6);
      pin(brass,x+s*.068,y+.062,z+.052,.024,.021,'x');
      box(steel,x+s*.051,y-.004,z+.056,.011,.133,.012);
    }
    pin(steel,x,y+.063,z+.05,.017,.163,'x');
    pin(steel,x,y-.064,z+.054,.013,.11,'x');
    panel('fitting',brass,x,y-.049,z+.061,.078,.152,.026,.014,.006);
    box(iron,x,y-.097,z+.075,.048,.009,.005);
  }

  function grip(z) {
    const y=seam-.214;
    panel('fitting',black,0,y,z+.002,.463,.231,.025,.047,.005);
    panel('fitting',iron,0,y,z+.016,.415,.189,.018,.032,.006);
    panel('fitting',black,0,y,z+.025,.343,.142,.017,.022,.005);
    for(const s of sides) {
      pin(bronze,s*.146,y+.039,z+.046,.038,.041,'x');
      pin(brass,s*.118,y+.039,z+.046,.022,.015,'x');
      box(steel,s*.12,y-.009,z+.053,.023,.091,.026);
    }
    pin(steel,0,y-.05,z+.053,.015,.262,'x');
    pin(0x75462c,0,y-.05,z+.053,.023,.206,'x',10);
    for(const s of sides) pin(brass,s*.088,y-.05,z+.053,.026,.014,'x');
  }

  function badge(z) {
    const y=seam*.55;
    const diamond=(finish,c,r,at)=>panel(finish,c,0,y,z+at,r,r,.021,.022,.005,quarter*.5);
    diamond('fitting',black,.312,.014);
    diamond('paint',0xffffff,.276,.03);
    pin(bronze,0,y,z+.049,.101,.017,'z',12);
    pin(black,0,y,z+.06,.084,.013,'z',12);
    for(let i=0;i<4;i++) {
      const a=i*quarter;
      plate('fitting',i%2?brass:0xffdd94,[[0,.133],[-.03,.04],[0,.016],[.03,.04]],0,y,z+.069,.008,.002,a);
    }
    pin(brass,0,y,z+.075,.021,.012,'z',6);
  }

  for(let i=0;i<4;i++) {
    facing(i*quarter);
    const end=i%2, span=end?d:w, z=(end?w:d)*.5-.029;
    const rows=long?5:4, width=span-.15, pitch=(seam-.126)/rows;
    for(let j=0;j<rows;j++) {
      const tint=grain[(j+2*i)%grain.length];
      panel('plank',tint,0,.106+(j+.5)*pitch,z-.021,width,pitch-.006,.042,0,.006);
    }
    panel('plank',0xffeed9,0,seam+.081,z-.016,width,.101,.032,0,.006);
    // Corner stiles butt against the cap and foot. The flared bronze
    // shoes cover the joints and carry the wear on the exposed tips.
    for(const s of sides) {
      const x=s*(span*.5-.073);
      panel('paint',0xffffff,x,seam/2+.039,z-.001,.13,seam-.109,.063,.009,.008);
      for(const [y,dir] of [[.011,1],[h-.009,-1]]) {
        const profile=[[.058,0],[-.189,0],[-.189,.079],[-.062,.146],[-.029,.188],[.058,.188]];
        plate('fitting',iron,profile.map(([u,v])=>[s*u,v*dir]),x,y,z+.029,.025,.006);
        bolt(x-s*.134,y+dir*.052,z+.049,.016);
        bolt(x+s*.006,y+dir*.127,z+.049);
        box(brass,x-s*.068,y+dir*.01,z+.049,.238,.012,.009);
      }
      bolt(x,seam-.128,z+.035);
      if(!end) {
        const a=s*strap;
        panel('fitting',black,a,h/2,z+.006,.129,h-.056,.032,.015,.005);
        panel('fitting',iron,a,h/2,z+.025,.1,h-.07,.017,.012,.005);
        bolt(a,.157,z+.039);
        if(i===0) latch(a,z+.011);
        else {
          panel('fitting',bronze,a,seam-.067,z+.045,.144,.293,.029,.026,.006);
          pin(steel,a,seam,z+.068,.029,.173,'x',10);
          for(const t of sides) pin(iron,a+.055*t,seam,z+.068,.034,.043,'x');
          bolt(a,seam-.144,z+.063);
        }
      }
    }
    if(end) {
      grip(z);
      const y=seam*.42;
      panel('paint',0xffffff,0,y,z+.009,width-.055,.093,.028,.021,.006);
      for(const s of sides) bolt(s*(width*.5-.083),y,z+.027,.014);
      for(const m of [-1,0,1]) box(0xeec47c,m*.065,y,z+.025,.03,.072,.005,-.38);
    } else {
      if(i===0) badge(z);
      else grip(z+.006);
      if(long) {
        // Mortised diagonal braces leave a clear seat for the escutcheon.
        for(const s of sides) {
          const y=seam*.535;
          const a=Math.atan2(.446,y-.096)*s;
          const l=Math.hypot(.446,y-.096);
          const x=s*(strap-.255);
          for(const dir of sides) {
            panel('paint',0xf3ece0,x,y+dir*(y-.096)*.5,z+.008,.105,l,.035,.013,.008,-a*dir);
            pin(brass,x+s*.156,y+dir*(y-.096)*.85,z+.031,.016,.013,'z',6);
          }
          pin(bronze,s*.268,y,z+.03,.043,.018);
          pin(steel,s*.268,y,z+.047,.023,.019,'z',6);
        }
      }
    }
  }
  return {w,h,d,parts:finish().concat(distantCase(w,h,d,strap))};
}
