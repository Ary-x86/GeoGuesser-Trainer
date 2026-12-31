import { Router } from "express";
import { getTraining, startTrainingPictures, trainingJob, trainingPicUrl, trainingSummaries, type Training } from "../knowledge/training.js";

export const training = Router();

training.param("training", (req, res, next, id: string) => {
  res.locals.training = getTraining(id);
  if (!res.locals.training) return res.status(404).json({ error: "This training is missing from the knowledge folder." });
  next();
});

training.get("/trainings", (_req, res) => res.json(trainingSummaries()));

training.get("/training/:training", (_req, res) => {
  const t: Training = res.locals.training;
  res.json({ ...t, steps: t.steps.map((s) => ({ ...s, pics: s.pics.map((p) => ({ ...p, url: trainingPicUrl(t, p) })) })), job: trainingJob(t) });
});

training.get("/training/:training/pictures", (_req, res) => res.json(trainingJob(res.locals.training)));

training.post("/training/:training/pictures", (_req, res) => {
  void startTrainingPictures(res.locals.training);
  res.status(202).json(trainingJob(res.locals.training));
});
