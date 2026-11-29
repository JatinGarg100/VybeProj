const express = require("express");

const router = express.Router();

const pageController = require("../controllers/pageController");

const {
    authMiddleware
} = require("../middleware/auth");

router.get("/", pageController.homePage);

router.get("/men",
    authMiddleware,
    pageController.menPage
);

router.get("/women",
    authMiddleware,
    pageController.womenPage
);

router.get("/kids",
    authMiddleware,
    pageController.kidsPage
);

router.get("/beauty",
    authMiddleware,
    pageController.beautyPage
);

router.get("/home-living",
    authMiddleware,
    pageController.homeLivingPage
);

module.exports = router;