// Browser-like back/forward history. Entries with the same key as the current one are not added twice.

export class NavHistory<T> {
  private items: { key: string; value: T }[] = [];
  private index = -1;
  private readonly limit: number;

  constructor(limit = 100) { this.limit = limit; }

  push(key: string, value: T): void {
    const cur = this.items[this.index];
    if (cur && cur.key === key) { cur.value = value; return; }
    this.items = this.items.slice(0, this.index + 1);
    this.items.push({ key, value });
    if (this.items.length > this.limit) this.items.shift();
    this.index = this.items.length - 1;
  }

  get canBack(): boolean { return this.index > 0; }
  get canForward(): boolean { return this.index >= 0 && this.index < this.items.length - 1; }
  get current(): T | null { return this.items[this.index]?.value ?? null; }

  back(): T | null {
    if (!this.canBack) return null;
    this.index -= 1;
    return this.items[this.index].value;
  }

  forward(): T | null {
    if (!this.canForward) return null;
    this.index += 1;
    return this.items[this.index].value;
  }
}
