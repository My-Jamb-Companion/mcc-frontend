import {FormStep} from "../types/formTypes";
import {MixedStepRenderer} from "./MixedStepRender";
import {TileMultiRenderer} from "./TileRenderer";
import {CourseSelectRenderer} from "./CourseSelectRenderer";
import {TextStepRenderer} from "./TextStepRenderer";

export function StepRenderer({step}: {step: FormStep}) {
  switch (step?.inputType) {
    case "mixed":
      return <MixedStepRenderer step={step} />;

    case "tile-multi":
      return <TileMultiRenderer key={step.id} step={step} />;

    case "long-text":
      return <TextStepRenderer key={step.id} step={step} />;

    case "course-select":
      return <CourseSelectRenderer step={step} />;

    default:
      return null;
  }
}
