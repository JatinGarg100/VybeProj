require("dotenv").config();

const fs = require("fs");
const path = require("path");
const express = require("express");
const cookieParser = require("cookie-parser");
const session = require("express-session");
const passport = require("passport");
const GoogleStrategy = require("passport-google-oauth20").Strategy;
const jwt = require("jsonwebtoken");

const User = require("./models/User");
const connectDB = require("./config/db");

// ROUTES
const authRoutes = require("./routes/authRoutes");
const pageRoutes = require("./routes/pageRoutes");
const cartRoutes = require("./routes/cartRoutes");
const wishlistRoutes = require("./routes/wishlistRoutes");
const searchRoutes = require("./routes/searchRoutes");

const app = express();
const PORT = process.env.PORT || 3000;

if (!process.env.JWT_SECRET) {
    console.error("FATAL: JWT_SECRET environment variable is missing.");
    process.exit(1);
}

const uploadsDir = path.join(__dirname, "uploads");
fs.mkdirSync(uploadsDir, { recursive: true });

// ============================
// MIDDLEWARE
// ============================

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));
app.use("/uploads", express.static(uploadsDir));
app.use(cookieParser());

// ============================
// SESSION
// ============================

app.use(session({
    secret: process.env.SESSION_SECRET || process.env.JWT_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: "lax",
        maxAge: 24 * 60 * 60 * 1000
    }
}));

// ============================
// PASSPORT
// ============================

app.use(passport.initialize());
app.use(passport.session());

// ============================
// GOOGLE STRATEGY
// ============================

if (
    process.env.GOOGLE_CLIENT_ID &&
    process.env.GOOGLE_CLIENT_SECRET &&
    process.env.GOOGLE_CALLBACK_URL
) {
    passport.use(new GoogleStrategy({
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL: process.env.GOOGLE_CALLBACK_URL
    }, async (accessToken, refreshToken, profile, done) => {
        try {
            const email = profile.emails?.[0]?.value?.trim().toLowerCase() || null;
            const profilePic = profile.photos?.[0]?.value || null;

            let user = await User.findOne({
                $or: [
                    { googleId: profile.id },
                    ...(email ? [{ email }] : [])
                ]
            });

            if (user) {
                let updated = false;
                if (!user.googleId) {
                    user.googleId = profile.id;
                    updated = true;
                }
                if (!user.profilePic && profilePic) {
                    user.profilePic = profilePic;
                    updated = true;
                }
                if (updated) {
                    await user.save();
                }
            } else {
                if (!email) {
                    return done(new Error("Google account email is unavailable."), null);
                }

                user = await User.create({
                    googleId: profile.id,
                    name: profile.displayName || email.split("@")[0],
                    email,
                    username: email,
                    profilePic
                });
            }

            return done(null, user);
        } catch (err) {
            return done(err, null);
        }
    }));
} else {
    console.warn("Google OAuth credentials are not fully configured; Google login is disabled.");
}

passport.serializeUser((user, done) => {
    done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
    try {
        const user = await User.findById(id).select("-password");
        done(null, user || null);
    } catch (err) {
        done(err, null);
    }
});

// ============================
// GLOBAL USER
// ============================

app.use(async (req, res, next) => {
    const token = req.cookies?.token;

    if (!token) {
        req.user = null;
        res.locals.user = null;
        return next();
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.id).select("-password");

        if (!user) {
            req.user = null;
            res.locals.user = null;
        } else {
            req.user = user;
            res.locals.user = user;
        }
    } catch {
        req.user = null;
        res.locals.user = null;
    }

    return next();
});

// ============================
// VIEW ENGINE
// ============================

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

// ============================
// ROUTES
// ============================

app.use("/", authRoutes);
app.use("/", pageRoutes);
app.use("/", cartRoutes);
app.use("/", wishlistRoutes);
app.use("/", searchRoutes);

// ============================
// 404 & ERROR HANDLING
// ============================

app.use((req, res) => {
    if (req.path.startsWith("/api/")) {
        return res.status(404).json({ success: false, message: "Endpoint not found" });
    }
    return res.status(404).send("Page not found");
});

app.use((err, req, res, next) => {
    console.error("Unhandled server error:", err.message);

    if (res.headersSent) {
        return next(err);
    }

    if (req.path.startsWith("/api/")) {
        return res.status(err.status || 500).json({
            success: false,
            message: "Internal server error"
        });
    }

    return res.status(err.status || 500).send("Something went wrong. Please try again.");
});

// ============================
// DATABASE & SERVER STARTUP
// ============================

process.on("unhandledRejection", (err) => {
    console.error("Unhandled rejection:", err?.message || err);
});

const startServer = async () => {
    try {
        await connectDB();
        app.listen(PORT, () => {
            console.log(`Server running on http://localhost:${PORT}`);
        });
    } catch (err) {
        console.error("Failed to start server:", err.message);
        process.exit(1);
    }
};

if (require.main === module) {
    startServer();
}

module.exports = app;
