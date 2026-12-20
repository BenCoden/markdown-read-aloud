import type { BlockModel } from "../markdown/types";
import type { PlannerOptions } from "../speech/SpeechPlanner";
import { planBlock } from "../speech/SpeechPlanner";
import type { ReadLevel, SpeechUnit } from "../speech/types";
import type { SynthesisResult, SynthesisService, VoiceChoice } from "../tts/SynthesisService";
import type { BlockSynthesizer } from "./PlaybackController";

/**
 * Connects the planner and synthesis service for the controller. Plans are memoized per block and level
 * because the controller asks repeatedly while scanning for the next playable block.
 */
export class ReaderSynthesizer implements BlockSynthesizer {
  private readonly plans = new Map<string, SpeechUnit | null>();
  private readonly neverCancel = new AbortController().signal;

  constructor(
    private readonly synthesis: SynthesisService,
    private readonly readOptions: () => PlannerOptions,
    private readonly readVoice: () => VoiceChoice
  ) {}

  /** Call when settings change so plans are rebuilt with the new options. */
  invalidate(): void {
    this.plans.clear();
  }

  plan(block: BlockModel, level?: ReadLevel): SpeechUnit | undefined {
    const key = block.id + "|" + (level ?? "");
    const cached = this.plans.get(key);
    if (cached !== undefined) {
      return cached === null ? undefined : cached;
    }
    const unit = planBlock(block, this.readOptions(), level);
    this.plans.set(key, unit ?? null);
    return unit;
  }

  /**
   * Requests are never aborted: a superseded Edge request still finishes into the cache, so going back
   * to that block later is instant, and a shared in-flight request is never cancelled for another caller.
   */
  synthesize(unit: SpeechUnit): Promise<SynthesisResult> {
    return this.synthesis.synthesize(unit.spokenText, this.readVoice(), this.neverCancel);
  }
}
