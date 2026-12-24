import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

for(const [file, clips] of [
  ['creatures-01/solo.glb', ['Idle','Nest defense','Watch and warn']],
  ['creatures-01/team.glb', ['Ledge watch']],
  ['octo-rat-01/model/octo-rat.glb', ['Idle', 'Lunge']],
  ['octo-rat-02/model/octo-rat.glb', []],
  ['octo-rat-02/model/octo-rat-game.glb', []],
  ['grove-sword-01/rivals/rootknife.glb', []],
  ['valley-sword-01/rivals/rootknife.glb', []],
  ['wreck-mole-01/model/wreck-mole.glb', ['Reach', 'Retreat']],
  ['ventback-02/model/ventback.glb', ['Ledge watch', 'Guard']],
  ['ventback-02/model/clutch.glb', []],
  ['pelican-bloom-01/model/pelican-bloom.glb', ['Brace']],
  ['reef-snail-01/model/reef-snail.glb', ['Graze']],
  ['reef-snail-01/model/reef-snail-turquoise.glb', ['Graze']]
]){
  test(file+' is a self-contained glTF 2 model with the expected clips',async()=>{
    const bytes=await readFile(new URL('../prototypes/'+file,import.meta.url));
    assert.equal(bytes.toString('ascii',0,4),'glTF');
    assert.equal(bytes.readUInt32LE(4),2);
    assert.equal(bytes.readUInt32LE(8),bytes.length);
    const data=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
    assert.equal(data.asset.version,'2.0');
    assert.ok(data.scenes[data.scene ?? 0].nodes.length>0);
    assert.ok(data.meshes.length>0 && data.materials.length>0);
    for(const entry of [...data.buffers,...data.images||[]]){
      assert.ok(!entry.uri||entry.uri.startsWith('data:'),'External file '+entry.uri);
    }
    for(const clip of clips){
      assert.ok(data.animations.some(a=>a.name===clip&&a.channels.length>0),'Missing animation '+clip);
    }
  });
}
