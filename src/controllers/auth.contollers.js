import { User } from "../models/user.models.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendEmail, EmailVerificationMailgenContent } from "../utils/mails.js";

const generateAccessandRefreshTokens = async (userId) => {
  try {
    const user = await User.findById(userId);
    const accessTokens = user.generateAccessTokens();
    const refershTokens = user.generateRefreshTokens();
    user.refreshTokens = refershTokens;
    await user.save({ validateBeforeSave: false });
    return { accessTokens, refershTokens };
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
  res
    .status(200)
    .json(
      new ApiResponse(
        200,
        "User registered successfully, a verification email has been sent to your email.",
      ),
    );
});

export { registerUser };
