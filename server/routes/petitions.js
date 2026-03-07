import express from 'express';
import multer from 'multer';
import path from 'path';
import { query } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { emailService } from '../services/emailService.js';

const router = express.Router();

// Multer storage config
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + path.extname(file.originalname));
    }
});
const upload = multer({
    storage,
    limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

const STATUS_VALUES = ['submitted', 'pending', 'in_progress', 'verification', 'resolved', 'rejected', 'escalated'];

// ─── GET /api/petitions ──────────────────────────────────────────────────────
// citizen → own petitions only
// officer → petitions in their department only
// admin   → all petitions
router.get('/', requireAuth, async (req, res) => {
    try {
        const { role, id: userId, department_id } = req.user;
        const { status, category, search } = req.query;

        let sql = `
      SELECT 
        p.id, p.title, p.description, p.category, p.status, p.priority,
        p.officer_remark, p.location_lat, p.location_lng, p.location_address,
        p.created_at, p.updated_at, p.is_anonymous, p.media_url, p.audio_url,
        p.ai_urgency, p.ai_fake_prob, p.ai_confidence, p.ai_keywords,
        u.name AS citizen_name, u.email AS citizen_email,
        d.name AS department_name,
        COALESCE(upvotes_info.upvote_count, 0) AS upvotes_count,
        CASE WHEN current_user_upvote.id IS NOT NULL THEN true ELSE false END AS has_upvoted
      FROM petitions p
      LEFT JOIN users u ON p.citizen_id = u.id
      LEFT JOIN departments d ON p.department_id = d.id
      LEFT JOIN (
          SELECT petition_id, COUNT(*) as upvote_count
          FROM petition_upvotes
          GROUP BY petition_id
      ) upvotes_info ON p.id = upvotes_info.petition_id
      LEFT JOIN petition_upvotes current_user_upvote 
          ON p.id = current_user_upvote.petition_id AND current_user_upvote.user_id = $1
      WHERE 1=1
    `;
        const params = [userId];

        // Role-based data filtering
        if (role === 'citizen') {
            sql += ` AND p.citizen_id = $1`;
        } else if (role === 'officer') {
            if (!department_id) {
                return res.json([]); // officer without a department sees nothing
            }
            params.push(department_id);
            sql += ` AND p.department_id = $${params.length}`;
        }
        // admin sees all — no extra filter

        if (status && status !== 'all') {
            params.push(status);
            sql += ` AND p.status = $${params.length}`;
        }
        if (category && category !== 'all') {
            params.push(category);
            sql += ` AND p.category = $${params.length}`;
        }
        if (search) {
            params.push(`%${search}%`);
            sql += ` AND (p.title ILIKE $${params.length} OR p.description ILIKE $${params.length})`;
        }

        sql += ` ORDER BY p.created_at DESC`;

        const result = await query(sql, params);
        res.json(result.rows);
    } catch (error) {
        console.error('Get petitions error:', error);
        res.status(500).json({ message: 'Error fetching petitions' });
    }
});

// ─── GET /api/petitions/stats ─────────────────────────────────────────────────
router.get('/stats', requireAuth, async (req, res) => {
    try {
        const { role, id: userId, department_id } = req.user;

        let scope = '';
        const params = [];
        if (role === 'citizen') {
            params.push(userId);
            scope = `WHERE citizen_id = $1`;
        } else if (role === 'officer') {
            params.push(department_id || -1);
            scope = `WHERE department_id = $1`;
        }

        const countResult = await query(`
      SELECT
        COUNT(*) AS total,
        COUNT(*) FILTER (WHERE status = 'resolved') AS resolved,
        COUNT(*) FILTER (WHERE status NOT IN ('resolved')) AS pending,
        COUNT(*) FILTER (WHERE status = 'escalated') AS escalated
      FROM petitions ${scope}
    `, params);

        const officerCountResult = await query(`
      SELECT COUNT(*) FROM users WHERE role = 'officer'
    `);

        const deptResult = await query(`
      SELECT d.name AS department, COUNT(*) AS count
      FROM petitions p
      JOIN departments d ON p.department_id = d.id
      ${scope ? scope.replace('WHERE', 'AND') : 'WHERE 1=1'}
      GROUP BY d.name
    `, scope ? params : []);

        const stats = countResult.rows[0];
        const deptBreakdown = {};
        deptResult.rows.forEach(r => { deptBreakdown[r.department] = parseInt(r.count); });

        res.json({
            totalPetitions: parseInt(stats.total),
            resolved: parseInt(stats.resolved),
            pending: parseInt(stats.pending),
            escalated: parseInt(stats.escalated),
            totalOfficers: parseInt(officerCountResult.rows[0].count),
            departmentBreakdown: deptBreakdown,
        });
    } catch (error) {
        console.error('Get stats error:', error);
        res.status(500).json({ message: 'Error fetching stats' });
    }
});

// ─── GET /api/petitions/map ───────────────────────────────────────────────────
router.get('/map', requireAuth, async (req, res) => {
    try {
        const { role, id: userId, department_id } = req.user;

        let where = 'WHERE p.location_lat IS NOT NULL AND p.location_lng IS NOT NULL';
        const params = [];
        if (role === 'officer') {
            params.push(department_id || -1);
            where += ` AND p.department_id = $${params.length}`;
        }
        // Admin and Citizens now see all petitions (Public Awareness)

        const result = await query(`
      SELECT p.id, p.title, p.status, p.priority, p.category,
        p.location_lat, p.location_lng, p.location_address, d.name AS department_name
      FROM petitions p LEFT JOIN departments d ON p.department_id = d.id ${where}
    `, params);
        res.json(result.rows);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching map data' });
    }
});

// ─── POST /api/petitions ───────────────────────────────────────────────────────
// citizens only
router.post('/', requireAuth, requireRole('citizen'), upload.fields([{ name: 'media', maxCount: 1 }, { name: 'audio', maxCount: 1 }]), async (req, res) => {
    try {
        let { title, description, category, location, isAnonymous, aiAnalysis } = req.body;
        const citizenId = req.user.id;
        const mediaUrl = req.files?.media ? `/uploads/${req.files.media[0].filename}` : null;
        const audioUrl = req.files?.audio ? `/uploads/${req.files.audio[0].filename}` : null;

        if (!title || !description || !category) {
            return res.status(400).json({ message: 'title, description and category are required' });
        }

        // Parse JSON strings from FormData
        if (typeof location === 'string') {
            try { location = JSON.parse(location); } catch (e) { location = {}; }
        }
        if (typeof aiAnalysis === 'string') {
            try { aiAnalysis = JSON.parse(aiAnalysis); } catch (e) { aiAnalysis = null; }
        }

        const deptResult = await query(
            `SELECT id FROM departments WHERE LOWER(name) = LOWER($1) LIMIT 1`,
            [category]
        );
        const departmentId = deptResult.rows[0]?.id || null;

        // Dynamic Priority and Status based on AI Analysis
        let priority = 'medium';
        let initialStatus = 'submitted';
        let officerRemark = null;
        let isSpam = false;

        if (aiAnalysis) {
            if (aiAnalysis.urgencyScore > 0.8) priority = 'high';
            else if (aiAnalysis.urgencyScore < 0.4) priority = 'low';

            if (aiAnalysis.fakeProbability > 0.8) {
                initialStatus = 'rejected';
                officerRemark = 'System Auto-Rejected: Flagged by AI as Spam or Inappropriate Content.';
                isSpam = true;
            }
        }

        const insertResult = await query(`
      INSERT INTO petitions 
        (title, description, category, status, priority, citizen_id, department_id,
         location_lat, location_lng, location_address, is_anonymous, media_url, audio_url,
         ai_urgency, ai_fake_prob, ai_dept_prediction, ai_confidence, ai_keywords, officer_remark)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19)
      RETURNING id, title, status, created_at
    `, [
            title, description, category, initialStatus, priority, citizenId, departmentId,
            location?.lat || null, location?.lng || null, location?.address || null,
            isAnonymous === 'true' || isAnonymous === true,
            mediaUrl,
            audioUrl,
            aiAnalysis?.urgencyScore || 0,
            aiAnalysis?.fakeProbability || 0,
            aiAnalysis?.departmentPrediction || null,
            aiAnalysis?.departmentConfidence || 0,
            aiAnalysis?.keywords || [],
            officerRemark
        ]);

        if (isSpam) {
            // Send back a specific message for spam
            return res.status(201).json({ message: 'Petition submitted but auto-rejected as spam', petition: insertResult.rows[0], isSpam: true });
        }

        res.status(201).json({ message: 'Petition submitted', petition: insertResult.rows[0] });

        // Async email notifications (don't wait for them to finish)
        emailService.sendPetitionConfirmation(req.user, insertResult.rows[0]);
        emailService.sendAdminNotification(req.user, insertResult.rows[0]);
    } catch (error) {
        console.error('Submit petition error:', error);
        res.status(500).json({ message: 'Error submitting petition' });
    }
});

// ─── PATCH /api/petitions/:id/status ──────────────────────────────────────────
// officer (their dept) or admin only — must include remark
router.patch('/:id/status', requireAuth, requireRole('officer', 'admin'), async (req, res) => {
    try {
        const { id } = req.params;
        const { status, remark } = req.body;
        const { role, department_id } = req.user;

        if (!status || !STATUS_VALUES.includes(status)) {
            return res.status(400).json({ message: `Invalid status. Use one of: ${STATUS_VALUES.join(', ')}` });
        }
        if (!remark || remark.trim().length < 5) {
            return res.status(400).json({ message: 'A remark (min 5 chars) is required when updating status' });
        }

        // Officers can only update petitions in their department
        if (role === 'officer') {
            const check = await query('SELECT department_id FROM petitions WHERE id = $1', [id]);
            if (check.rows.length === 0) return res.status(404).json({ message: 'Petition not found' });
            if (check.rows[0].department_id !== department_id) {
                return res.status(403).json({ message: 'You can only update petitions in your department' });
            }
        }

        const result = await query(`
      UPDATE petitions SET status = $1, officer_remark = $2, updated_at = now()
      WHERE id = $3 RETURNING id, status, officer_remark, updated_at
    `, [status, remark.trim(), id]);

        if (result.rows.length === 0) return res.status(404).json({ message: 'Petition not found' });

        // Gamification: Award 50 points to the citizen if resolved
        if (status === 'resolved') {
            try {
                const petitionData = await query('SELECT citizen_id FROM petitions WHERE id = $1', [id]);
                if (petitionData.rows.length > 0) {
                    const citizenId = petitionData.rows[0].citizen_id;
                    await query('UPDATE users SET points = COALESCE(points, 0) + 50 WHERE id = $1', [citizenId]);
                }
            } catch (pErr) {
                console.error('Points Award Error:', pErr);
            }
        }

        res.json({ message: 'Status updated', petition: result.rows[0] });

        // Async email notification for status update
        // We need to fetch the citizen email/name first since they aren't the one making the request
        try {
            const userFetch = await query(`
                SELECT u.name, u.email, p.title, p.id
                FROM petitions p
                JOIN users u ON p.citizen_id = u.id
                WHERE p.id = $1
            `, [id]);

            if (userFetch.rows.length > 0) {
                const { name, email, title } = userFetch.rows[0];
                emailService.sendStatusUpdate({ name, email }, { title, id }, status, remark);
            }
        } catch (e) {
            console.error('Notification Fetch Error:', e);
        }
    } catch (error) {
        console.error('Status update error:', error);
        res.status(500).json({ message: 'Error updating status' });
    }
});

// ─── DELETE /api/petitions/:id ─────────────────────────────────────────────
// admin only
router.delete('/:id', requireAuth, requireRole('admin'), async (req, res) => {
    try {
        const result = await query('DELETE FROM petitions WHERE id = $1 RETURNING id', [req.params.id]);
        if (result.rows.length === 0) return res.status(404).json({ message: 'Petition not found' });
        res.json({ message: 'Petition deleted' });
    } catch (error) {
        res.status(500).json({ message: 'Error deleting petition' });
    }
});

// ─── GET /api/petitions/:id ─────────────────────────────────────────────────
// Fetch a single petition by UUID or 8-char prefix (for track-by-ID)
// Citizens can only view their own; officers their dept's; admin can view any
router.get('/:id', requireAuth, async (req, res) => {
    try {
        const { id } = req.params;
        const { role, id: userId, department_id } = req.user;

        // Support both full UUID and 8-char prefix search
        const isFullUUID = id.length > 8;
        const whereId = isFullUUID
            ? 'p.id = $1'
            : "p.id::text LIKE ($1 || '%')";

        const result = await query(`
            SELECT
              p.id, p.title, p.description, p.category, p.status, p.priority,
              p.officer_remark, p.location_lat, p.location_lng, p.location_address,
              p.created_at, p.updated_at, p.is_anonymous, p.media_url,
              p.ai_urgency, p.ai_fake_prob, p.ai_dept_prediction, p.ai_confidence, p.ai_keywords,
              u.name AS citizen_name, u.email AS citizen_email,
              d.name AS department_name
            FROM petitions p
            LEFT JOIN users u ON p.citizen_id = u.id
            LEFT JOIN departments d ON p.department_id = d.id
            WHERE ${whereId}
            LIMIT 1
        `, [id]);

        if (result.rows.length === 0) {
            return res.status(404).json({ message: `No petition found with ID: ${id}` });
        }

        const petition = result.rows[0];

        // RBAC — citizens may only view their own
        if (role === 'citizen' && petition.citizen_email !== req.user.email) {
            return res.status(403).json({ message: 'You can only track your own petitions.' });
        }
        // Officers may only view their department's
        if (role === 'officer' && petition.department_id !== department_id) {
            return res.status(403).json({ message: 'This petition belongs to a different department.' });
        }

        res.json(petition);
    } catch (error) {
        console.error('Get single petition error:', error);
        res.status(500).json({ message: 'Error fetching petition' });
    }
});
// ─── POST /api/petitions/:id/upvote ──────────────────────────────────────────
// citizens only
router.post('/:id/upvote', requireAuth, requireRole('citizen'), async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.user.id;

        // Check if petition exists
        const petitionCheck = await query('SELECT id FROM petitions WHERE id = $1', [id]);
        if (petitionCheck.rows.length === 0) {
            return res.status(404).json({ message: 'Petition not found' });
        }

        // Insert upvote, ignore if already exists (using ON CONFLICT)
        // Note: The table has a UNIQUE(petition_id, user_id) constraint
        await query(`
            INSERT INTO petition_upvotes (petition_id, user_id)
            VALUES ($1, $2)
            ON CONFLICT (petition_id, user_id) DO NOTHING
        `, [id, userId]);

        res.json({ message: 'Upvoted successfully' });
    } catch (error) {
        console.error('Upvote error:', error);
        res.status(500).json({ message: 'Error upvoting petition' });
    }
});

// ─── DELETE /api/petitions/:id/upvote ────────────────────────────────────────
// citizens only
router.delete('/:id/upvote', requireAuth, requireRole('citizen'), async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.user.id;

        await query(`
            DELETE FROM petition_upvotes
            WHERE petition_id = $1 AND user_id = $2
        `, [id, userId]);

        res.json({ message: 'Upvote removed' });
    } catch (error) {
        console.error('Remove upvote error:', error);
        res.status(500).json({ message: 'Error removing upvote' });
    }
});

export default router;
