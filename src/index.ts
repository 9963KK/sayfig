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
export { planStructureQuery, type StructureTrace, type StructureQueryPlan } from './structure-query.js';
