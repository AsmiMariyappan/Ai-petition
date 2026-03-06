import express from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { query } from '../db.js';

const router = express.Router();

function signToken(user) {
    return jwt.sign(
        {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            department_id: user.department_id,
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

        const userExistResult = await query('SELECT id FROM users WHERE email = $1', [email]);
        if (userExistResult.rows.length > 0) {
            return res.status(409).json({ message: 'User already exists with this email' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const insertResult = await query(
            `INSERT INTO users (name, email, password, role, language_pref)
       VALUES ($1, $2, $3, 'citizen', $4)
       RETURNING id, name, email, role, department_id, language_pref`,
            [fullName, email, hashedPassword, languagePref || 'en']
        );

        const newUser = insertResult.rows[0];
        const token = signToken(newUser);

        res.status(201).json({
            message: 'User registered successfully',
            token,
            user: newUser,
        });
    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({ message: 'Server error during registration' });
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

export default router;
