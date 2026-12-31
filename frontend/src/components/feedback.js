function emit(type, detail) {
  window.dispatchEvent(new CustomEvent(type, { detail }));
}

export const notifyError = (message) =>
  emit("shop:notice", { message, error: true });
export const notifySuccess = (message) => emit("shop:notice", { message });
export const confirmAction = (options) =>
  new Promise((resolve) => emit("shop:confirm", { ...options, resolve }));
export const cartAdded = (cart, productId, size, color) => {
  const item = cart.items.find(
    (i) =>
      i.product?._id === productId &&
      (i.size || "") === (size || "") &&
      (i.color || "") === (color || ""),
  );
  emit("shop:cart", { items: cart.items, item });
};
