// 此入口可以在 Node 或浏览器加载。注册 Web Component 请导入子路径 /element。
export { COMPONENTS, REGISTRY, registerComponent } from './components.js';
export { makeGenTool, validateSpec, fitBlock } from './tool.js';
export { normalizeSpec, normalizeBlock } from './normalize.js';
export { presenterPrompt } from './presenter-prompt.js';
export { evidenceText, pageText, resolveBlocks, resolvePage } from './page.js';
export { makePatchTool } from './patch.js';
export { materializePage } from './data.js';
export { parsePartialJson } from './partial-json.js';
export { ToolError } from './schema.js';
export type { JSONSchema, ToolDef } from './schema.js';
export type { PageResult, ChartAdjustment, PresentMode, Evidence } from './page.js';
export type { BoardStream, StreamOptions } from './stream.js';
export type { GenComponent, BoardSpec, BlockSpec, BlockPatch, Dataset, Datasets, PageInput, PatchInput, Ctx, Props } from './types.js';
export { consumeSSE, type SSEOptions } from './sse.js';
export { BoardHistory } from './history.js';
export type { HistoryState } from './history.js';
export { CANVAS_THEMES, type CanvasTheme } from './themes.js';
export { CANVAS_LAYOUTS, type CanvasLayout } from './layouts.js';
export type {DisplayGoal} from './display-goal.js';
export { understand, type Decision, type InformationInput, type Intent, type Facts, type Observation } from './understand.js';
export { calculateMetric, type Metric, type Interval, type Focus, type Measure, type Analysis, type MetricPoint, type MetricResult } from './metrics.js';
export { planAnswer, type AnswerContext, type AnswerPlan } from './answer.js';
export { planComposition, artNames, artIds, type ArtId, type ArtTask, type ArtPreference,
  type CompositionOptions, type CompositionPlan, type CompositionChoice } from './composition.js';
export { comparePeriods, compareBases, periodSummary, type ComparisonOptions, type ComparisonResult,
  type PeriodColumn, type PeriodComparison } from './compare.js';
export { periodFigure, type PeriodFigureOptions } from './period-figure.js';
export { planFollowUp, type PeriodEdit, type FollowUpPlan } from './followup.js';
export { readStructure, structureLines, type Structure, type StructureKind, type StructureEdge,
  type StructureNode, type Link, type Diagram } from './structure.js';
export { structureNames, planStructure } from './structure-plan.js';
export { planStructureEdit, type StructureEdit, type StructureEditPlan } from './structure-edit.js';
export { readingEvidence, type ReadingEvidence } from './reading-evidence.js';
export {compareRates,rateBlock,type RateSample,type RatePoint,type RateComparison,type RateKind,type RateMetric,
  type RateLens,type RateFacts,type RateInput,type RateRank} from './rates.js';
export type {ReadingGoal,ChangeFocus} from './reading-goal.js';
export { readingView, readingBlock, explainReading, type ReadingRecommendation } from './reading-composition.js';
export { revisionChain, type Revision } from './reading-revision.js';
export {compareGroups,groupBlock,type GroupList,type GroupLens,type GroupFilter,type GroupQuery,type GroupInput,
  type GroupItem,type GroupPartition,type GroupRegion,type GroupRelation,type GroupComparison,type GroupCondition} from './groups.js';
export {compareSources,sourceBlock,type SourceClaim,type SourceLink,type SourceComparison,type SourceInput,type SourceLens} from './sources.js';
export { readDirection, directionsOf, type Directions, type Bearing, type Landmark } from './reading-direction.js';
export { compareLists, readList, type NamedList, type ListItem, type ListComparison, type ListLens } from './reading-lists.js';
export { checkOptions, readAlternative, type Availability, type RequirementCheck, type CheckedAlternative } from './reading-options.js';
export { planReading, alternateReading, readingForms, readingLenses, readEvent, readSpeech, sharedTimes,
  type ReadingSubject, type ReadingLens, type LengthFocus, type ReadingForm, type ReadingView, type ReadingBlock,
  type ReadingPlan, type ScheduleEvent, type SharedTime, type Speech } from './reading.js';
export { materialBlock, readingFromQuestion, readingDraft, planReadingFollowUp, type MaterialInput,
  type ReadingMatch, type ReadingFollowUp } from './material.js';
export { planStructureQuery, type StructureTrace, type StructureQueryPlan } from './structure-query.js';

export { startEvaluation, evaluate, aestheticReasons, type AestheticReason, type EvaluationSet,
  type EvaluationStep, type EvaluationResponse, type EvaluationSession, type EvaluationOutcome,
  type EvaluationMeasure, type EvaluationReport } from './evaluation.js';
