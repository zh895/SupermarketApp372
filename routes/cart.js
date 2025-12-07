const express = require("express");
const router = express.Router();
const cartController = require("../controllers/cartController");

router.post("/add", cartController.addToCart);
router.get("/", cartController.viewCart);
router.post("/checkout", cartController.checkout);

router.get("/success", (req, res) => {
    res.render("checkout_success");
});

module.exports = router;
