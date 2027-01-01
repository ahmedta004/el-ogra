/**
 * Owns cancellable callbacks for one lifetime. Cancelled callbacks are inert
 * even if the host has already queued them. A scope may be reused after clear.
 */
export class TimerScope {
  private readonly cancellations = new Set<() => void>();

  after(delayMs: number, callback: () => void): () => void {
    let active = true;
    const cancel = () => {
      active = false;
      clearTimeout(handle);
      this.cancellations.delete(cancel);
    };
    const handle = setTimeout(() => {
      if (!active) return;
      cancel();
      callback();
    }, delayMs);
    this.cancellations.add(cancel);
    return cancel;
  }

  every(intervalMs: number, callback: () => void): () => void {
    let active = true;
    const handle = setInterval(() => {
      if (active) callback();
    }, intervalMs);
    const cancel = () => {
      active = false;
      clearInterval(handle);
      this.cancellations.delete(cancel);
    };
    this.cancellations.add(cancel);
    return cancel;
  }

  clear(): void {
    for (const cancel of this.cancellations) cancel();
  }
}
