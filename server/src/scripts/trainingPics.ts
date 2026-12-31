/**
 * Cut the pictures of a training from the command line: npm run assets:poles -- [video file].
 * The other names are in package.json. With a file that is already on disk nothing is downloaded.
 */
import path from "node:path";
import { cutPictures, getTraining, loadTraining, startTrainingPictures, trainingJob } from "../knowledge/training.js";

loadTraining();
const [id = "", video] = process.argv.slice(2);
const training = getTraining(id);
if (!training) {
  console.error(`There is no training called "${id}".`);
  process.exit(1);
}
// npm runs this inside server/, so read the path from where the command was typed.
const file = video && path.resolve(process.env.INIT_CWD || ".", video);
if (file) {
  const failed = await cutPictures(training, file);
  if (failed.length) console.error(`Failed: ${failed.join(", ")}`);
} else {
  await startTrainingPictures(training);
  const { error } = trainingJob(training);
  if (error) console.error(error);
}
console.log(`${trainingJob(training).missing} pictures still missing.`);
