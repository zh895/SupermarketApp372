const db = require('../db');

const Market = {
  // Get all products
  getAllProducts: function(callback) {
    const query = 'SELECT * FROM products';
    db.query(query, function(err, results) {
      if (err) {
        callback(err, null);
      } else {
        callback(null, results);
      }
    });
  },

  // Get product by ID
  getProductById: function(productId, callback) {
    const query = 'SELECT * FROM products WHERE productId = ?';
    db.query(query, [productId], function(err, results) {
      if (err) {
        callback(err, null);
      } else {
        callback(null, results[0]);
      }
    });
  },

  // Add new product
  addProduct: function(productData, callback) {
    const query = 'INSERT INTO products (productName, quantity, price, image) VALUES (?, ?, ?, ?)';
    const values = [productData.productName, productData.quantity, productData.price, productData.image];
    db.query(query, values, function(err, results) {
      if (err) {
        callback(err, null);
      } else {
        callback(null, results);
      }
    });
  },

  // Update product
  updateProduct: function(productId, productData, callback) {
    const query = 'UPDATE products SET productName = ?, quantity = ?, price = ?, image = ? WHERE productId = ?';
    const values = [productData.productName, productData.quantity, productData.price, productData.image, productId];
    db.query(query, values, function(err, results) {
      if (err) {
        callback(err, null);
      } else {
        callback(null, results);
      }
    });
  },

  // Delete product
  deleteProduct: function(productId, callback) {
    const query = 'DELETE FROM products WHERE productId = ?';
    db.query(query, [productId], function(err, results) {
      if (err) {
        callback(err, null);
      } else {
        callback(null, results);
      }
    });
  }
};

module.exports = Market;