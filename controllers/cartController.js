const db = require("../db");

// =========================
// STEP 2 — Add to Cart
// (Legacy helper – only used if a route calls cartController.addToCart)
// =========================
exports.addToCart = (req, res) => {
    const id = req.body.id;
    const name = req.body.name;
    const price = Number(req.body.price);

    if (!req.session.cart) {
        req.session.cart = [];
    }

    let found = false;
    let index = 0;

    // If item already in cart → increase qty
    while (index < req.session.cart.length) {
        if (req.session.cart[index].id === id) {
            req.session.cart[index].qty = req.session.cart[index].qty + 1;
            found = true;
        }
        index = index + 1;
    }

    // If item not found → add new item
    if (!found) {
        req.session.cart.push({
            id: id,
            name: name,
            price: price,
            qty: 1
        });
    }

    res.redirect("/cart");
};

// =========================
// STEP 3 — View Cart Page
// (Only used if your route calls cartController.viewCart)
// =========================
exports.viewCart = (req, res) => {
    const cart = req.session.cart || [];

    let total = 0;
    let index = 0;

    while (index < cart.length) {
        const price = Number(cart[index].price) || 0;
        const qty = Number(cart[index].qty ?? cart[index].quantity ?? 0);
        total = total + (price * qty);
        index = index + 1;
    }

    res.render("cart", { cart: cart, total: total });
};

// =========================
// STEP 4 — Checkout with DB + quantity deduction
// =========================
exports.checkout = (req, res) => {
    const cart = req.session.cart || [];

    // If cart is empty, go back to cart page
    if (!cart || cart.length === 0) {
        return res.redirect("/cart");
    }

    // Recompute total on server
    const total = cart.reduce((sum, item) => {
        const price = Number(item.price) || 0;
        const qty = Number(item.qty ?? item.quantity ?? 0);
        return sum + price * qty;
    }, 0);

    console.log("Checkout cart:", cart);
    console.log("Checkout total:", total);

    // 1. Insert into orders table
    db.query(
        "INSERT INTO orders (total) VALUES (?)",
        [total],
        (err, orderResult) => {
            if (err) {
                console.error("Error inserting into orders:", err);
                return res.status(500).send("Checkout failed (orders): " + err.sqlMessage);
            }

            const orderId = orderResult.insertId;
            console.log("Created order with ID:", orderId);

            // 2. Insert each item and update product quantity
            let remaining = cart.length;
            let hasError = false;

            if (remaining === 0) {
                // just in case, but normally cart.length > 0
                req.session.cart = [];
                return res.redirect("/cart/success");
            }

            cart.forEach((item) => {
                if (hasError) return; // already failed, ignore further callbacks

                const productId = item.productId ?? item.id;
                const qty = Number(item.qty ?? item.quantity ?? 0);
                const price = Number(item.price) || 0;

                if (!productId || qty <= 0) {
                    console.warn("Skipping invalid cart item:", item);
                    remaining -= 1;
                    if (remaining === 0 && !hasError) {
                        req.session.cart = [];
                        return res.redirect("/cart/success");
                    }
                    return;
                }

                // 2a. Insert into order_items
                db.query(
                    "INSERT INTO order_items (order_id, product_id, qty, price) VALUES (?,?,?,?)",
                    [orderId, productId, qty, price],
                    (err) => {
                        if (err) {
                            hasError = true;
                            console.error("Error inserting into order_items:", err);
                            return res.status(500).send("Checkout failed (order_items): " + err.sqlMessage);
                        }

                        // 2b. Deduct quantity from products table
                        db.query(
                            "UPDATE products SET quantity = quantity - ? WHERE id = ?",
                            [qty, productId],
                            (err) => {
                                if (err) {
                                    hasError = true;
                                    console.error("Error updating products quantity:", err);
                                    return res.status(500).send("Checkout failed (products): " + err.sqlMessage);
                                }

                                // One item fully processed
                                remaining -= 1;

                                // When all items are processed successfully
                                if (remaining === 0 && !hasError) {
                                    req.session.cart = [];
                                    return res.redirect("/cart/success");
                                }
                            }
                        );
                    }
                );
            });
        }
    );
};
