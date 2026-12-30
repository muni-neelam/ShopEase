const router = require("express").Router();
const auth = require("../middleware/auth");
const products = require("../controllers/productsController");

router.get("/", products.getAllProducts);
router.post("/assistant", require("../controllers/assistant"));
router.get("/saved", auth, products.getAllProducts);
router.get("/wishlist", auth, products.wishlist);
router.put("/:id/wishlist", auth, products.save);
router.delete("/:id/wishlist", auth, products.save);
router.get("/:id/reviews", products.reviews);
router.put("/:id/reviews", auth, products.review);
router.get("/:id/related", products.related);
router.get("/:id/together", products.together);
router.get("/:id", products.getProductById);

module.exports = router;
