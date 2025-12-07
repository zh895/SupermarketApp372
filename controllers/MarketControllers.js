const Market = require('../models/Market');

const MarketController = {
  // Get all products
  getAllProducts: function(req, res) {
    Market.getAllProducts(function(err, results) {
      if (err) {
        res.status(500).json({ error: 'Failed to retrieve products', details: err });
      } else {
        res.status(200).json({ success: true, data: results });
      }
    });
  },

  // Get product by ID
  getProductById: function(req, res) {
    const productId = req.params.productId;
    
    if (!productId) {
      return res.status(400).json({ error: 'Product ID is required' });
    }

    Market.getProductById(productId, function(err, result) {
      if (err) {
        res.status(500).json({ error: 'Failed to retrieve product', details: err });
      } else if (!result) {
        res.status(404).json({ error: 'Product not found' });
      } else {
        res.status(200).json({ success: true, data: result });
      }
    });
  },

  // Add new product
  addProduct: function(req, res) {
    const productData = req.body;

    if (!productData.productName || !productData.quantity || !productData.price) {
      return res.status(400).json({ error: 'Product name, quantity, and price are required' });
    }

    Market.addProduct(productData, function(err, results) {
      if (err) {
        res.status(500).json({ error: 'Failed to add product', details: err });
      } else {
        res.status(201).json({ success: true, message: 'Product added successfully', data: results });
      }
    });
  },

  // Update product
  updateProduct: function(req, res) {
    const productId = req.params.productId;
    const productData = req.body;

    if (!productId) {
      return res.status(400).json({ error: 'Product ID is required' });
    }

    if (!productData.productName || !productData.quantity || !productData.price) {
      return res.status(400).json({ error: 'Product name, quantity, and price are required' });
    }

    Market.updateProduct(productId, productData, function(err, results) {
      if (err) {
        res.status(500).json({ error: 'Failed to update product', details: err });
      } else if (results.affectedRows === 0) {
        res.status(404).json({ error: 'Product not found' });
      } else {
        res.status(200).json({ success: true, message: 'Product updated successfully', data: results });
      }
    });
  },

  // Delete product
  deleteProduct: function(req, res) {
    const productId = req.params.productId;

    if (!productId) {
      return res.status(400).json({ error: 'Product ID is required' });
    }

    Market.deleteProduct(productId, function(err, results) {
      if (err) {
        res.status(500).json({ error: 'Failed to delete product', details: err });
      } else if (results.affectedRows === 0) {
        res.status(404).json({ error: 'Product not found' });
      } else {
        res.status(200).json({ success: true, message: 'Product deleted successfully' });
      }
    });
  }
};

module.exports = MarketController;