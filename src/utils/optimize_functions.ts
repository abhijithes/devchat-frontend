/** Runs `func` at most once in `delay` milliseconds. Calls in between are dropped. */
export function throttle<Args extends unknown[]>(func: (...args: Args) => void, delay: number) {
  let lastCall = 0;

  return (...args: Args) => {
    const now = Date.now();
    if (now - lastCall >= delay) {
      lastCall = now;
      func(...args);
    }
  };
}
