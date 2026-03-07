import express from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { query } from '../db.js';
import { emailService } from '../services/emailService.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

function signToken(user) {
    return jwt.sign(
        {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            department_id: user.department_id,
            points: user.points || 0,
        },
        process.env.JWT_SECRET,
        { expiresIn: '8h' }
    );
}

// POST /api/register
router.post('/register', async (req, res) => {
    try {
        const { fullName, email, password, languagePref } = req.body;

        if (!fullName || !email || !password) {
            return res.status(400).json({ message: 'Full name, email, and password are required' });
        }

        const userExistResult = await query('SELECT * FROM users WHERE email = $1', [email]);

        let newUser;

        if (userExistResult.rows.length > 0) {
            const existingUser = userExistResult.rows[0];

            // If user is already verified, block registration
            if (existingUser.is_verified) {
                return res.status(409).json({ message: 'User already exists with this email' });
            }

            // If user exists but is NOT verified, update their details (name, new password, language) and resend OTP
            const hashedPassword = await bcrypt.hash(password, 10);
            const updateResult = await query(
                `UPDATE users 
                 SET name = $1, password = $2, language_pref = $3 
                 WHERE id = $4 
                 RETURNING id, name, email, role, department_id, language_pref`,
                [fullName, hashedPassword, languagePref || 'en', existingUser.id]
            );
            newUser = updateResult.rows[0];

            // Clear any old OTPs for this unverified user before generating a new one
            await query('DELETE FROM user_otps WHERE user_id = $1', [newUser.id]);
        } else {
            // Completely new user registration
            const hashedPassword = await bcrypt.hash(password, 10);
            const insertResult = await query(
                `INSERT INTO users (name, email, password, role, language_pref, is_verified)
                 VALUES ($1, $2, $3, 'citizen', $4, false)
                 RETURNING id, name, email, role, department_id, language_pref`,
                [fullName, email, hashedPassword, languagePref || 'en']
            );
            newUser = insertResult.rows[0];
        }

        // Generate OTP
        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

        // Store OTP
        await query('INSERT INTO user_otps (user_id, otp, expires_at) VALUES ($1, $2, $3)', [newUser.id, otp, expiresAt]);

        // Send OTP via email
        const subject = 'Verify your Civic Harmony Account';
        const html = `
            <div style="font-family: sans-serif; max-width: 600px; margin: auto; border: 1px solid #eee; padding: 20px; border-radius: 10px;">
                <h2 style="color: #004a99;">Civic Harmony</h2>
                <p>Welcome, <strong>${newUser.name}</strong>!</p>
                <p>To complete your registration, please verify your email address using the following One-Time Password (OTP):</p>
                <div style="text-align: center; margin: 30px 0;">
                    <span style="font-size: 32px; font-weight: bold; letter-spacing: 5px; color: #004a99; padding: 10px 20px; border: 2px dashed #004a99; border-radius: 5px;">${otp}</span>
                </div>
                <p>This OTP is valid for 10 minutes.</p>
                <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
                <small style="color: #888;">This is an automated message, please do not reply.</small>
            </div>
        `;

        try {
            await emailService.sendMail(email, subject, html);
        } catch (emailErr) {
            console.error('Registration email error:', emailErr);
            // We still proceed even if email fails, user can maybe request another one later
        }

        res.status(201).json({
            message: 'User registered successfully. Please verify your email.',
            user: { id: newUser.id, email: newUser.email }, // Do not send token yet
        });
    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({ message: 'Server error during registration' });
    }
});

