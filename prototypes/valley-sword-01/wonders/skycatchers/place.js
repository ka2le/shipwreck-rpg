// Keep the approaches for old links. This switch restores both the
// installations and their entries in Teleport.
export const installed=false;

// Natural gaps beside three trails. Nothing is cleared, including at the
// feet of the masts. Look a little downwind to frame the whole windsock.
function approach(id,label,craft,tags,x,z,u,v,pitch) {
  const offset=craft==='helm' ? 0 : 1.16;
  const yaw=Math.atan2(u-x-.83*offset,v-z-.55*offset);
  return {id,label,craft,x,z,r:0,hidden:!installed,start:{x:u,z:v,yaw,pitch},
    tags:'discovery discoveries detour unique sailcloth wind '+tags};
}

export const sites=[
  approach('tidewheel','Tidewheel · east shore','helm','ship wheel helm windmill sails bells',
    244.3,-552.71,237.23,-559.78,.254),
  approach('flying-fish','Flying fish · west shore','fish','windsock kite fins',
    -121.08,-558.46,-111.84,-562.28,.207),
  approach('flying-squid','Flying squid · River Way','squid','windsock kite tentacles',
    140.04,-999.65,130.81,-995.82,.184)
];
