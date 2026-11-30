const mongoose = require("mongoose");

const activitySchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  type: {
    type: String,
    enum: [
      "posted_job",
      "posted_worker",
      "hired",
      "got_hired",
      "completed",
      "not_completed",
    ],
    required: true,
  },
  jobRef: { type: mongoose.Schema.Types.ObjectId, ref: "Job", default: null },
  workerPostRef: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "WorkerPost",
    default: null,
  },
  // How satisfied the OTHER party was with this user for this transaction
  // (client's Satisfied / Unsatisfied -> recorded on the worker's activity;
  //  worker's Satisfied / Unsatisfied -> recorded on the client's activity).
  // "satisfied" = 100% credit, "unsatisfied" = 50% credit.
  // "completed" / "not_completed" are values from an earlier version, kept so old records still load.
  outcome: {
    type: String,
    enum: ["satisfied", "unsatisfied", "completed", "not_completed", null],
    default: null,
  },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("Activity", activitySchema);
