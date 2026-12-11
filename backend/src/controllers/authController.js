import User from "../models/User.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { OAuth2Client } from "google-auth-library";
import { formatProfileUser } from "./userController.js";

const googleClient = new OAuth2Client();

const sendInactiveAccountResponse = (res) =>
    res.status(403).json({
        success: false,
        message: "This account has been deactivated."
    });

const signToken = (user) =>
    jwt.sign(
        {
            id: user._id,
            role: user.role
        },
        process.env.JWT_SECRET,
        {
            expiresIn: "7d"
        }
    );

const formatUserResponse = (user) => ({
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    avatar: user.avatar || null,
    authProvider: user.authProvider || "local"
});

// Register
export const register = async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                success: false,
                message: "All fields are required"
            });
        }

        const existingUser = await User.findOne({ email: email.toLowerCase() });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "Email already registered"
            });
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        const user = await User.create({
            name,
            email,
            password: hashedPassword,
            authProvider: "local"
        });

        const token = signToken(user);

        res.status(201).json({
            success: true,
            message: "Registration successful",
            token,
            user: formatUserResponse(user)
        });

    } catch (error) {
        console.error("Register error:", error.message);
        res.status(500).json({
            success: false,
            message: "Registration failed. Please try again."
        });
    }
};

// Login
export const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required"
            });
        }

        const user = await User.findOne({
            email: email.toLowerCase()
        });

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Invalid credentials"
            });
        }

        if (!user.password) {
            if (!user.isActive) {
                return sendInactiveAccountResponse(res);
            }
            return res.status(401).json({
                success: false,
                message: "This account uses Google Sign-In. Please click 'Continue with Google' to sign in."
            });
        }

        const isMatch = await bcrypt.compare(
            password,
            user.password
        );

        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: "Invalid credentials"
            });
        }

        if (!user.isActive) {
            return sendInactiveAccountResponse(res);
        }

        const token = signToken(user);

        res.status(200).json({
            success: true,
            message: "Login successful",
            token,
            user: formatUserResponse(user)
        });

    } catch (error) {
        console.error("Login error:", error.message);
        res.status(500).json({
            success: false,
            message: "Login failed. Please try again."
        });
    }
};

// Google OAuth 2.0 (Google Identity Services ID Token Sign-In / Sign-Up)
export const googleAuth = async (req, res) => {
    try {
        const googleClientId = process.env.GOOGLE_CLIENT_ID?.trim();
        if (!googleClientId) {
            return res.status(503).json({
                success: false,
                message: "Google OAuth is not configured on the server. Set GOOGLE_CLIENT_ID in backend/.env."
            });
        }

        const { credential } = req.body;
        if (!credential) {
            return res.status(400).json({
                success: false,
                message: "Google credential token is required."
            });
        }

        let payload;
        try {
            const ticket = await googleClient.verifyIdToken({
                idToken: credential,
                audience: googleClientId
            });
            payload = ticket.getPayload();
        } catch {
            return res.status(401).json({
                success: false,
                message: "Invalid or expired Google credential token."
            });
        }

        if (!payload || !payload.email || !payload.email_verified) {
            return res.status(401).json({
                success: false,
                message: "Google account email is missing or not verified."
            });
        }

        const normalizedEmail = payload.email.toLowerCase();
        let user = await User.findOne({
            $or: [{ googleId: payload.sub }, { email: normalizedEmail }]
        });

        let isNewUser = false;

        if (user) {
            if (!user.isActive) {
                return sendInactiveAccountResponse(res);
            }

            let changed = false;
            if (!user.googleId && payload.sub) {
                user.googleId = payload.sub;
                changed = true;
            }
            if (!user.avatar && payload.picture) {
                user.avatar = payload.picture;
                changed = true;
            }
            if (changed) {
                await user.save();
            }
        } else {
            isNewUser = true;
            user = await User.create({
                name: payload.name || normalizedEmail.split("@")[0],
                email: normalizedEmail,
                authProvider: "google",
                googleId: payload.sub,
                avatar: payload.picture || null
            });
        }

        const token = signToken(user);

        return res.status(isNewUser ? 201 : 200).json({
            success: true,
            message: isNewUser
                ? "Account created with Google successfully"
                : "Signed in with Google successfully",
            token,
            user: formatUserResponse(user)
        });
    } catch (error) {
        console.error("Google auth error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Google authentication failed."
        });
    }
};

export const getMe = async (req, res) => {
    try {
        const user = await User.findById(req.user._id);
        if (!user || !user.isActive) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        res.status(200).json({
            success: true,
            user: formatProfileUser(user)
        });
    } catch (error) {
        console.error("GetMe error:", error.message);
        res.status(500).json({
            success: false,
            message: "Unable to retrieve user profile."
        });
    }
};
