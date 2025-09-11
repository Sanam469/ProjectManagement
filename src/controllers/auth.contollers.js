import { User } from "../models/user.models.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  sendEmail,
  EmailVerificationMailgenContent,
  ForgetPasswordMailgenContent,
} from "../utils/mails.js";
import jwt from "jsonwebtoken";
const generateAccessandRefreshTokens = async (userId) => {
  try {
    const user = await User.findById(userId);
    const accessTokens = user.generateAccessTokens();
    const refreshTokens = user.generateRefreshTokens();
    user.refreshTokens = refreshTokens;
    await user.save({ validateBeforeSave: false });
    return { accessTokens, refreshTokens };
  } catch (error) {
    throw new ApiError(500, "Server error while generating tokens");
  }
};

const registerUser = asyncHandler(async (req, res) => {
  const { userName, email, password, role } = req.body;
  const userExists = await User.findOne({
    $or: [{ email }, { userName }],
  });
  if (userExists) {
    throw new ApiError(401, "User with this email or userName already exists");
  }
  const user = await User.create({
    userName,
    email,
    password,
    isEmailVerified: false,
  });
  const { unhashedTokens, hashedTokens, tokenExpiry } =
    user.generateTemporaryTokens();
  user.emailVerificationTokens = hashedTokens;
  user.emailVerificationTokensExpiry = tokenExpiry;
  await user.save({ validateBeforeSave: false });
  await sendEmail({
    email: user?.email,
    subject: "Please verify your email",
    mailgenContent: EmailVerificationMailgenContent(
      user.userName,
      `${req.protocol}://${req.get("host")}/api/v1/users/verify-email/${unhashedTokens}`,
    ),
  });
  const createdUser = await User.findById(user._id).select(
    "-password -refreshTokens -emailVerificationTokens -emailVerificationTokensExpiry",
  );

  if (!createdUser) {
    throw new ApiError(505, "Error while registering user");
  }
  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        createdUser,
        "User registered successfully, a verification email has been sent to your email.",
      ),
    );
});

const loginUser = asyncHandler(async (req, res) => {
  const { email, password, userName } = req.body;
  if (!email) {
    throw new ApiError(400, "Email is requierd to login.");
  }
  const user = await User.findOne({ email });
  if (!user) {
    throw new ApiError(401, "User not found.");
  }
  const validatePass = await user.isPasswordCorrect(password);
  if (!validatePass) {
    throw new ApiError(400, "Incorrect password.");
  }
  const { accessTokens, refreshTokens } = await generateAccessandRefreshTokens(
    user._id,
  );
  const loggedInUser = await User.findById(user._id).select(
    "-password -emailVerificationTokens -emailVerificationTokensExpiry",
  );
  const options = {
    httpOnly: true,
    secure: true,
  };
  return res
    .status(200)
    .cookie("accessTokens", accessTokens, options)
    .cookie("refreshTokens", refreshTokens, options)
    .json(
      new ApiResponse(
        200,
        {
          user: loggedInUser,
          accessTokens,
          refreshTokens,
        },
        "User logged in successfully.",
      ),
    );
});

const logoutUser = asyncHandler(async (req, res) => {
  await User.findByIdAndUpdate(
    req.user._id,
    {
      $set: {
        refreshTokens: "",
      },
    },
    {
      new: true,
    },
  );
  const options = {
    httpOnly: true,
    secure: true,
  };
  return res
    .status(200)
    .clearCookie("accessTokens", options)
    .clearCookie("refreshTokens", options)
    .json(new ApiResponse(200, {}, "User loggout successfully."));
});

const getCurrentUser = asyncHandler(async (req, res) => {
  return res
    .status(200)
    .json(new ApiResponse(200, req.user, "Current user fetched successfully."));
});

const verifyEmail = asyncHandler(async (req, res) => {
  const { verificationTokens } = req.params;
  if (!verificationTokens) {
    throw new ApiError(400, "Email not verified.");
  }
  const hashedTokens = crypto
    .createHash("sha256")
    .update(verificationTokens)
    .digest("hex");
  const user = await User.findById({
    emailVerificationTokens: hashedTokens,
    emailVerificationTokensExpiry: { $gt: Date.now() },
  });
  if (!user) {
    throw new ApiError(404, "Invalid hashed tokens or tokens expired.");
  }
  user.isEmailVerified = true;
  user.save({ validateBeforeSave: false });
  return res.status(200).json(
    new ApiResponse(
      200,
      {
        isEmailVerified: true,
      },
      "Email verified successfully.",
    ),
  );
});

