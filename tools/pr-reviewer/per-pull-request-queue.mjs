export class PerPullRequestQueue {
  #handle;
  #running = new Map();
  #waitingItems = new Map();

  constructor(handle) {
    this.#handle = handle;
  }

  enqueue(prNumber, item) {
    if (!this.#running.has(prNumber)) {
      this.#start(prNumber, [item]);
      return;
    }
    const waiting = this.#waitingItems.get(prNumber) ?? [];
    this.#waitingItems.set(prNumber, [...waiting, item]);
  }

  async whenIdle() {
    while (this.#running.size > 0) {
      await Promise.allSettled([...this.#running.values()]);
    }
  }

  #start(prNumber, items) {
    const run = this.#handle(prNumber, items)
      .catch((error) => console.error(`PR #${prNumber} run failed:`, error))
      .finally(() => this.#finish(prNumber));
    this.#running.set(prNumber, run);
  }

  #finish(prNumber) {
    this.#running.delete(prNumber);
    const waiting = this.#waitingItems.get(prNumber);
    if (!waiting) return;
    this.#waitingItems.delete(prNumber);
    this.#start(prNumber, waiting);
  }
}
