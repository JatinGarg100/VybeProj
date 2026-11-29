const fs = require("fs");
const path = require("path");
const express = require("express");
const multer = require("multer");
const passport = require("passport");

const router = express.Router();
const authController = require("../controllers/authController");

const UPLOAD_DIR = path.join(__dirname, "../uploads");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const ALLOWED_IMAGE_MIME_TYPES = /^image\/(jpeg|jpg|png|gif|webp)$/i;
const ALLOWED_IMAGE_EXTENSIONS = /\.(jpe?g|png|gif|webp)$/i;

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, UPLOAD_DIR);
    },
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname || "").toLowerCase();
        const base = path.basename(file.originalname || "avatar", ext)
            .replace(/[^a-zA-Z0-9_-]/g, "_")
            .slice(0, 40) || "avatar";
        cb(null, `${Date.now()}-${base}${ext}`);
    }
});

const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const hasValidMime = ALLOWED_IMAGE_MIME_TYPES.test(file.mimetype || "");
        const hasValidExt = ALLOWED_IMAGE_EXTENSIONS.test(path.extname(file.originalname || ""));

        if (!hasValidMime || !hasValidExt) {
            return cb(new Error("Only image files (JPG, PNG, GIF, WEBP) are allowed."));
        }

        return cb(null, true);
    }
});

const handleProfileUpload = (req, res, next) => {
    upload.single("profilePic")(req, res, (err) => {
        if (err) {
            const message = err.code === "LIMIT_FILE_SIZE"
                ? "Profile picture must be 5 MB or smaller."
                : err.message || "Invalid profile picture upload.";

            return res.status(400).render("signup", {
                title: "Signup",
                error: message
            });
        }

        return next();
    });
};

const isGoogleOAuthConfigured = () => {
    return Boolean(
        process.env.GOOGLE_CLIENT_ID &&
        process.env.GOOGLE_CLIENT_SECRET &&
        process.env.GOOGLE_CALLBACK_URL
    );
};

// ROUTES
router.get("/login", authController.loginPage);
router.get("/signup", authController.signupPage);
router.post("/signup", handleProfileUpload, authController.signup);
router.post("/login", authController.login);
router.get("/logout", authController.logout);

// GOOGLE LOGIN
router.get("/auth/google", (req, res, next) => {
    if (!isGoogleOAuthConfigured()) {
        return res.redirect("/login?error=google_unavailable");
    }

    return passport.authenticate("google", {
        scope: ["profile", "email"]
    })(req, res, next);
});

router.get("/auth/google/callback", (req, res, next) => {
    if (!isGoogleOAuthConfigured()) {
        return res.redirect("/login?error=google_unavailable");
    }

    return passport.authenticate("google", {
        failureRedirect: "/login?error=google_failed"
    })(req, res, next);
}, authController.googleCallback);

module.exports = router;
