/** Small seeded generator (mulberry32), so the same start time always yields the same demo data. */
export class Random {
  constructor(private state: number) {}

  /** Exposed so a saved demo can continue from exactly where it stopped. */
  get seed(): number {
    return this.state;
  }
  set seed(value: number) {
    this.state = value >>> 0;
  }

  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }

  pick<T>(items: readonly T[]): T {
    return items[this.int(0, items.length - 1)];
  }

  weighted<T extends { weight: number }>(items: readonly T[]): T {
    let roll = this.next() * items.reduce((sum, item) => sum + item.weight, 0);
    for (const item of items) {
      roll -= item.weight;
      if (roll <= 0) return item;
    }
    return items[items.length - 1];
  }

  hex(length: number): string {
    return Array.from({ length }, () => this.int(0, 15).toString(16)).join("");
  }

  /** An address from the ranges reserved for documentation. It never belongs to anyone. */
  documentationIp(): string {
    return `${this.pick(["192.0.2", "198.51.100", "203.0.113"])}.${this.int(2, 250)}`;
  }
}
