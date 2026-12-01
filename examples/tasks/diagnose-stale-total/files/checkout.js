// The checkout page. Every button press updates the cart, then redraws the total.
import { Cart } from './cart.js';

const cart = new Cart();
const screen = { total: '' };

function render() {
  screen.total = cart.total().toFixed(2);
}

export function onAdd(name, price) { cart.addItem(name, price); render(); }
export function onRemove(name) { cart.removeItem(name); render(); }
export function onCode(code) { cart.applyCode(code); render(); }
export { screen };
