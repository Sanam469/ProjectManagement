import Mailgen from "mailgen";
import nodemailer from "nodemailer";

const sendEmail = async function (options) {
  const mailGenerator = new Mailgen({
    theme: "default",
    product: {
      name: "Task Manager",
      link: "https://taskmanager.com",
    },
  });
  const emailTextual = mailGenerator.generatePlaintext(options.mailgenContent);

  const emailHtml = mailGenerator.generate(options.mailgenContent);

  const transporter = nodemailer.createTransport({
    host: process.env.MAILTRAP_SMTP_HOST,
    port: process.env.MAILTRAP_SMTP_PORT,
    auth: {
      user: process.env.MAILTRAP_SMTP_USER,
      pass: process.env.MAILTRAP_SMTP_PASS,
    },
  });

  const mail = {
    from: "mail.taskmanager@example.com",
    to: options.email,
    subject: options.subject,
    text: emailTextual,
    html: emailHtml,
  };

  try {
    await transporter.sendMail(mail);
  } catch (error) {
    console.error(
      "Email servie failed siliently. Kindly check your enviournment varibles.",
    );
    console.error("Error:", error);
  }
};

const EmailVerificationMailgenContent = (username, verificationUrl) => {
  return {
    body: {
      name: username,
      intro: "Welcome!, we're very excited to have you on board.",
      action: {
        instructions: "To confirm your email, please click here:",
        button: {
          color: "#22BC66", // Optional action button color
          text: "Confirm your account",
          link: verificationUrl,
        },
      },
      outro:
        "Need help, or have questions? Just reply to this email, we'd love to help.",
    },
  };
};
const ForgetPasswordMailgenContent = (username, passwordUrl) => {
  return {
    body: {
      name: username,
      intro: "We got a request to reset password of your account.",
      action: {
        instructions: "To reset the password, please click here:",
        button: {
          color: "#22BC66", // Optional action button color
          text: "Reset password",
          link: passwordUrl,
        },
      },
      outro:
        "Need help, or have questions? Just reply to this email, we'd love to help.",
    },
  };
};

export {
  EmailVerificationMailgenContent,
  ForgetPasswordMailgenContent,
  sendEmail,
};