// POST /api/resend-registration-otp
router.post('/resend-registration-otp', async (req, res) => {
    try {
        const { email } = req.body;
        if (!email) return res.status(400).json({ message: 'Email is required' });

        const userResult = await query('SELECT * FROM users WHERE email = $1', [email.toLowerCase().trim()]);
        if (userResult.rows.length === 0) return res.status(404).json({ message: 'User not found' });

        const user = userResult.rows[0];
        if (user.is_verified) return res.status(400).json({ message: 'Account is already verified' });

        // Generate OTP
        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

        // Delete old OTPs and Store new OTP
        await query('DELETE FROM user_otps WHERE user_id = $1', [user.id]);
        await query('INSERT INTO user_otps (user_id, otp, expires_at) VALUES ($1, $2, $3)', [user.id, otp, expiresAt]);

        // Send OTP via email
        const subject = 'Verify your Civic Harmony Account';
        const html = `
            <div style="font-family: sans-serif; max-width: 600px; margin: auto; border: 1px solid #eee; padding: 20px; border-radius: 10px;">
                <h2 style="color: #004a99;">Civic Harmony</h2>
                <p>Hello <strong>${user.name}</strong>,</p>
                <p>Here is your new One-Time Password (OTP) to verify your email address:</p>
                <div style="text-align: center; margin: 30px 0;">
                    <span style="font-size: 32px; font-weight: bold; letter-spacing: 5px; color: #004a99; padding: 10px 20px; border: 2px dashed #004a99; border-radius: 5px;">${otp}</span>
                </div>
                <p>This OTP is valid for 10 minutes.</p>
                <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
                <small style="color: #888;">This is an automated message, please do not reply.</small>
            </div>
        `;

        try {
            await emailService.sendMail(email, subject, html);
        } catch (emailErr) {
            console.error('Resend OTP email error:', emailErr);
            throw new Error('Failed to send OTP email. Please try again later.');
        }

        res.json({ message: 'A new OTP has been sent to your email.' });
    } catch (error) {
        console.error('Resend OTP error:', error);
        res.status(500).json({ message: error.message || 'Internal server error' });
    }
});

// POST /api/verify-registration
router.post('/verify-registration', async (req, res) => {
    try {
        const { email, otp } = req.body;
        if (!email || !otp) return res.status(400).json({ message: 'Email and OTP are required' });

        const userResult = await query('SELECT * FROM users WHERE email = $1', [email.toLowerCase().trim()]);
        if (userResult.rows.length === 0) return res.status(404).json({ message: 'User not found' });

        const user = userResult.rows[0];
        if (user.is_verified) return res.status(400).json({ message: 'Account is already verified' });

        const otpResult = await query('SELECT * FROM user_otps WHERE user_id = $1 AND otp = $2 AND expires_at > NOW()', [user.id, otp]);

        if (otpResult.rows.length === 0) {
            return res.status(400).json({ message: 'Invalid or expired OTP' });
        }

        // Verify user
        await query('UPDATE users SET is_verified = true WHERE id = $1', [user.id]);

        // Delete used OTP
        await query('DELETE FROM user_otps WHERE user_id = $1', [user.id]);

        const token = signToken(user);
        const { password: _, ...safeUser } = user;
        safeUser.is_verified = true;

        res.json({
            message: 'Email verified successfully',
            token,
            user: safeUser
        });
    } catch (error) {
        console.error('Verify registration error:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});

// POST /api/login
router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(400).json({ message: 'Email and password are required' });
        }

        const userResult = await query('SELECT * FROM users WHERE email = $1', [email.toLowerCase().trim()]);
        if (userResult.rows.length === 0) {
            // 404 so the frontend can distinguish and show a "register" prompt
            return res.status(404).json({ message: 'Account not found. Please register first.' });
        }

        const user = userResult.rows[0];

        if (!user.is_verified) {
            return res.status(403).json({
                message: 'Please verify your email address to login.',
                requiresVerification: true
            });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ message: 'Incorrect password. Please try again.' });
        }

        const token = signToken(user);
        const { password: _, ...safeUser } = user;

        res.status(200).json({
            message: 'Login successful',
            token,
            user: safeUser,
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ message: 'Server error during login' });
    }
});

// GET /api/auth/me
router.get('/me', requireAuth, async (req, res) => {
    try {
        const result = await query('SELECT id, name, email, role, department_id, points, language_pref FROM users WHERE id = $1', [req.user.id]);
        if (result.rows.length === 0) return res.status(404).json({ message: 'User not found' });
        res.json(result.rows[0]);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching profile' });
    }
});

