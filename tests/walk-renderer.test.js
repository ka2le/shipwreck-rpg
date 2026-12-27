import test from 'node:test';
import assert from 'node:assert/strict';
import { getEventListeners } from 'node:events';
import { openWalkContext } from '../site/walk-renderer.js';

function canvasWith(accept) {
  const canvas=new EventTarget();
  canvas.attempts=[];
  canvas.getContext=(type,options)=>{
    assert.equal(type,'webgl2');
    canvas.attempts.push(options);
    return accept(options);
  };
  return canvas;
}

test('a working canvas keeps its requested settings and needs just one context',()=>{
  const gl={};
  const canvas=canvasWith(()=>gl);
  assert.deepEqual(openWalkContext(canvas,true),{context:gl,recovered:false});
  assert.deepEqual(canvas.attempts,[{powerPreference:'high-performance',antialias:true}]);
  assert.equal(getEventListeners(canvas,'webglcontextcreationerror').length,0);
});

test('use the browser default context when multisampling is refused',()=>{
  const gl={};
  const canvas=canvasWith(options=>options?.antialias ? null : gl);
  assert.deepEqual(openWalkContext(canvas,true),{context:gl,recovered:true});
  assert.equal(canvas.attempts.length,2);
});

test('try the low-power adapter even on Light when the browser default also fails',()=>{
  const gl={};
  const canvas=canvasWith(options=>{
    if(options?.powerPreference==='high-performance') throw new Error('Adapter unavailable');
    return options?.powerPreference==='low-power' ? gl : null;
  });
  assert.deepEqual(openWalkContext(canvas,false),{context:gl,recovered:true});
  assert.ok(canvas.attempts.every(options=>!options?.antialias));
});

test('keep browser diagnostics once when every WebGL 2 request fails',()=>{
  const canvas=canvasWith(options=>{
    if(!options) throw new Error('Context refused');
    canvas.dispatchEvent(Object.assign(new Event('webglcontextcreationerror'),{statusMessage:'Driver blocked'}));
    return null;
  });
  assert.throws(()=>openWalkContext(canvas,false),error=>{
    assert.match(error.message,/WebGL 2/);
    assert.match(error.message,/Context refused/);
    assert.equal(error.message.match(/Driver blocked/g).length,1);
    return true;
  });
  assert.equal(getEventListeners(canvas,'webglcontextcreationerror').length,0);
});
