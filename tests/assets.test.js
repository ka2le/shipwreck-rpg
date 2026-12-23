import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

for(const [file, clips] of [
  ['creatures-01/solo.glb', ['Idle','Nest defense','Watch and warn']],
  ['creatures-01/team.glb', ['Ledge watch']],
  ['octo-rat-01/model/octo-rat.glb', ['Idle', 'Lunge']]
]){
  test(file+' is a portable animated model with the expected clips',async()=>{
    const bytes=await readFile(new URL('../prototypes/'+file,import.meta.url));
    assert.equal(bytes.toString('ascii',0,4),'glTF');
    assert.equal(bytes.readUInt32LE(4),2);
    assert.equal(bytes.readUInt32LE(8),bytes.length);
    const data=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
    assert.ok(data.meshes.length>0);
    for(const entry of [...data.buffers,...data.images||[]]){
      assert.ok(!entry.uri||entry.uri.startsWith('data:'),'External file '+entry.uri);
    }
    for(const clip of clips){
      assert.ok(data.animations.some(a=>a.name===clip&&a.channels.length>0),'Missing animation '+clip);
    }
  });
}