// POST /api/forgot-password
router.post('/forgot-password', async (req, res) => {
    try {
        const { email } = req.body;
        if (!email) return res.status(400).json({ message: 'Email is required' });

        const userResult = await query('SELECT id, name FROM users WHERE email = $1', [email.toLowerCase().trim()]);
        if (userResult.rows.length === 0) {
            return res.status(404).json({ message: 'No account found with this email' });
        }

        const user = userResult.rows[0];
        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

        // Delete any existing OTPs for this user
        await query('DELETE FROM user_otps WHERE user_id = $1', [user.id]);

        // Store new OTP
        await query('INSERT INTO user_otps (user_id, otp, expires_at) VALUES ($1, $2, $3)', [user.id, otp, expiresAt]);

        // Send OTP via email
        const subject = 'Your Password Reset OTP';
        const html = `
            <div style="font-family: sans-serif; max-width: 600px; margin: auto; border: 1px solid #eee; padding: 20px; border-radius: 10px;">
                <h2 style="color: #004a99;">Civic Harmony</h2>
                <p>Dear <strong>${user.name}</strong>,</p>
                <p>You requested a password reset. Please use the following One-Time Password (OTP) to proceed:</p>
                <div style="text-align: center; margin: 30px 0;">
                    <span style="font-size: 32px; font-weight: bold; letter-spacing: 5px; color: #004a99; padding: 10px 20px; border: 2px dashed #004a99; border-radius: 5px;">${otp}</span>
                </div>
                <p>This OTP is valid for 10 minutes. If you did not request this, please ignore this email.</p>
                <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
                <small style="color: #888;">This is an automated message, please do not reply.</small>
            </div>
        `;
        const sendResult = await emailService.sendMail(email, subject, html);
        if (!sendResult) {
            throw new Error('Failed to send OTP email. Please try again later.');
        }

        res.json({ message: 'OTP sent to your email' });
    } catch (error) {
        console.error('Forgot password error:', error);
        res.status(500).json({ message: error.message || 'Internal server error' });
    }
});

// POST /api/verify-otp
router.post('/verify-otp', async (req, res) => {
    try {
        const { email, otp } = req.body;
        if (!email || !otp) return res.status(400).json({ message: 'Email and OTP are required' });

        const userResult = await query('SELECT id FROM users WHERE email = $1', [email.toLowerCase().trim()]);
        if (userResult.rows.length === 0) return res.status(404).json({ message: 'User not found' });

        const userId = userResult.rows[0].id;
        const otpResult = await query('SELECT * FROM user_otps WHERE user_id = $1 AND otp = $2 AND expires_at > NOW()', [userId, otp]);

        if (otpResult.rows.length === 0) {
            return res.status(400).json({ message: 'Invalid or expired OTP' });
        }

        res.json({ message: 'OTP verified successfully' });
    } catch (error) {
        console.error('Verify OTP error:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});

// POST /api/reset-password
router.post('/reset-password', async (req, res) => {
    try {
        const { email, otp, newPassword } = req.body;
        if (!email || !otp || !newPassword) return res.status(400).json({ message: 'All fields are required' });

        const userResult = await query('SELECT id FROM users WHERE email = $1', [email.toLowerCase().trim()]);
        if (userResult.rows.length === 0) return res.status(404).json({ message: 'User not found' });

        const userId = userResult.rows[0].id;

        // Verify OTP again to be safe
        const otpResult = await query('SELECT * FROM user_otps WHERE user_id = $1 AND otp = $2 AND expires_at > NOW()', [userId, otp]);
        if (otpResult.rows.length === 0) {
            return res.status(400).json({ message: 'Invalid or expired OTP' });
        }

        // Hash and update password
        const hashedPassword = await bcrypt.hash(newPassword, 10);
        await query('UPDATE users SET password = $1 WHERE id = $2', [hashedPassword, userId]);

        // Delete used OTP
        await query('DELETE FROM user_otps WHERE user_id = $1', [userId]);

        res.json({ message: 'Password reset successfully' });
    } catch (error) {
        console.error('Reset password error:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});

export default router;
