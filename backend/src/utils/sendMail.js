const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.CONTACT_EMAIL, // your email
    pass: process.env.CONTACT_PASS, // Gmail App Password
  },
});

module.exports = (to, purpose, url, minutes) => {
  const action = purpose === "verify" ? "Verify your ShopEase email" : "Reset your ShopEase password";
  return transporter.sendMail({
    from: '"ShopEase" <' + process.env.CONTACT_EMAIL + '>',
    to, subject: action,
    text: action + "\n\n" + url + "\n\nThis link expires in " + minutes +
      " minutes and works once. If you did not request this, ignore this email."
  });
};