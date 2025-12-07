const express = require('express');
const mysql = require('mysql2');
const session = require('express-session');
const flash = require('connect-flash');
const multer = require('multer');
const MarketController = require('./controllers/MarketControllers');
const cartController = require('./controllers/cartController');
const app = express();

// Set up multer for file uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'public/images');
    },
    filename: (req, file, cb) => {
        cb(null, file.originalname); 
    }
});

const upload = multer({ storage: storage });

const connection = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: 'Republic_C207',
    database: 'c372_supermarketdb'
});

connection.connect((err) => {
    if (err) {
        console.error('Error connecting to MySQL:', err);
        return;
    }
    console.log('Connected to MySQL database');
});

// Set up view engine
app.set('view engine', 'ejs');
app.use(express.static('public'));
app.use(express.urlencoded({ extended: false }));
app.use(express.json());

// Session Middleware
app.use(session({
    secret: 'secret',
    resave: false,
    saveUninitialized: true,
    cookie: { maxAge: 1000 * 60 * 60 * 24 * 7 } 
}));

app.use(flash());

// After app.use(flash());
app.use((req, res, next) => {
  const cart = req.session.cart || [];
  res.locals.cartCount = cart.length;
  next();
});


// Middleware to check if user is logged in
const checkAuthenticated = (req, res, next) => {
    if (req.session.user) {
        return next();
    } else {
        req.flash('error', 'Please log in to view this resource');
        res.redirect('/login');
    }
};

// Middleware to check if user is admin
const checkAdmin = (req, res, next) => {
    if (req.session.user.role === 'admin') {
        return next();
    } else {
        req.flash('error', 'Access denied');
        res.redirect('/shopping');
    }
};

// Middleware for form validation
const validateRegistration = (req, res, next) => {
    const { username, email, password, address, contact, role } = req.body;

    if (!username || !email || !password || !address || !contact || !role) {
        return res.status(400).send('All fields are required.');
    }
    
    if (password.length < 6) {
        req.flash('error', 'Password should be at least 6 or more characters long');
        req.flash('formData', req.body);
        return res.redirect('/register');
    }
    next();
};

// ===== USER AUTHENTICATION ROUTES =====
app.get('/', (req, res) => {
    res.render('index', { user: req.session.user });
});

app.get('/register', (req, res) => {
    res.render('register', { messages: req.flash('error'), formData: req.flash('formData')[0] });
});

app.post('/register', validateRegistration, (req, res) => {
    const { username, email, password, address, contact, role } = req.body;
    const sql = 'INSERT INTO users (username, email, password, address, contact, role) VALUES (?, ?, SHA1(?), ?, ?, ?)';
    
    connection.query(sql, [username, email, password, address, contact, role], (err, result) => {
        if (err) {
            throw err;
        }
        console.log(result);
        req.flash('success', 'Registration successful! Please log in.');
        res.redirect('/login');
    });
});

app.get('/login', (req, res) => {
    res.render('login', { messages: req.flash('success'), errors: req.flash('error') });
});

app.post('/login', (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        req.flash('error', 'All fields are required.');
        return res.redirect('/login');
    }

    const sql = 'SELECT * FROM users WHERE email = ? AND password = SHA1(?)';
    connection.query(sql, [email, password], (err, results) => {
        if (err) {
            throw err;
        }

        if (results.length > 0) {
            req.session.user = results[0]; 
            req.flash('success', 'Login successful!');
            if (req.session.user.role == 'user')
                res.redirect('/shopping');
            else
                res.redirect('/inventory');
        } else {
            req.flash('error', 'Invalid email or password.');
            res.redirect('/login');
        }
    });
});

app.get('/logout', (req, res) => {
    req.session.destroy();
    res.redirect('/');
});

// ===== PRODUCT MANAGEMENT ROUTES (ADMIN) =====
app.get('/inventory', checkAuthenticated, checkAdmin, (req, res) => {
    connection.query('SELECT * FROM products', (error, results) => {
        if (error) throw error;
        res.render('inventory', { products: results, user: req.session.user });
    });
});

app.get('/addProduct', checkAuthenticated, checkAdmin, (req, res) => {
    res.render('addProduct', { user: req.session.user }); 
});

app.post('/addProduct', checkAuthenticated, checkAdmin, upload.single('image'), (req, res) => {
    const { name, quantity, price } = req.body;
    let image = req.file ? req.file.filename : null;

    const productData = {
        productName: name,
        quantity: quantity,
        price: price,
        image: image
    };

    const sql = 'INSERT INTO products (productName, quantity, price, image) VALUES (?, ?, ?, ?)';
    connection.query(sql, [productData.productName, productData.quantity, productData.price, productData.image], (error, results) => {
        if (error) {
            console.error("Error adding product:", error);
            res.status(500).send('Error adding product');
        } else {
            req.flash('success', 'Product added successfully');
            res.redirect('/inventory');
        }
    });
});

app.get('/updateProduct/:id', checkAuthenticated, checkAdmin, (req, res) => {
    const productId = req.params.id;
    const sql = 'SELECT * FROM products WHERE id = ?';

    connection.query(sql, [productId], (error, results) => {
        if (error) throw error;

        if (results.length > 0) {
            res.render('updateProduct', { product: results[0], user: req.session.user });
        } else {
            res.status(404).send('Product not found');
        }
    });
});

