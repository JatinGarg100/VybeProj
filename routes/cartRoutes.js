const express = require("express");
const router = express.Router();

const cartController = require("../controllers/cartController");
const {
    authMiddleware,
    apiAuthMiddleware,
    sameOriginGuard,
    apiRateLimiter
} = require("../middleware/auth");

router.get(
    "/cart",
    apiRateLimiter,
    authMiddleware,
    cartController.getCartPage
);

router.post(
    "/api/cart/add",
    apiRateLimiter,
    apiAuthMiddleware,
    sameOriginGuard,
    cartController.addToCart
);

router.get(
    "/api/cart/summary",
    apiRateLimiter,
    apiAuthMiddleware,
    cartController.getCartSummaryApi
);

router.get(
    "/api/cart/items",
    apiRateLimiter,
    apiAuthMiddleware,
    cartController.getCartItemsApi
);

router.post(
    "/api/cart/quantity",
    apiRateLimiter,
    apiAuthMiddleware,
    sameOriginGuard,
    cartController.updateCartQuantity
);

module.exports = router;
