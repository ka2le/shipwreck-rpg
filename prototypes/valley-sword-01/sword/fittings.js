// What the walker carries on screen is forged: blackened iron, worn gold and a cut ruby. The pictures are cast by
// scripts/hud-art.mjs. All of them are decorative. Their owner carries the accessible name.
const files=import.meta.glob('./fittings/*.webp',{eager:true,query:'?url',import:'default'});
const picture=(name,kind)=>`<img class="${kind}" alt="" draggable="false" src="${files['./fittings/'+name+'.webp']}">`;

// A button's rim, a dark pane that lights up behind it and what the button does.
export const medal=glyph=>`<span class="medal" aria-hidden="true"><i class="pane"></i>${picture('rim','rim')}${picture(glyph,'glyph')}</span>`;

// The gauge reads from the stone outward. The blood lies behind the iron and is moved by whoever owns the health.
export const gauge=()=>`<span class="gauge" aria-hidden="true"><span class="trough"><i class="ghost"></i><i class="fill"></i><b class="more"><i></i></b></span>${picture('health','iron')}${picture('heart','heart')}</span>`;
