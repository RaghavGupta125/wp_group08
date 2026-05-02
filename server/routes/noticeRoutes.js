const express = require('express');
const router = express.Router();
const Notice = require('../models/Notice');
const Subscriber = require('../models/Subscriber');
const authMiddleware = require('../middleware/auth');
const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.ethereal.email',
  port: process.env.SMTP_PORT || 587,
  auth: {
    user: process.env.SMTP_USER || 'ethereal.user@ethereal.email',
    pass: process.env.SMTP_PASS || 'ethereal.pass'
  }
});

// GET /api/notices
router.get('/', async (req, res) => {
  try {
    const notices = await Notice.find().sort({ createdAt: -1 });
    res.json(notices);
  } catch (err) {
    console.error('Error fetching notices:', err);
    res.status(500).json({ error: 'Failed to fetch notices.' });
  }
});

// POST /api/notices (Admin only)
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { title, message } = req.body;
    if (!title || !message) {
      return res.status(400).json({ error: 'Title and message are required.' });
    }

    const notice = await Notice.create({ title, message });

    // Try sending email to all subscribers asynchronously
    Subscriber.find().then(subscribers => {
      const emails = subscribers.map(sub => sub.email);
      if (emails.length > 0) {
        const mailOptions = {
          from: process.env.SMTP_USER || '"Bus Tracker Admin" <admin@bustracker.local>',
          to: emails,
          subject: `New Notice: ${title}`,
          text: `A new notice has been posted regarding the Bus System:\n\n${title}\n${message}\n\nThank you,\nBus Tracker Team`
        };

        transporter.sendMail(mailOptions, (error, info) => {
          if (error) {
            console.error('Error sending email notification:', error);
          } else {
            console.log('Email notification sent:', info.response);
          }
        });
      }
    });

    res.status(201).json(notice);
  } catch (err) {
    console.error('Error creating notice:', err);
    res.status(500).json({ error: 'Failed to create notice.' });
  }
});

// DELETE /api/notices/:id (Admin only)
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const notice = await Notice.findByIdAndDelete(req.params.id);
    if (!notice) {
      return res.status(404).json({ error: 'Notice not found.' });
    }
    res.json({ message: 'Notice deleted successfully.' });
  } catch (err) {
    console.error('Error deleting notice:', err);
    res.status(500).json({ error: 'Failed to delete notice.' });
  }
});

// POST /api/notices/subscribe (Public)
router.post('/subscribe', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ error: 'Email is required.' });
    }

    await Subscriber.create({ email });
    res.status(201).json({ message: 'Subscribed successfully.' });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ error: 'Email is already subscribed.' });
    }
    console.error('Error subscribing:', err);
    res.status(500).json({ error: 'Failed to subscribe.' });
  }
});

module.exports = router;
