import mongoose, { Schema } from "mongoose";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import crypto from "crypto";

const userSchema = new Schema(
  {
    avatar: {
      type: {
        url: String,
        localPath: String,
      },
      default: {
        url: "https://placehold.co/600x400",
        localPath: "",
      },
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      unique: true,
    },
    userName: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      unique: true,
      index: true,
    },
    fullName: {
      type: String,
      required: false,
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    password: {
      type: String,
      required: [true, "Password is required"],
    },
    refreshTokens: {
      type: String,
    },
    forgotPasswordTokens: {
      type: String,
    },
    forgotPasswordExpiry: {
      type: Date,
    },
    emailVerificationTokens: {
      type: String,
    },
    emailVerificationTokensExpiry: {
      type: Date,
    },
  },
  { timestamps: true },
);

userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

userSchema.methods.isPasswordCorrect = async function (password) {
  return await bcrypt.compare(password, this.password);
};

userSchema.methods.generateAccessTokens = function () {
  return jwt.sign(
    {
      _id: this._id,
      email: this.email,
      userName: this.userName,
    },
    process.env.ACCESS_TOKENS_SECRET,
    {
      expiresIn: process.env.ACCESS_TOKENS_EXPIRY,
    },
  );
};

userSchema.methods.generateRefreshTokens = function () {
  return jwt.sign(
    {
      _id: this._id,
    },
    process.env.REFRESH_TOKENS_SECRET,
    {
      expiresIn: process.env.REFRESH_TOKENS_EXPIRY,
    },
  );
};

userSchema.methods.generateTemporaryTokens = function () {
  const unhashedTokens = crypto.randomBytes(20).toString("hex");
  const hashedTokens = crypto
    .createHash("sha256")
    .update(unhashedTokens)
    .digest("hex");
  const tokenExpiry = Date.now() + 20 * 60 * 1000;
  return {
    unhashedTokens,
    hashedTokens,
    tokenExpiry,
  };
};

export const User = mongoose.model("User", userSchema);
