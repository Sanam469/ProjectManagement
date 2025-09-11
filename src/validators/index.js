import { body } from "express-validator";

const userRegisterValidator = () => {
  return [
    body("email")
      .trim()
      .toLowerCase()
      .notEmpty()
      .withMessage("Email field must be filled")
      .isEmail()
      .withMessage("Incorrect email format"),

    body("userName")
      .trim()
      .toLowerCase()
      .notEmpty()
      .withMessage("Username field must be filled"),

    body("password")
      .trim()
      .notEmpty()
      .withMessage("Password field must be filled")
      .isLength({ min: 5 })
      .withMessage("Password must be at least 5 characters"),

    body("fullName").optional().trim(),
  ];
};

const userLoginValidator = () => {
  return [
    body("email")
      .optional()
      .isEmail()
      .withMessage("Email field must be filled"),
    body("password")
      .trim()
      .notEmpty()
      .withMessage("Password field must be filled")
      .isLength({ min: 5 })
      .withMessage("Password must be at least 5 characters"),
  ];
};

export { userRegisterValidator, userLoginValidator };
