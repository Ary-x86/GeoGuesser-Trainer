import { Router } from "express";
import { getBollardTraining, startTrainingPictures, trainingJob, trainingPicUrl } from "../knowledge/training.js";

export const training = Router();

training.get("/training/bollards", (_req, res) => {
  const t = getBollardTraining();
  if (!t) return res.status(404).json({ error: "The bollard training is missing from the knowledge folder." });
  res.json({ ...t, steps: t.steps.map((s) => ({ ...s, pics: s.pics.map((p) => ({ ...p, url: trainingPicUrl(p.id) })) })), job: trainingJob() });
});

training.get("/training/bollards/pictures", (_req, res) => res.json(trainingJob()));

training.post("/training/bollards/pictures", (_req, res) => {
  void startTrainingPictures();
  res.status(202).json(trainingJob());
});
