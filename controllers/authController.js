const fs = require("fs");
const path = require("path");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const User = require("../models/User");

const STRONG_PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).{8,}$/;
const STRONG_PASSWORD_ERROR =
    "Password must be at least 8 characters long and include uppercase, lowercase, number, and special character.";

const COOKIE_OPTIONS = {
    httpOnly: true,
    sameSite: "lax",
    maxAge: 24 * 60 * 60 * 1000
};

const cleanupUploadedFile = (file) => {
    if (!file?.path) return;
    fs.unlink(file.path, () => {});
};

exports.signAuthToken = (userId) => {
    return jwt.sign(
        { id: String(userId) },
        process.env.JWT_SECRET,
        { expiresIn: "1d" }
    );
};

exports.setAuthCookie = (res, token) => {
    res.cookie("token", token, COOKIE_OPTIONS);
};

exports.loginPage = (req, res) => {
    const error = req.query.error === "google_unavailable"
        ? "Google login is not configured on this server."
        : req.query.error === "google_failed"
            ? "Google login failed. Please try again."
            : null;

    res.render("login", {
        title: "Login",
        error,
        success: null
    });
};

exports.signupPage = (req, res) => {
    res.render("signup", {
        title: "Signup",
        error: null
    });
};

exports.signup = async (req, res) => {
    const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
    const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const username = typeof req.body.username === "string" ? req.body.username.trim() : "";
    const password = typeof req.body.password === "string" ? req.body.password : "";
    const confirmPassword = typeof req.body.confirmPassword === "string" ? req.body.confirmPassword : "";

    if (!name || !email || !username || !password || !confirmPassword) {
        cleanupUploadedFile(req.file);
        return res.status(400).render("signup", {
            title: "Signup",
            error: "All fields are required!"
        });
    }

    if (!STRONG_PASSWORD_REGEX.test(password)) {
        cleanupUploadedFile(req.file);
        return res.status(400).render("signup", {
            title: "Signup",
            error: STRONG_PASSWORD_ERROR
        });
    }

    if (password !== confirmPassword) {
        cleanupUploadedFile(req.file);
        return res.status(400).render("signup", {
            title: "Signup",
            error: "Passwords do not match!"
        });
    }

    try {
        const existingUser = await User.findOne({
            $or: [{ email }, { username }]
        });

        if (existingUser) {
            cleanupUploadedFile(req.file);
            return res.status(409).render("signup", {
                title: "Signup",
                error: "Email or Username already exists!"
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const newUser = new User({
            name,
            email,
            username,
            password: hashedPassword,
            profilePic: req.file ? path.basename(req.file.filename) : null
        });

        await newUser.save();

        return res.render("login", {
            title: "Login",
            success: "Account created successfully!",
            error: null
        });
    } catch (err) {
        cleanupUploadedFile(req.file);
        console.error("Signup error:", err.message);

        const errorMessage = err?.code === 11000
            ? "Email or Username already exists!"
            : "Unable to create account. Please try again.";

        return res.status(err?.code === 11000 ? 409 : 500).render("signup", {
            title: "Signup",
            error: errorMessage
        });
    }
};

exports.login = async (req, res) => {
    const identifier = typeof req.body.username === "string" ? req.body.username.trim() : "";
    const password = typeof req.body.password === "string" ? req.body.password : "";

    if (!identifier || !password) {
        return res.status(400).render("login", {
            title: "Login",
            error: "Username and password are required!",
            success: null
        });
    }

    try {
        const user = await User.findOne({
            $or: [
                { username: identifier },
                { email: identifier.toLowerCase() }
            ]
        });

        if (!user) {
            return res.status(401).render("login", {
                title: "Login",
                error: "User not found!",
                success: null
            });
        }

        if (!user.password) {
            return res.status(401).render("login", {
                title: "Login",
                error: "This account uses Google Sign-In. Please continue with Google.",
                success: null
            });
        }

        const isMatch = await bcrypt.compare(password, user.password);

        if (!isMatch) {
            return res.status(401).render("login", {
                title: "Login",
                error: "Wrong password!",
                success: null
            });
        }

        const token = exports.signAuthToken(user._id);
        exports.setAuthCookie(res, token);

        return res.redirect("/");
    } catch (err) {
        console.error("Login error:", err.message);
        return res.status(500).render("login", {
            title: "Login",
            error: "Login failed. Please try again.",
            success: null
        });
    }
};

exports.googleCallback = (req, res) => {
    if (!req.user?._id) {
        return res.redirect("/login?error=google_failed");
    }

    const token = exports.signAuthToken(req.user._id);
    exports.setAuthCookie(res, token);
    return res.redirect("/");
};

exports.logout = (req, res) => {
    res.clearCookie("token");
    res.clearCookie("connect.sid");

    const finishLogout = () => {
        if (req.session) {
            req.session.destroy(() => {
                res.redirect("/");
            });
            return;
        }
        res.redirect("/");
    };

    if (typeof req.logout === "function") {
        req.logout(() => {
            finishLogout();
        });
        return;
    }

    finishLogout();
};
