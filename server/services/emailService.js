import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

dotenv.config();

/**
 * Centralized service for sending emails
 * Uses Nodemailer with SMTP configuration from environment variables
 */
class EmailService {
    constructor() {
        this.transporter = nodemailer.createTransport({
            host: process.env.SMTP_HOST || 'smtp.ethereal.email',
            port: process.env.SMTP_PORT || 587,
            secure: process.env.SMTP_PORT === '465',
            auth: {
                user: process.env.SMTP_USER || 'mock_user',
                pass: process.env.SMTP_PASS || 'mock_pass',
            },
        });

        // Verify connection on startup
        this.transporter.verify((error, success) => {
            if (error) {
                console.log('Email Service Check: ⚠️ (Mock Mode/Credentials Missing)');
            } else {
                console.log('Email Service Check: ✅ Ready to send emails');
            }
        });
    }

    /**
     * Send email notification
     * @param {string} to - Recipient email
     * @param {string} subject - Email subject
     * @param {string} html - HTML content
     */
    async sendMail(to, subject, html) {
        try {
            const info = await this.transporter.sendMail({
                from: process.env.SMTP_FROM || '"Civic Harmony" <noreply@civic-harmony.gov>',
                to,
                subject,
                html,
            });

            console.log(`Email Sent: ${info.messageId} to ${to}`);
            return info;
        } catch (error) {
            console.error('Email Sending Error:', error);
            // Don't throw — we don't want to crash the request if email fails
            return null;
        }
    }

    /**
     * Notify citizen upon petition submission
     */
    async sendPetitionConfirmation(user, petition) {
        const subject = `Petition Received: ${petition.title}`;
        const html = `
            <div style="font-family: sans-serif; max-width: 600px; margin: auto; border: 1px solid #eee; padding: 20px; border-radius: 10px;">
                <h2 style="color: #004a99;">Civic Harmony</h2>
                <p>Dear <strong>${user.name}</strong>,</p>
                <p>Your petition has been successfully received and is now in our system.</p>
                <div style="background: #f9f9f9; padding: 15px; border-left: 4px solid #004a99; margin: 20px 0;">
                    <p><strong>Title:</strong> ${petition.title}</p>
                    <p><strong>Petition ID:</strong> ${petition.id}</p>
                    <p><strong>Status:</strong> Submitted</p>
                </div>
                <p>You will receive further updates via email as our team reviews your request.</p>
                <p>Thank you for your active participation in improving our community.</p>
                <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
                <small style="color: #888;">This is an automated message, please do not reply.</small>
            </div>
        `;
        return this.sendMail(user.email, subject, html);
    }

    /**
     * Notify citizen when petition status changes
     */
    async sendStatusUpdate(user, petition, newStatus, remark) {
        const subject = `Status Update: ${petition.title}`;
        const html = `
            <div style="font-family: sans-serif; max-width: 600px; margin: auto; border: 1px solid #eee; padding: 20px; border-radius: 10px;">
                <h2 style="color: #004a99;">Civic Harmony</h2>
                <p>Dear <strong>${user.name}</strong>,</p>
                <p>There is an update on your petition status.</p>
                <div style="background: #f9f9f9; padding: 15px; border-left: 4px solid #004a99; margin: 20px 0;">
                    <p><strong>Title:</strong> ${petition.title}</p>
                    <p><strong>New Status:</strong> <span style="text-transform: uppercase; font-weight: bold; color: #004a99;">${newStatus}</span></p>
                    <p><strong>Officer Remark:</strong> ${remark}</p>
                </div>
                <p>Check the portal for more details.</p>
                <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
                <small style="color: #888;">This is an automated message, please do not reply.</small>
            </div>
        `;
        return this.sendMail(user.email, subject, html);
    }

    /**
     * Notify administrators upon petition submission
     */
    async sendAdminNotification(user, petition) {
        const adminEmail = process.env.SMTP_USER; // Defaulting to the SMTP user as admin
        const subject = `NEW PETITION: ${petition.title}`;
        const html = `
            <div style="font-family: sans-serif; max-width: 600px; margin: auto; border: 1px solid #eee; padding: 20px; border-radius: 10px;">
                <h2 style="color: #d32f2f;">Admin Notification</h2>
                <p>A new petition has been submitted by <strong>${user.name}</strong> (${user.email}).</p>
                <div style="background: #f9f9f9; padding: 15px; border-left: 4px solid #d32f2f; margin: 20px 0;">
                    <p><strong>Title:</strong> ${petition.title}</p>
                    <p><strong>Petition ID:</strong> ${petition.id}</p>
                    <p><strong>Status:</strong> ${petition.status}</p>
                </div>
                <p>Please review it in the admin dashboard.</p>
                <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
                <small style="color: #888;">This is an automated message intended for administrators.</small>
            </div>
        `;
        return this.sendMail(adminEmail, subject, html);
    }
}

export const emailService = new EmailService();
