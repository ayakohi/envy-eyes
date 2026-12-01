// Shopping cart with a cached subtotal.
export class Cart {
  constructor() {
    this.items = [];
    this._subtotal = null;
    this.discount = 0;
  }

  addItem(name, price, qty = 1) {
    const found = this.items.find((i) => i.name === name);
    if (found) found.qty += qty;
    else this.items.push({ name, price, qty });
  }

  removeItem(name) {
    this.items = this.items.filter((i) => i.name !== name);
    this._subtotal = null;
  }

  subtotal() {
    if (this._subtotal === null) {
      this._subtotal = this.items.reduce((sum, i) => sum + i.price * i.qty, 0);
    }
    return this._subtotal;
  }

  applyCode(code) {
    const codes = { SAVE10: 0.1, HALF: 0.5 };
    if (!(code in codes)) throw new Error(`unknown code ${code}`);
    this.discount = codes[code];
  }

  total() {
    return Math.round(this.subtotal() * (1 - this.discount) * 100) / 100;
  }
}
