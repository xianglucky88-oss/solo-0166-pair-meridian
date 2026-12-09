export class LogMass {
  max = -Infinity;
  tail = 0;
  add(value) {
    if (value > this.max) {
      this.tail = (1 + this.tail) * Math.exp(this.max - value);
      this.max = value;
    } else this.tail += Math.exp(value - this.max);
  }
  probability(value) { return Math.exp(-this.nll(value)); }
  nll(value) { return Math.log1p(this.tail) + (this.max - value); }
}
