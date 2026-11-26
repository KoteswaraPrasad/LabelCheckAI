
import express from "express";

import {
    createProduct,
    getAllProducts,
    getProductById,
    updateProduct,
    deleteProduct
} from "../controllers/productController.js";

import { protect } from "../middlewares/authMiddleware.js";
import { createProductValidator, updateProductValidator } from "../validators/productValidator.js";

const router = express.Router();

router.use(protect);

router.route("/")
    .post(createProductValidator, createProduct)
    .get(getAllProducts);

router.route("/:id")
    .get(getProductById)
    .put(updateProductValidator, updateProduct)
    .delete(deleteProduct);

export default router;
