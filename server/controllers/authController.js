const { createUser } = require("../services/userService");
const User = require("../models/User");
const {
  loginUser,
  comparePassword,
  hashPassword,
} = require("../services/authService");
const {
  requestPasswordReset,
  resetPassword,
} = require("../services/passwordResetService");

async function register(req, res) {
  try {
    const { firstName, lastName, email, password, role } = req.body;

    const user = await createUser({
      firstName,
      lastName,
      email,
      password,
      role,
    });

    return res.status(201).json({
      message: "User registered successfully.",
      user,
    });
  } catch (error) {
    console.error("Registration error:", error.message);

    return res.status(400).json({
      message: error.message,
    });
  }
}

async function login(req, res) {
  try {
    const { email, password } = req.body;

    const result = await loginUser(email, password);

    return res.status(200).json({
      message: "Login successful.",
      ...result,
    });
  } catch (error) {
    console.error("Login error:", error.message);

    return res.status(401).json({
      message: error.message,
    });
  }
}

async function changePassword(req, res) {
  try {
    const currentPassword = String(req.body?.currentPassword ?? "");
    const newPassword = String(req.body?.newPassword ?? "");
    const confirmPassword = String(req.body?.confirmPassword ?? "");

    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({
        message: "Current password, new password, and confirmation are required.",
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        message: "The new password must be at least 8 characters long.",
      });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        message: "The new password and confirmation do not match.",
      });
    }

    if (currentPassword === newPassword) {
      return res.status(400).json({
        message: "The new password must be different from the current password.",
      });
    }

    const user = await User.findByPk(req.user.id);

    if (!user) {
      return res.status(404).json({
        message: "Authenticated user was not found.",
      });
    }

    const currentPasswordIsValid = await comparePassword(
      currentPassword,
      user.password
    );

    if (!currentPasswordIsValid) {
      return res.status(400).json({
        message: "The current password is incorrect.",
      });
    }

    user.password = await hashPassword(newPassword);
    await user.save();

    return res.status(200).json({
      message: "Password changed successfully.",
    });
  } catch (error) {
    console.error("Change password error:", error.message);

    return res.status(500).json({
      message: "Unable to change password right now. Please try again later.",
    });
  }
}

async function forgotPassword(req, res) {
  try {
    await requestPasswordReset(req.body?.email);

    return res.status(200).json({
      message:
        "If an account exists for that email, a six-digit confirmation code has been sent.",
    });
  } catch (error) {
    console.error("Forgot password error:", error.message);

    return res.status(503).json({
      message:
        "We could not send the confirmation code right now. Please try again later.",
    });
  }
}

async function resetPasswordHandler(req, res) {
  try {
    await resetPassword(req.body || {});

    return res.status(200).json({
      message: "Password reset successfully. You can now sign in.",
    });
  } catch (error) {
    console.error("Reset password error:", error.message);

    return res.status(400).json({
      message: error.message || "Unable to reset password.",
    });
  }
}

module.exports = {
  register,
  login,
  changePassword,
  forgotPassword,
  resetPasswordHandler,
};
