const jwt = require("jsonwebtoken");
const User = require("../models/User");

const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 60;
const rateLimitStore = new Map();

const verifyUserFromRequest = async (req) => {
    const token = req.cookies?.token;
    if (!token || !process.env.JWT_SECRET) {
        return null;
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select("-password");
    return user || null;
};

exports.authMiddleware = async (req, res, next) => {
    try {
        const user = await verifyUserFromRequest(req);
        if (!user) {
            return res.redirect("/login");
        }

        req.user = user;
        res.locals.user = user;
        return next();
    } catch {
        return res.redirect("/login");
    }
};

exports.apiAuthMiddleware = async (req, res, next) => {
    try {
        const user = await verifyUserFromRequest(req);
        if (!user) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        req.user = user;
        res.locals.user = user;
        return next();
    } catch {
        return res.status(401).json({ success: false, message: "Unauthorized" });
    }
};

exports.sameOriginGuard = (req, res, next) => {
    const origin = req.get("origin");
    const host = req.get("host");

    if (!origin || !host) {
        return next();
    }

    try {
        const originHost = new URL(origin).host;
        if (originHost !== host) {
            return res.status(403).json({ success: false, message: "Invalid request origin" });
        }
    } catch {
        return res.status(403).json({ success: false, message: "Invalid request origin" });
    }

    return next();
};

exports.apiRateLimiter = (req, res, next) => {
    const staleThreshold = Date.now() - RATE_LIMIT_WINDOW_MS;
    for (const [storedKey, entry] of rateLimitStore.entries()) {
        if (entry.start < staleThreshold) {
            rateLimitStore.delete(storedKey);
        }
    }

    const key = `${req.ip}:${req.path}`;
    const now = Date.now();
    const entry = rateLimitStore.get(key);

    if (!entry || now - entry.start > RATE_LIMIT_WINDOW_MS) {
        rateLimitStore.set(key, { start: now, count: 1 });
        return next();
    }

    if (entry.count >= RATE_LIMIT_MAX_REQUESTS) {
        return res.status(429).json({ success: false, message: "Too many requests" });
    }

    entry.count += 1;
    rateLimitStore.set(key, entry);
    return next();
};
