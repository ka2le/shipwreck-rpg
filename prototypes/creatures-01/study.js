import {viewCreature} from '../../shared/creature-viewer.js'
import soloURL from './solo.glb?url'
import teamURL from './team.glb?url'
import {ledge} from './ledge.js'
import {steam} from './steam.js'

viewCreature({
  title:'Ventback',
  models:{
    solo:{url:soloURL, name:'Solo Ventback', scale:1},
    team:{url:teamURL, name:'Team Ventback', scale:.81}
  },
  target:[.12,1.34,.17], direction:[-.56,.31,1],
  frameWidth:7.7, frameHeight:6.05, minimum:2.95,
  habitat:ledge, effects:(model,id)=>steam(model,id==='solo')
})