app.post('/updateProduct/:id', checkAuthenticated, checkAdmin, upload.single('image'), (req, res) => {
    const productId = req.params.id;
    const { name, quantity, price } = req.body;
    let image = req.body.currentImage;
    
    if (req.file) {
        image = req.file.filename;
    }

    const sql = 'UPDATE products SET productName = ?, quantity = ?, price = ?, image = ? WHERE id = ?';
    connection.query(sql, [name, quantity, price, image, productId], (error, results) => {
        if (error) {
            console.error("Error updating product:", error);
            res.status(500).send('Error updating product');
        } else {
            req.flash('success', 'Product updated successfully');
            res.redirect('/inventory');
        }
    });
});

app.get('/deleteProduct/:id', checkAuthenticated, checkAdmin, (req, res) => {
    const productId = req.params.id;

    connection.query('DELETE FROM products WHERE id = ?', [productId], (error, results) => {
        if (error) {
            console.error("Error deleting product:", error);
            res.status(500).send('Error deleting product');
        } else {
            req.flash('success', 'Product deleted successfully');
            res.redirect('/inventory');
        }
    });
});

// ===== SHOPPING ROUTES (USER) =====
app.get('/shopping', checkAuthenticated, (req, res) => {
    connection.query('SELECT * FROM products', (error, results) => {
        if (error) throw error;
        res.render('shopping', { user: req.session.user, products: results });
    });
});

app.get('/product/:id', checkAuthenticated, (req, res) => {
    const productId = req.params.id;

    connection.query('SELECT * FROM products WHERE id = ?', [productId], (error, results) => {
        if (error) throw error;

        if (results.length > 0) {
            res.render('product', { product: results[0], user: req.session.user });
        } else {
            res.status(404).send('Product not found');
        }
    });
});

//app.post('/add-to-cart/:id', checkAuthenticated, (req, res) => {
//    const productId = parseInt(req.params.id);
//    const quantity = parseInt(req.body.quantity) || 1;
//
//    connection.query('SELECT * FROM products WHERE id = ?', [productId], (error, results) => {
//       if (error) throw error;
//
//        if (results.length > 0) {
//            const product = results[0];
//
//           if (!req.session.cart) {
//                req.session.cart = [];
//            }
//
//            const existingItem = req.session.cart.find(item => item.productId === productId);
//            if (existingItem) {
//                existingItem.quantity += quantity;
//            } else {
//                req.session.cart.push({
//                    id: product.productId,
//                    productName: product.productName,
//                    price: product.price,
//                    quantity: quantity,
//                    image: product.image
//                });
//            }
//
//            res.redirect('/cart');
//        } else {
//            res.status(404).send("Product not found");
//        }
//    });
//});

 app.get('/cart', checkAuthenticated, (req, res) => {
   const cart = req.session.cart || [];
  res.render('cart', { cart, user: req.session.user });
}); 

app.post('/add-to-cart/:id', checkAuthenticated, (req, res) => {
    const productId = parseInt(req.params.id, 10);
    const quantity = parseInt(req.body.quantity, 10) || 1;

    connection.query('SELECT * FROM products WHERE id = ?', [productId], (error, results) => {
        if (error) throw error;

        if (results.length > 0) {
            const product = results[0];

            if (!req.session.cart) {
                req.session.cart = [];
            }

            const existingItem = req.session.cart.find(item => item.productId === product.id);

            if (existingItem) {
                const maxQty = existingItem.stock ?? product.quantity ?? 999999;
                const newQty = existingItem.quantity + quantity;
                existingItem.quantity = newQty > maxQty ? maxQty : newQty;
            } else {
                req.session.cart.push({
                    productId: product.id,
                    productName: product.productName,
                    price: Number(product.price),
                    quantity: quantity,
                    image: product.image,
                    stock: product.quantity    // 👈 store current stock snapshot
                });
            }

            res.redirect('/cart');
        } else {
            res.status(404).send("Product not found");
        }
    });
});

// Update quantity (+ / -)
app.post('/cart/update-qty/:id', checkAuthenticated, (req, res) => {
    const productId = parseInt(req.params.id, 10);
    const action = req.body.action; // 'inc' or 'dec'

    const cart = req.session.cart || [];
    const item = cart.find(
        i => i.productId === productId || i.id === productId
    );

    if (item) {
        const currentQty = item.quantity ?? item.qty ?? 0;
        const maxQty = item.stock ?? 999999;

        if (action === 'inc') {
            if (currentQty < maxQty) {
                item.quantity = currentQty + 1;
            }
        } else if (action === 'dec') {
            if (currentQty > 1) {
                item.quantity = currentQty - 1;
            } else {
                // If dropping below 1, remove item
                req.session.cart = cart.filter(
                    i => (i.productId ?? i.id) !== productId
                );
            }
        }
    }

    res.redirect('/cart');
});

// Remove item entirely
app.post('/cart/remove/:id', checkAuthenticated, (req, res) => {
    const productId = parseInt(req.params.id, 10);
    const cart = req.session.cart || [];

    req.session.cart = cart.filter(
        i => (i.productId ?? i.id) !== productId
    );

    res.redirect('/cart');
});

// Clear entire cart
app.post('/cart/clear', checkAuthenticated, (req, res) => {
    req.session.cart = [];
    res.redirect('/cart');
});


app.post('/cart/checkout', checkAuthenticated, cartController.checkout);

app.get('/cart/success', checkAuthenticated, (req, res) => {
    res.render('checkout-success', { user: req.session.user });
});

// ===== SERVER STARTUP =====
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
