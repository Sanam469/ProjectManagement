import { Router } from "express";
import { validate } from "../middlewares/validator.middlewares.js";
import {
  userRegisterValidator,
  userLoginValidator,
} from "../validators/index.js";
import {
  registerUser,
  loginUser,
  logoutUser,
} from "../controllers/auth.contollers.js";
import { verifyJwt } from "../middlewares/auth.middlewares.js";

const router = Router();
router.route("/register").post(userRegisterValidator(), validate, registerUser);
router.route("/login").post(userLoginValidator(), validate, loginUser);
router.route("/logout").post(verifyJwt, logoutUser);

export default router;
