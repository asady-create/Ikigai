import { AbilityAssessmentPanel } from "./ability-assessment";
import { GrowthJournal } from "./growth-journal";

export function GrowthReview() {
  return (
    <div className="space-y-10">
      <AbilityAssessmentPanel />
      <GrowthJournal />
    </div>
  );
}
