const Activity = require("../models/Activity");
const Review = require("../models/Review");
const User = require("../models/User");

// An Activity's `type` marks which side of the transaction the record belongs to.
// (Worker side: hired by a job poster, or advertising their own availability.
//  Client side: posted a job, or hired from a worker's availability post.)
const WORKER_TYPES = ["got_hired", "posted_worker"];
const CLIENT_TYPES = ["posted_job", "hired"];

// Credit a single deal adds to the person who was rated.
const CREDIT = {
  satisfied: 100,
  unsatisfied: 50,
  // values from an earlier version of the app, so old records still count sensibly
  completed: 100,
  not_completed: 0,
};

/**
 * For one side of the app (worker or client): how many deals were finished,
 * and the average credit across them. Only records where the OTHER party has
 * given a verdict count; a cancelled or unrated deal adds nothing.
 */
async function summarize(userId, types) {
  const counts = {};
  for (const outcome of Object.keys(CREDIT)) {
    counts[outcome] = await Activity.countDocuments({
      user: userId,
      type: { $in: types },
      outcome,
    });
  }
  const rated = Object.values(counts).reduce((a, b) => a + b, 0);
  const points = Object.entries(counts).reduce(
    (sum, [outcome, n]) => sum + CREDIT[outcome] * n,
    0,
  );
  const finished = rated - counts.not_completed;
  const completion = rated > 0 ? Math.round(points / rated) : 100;
  return { finished, completion };
}

/** A user's stats as a WORKER: jobsDone / jobCompletion, driven by their clients' verdicts. */
async function refreshWorkerStats(workerId) {
  const { finished, completion } = await summarize(workerId, WORKER_TYPES);
  await User.findByIdAndUpdate(workerId, {
    jobsDone: finished,
    jobCompletion: completion,
  });
}

/** A user's stats as a CLIENT: hires / transactionCompletion, driven by the workers' verdicts. */
async function refreshClientStats(clientId) {
  const { finished, completion } = await summarize(clientId, CLIENT_TYPES);
  await User.findByIdAndUpdate(clientId, {
    hires: finished,
    transactionCompletion: completion,
  });
}

/**
 * Recomputes a user's average star rating in a given role (worker or client)
 * from all reviews they've received in that role, and updates the matching
 * User field (workerRating or clientRating).
 */
async function refreshRatingStats(userId, role) {
  const reviews = await Review.find({ reviewee: userId, revieweeRole: role });
  if (reviews.length === 0) return;

  const average =
    reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length;
  const rounded = Math.round(average * 10) / 10;

  if (role === "worker") {
    await User.findByIdAndUpdate(userId, { workerRating: rounded });
  } else {
    await User.findByIdAndUpdate(userId, { clientRating: rounded });
  }
}

module.exports = { refreshWorkerStats, refreshClientStats, refreshRatingStats };
