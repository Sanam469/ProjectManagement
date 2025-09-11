import { ApiError } from "../utils/ApiError.js";
import { User } from "../models/user.models.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import jwt from "jsonwebtoken";

export const verifyJwt = asyncHandler(async (req, res, next) => {
  const tokens =
    req.cookies?.accessTokens ||
    req.header("Authorization")?.replace("Bearer ", "");
  if (!tokens) {
    throw new ApiError(401, "Unauthorized request , access tokens not found.");
  }
  try {
    const decodeTokens = jwt.verify(tokens, process.env.ACCESS_TOKENS_SECRET);
    const user = await User.findById(decodeTokens._id).select(
      "-password -refreshTokens -emailVerificationTokens -emailVerificationTokensExpiry",
    );
    if (!user) {
      throw new ApiError(401, "Invalid access tokens.");
    }
    req.user = user;
    next();
  } catch (error) {
    throw new ApiError(401, "Unauthorized user.");
  }
});
