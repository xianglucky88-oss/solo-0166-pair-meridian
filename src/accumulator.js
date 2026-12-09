export class Sum {
  total = 0;
  correction = 0;
  add(value) {
    const next = this.total + value;
    this.correction += Math.abs(this.total) >= Math.abs(value) ? (this.total - next) + value : (value - next) + this.total;
    this.total = next;
  }
  value() { return this.total + this.correction; }
}
