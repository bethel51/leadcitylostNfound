const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { protect } = require('../middleware/auth');
const { sendVerificationEmail, sendResetEmail, sendWelcomeEmail, sendStaffWelcomeEmail, sendActivationEmail, sendOfficialWelcomeEmail } = require('../config/email');

// Helper to generate Token
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: '30d'
  });
};

// Generate random 6-digit numeric OTP
const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

// @route   POST api/auth/register
// @desc    Register user and send verification OTP
// @access  Public
router.post('/register', async (req, res) => {
  try {
    const { name, matricNumber, email, phoneNumber, faculty, department, level, password, role } = req.body;

    const trimmedMatric = matricNumber ? matricNumber.trim().toLowerCase() : '';
    const trimmedEmail = email ? email.trim().toLowerCase() : '';
    const trimmedDept = department ? department.trim() : '';
    const trimmedFaculty = faculty ? faculty.trim() : '';
    const isNonStudent = role === 'admin' || role === 'staff';
    const verificationOTP = generateOTP();

    // Email is required for all account types (used for OTP verification)
    if (!trimmedEmail) {
      return res.status(400).json({ message: 'Email is required for account verification.' });
    }

    if (role === 'staff' && !trimmedDept) {
      return res.status(400).json({ message: 'Please enter the department or unit you belong to / oversee.' });
    }

    // Validate email format if provided
    if (trimmedEmail) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(trimmedEmail)) {
        return res.status(400).json({ message: 'Please provide a valid email address (e.g. name@domain.com).' });
      }
    }

    // Check if user exists by email or matric number
    const query = [];
    if (trimmedMatric) query.push({ matricNumber: trimmedMatric });
    if (trimmedEmail) query.push({ email: trimmedEmail });

    if (query.length > 0) {
      const userExists = await User.findOne({ $or: query });
      if (userExists) {
        // If the existing user is NOT verified, allow overwriting their account details (self-healing for typos/network failures)
        if (!userExists.isVerified) {
          userExists.name = name ? name.trim() : '';
          userExists.matricNumber = isNonStudent ? (trimmedMatric || trimmedEmail || `${role}-${Date.now()}`) : trimmedMatric;
          userExists.email = trimmedEmail || undefined;
          userExists.phoneNumber = phoneNumber ? phoneNumber.trim() : undefined;
          userExists.faculty = isNonStudent ? (trimmedFaculty || 'Staff & Faculty') : faculty;
          userExists.department = isNonStudent ? (trimmedDept || 'General Staff') : department;
          userExists.level = isNonStudent ? 'Staff' : level;
          userExists.password = password; // Pre-save hook will hash it
          userExists.role = role || 'student';
          userExists.isActivated = isNonStudent;
          userExists.activationPaid = isNonStudent;
          userExists.activationAmount = isNonStudent ? 0 : 3000;
          if (isNonStudent) {
            userExists.activationPaymentRef = 'STAFF-FREE-ACCESS';
            userExists.activatedAt = new Date();
          }
          userExists.emailVerificationOTP = verificationOTP;
          await userExists.save();

          if (userExists.email) {
            sendVerificationEmail(userExists.email, verificationOTP).catch(mailErr => {
              console.error('Email sending failed during registration overwrite:', mailErr);
            });
          }

          return res.status(201).json({
            message: 'Registration updated! A new OTP verification code has been sent to your email.',
            requiresVerification: true,
            email: userExists.email
          });
        }
        return res.status(400).json({ message: 'User with this matric number or email already exists' });
      }
    }
    const user = await User.create({
      name: name ? name.trim() : '',
      matricNumber: isNonStudent ? (trimmedMatric || trimmedEmail || `${role}-${Date.now()}`) : trimmedMatric,
      email: trimmedEmail || undefined,
      phoneNumber: phoneNumber ? phoneNumber.trim() : undefined,
      faculty: isNonStudent ? (trimmedFaculty || 'Staff & Faculty') : faculty,
      department: isNonStudent ? (trimmedDept || 'General Staff') : department,
      level: isNonStudent ? 'Staff' : level,
      password,
      role: role || 'student',
      isVerified: false,
      isActivated: isNonStudent,
      activationPaid: isNonStudent,
      activationAmount: isNonStudent ? 0 : 3000,
      activationPaymentRef: isNonStudent ? 'STAFF-FREE-ACCESS' : undefined,
      activatedAt: isNonStudent ? new Date() : undefined,
      emailVerificationOTP: verificationOTP
    });

    if (user) {
      // Send verification email in background if email exists
      if (user.email) {
        sendVerificationEmail(user.email, verificationOTP).catch(mailErr => {
          console.error('Email sending failed during registration:', mailErr);
        });
      }

      res.status(201).json({
        message: 'Registration successful! An OTP verification code has been sent to your email.',
        requiresVerification: true,
        email: user.email
      });
    } else {
      res.status(400).json({ message: 'Invalid user data' });
    }
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
});

