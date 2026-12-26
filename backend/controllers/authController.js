const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { isValidEmail, isValidMobile } = require("../utils/validators");
const { sendTwilioSms } = require("../utils/sendSms");

function sanitizeUser(user) {
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    mobile: user.mobile,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

/**
 * POST /api/auth/register
 * Public registration always assigns the "member" role.
 */
async function register(req, res) {
  try {
    const { name, email, mobile, password, confirmPassword } = req.body;

    if (!name || !email || !mobile || !password) {
      return res.status(400).json({
        success: false,
        message: "Name, email, mobile number, and password are required.",
      });
    }

    if (name.trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: "Full name must be at least 2 characters.",
      });
    }

    if (!isValidEmail(email)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address.",
      });
    }

    if (!isValidMobile(mobile)) {
      return res.status(400).json({
        success: false,
        message: "Mobile number must be exactly 10 digits.",
      });
    }

    if (String(password).length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters long.",
      });
    }

    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "Password and confirm password do not match.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedMobile = mobile.trim();

    const existingEmail = await User.findOne({ email: normalizedEmail });
    if (existingEmail) {
      return res.status(409).json({
        success: false,
        message: "An account with this email address already exists.",
      });
    }

    const existingMobile = await User.findOne({ mobile: normalizedMobile });
    if (existingMobile) {
      return res.status(409).json({
        success: false,
        message: "An account with this mobile number already exists.",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      mobile: normalizedMobile,
      password: hashedPassword,
      role: "member",
      isActive: true,
    });

    return res.status(201).json({
      success: true,
      message: "Member registered successfully.",
      data: sanitizeUser(newUser),
    });
  } catch (error) {
    console.error("Register error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to register user.",
    });
  }
}

/**
 * POST /api/auth/login
 * Verifies password with bcrypt and issues a signed JWT token.
 */
async function login(req, res) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required.",
      });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "Your account is inactive. Please contact the gym administrator.",
      });
    }

    const isPasswordMatch = await bcrypt.compare(password, user.password);
    if (!isPasswordMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    const token = jwt.sign(
      { userId: user._id.toString(), role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || "1d" }
    );

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      data: {
        token,
        user: sanitizeUser(user),
      },
    });
  } catch (error) {
    console.error("Login error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to log in.",
    });
  }
}

/**
 * GET /api/auth/profile
 * Returns the currently authenticated user's profile.
 */
async function getProfile(req, res) {
  return res.status(200).json({
    success: true,
    data: sanitizeUser(req.user),
  });
}

/**
 * PUT /api/auth/profile
 * Updates the authenticated user's name, mobile, or password.
 */
async function updateProfile(req, res) {
  try {
    const { name, mobile, currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    if (name !== undefined) {
      if (String(name).trim().length < 2) {
        return res.status(400).json({
          success: false,
          message: "Name must be at least 2 characters.",
        });
      }
      user.name = String(name).trim();
    }

    if (mobile !== undefined) {
      if (!isValidMobile(mobile)) {
        return res.status(400).json({
          success: false,
          message: "Mobile number must be exactly 10 digits.",
        });
      }
      const existingMobile = await User.findOne({
        mobile: mobile.trim(),
        _id: { $ne: user._id },
      });
      if (existingMobile) {
        return res.status(409).json({
          success: false,
          message: "Another user is already using this mobile number.",
        });
      }
      user.mobile = mobile.trim();
    }

    if (newPassword) {
      if (!currentPassword) {
        return res.status(400).json({
          success: false,
          message: "Current password is required to set a new password.",
        });
      }
      const isCurrentValid = await bcrypt.compare(currentPassword, user.password);
      if (!isCurrentValid) {
        return res.status(400).json({
          success: false,
          message: "Current password is incorrect.",
        });
      }
      if (String(newPassword).length < 6) {
        return res.status(400).json({
          success: false,
          message: "New password must be at least 6 characters long.",
        });
      }
      user.password = await bcrypt.hash(newPassword, 10);
    }

    await user.save();

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully.",
      data: sanitizeUser(user),
    });
  } catch (error) {
    console.error("Update profile error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to update profile.",
    });
  }
}

/**
 * Helper to find either a member by mobile or the admin/owner when mobile matches ADMIN_MOBILE.
 */
async function findUserForOtp(mobile) {
  const cleanMobile = String(mobile || "").trim();
  const envAdminMobile = (process.env.ADMIN_MOBILE || "").replace(/^\+91/, "").trim();

  let user = await User.findOne({ mobile: cleanMobile });
  if (!user && envAdminMobile && cleanMobile === envAdminMobile) {
    user = await User.findOne({ role: "admin" });
  }
  return user;
}

/**
 * POST /api/auth/forgot-password
 * Sends a 6-digit OTP to any registered user's (member or owner) 10-digit mobile number.
 */
async function forgotPassword(req, res) {
  try {
    const { mobile } = req.body;

    if (!isValidMobile(mobile)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid 10-digit mobile number.",
      });
    }

    const user = await findUserForOtp(mobile);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "No account found with this mobile number.",
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "Your account is inactive. Please contact the gym administrator.",
      });
    }

    const otp = String(Math.floor(100000 + Math.random() * 900000));
    user.resetOtpHash = await bcrypt.hash(otp, 10);
    user.resetOtpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
    await user.save();

    await sendTwilioSms(
      mobile.trim(),
      `Your GymFlow password reset OTP is ${otp}. Valid for 10 minutes.`
    );

    if (process.env.TWILIO_TEMPLATE_BODY) {
      console.log(`[TWILIO] OTP for ${mobile.trim()}: ${otp}`);
    }

    return res.status(200).json({
      success: true,
      message: "OTP sent to your registered mobile number.",
    });
  } catch (error) {
    console.error("Forgot password error:", error.message);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Unable to send OTP.",
    });
  }
}

/**
 * POST /api/auth/reset-password
 * Verifies the 6-digit OTP for the given mobile number and updates the password.
 */
async function resetPassword(req, res) {
  try {
    const { mobile, otp, newPassword, confirmPassword } = req.body;

    if (!isValidMobile(mobile)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid 10-digit mobile number.",
      });
    }

    if (!otp || !/^[0-9]{6}$/.test(String(otp).trim())) {
      return res.status(400).json({
        success: false,
        message: "Please enter the 6-digit OTP.",
      });
    }

    if (!newPassword || String(newPassword).length < 6) {
      return res.status(400).json({
        success: false,
        message: "New password must be at least 6 characters long.",
      });
    }

    if (confirmPassword !== undefined && newPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "New password and confirm password do not match.",
      });
    }

    const user = await findUserForOtp(mobile);
    if (!user || !user.resetOtpHash || !user.resetOtpExpiresAt) {
      return res.status(400).json({
        success: false,
        message: "No active OTP request found. Please request a new OTP.",
      });
    }

    if (new Date() > new Date(user.resetOtpExpiresAt)) {
      return res.status(400).json({
        success: false,
        message: "OTP has expired. Please request a new OTP.",
      });
    }

    const isOtpValid = await bcrypt.compare(String(otp).trim(), user.resetOtpHash);
    if (!isOtpValid) {
      return res.status(400).json({
        success: false,
        message: "Invalid OTP. Please check and try again.",
      });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    user.resetOtpHash = null;
    user.resetOtpExpiresAt = null;
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Password reset successful. You can now log in.",
    });
  } catch (error) {
    console.error("Reset password error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to reset password.",
    });
  }
}

module.exports = {
  register,
  login,
  getProfile,
  updateProfile,
  forgotPassword,
  resetPassword,
  sanitizeUser,
};
