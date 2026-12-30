// Only fresh world draws count. A reused image, pause, attack or a live gate
// says little about how much of the next walking frame the world will take.
export function worldScale(gl) {
  const timer = gl.getExtension?.('EXT_disjoint_timer_query_webgl2');
  const pending = [], free = [];
  let level = 10, slow = 0, quick = 0, previousDraw = false, gpuMs = null;
  let current;

  function reset() {
    for (const query of pending) gl.deleteQuery(query);
    pending.length = 0;
    previousDraw = false;
    slow = quick = 0;
  }

  function sample(ms, budget) {
    if (!(ms > 0 && ms < 125)) return;
    // Leave room for the hands and final pass. Without timers the nearest
    // useful observation is a missed refresh following a real world draw.
    const late = ms > budget * (timer ? .94 : 1.4);
    const early = ms < budget * (timer ? .64 : 1.08);
    slow = late ? slow + 1 : Math.max(0, slow - 1);
    quick = early ? quick + 1 : Math.max(0, quick - 12);
    if (level > 8 && slow >= 8) { level--; reset(); }
    else if (level < 10 && quick >= 90) { level++; reset(); }
  }

  return {
    get scale() { return level / 10; },
    get gpuMs() { return gpuMs; },
    get timing() { return timer ? 'gpu' : 'interval'; },
    begin() {
      if (!timer || pending.length >= 5) return;
      current = free.pop() || gl.createQuery();
      if (current) gl.beginQuery(timer.TIME_ELAPSED_EXT, current);
    },
    end() {
      if (current) {
        gl.endQuery(timer.TIME_ELAPSED_EXT);
        pending.push(current);
        current = null;
      }
      previousDraw = true;
    },
    advance(ms, budget, walking) {
      if (!walking || ms <= 0 || ms > 125) { reset(); return; }
      if (timer) {
        // Do not block on a busy GPU. A clock change invalidates all
        // outstanding measurements, including ones still on the GPU.
        if (pending.length && gl.getParameter(timer.GPU_DISJOINT_EXT)) reset();
        while (pending.length && gl.getQueryParameter(pending[0], gl.QUERY_RESULT_AVAILABLE)) {
          const query = pending.shift();
          gpuMs = gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6;
          free.push(query);
          sample(gpuMs, budget);
        }
      } else if (previousDraw) sample(ms, budget);
      previousDraw = false;
    },
    restart() { reset(); level = 10; gpuMs = null; },
    dispose() {
      reset();
      for (const query of free) gl.deleteQuery(query);
      free.length = 0;
      level = 10;
    }
  };
}
