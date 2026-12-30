const coupons = new Map([
  ["SHOPEASEFIRST", { minimum: 1000, discount: 200 }],
  ["SHOPEASE250", { minimum: 2000, discount: 250 }],
]);

class CheckoutError extends Error {}

function validOptions(product, { size, color }) {
  return (product.sizes.length ? product.sizes.includes(size) : size === undefined) &&
    (product.colors.length ? product.colors.includes(color) : color === undefined);
}

function quote(cart, usedCoupons = [], customRule) {
  if (!cart?.items.length) throw new CheckoutError("Cart is empty");
  let amount = 0;
  const items = cart.items.map(({ product, qty, size, color }) => {
    if (!Number.isSafeInteger(qty) || qty < 1 || !product || !(product.stock >= qty))
      throw new CheckoutError("Item unavailable or insufficient stock");
    if (!validOptions(product, { size, color }))
      throw new CheckoutError("Remove the item and select available options again");
    const price = Math.round(product.price * 100);
    amount += price * qty;
    if (price <= 0 || !Number.isSafeInteger(amount))
      throw new CheckoutError("Invalid product price");
    return { product: product._id, qty, size, color, price: price / 100 };
  });
  const coupon = cart.coupon;
  let discount = 0;
  if (coupon) {
    const rule = coupons.get(coupon) || customRule;
    if (!rule) throw new CheckoutError("Invalid coupon code");
    if (usedCoupons.includes(coupon)) throw new CheckoutError("Coupon already used");
    if (amount < rule.minimum * 100)
      throw new CheckoutError("Minimum order value ₹" + rule.minimum + " required");
    discount = rule.discount;
  }
  return { items, subtotal: amount / 100, coupon, discount, total: (amount - discount * 100) / 100 };
}

module.exports = { quote, CheckoutError, validOptions, coupons };
