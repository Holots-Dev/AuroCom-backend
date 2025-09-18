const Queue = require("bull");
const { sendEmail } = require("./emailService");
const { cloudinary } = require("../middleware/upload");

// Create queues
const emailQueue = new Queue("email", process.env.REDIS_URL);
const imageQueue = new Queue("image", process.env.REDIS_URL);

// Process email jobs
emailQueue.process(async (job) => {
  const { to, subject, template, context } = job.data;
  await sendEmail(to, subject, template, context);
});

// Process image jobs
imageQueue.process(async (job) => {
  const { type, data } = job.data;

  switch (type) {
    case "delete":
      await cloudinary.uploader.destroy(data.publicId);
      break;
    case "generate-thumbnails":
      // Generate thumbnails logic
      break;
    default:
      throw new Error("Unknown image job type");
  }
});

// Add job to queue
const addToQueue = (queueName, data) => {
  switch (queueName) {
    case "email":
      return emailQueue.add(data, {
        attempts: 3,
        backoff: { type: "exponential", delay: 1000 },
      });
    case "image":
      return imageQueue.add(data);
    default:
      throw new Error("Unknown queue name");
  }
};

module.exports = {
  addToQueue,
  emailQueue,
  imageQueue,
};
