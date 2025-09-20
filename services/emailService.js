const nodemailer = require("nodemailer");
const fs = require("fs");
const path = require("path");
const handlebars = require("handlebars");
const logger = require("../utils/logger");

// Create transporter
const transporter = nodemailer.createTransporter({
  host: process.env.EMAIL_HOST,
  port: process.env.EMAIL_PORT,
  secure: false,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

// Load email templates
const loadTemplate = (templateName, context) => {
  try {
    const templatePath = path.join(
      __dirname,
      "../templates/email",
      `${templateName}.hbs`
    );
    const templateSource = fs.readFileSync(templatePath, "utf8");
    const template = handlebars.compile(templateSource);
    return template(context);
  } catch (error) {
    logger.error("Error loading email template:", error);
    return null;
  }
};

// Send email directly without queue
const sendEmail = async (to, subject, template, context) => {
  try {
    const html = loadTemplate(template, context);

    if (!html) {
      throw new Error("Failed to load email template");
    }

    const mailOptions = {
      from: `"${process.env.STORE_NAME}" <${process.env.EMAIL_USER}>`,
      to,
      subject,
      html,
    };

    const result = await transporter.sendMail(mailOptions);
    logger.info(`Email sent to ${to}: ${subject}`);
    return result;
  } catch (error) {
    logger.error("Email sending error:", error);
    throw error;
  }
};

// Email templates for common scenarios
const sendVerificationEmail = async (user, verificationUrl) => {
  return sendEmail(user.email, "Verify Your Email Address", "verify-email", {
    name: user.name,
    verificationUrl,
  });
};

const sendPasswordResetEmail = async (user, resetUrl) => {
  return sendEmail(user.email, "Reset Your Password", "reset-password", {
    name: user.name,
    resetUrl,
  });
};

const sendOrderConfirmationEmail = async (user, order) => {
  return sendEmail(user.email, "Order Confirmation", "order-confirmation", {
    name: user.name,
    orderId: order.orderId,
    orderDate: order.createdAt.toLocaleDateString(),
    total: order.total.toFixed(2),
    items: order.items.map((item) => ({
      name: item.name,
      quantity: item.quantity,
      price: item.price,
    })),
  });
};

const sendOrderStatusUpdateEmail = async (user, order, previousStatus) => {
  return sendEmail(
    user.email,
    `Order Status Updated - #${order.orderId}`,
    "order-status-update",
    {
      name: user.name,
      orderId: order.orderId,
      previousStatus,
      newStatus: order.orderStatus,
      trackingNumber: order.trackingNumber,
    }
  );
};

const sendPasswordChangedEmail = async (user) => {
  return sendEmail(user.email, "Password Changed", "password-changed", {
    name: user.name,
  });
};

module.exports = {
  sendEmail,
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendOrderConfirmationEmail,
  sendOrderStatusUpdateEmail,
  sendPasswordChangedEmail,
};
