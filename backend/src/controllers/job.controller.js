const Job = require("../models/Job");
const User = require("../models/User");
const Activity = require("../models/Activity");
const Conversation = require("../models/Conversation");
const {
  rankJobsForWorker,
  filterJobsBySkill,
} = require("../services/matching.service");
const {
  refreshWorkerStats,
  refreshClientStats,
} = require("../services/stats.service");

async function createJob(req, res) {
  const {
    title,
    description,
    skills,
    location,
    schedule,
    pay,
    notes,
    coordinates,
  } = req.body;
  try {
    const job = new Job({
      title,
      description,
      skills,
      location,
      schedule,
      pay,
      notes,
      coordinates,
      postedBy: req.user.userId,
    });
    await job.save();
    await User.findByIdAndUpdate(req.user.userId, { $inc: { jobsPosted: 1 } });
    await Activity.create({
      user: req.user.userId,
      type: "posted_job",
      jobRef: job._id,
    });

    res.status(201).json({ message: "Job posted successfully!", job });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function getSuggestedJobs(req, res) {
  try {
    const worker = await User.findById(req.user.userId);
    // "hires" is needed so the client's hires record can be scored.
    const jobs = await Job.find({ status: "open" }).populate(
      "postedBy",
      "name location hires",
    );

    const ranked = rankJobsForWorker(jobs, worker);

    res.json(
      ranked.map((entry) => ({
        ...entry.item.toObject(),
        postType: "job",
        cluster: entry.cluster,
        score: entry.score,
        matchPercent: entry.matchPercent,
        scoreBreakdown: entry.breakdown,
      })),
    );
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function searchJobs(req, res) {
  const { query = "" } = req.query;
  try {
    const worker = await User.findById(req.user.userId);
    const jobs = await Job.find({ status: "open" }).populate(
      "postedBy",
      "name location hires",
    );

    const filtered = filterJobsBySkill(jobs, query);
    const ranked = rankJobsForWorker(filtered, worker, query);

    res.json(
      ranked.map((entry) => ({
        ...entry.item.toObject(),
        postType: "job",
        cluster: entry.cluster,
        score: entry.score,
        matchPercent: entry.matchPercent,
        scoreBreakdown: entry.breakdown,
      })),
    );
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function listOpenJobs(req, res) {
  try {
    const jobs = await Job.find({ status: "open" })
      .populate("postedBy", "name location")
      .sort({ createdAt: -1 });
    res.json(jobs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function getJobById(req, res) {
  try {
    const job = await Job.findById(req.params.id).populate(
      "postedBy",
      "name location",
    );
    if (!job) return res.status(404).json({ error: "Job not found" });
    res.json(job);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function updateJobStatus(req, res) {
  const { status, satisfaction } = req.body;
  try {
    const job = await Job.findById(req.params.id);
    if (!job) return res.status(404).json({ error: "Job not found" });

    const conv = await Conversation.findOne({ jobRef: job._id });
    const workerId = conv?.participants.find(
      (p) => p.toString() !== job.postedBy.toString(),
    );
    const actorIsClient = req.user.userId === job.postedBy.toString();

    if (status === "taken") {
      job.status = "taken";
      await job.save();
      if (workerId) {
        await Activity.create({
          user: workerId,
          type: "got_hired",
          jobRef: job._id,
        });
      }
    } else if (status === "completed") {
      if (!["taken", "completed", "not_completed"].includes(job.status)) {
        return res
          .status(400)
          .json({ error: "This deal hasn't been accepted yet." });
      }

      // The post itself takes the first finish; the other side's finish is
      // still recorded below.
      if (job.status === "taken") {
        job.status = "completed";
        await job.save();
      }

      // Each side's Satisfied / Unsatisfied rates the OTHER side's record
      // (and is what adds to their Jobs Done / Hires counter):
      //  client  -> worker's record      worker -> client's record
      const outcome =
        satisfaction === "unsatisfied" ? "unsatisfied" : "satisfied";
      if (actorIsClient && workerId) {
        await Activity.findOneAndUpdate(
          { user: workerId, type: "got_hired", jobRef: job._id },
          { outcome },
        );
        await refreshWorkerStats(workerId);
      } else if (!actorIsClient) {
        await Activity.findOneAndUpdate(
          { user: job.postedBy, type: "posted_job", jobRef: job._id },
          { outcome },
        );
        await refreshClientStats(job.postedBy);
      }
    } else if (status === "open") {
      // Cancel: only an active deal can be cancelled. Nothing was credited
      // to anyone yet, so there is nothing to undo besides the hire itself.
      if (job.status !== "taken") return res.json(job);
      job.status = "open";
      await job.save();
      if (workerId) {
        await Activity.deleteOne({
          user: workerId,
          type: "got_hired",
          jobRef: job._id,
        });
      }
    } else {
      job.status = status;
      await job.save();
    }

    res.json(job);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

module.exports = {
  createJob,
  getSuggestedJobs,
  searchJobs,
  listOpenJobs,
  getJobById,
  updateJobStatus,
};
