export function createScheduler({ now = () => performance.now(), raf = callback => requestAnimationFrame(callback) } = {}) {
  const jobs = new Set();
  let paused = false;
  let last = now();
  let queued = false;
  let elapsedMs = 0;
  function tick() {
    queued = false;
    if (paused || jobs.size === 0) return;
    const current = now();
    const dt = Math.min(0.05, Math.max(0, (current - last) / 1000));
    const passed = Math.max(0, current - last);
    elapsedMs += passed;
    last = current;
    for (const job of [...jobs]) {
      if (!jobs.has(job)) continue;
      if (job.type === 'frame') job.fn(dt);
      else {
        job.remaining -= passed;
        if (job.remaining <= 0) {
          if (job.type === 'after') jobs.delete(job);
          else job.remaining = job.interval;
          job.fn();
        }
      }
    }
    schedule();
  }
  function schedule() {
    if (!queued && !paused && jobs.size) { queued = true; raf(tick); }
  }
  function add(type, ms, fn) {
    const job = { type, interval: ms, remaining: ms, fn };
    jobs.add(job);
    if (jobs.size === 1) last = now();
    schedule();
    return () => jobs.delete(job);
  }
  return {
    after: (ms, fn) => add('after', ms, fn),
    every: (ms, fn) => add('every', ms, fn),
    frame: fn => add('frame', 0, fn),
    pause() { if (!paused) { paused = true; } },
    resume() { if (paused) { paused = false; last = now(); schedule(); } },
    clearAll() { jobs.clear(); },
    elapsed: () => elapsedMs,
    get activeCount() { return jobs.size; }
  };
}
