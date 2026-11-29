const express = require("express");
const router = express.Router();

const wishlistController = require("../controllers/wishlistContoller");
const {
    authMiddleware,
    apiAuthMiddleware,
    sameOriginGuard,
    apiRateLimiter
} = require("../middleware/auth");

router.get(
    "/wishlist",
    apiRateLimiter,
    authMiddleware,
    wishlistController.getWishlistPage
);

router.post(
    "/api/wishlist/toggle",
    apiRateLimiter,
    apiAuthMiddleware,
    sameOriginGuard,
    wishlistController.toggleWishlist
);

router.get(
    "/api/wishlist/items",
    apiRateLimiter,
    apiAuthMiddleware,
    wishlistController.getWishlistItems
);

module.exports = router;