const resendEmailVerification = asyncHandler(async (req, res) => {
  const user = User.findById(req.user?._id);
  if (!user) {
    throw new ApiError(404, "User doesn't exists.");
  }
  if (user.isEmailVerified) {
    throw new ApiError(409, "Email already verified.");
  }
  const { unhashedTokens, hashedTokens, tokenExpiry } =
    user.generateTemporaryTokens();
  user.emailVerificationTokens = hashedTokens;
  user.emailVerificationTokensExpiry = tokenExpiry;
  await user.save({ validateBeforeSave: false });
  await sendEmail({
    email: user?.email,
    subject: "Please verify your email",
    mailgenContent: EmailVerificationMailgenContent(
      user.userName,
      `${req.protocol}://${req.get("host")}/api/v1/users/verify-email/${unhashedTokens}`,
    ),
  });
});

const refreshAccessTokens = asyncHandler(async (req, res) => {
  const incomingRefreshTokens =
    req.cookies.refreshTokens || req.body.refreshTokens;
  if (!incomingRefreshTokens) {
    throw new ApiError(400, "Tokens not found.");
  }
  const decodedTokens = jwt.verify(
    incomingRefreshTokens,
    process.env.REFRESH_TOKENS_SECRET,
  );
  if (!decodedTokens) {
    throw new ApiError(400, "Invalid refresh tokens.");
  }
  const user = decodedTokens._id;
  if (decodedTokens !== user.refreshTokens) {
    throw new ApiError(400, "Refresh tokens expired.");
  }
  const options = {
    httpOnly: true,
    secure: true,
  };
  const { accessTokens, refreshTokens: newRefershTokens } =
    user.generateAccessandRefreshTokens();
  user.refreshTokens = newRefershTokens;
  user.save();
  return res
    .status(200)
    .cookie("accessTokens", accessTokens, options)
    .cookie("refershTokens", newRefershTokens, options)
    .json(
      200,
      {
        accessTokens,
        refreshTokens: newRefershTokens,
      },
      "Access tokens refreshed successfully.",
    );
});

const forgetPasswordRequest = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await User.findById(email);
  if (!user) {
    throw new ApiError(404, "User not found.");
  }
  const { unhashedTokens, hashedTokens, tokenExpiry } =
    user.generateTemporaryTokens();
  user.forgotPasswordTokens = hashedTokens;
  user.forgotPasswordExpiry = tokenExpiry;
  await user.save({ validateBeforeSave: false });
  await sendEmail({
    email: user?.email,
    subject: "Please reset your password.",
    mailgenContent: ForgetPasswordMailgenContent(
      user.userName,
      `${process.env.FORGOT_PASSWORD_REDIRECT_URL}/${unhashedTokens}`,
    ),
  });
  return res
    .status(200)
    .json(new ApiResponse(200, {}, "Forgot password request successful."));
});

const resetForgotPassword = asyncHandler(async (req, res) => {
  const { resetTokens } = req.params;
  const { newPassword } = req.body;
  let hashedTokens = crypto
    .createHash("sha256")
    .update(resetTokens)
    .digest("hex");
  const user = User.findOne({
    forgotPasswordTokens: hashedTokens,
    forgotPasswordExpiry: { $gt: Date.now() },
  });
  if (!user) {
    throw new ApiError(489, "Invalid user or tokens expired.");
  }
  ((user.forgotPasswordTokens = undefined),
    (user.forgotPasswordExpiry = undefined));
  user.password = newPassword;
  user.save({ validateBeforeSave: false });
  return res
    .status(200)
    .json(new ApiResponse(200, {}, "Password reset successful."));
});

const changePassword = asyncHandler(async (req, res) => {
  const { oldPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id);
  if (!user) {
    throw new ApiError(400, "User not logged in.");
  }
  const validatePass = user.isPasswordCorrect(oldPassword);
  if (!validatePass) {
    throw new ApiError(400, "Incorrect password entered.");
  }
  user.password = newPassword;
  user.save({ validateBeforeSave: false });
  return res
    .status(200)
    .json(new ApiResponse(200, {}, "Password changed successfully."));
});

export {
  registerUser,
  loginUser,
  logoutUser,
  getCurrentUser,
  verifyEmail,
  resendEmailVerification,
  refreshAccessTokens,
};
