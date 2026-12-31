/**
 * Cut the bollard training pictures from the command line: npm run assets:bollards -- [video file].
 * With a file that is already on disk nothing is downloaded.
 */
import path from "node:path";
import { cutPictures, loadTraining, startTrainingPictures, trainingJob } from "../knowledge/training.js";

loadTraining();
// npm runs this inside server/, so read the path from where the command was typed.
const file = process.argv[2] && path.resolve(process.env.INIT_CWD || ".", process.argv[2]);
if (file) {
  const failed = await cutPictures(file);
  if (failed.length) console.error(`Failed: ${failed.join(", ")}`);
} else {
  await startTrainingPictures();
  if (trainingJob().error) console.error(trainingJob().error);
}
console.log(`${trainingJob().missing} pictures still missing.`);