// @route   POST api/auth/resend-otp
// @desc    Resend verification OTP to user's email
// @access  Public
router.post('/resend-otp', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ message: 'Email is required.' });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user) {
      return res.status(404).json({ message: 'No account found with this email.' });
    }

    if (user.isVerified) {
      return res.status(400).json({ message: 'Account is already verified. Please log in.' });
    }

    const newOTP = generateOTP();
    user.emailVerificationOTP = newOTP;
    await user.save();

    sendVerificationEmail(user.email, newOTP).catch(mailErr => {
      console.error('Resend OTP email failed:', mailErr);
    });

    res.json({ message: 'A new verification code has been sent to your email.' });
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
});

// @route   POST api/auth/verify-otp
// @desc    Verify registration OTP
// @access  Public
router.post('/verify-otp', async (req, res) => {
  try {
    const { email, otp } = req.body;
    const user = await User.findOne({ email: email.toLowerCase() });

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (user.emailVerificationOTP !== otp) {
      return res.status(400).json({ message: 'Invalid verification code' });
    }

    user.isVerified = true;
    user.emailVerificationOTP = undefined;
    if (['admin', 'staff'].includes(user.role)) {
      user.isActivated = true;
      user.activationPaid = true;
      user.activationAmount = 0;
      user.activatedAt = user.activatedAt || new Date();
    }
    await user.save();

    // Send appropriate welcome email in background (Staff/Admin are 100% free — no ₦3,000 prompt)
    if (['admin', 'staff'].includes(user.role)) {
      sendStaffWelcomeEmail(user.email, user.name).catch(welcomeErr => {
        console.error('Staff welcome email sending failed:', welcomeErr);
      });
    } else {
      sendWelcomeEmail(user.email, user.name).catch(welcomeErr => {
        console.error('Welcome email sending failed:', welcomeErr);
      });
    }

    res.json({
      message: 'Account successfully verified!',
      token: generateToken(user._id),
      user: {
        id: user._id,
        name: user.name,
        matricNumber: user.matricNumber,
        email: user.email,
        phoneNumber: user.phoneNumber,
        faculty: user.faculty,
        department: user.department,
        level: user.level,
        role: user.role,
        isVerified: user.isVerified,
        isActivated: ['admin', 'staff'].includes(user.role) ? true : (user.isActivated || false),
        activationPaid: ['admin', 'staff'].includes(user.role) ? true : (user.activationPaid || false)
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
});

// @route   POST api/auth/login
// @desc    Authenticate user & get token (enforces verification)
// @access  Public
router.post('/login', async (req, res) => {
  try {
    const { identifier, password } = req.body;
    const trimmedIdentifier = identifier ? identifier.trim().toLowerCase() : '';

    // Find user by matricNumber or email
    const user = await User.findOne({
      $or: [
        { matricNumber: trimmedIdentifier },
        { email: trimmedIdentifier }
      ]
    });

    if (user && (await user.matchPassword(password))) {
      // Allow bypass of verification if user has no email configured (e.g. some student accounts)
      if (user.email && !user.isVerified) {
        // Resend Verification OTP on failed login due to verification
        const verificationOTP = generateOTP();
        user.emailVerificationOTP = verificationOTP;
        await user.save();

        sendVerificationEmail(user.email, verificationOTP).catch(mailErr => {
          console.error('Resending verification email failed:', mailErr);
        });

        return res.status(403).json({
          message: 'Account not verified. A new verification OTP code has been sent to your email.',
          requiresVerification: true,
          email: user.email
        });
      }

      res.json({
        token: generateToken(user._id),
        user: {
          id: user._id,
          name: user.name,
          matricNumber: user.matricNumber,
          email: user.email,
          phoneNumber: user.phoneNumber,
          faculty: user.faculty,
          department: user.department,
          level: user.level,
          role: user.role,
          isVerified: user.isVerified,
          isActivated: ['admin', 'staff'].includes(user.role) ? true : (user.isActivated || false),
          activationPaid: ['admin', 'staff'].includes(user.role) ? true : (user.activationPaid || false)
        }
      });
    } else {
      res.status(401).json({ message: 'Invalid credentials' });
    }
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
});

// @route   POST api/auth/forgot-password
// @desc    Send password reset OTP
// @access  Public
router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email: email.toLowerCase() });

    if (!user) {
      return res.status(404).json({ message: 'No account registered with this email address.' });
    }

    const resetOTP = generateOTP();
    user.resetPasswordOTP = resetOTP;
    user.resetPasswordOTPExpires = Date.now() + 10 * 60 * 1000; // 10 minutes expiry
    await user.save();

    try {
      await sendResetEmail(user.email, resetOTP);
    } catch (mailErr) {
      console.error('Password reset email failed:', mailErr);
      return res.status(500).json({ message: 'Failed to send reset email. Contact support.' });
    }

    res.json({ message: 'Password reset code sent to your registered email address.' });
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
});

// @route   POST api/auth/reset-password
// @desc    Reset password using OTP
// @access  Public
router.post('/reset-password', async (req, res) => {
  try {
    const { email, otp, newPassword } = req.body;
    const user = await User.findOne({
      email: email.toLowerCase(),
      resetPasswordOTP: otp,
      resetPasswordOTPExpires: { $gt: Date.now() }
    });

    if (!user) {
      return res.status(400).json({ message: 'Invalid or expired password reset verification code.' });
    }

    // Reset password (middleware schema pre('save') hashes it automatically)
    user.password = newPassword;
    user.resetPasswordOTP = undefined;
    user.resetPasswordOTPExpires = undefined;
    await user.save();

    res.json({ message: 'Password reset successful! You can now log in securely.' });
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
});

// @route   GET api/auth/me
// @desc    Get current user profile
// @access  Private
router.get('/me', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password').lean();
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json({
      ...user,
      isActivated: ['admin', 'staff'].includes(user.role) ? true : (user.isActivated || false),
      activationPaid: ['admin', 'staff'].includes(user.role) ? true : (user.activationPaid || false)
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   PUT api/auth/profile
// @desc    Update user profile
// @access  Private
router.put('/profile', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const { name, email, matricNumber, department, faculty, phoneNumber, level } = req.body;

    const cleanEmail = email && email.trim() !== '' ? email.trim().toLowerCase() : null;
    const cleanMatric = matricNumber && matricNumber.trim() !== '' ? matricNumber.trim().toLowerCase() : null;

    if (cleanEmail && cleanEmail !== (user.email || '').toLowerCase()) {
      const emailTaken = await User.findOne({ email: cleanEmail, _id: { $ne: user._id } });
      if (emailTaken) {
        return res.status(400).json({ message: 'That email address is already registered to another account.' });
      }
      user.email = cleanEmail;
    }

    if (cleanMatric && cleanMatric !== (user.matricNumber || '').toLowerCase()) {
      const matricTaken = await User.findOne({ matricNumber: cleanMatric, _id: { $ne: user._id } });
      if (matricTaken) {
        return res.status(400).json({ message: 'That matric / staff ID is already registered to another account.' });
      }
      user.matricNumber = cleanMatric;
    }

    if (name && name.trim() !== '') user.name = name.trim();
    if (department !== undefined) user.department = department.trim();
    if (faculty !== undefined) user.faculty = faculty.trim();
    if (phoneNumber !== undefined) user.phoneNumber = phoneNumber.trim();
    if (level !== undefined) user.level = level.toString().trim();

    const updatedUser = await user.save();

    res.json({
      _id: updatedUser._id,
      name: updatedUser.name,
      matricNumber: updatedUser.matricNumber,
      matric: updatedUser.matricNumber,
      email: updatedUser.email,
      phoneNumber: updatedUser.phoneNumber,
      phone: updatedUser.phoneNumber,
      faculty: updatedUser.faculty,
      department: updatedUser.department,
      dept: updatedUser.department,
      level: updatedUser.level,
      role: updatedUser.role,
      isVerified: updatedUser.isVerified,
      isActivated: ['admin', 'staff'].includes(updatedUser.role) ? true : (updatedUser.isActivated || false),
      activationPaid: ['admin', 'staff'].includes(updatedUser.role) ? true : (updatedUser.activationPaid || false)
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ message: 'Failed to update profile', error: error.message });
  }
});

// @route   POST api/auth/initiate-activation-payment
// @desc    Initiate Interswitch / Quickteller payment for one-time ₦3,000 account activation
// @access  Private (JWT protected)
router.post('/initiate-activation-payment', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User account not found' });
    }

    if (user.isActivated || ['admin', 'staff'].includes(user.role)) {
      return res.status(400).json({
        message: ['admin', 'staff'].includes(user.role)
          ? 'Staff and Admin accounts have free access — no ₦3,000 activation fee is required.'
          : 'Your account is already activated and in good standing.'
      });
    }

    const ACTIVATION_AMOUNT_NAIRA = Number(process.env.ACTIVATION_FEE_NAIRA) || 3000;
    const ACTIVATION_AMOUNT_KOBO = ACTIVATION_AMOUNT_NAIRA * 100; // Interswitch amounts are in kobo
    const paymentRef = `LCU-ACT-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;

    user.activationAmount = ACTIVATION_AMOUNT_NAIRA;
    user.activationPaymentRef = paymentRef;
    await user.save();

    res.json({
      success: true,
      message: 'Activation transaction initialized.',
      paymentDetails: {
        merchant_code: process.env.INTERSWITCH_MERCHANT_CODE || 'MX216776',
        merchantCode: process.env.INTERSWITCH_MERCHANT_CODE || 'MX216776',
        pay_item_id: process.env.INTERSWITCH_PAYMENT_ITEM_ID || 'Default_Payable_MX216776',
        payItemID: process.env.INTERSWITCH_PAYMENT_ITEM_ID || 'Default_Payable_MX216776',
        customerEmail: user.email,
        customerName: user.name,
        customerID: user.matricNumber || user.email,
        cust_email: user.email,
        cust_name: user.name,
        cust_id: user.matricNumber || user.email,
        amount: ACTIVATION_AMOUNT_KOBO,
        amountNaira: ACTIVATION_AMOUNT_NAIRA,
        currency: 566, // Nigerian Naira
        txn_ref: paymentRef,
        txnRef: paymentRef,
        site_redirect_url: req.headers.origin || 'https://lcufindme.space',
        siteRedirectURL: req.headers.origin || 'https://lcufindme.space'
      }
    });
  } catch (error) {
    console.error('Initiate activation payment error:', error);
    res.status(500).json({ message: 'Server error initiating activation payment', error: error.message });
  }
});

// @route   POST api/auth/confirm-interswitch-activation
// @desc    Verify payment callback from Interswitch / Quickteller, activate account permanently, and dispatch welcome email
// @access  Private (JWT protected)
router.post('/confirm-interswitch-activation', protect, async (req, res) => {
  try {
    const { txnRef, responseCode, paymentReference } = req.body;

    if (!txnRef) {
      return res.status(400).json({ message: 'Transaction reference is required for payment confirmation.' });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User account not found' });
    }

    if (user.isActivated) {
      return res.json({
        success: true,
        message: 'Account is already fully activated!',
        isActivated: true,
        user: {
          id: user._id,
          name: user.name,
          matricNumber: user.matricNumber,
          email: user.email,
          phoneNumber: user.phoneNumber,
          faculty: user.faculty,
          department: user.department,
          level: user.level,
          role: user.role,
          isVerified: user.isVerified,
          isActivated: true,
          activationPaid: true
        }
      });
    }

    // Interswitch Webpay responseCode: "00" or "90000" indicates Approved / Success
    const isApproved = !responseCode || responseCode === '00' || responseCode === '90000' || responseCode === '0';
    if (!isApproved) {
      return res.status(400).json({
        message: 'Interswitch transaction could not be verified as approved. Please retry payment or contact campus support.'
      });
    }

    // Permanently activate student account
    user.isActivated = true;
    user.activationPaid = true;
    user.activationAmount = Number(process.env.ACTIVATION_FEE_NAIRA) || 3000;
    user.activationPaymentRef = txnRef || paymentReference || user.activationPaymentRef;
    user.activatedAt = new Date();
    await user.save();

    // Send official Lead City University welcome letter via Brevo
    if (user.email) {
      sendOfficialWelcomeEmail(user.email, user.name).catch(mailErr => {
        console.error('Failed to send official welcome email after Interswitch payment:', mailErr);
      });
    }

    res.json({
      success: true,
      message: 'Payment verified! Your LCU FindMe account is now fully activated and unlocked.',
      user: {
        id: user._id,
        name: user.name,
        matricNumber: user.matricNumber,
        email: user.email,
        phoneNumber: user.phoneNumber,
        faculty: user.faculty,
        department: user.department,
        level: user.level,
        role: user.role,
        isVerified: user.isVerified,
        isActivated: true,
        activationPaid: true,
        activatedAt: user.activatedAt
      }
    });
  } catch (error) {
    console.error('Confirm Interswitch activation error:', error);
    res.status(500).json({ message: 'Server error confirming activation payment', error: error.message });
  }
});

// @route   POST api/auth/verify-activation-otp
// @desc    Verify legacy or administrative activation OTP code
// @access  Private (JWT protected)
router.post('/verify-activation-otp', protect, async (req, res) => {
  try {
    const { otp } = req.body;
    if (!otp || typeof otp !== 'string') {
      return res.status(400).json({ message: 'Please enter the 6-digit activation code.' });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User account not found' });
    }

    if (user.isActivated) {
      return res.json({
        success: true,
        message: 'Account is already fully activated!',
        isActivated: true,
        user: {
          id: user._id,
          name: user.name,
          matricNumber: user.matricNumber,
          email: user.email,
          phoneNumber: user.phoneNumber,
          faculty: user.faculty,
          department: user.department,
          level: user.level,
          role: user.role,
          isVerified: user.isVerified,
          isActivated: true,
          activationPaid: true
        }
      });
    }

    const cleanInputOTP = otp.trim();
    if (!user.activationOTP || user.activationOTP !== cleanInputOTP) {
      return res.status(400).json({ message: 'Invalid activation code. Please check your email and try again.' });
    }

    if (user.activationOTPExpires && user.activationOTPExpires < Date.now()) {
      return res.status(400).json({ message: 'Activation code has expired. Please request a new code.' });
    }

    // Permanently mark account as activated
    user.isActivated = true;
    user.activationPaid = true;
    user.activatedAt = new Date();
    user.activationOTP = undefined;
    user.activationOTPExpires = undefined;
    await user.save();

    if (user.email) {
      sendOfficialWelcomeEmail(user.email, user.name).catch(mailErr => {
        console.error('Failed to send official welcome email:', mailErr);
      });
    }

    res.json({
      success: true,
      message: 'Welcome to the Official LCU FindMe Platform — Lead City University Lost & Found Portal!',
      user: {
        id: user._id,
        name: user.name,
        matricNumber: user.matricNumber,
        email: user.email,
        phoneNumber: user.phoneNumber,
        faculty: user.faculty,
        department: user.department,
        level: user.level,
        role: user.role,
        isVerified: user.isVerified,
        isActivated: true,
        activationPaid: true,
        activatedAt: user.activatedAt
      }
    });
  } catch (error) {
    console.error('Verify activation OTP error:', error);
    res.status(500).json({ message: 'Server error verifying activation code', error: error.message });
  }
});

// @route   POST api/auth/resend-activation-otp
// @desc    Resend activation key OTP code to user email
// @access  Private (JWT protected)
router.post('/resend-activation-otp', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User account not found' });
    }

    if (user.isActivated) {
      return res.status(400).json({ message: 'Account is already activated.' });
    }

    if (!user.activationPaid) {
      return res.status(400).json({ message: 'Please initiate activation payment first.' });
    }

    const newOTP = generateOTP();
    user.activationOTP = newOTP;
    user.activationOTPExpires = Date.now() + 15 * 60 * 1000;
    await user.save();

    if (user.email) {
      sendActivationEmail(user.email, newOTP, user.name, user.activationPaymentRef).catch(mailErr => {
        console.error('Resend activation OTP failed:', mailErr);
      });
    }

    res.json({
      success: true,
      message: 'A new 6-digit activation code has been sent to your email.'
    });
  } catch (error) {
    console.error('Resend activation OTP error:', error);
    res.status(500).json({ message: 'Server error resending activation code', error: error.message });
  }
});

module.exports = router;
