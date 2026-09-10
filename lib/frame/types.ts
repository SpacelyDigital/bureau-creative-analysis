export type Provider = "fal" | "higgsfield";
export type Modality = "image" | "video";
export type Dimension = "brandFidelity"|"briefAdherence"|"craft"|"distinctiveness"|"usability";
export const DIMENSIONS: {key:Dimension;label:string;weight:number}[] = [
 {key:"brandFidelity",label:"Brand fidelity",weight:30},{key:"briefAdherence",label:"Brief adherence",weight:25},{key:"craft",label:"Craft",weight:20},{key:"distinctiveness",label:"Distinctiveness",weight:15},{key:"usability",label:"Usability",weight:10}
];
export type Weights = Record<Dimension,number>;
export const DEFAULT_WEIGHTS:Weights = {brandFidelity:30,briefAdherence:25,craft:20,distinctiveness:15,usability:10};
export interface Brand {id:string;name:string;version:number;description:string;rules:{id:string;text:string;hard:boolean}[];references:{id:string;mediaId:string;notes:string;url?:string}[];weights:Weights;updatedAt?:string}
export interface Model {id:string;provider:Provider;name:string;category:string;modality:Modality;description:string;thumbnail?:string;license?:string;schema?:Schema;document?:Schema;updatedAt?:string;source:string}
export type Schema = { [key:string]:unknown; type?:string; properties?:Record<string,Schema>; required?:string[]; default?:unknown; enum?:unknown[]; minimum?:number; maximum?:number; items?:Schema; $ref?:string; anyOf?:Schema[]; allOf?:Schema[]; oneOf?:Schema[]; description?:string };
export interface Price {usd:number|null;basis:"provider_quote"|"unit_estimate"|"historical_estimate"|"actual"|"unknown"|"demo";unit?:string;quantity?:number;credits?:number;quotedAt:string;note?:string}
export interface ScoreDimension {score:number|null;confidence:string;rationale:string;evidence:{observation:string;candidateRegion:string;ruleIds:string[];referenceIds:string[]}[];revision:string|null}
export interface Evaluation {assessment:"complete"|"insufficient_evidence";summary:string;scores:Record<Dimension,ScoreDimension>;hardGates:{ruleId:string;result:"pass"|"fail"|"unknown"|"not_applicable";evidence:string;confidence:string}[];strengths:string[];revisions:string[];uncertainty:{confidence:string;reasons:string[];missingEvidence:string[];needsHumanReview:boolean};referenceComparisons:{referenceId:string;transferableQualities:string[];matches:string[];departures:string[]}[]}
export interface JudgeRecord {evaluation:Evaluation;model:string;responseId:string;costUsd:number|null;costBasis:string;usage:unknown;createdAt:string;rubricVersion:string;promptVersion:string;assetHash:string;referenceHash:string;frameProtocol?:string;error?:string}
export interface HumanReview {id:string;decision:"approve"|"revise"|"reject";reason:string;minutes:number;createdAt:string;reviewer:string}
export interface Media {id?:string;url:string;type:Modality;sha256?:string;width?:number;height?:number}
export interface JudgeAttempt {id:string;responseId:string;model:string;status:string;costUsd:number|null;usage:unknown;serviceTier:string;createdAt:string;error?:string}
export interface Job {formatIssues?:string[];schemaHash?:string;judgeAttempts?:JudgeAttempt[];id:string;runId:string;provider:Provider|"demo";modelId:string;modelName:string;status:"pending"|"submitting"|"queued"|"running"|"completed"|"failed"|"uncertain"|"cancelled";sample:number;input:Record<string,unknown>;price:Price;actualCostUsd?:number|null;media:Media[];requestId?:string;urls?:{status:string;result?:string;cancel:string};judge?:JudgeRecord;judgingStatus?:string;review?:HumanReview;reviews?:HumanReview[];error?:string;createdAt:string;finishedAt?:string;elapsedMs?:number}
export interface Run {id:string;name:string;brief:string;brand:Brand;modality:Modality;aspectRatio:string;samples:number;budget:number;judgeModel:string;createdAt:string;demo:boolean;jobs:Job[];stopped?:boolean}
export interface ModelSummary {key:string;name:string;provider:string;attempts:number;completed:number;scored:number;approved:number;quality:number|null;generationCost:number|null;judgingCost:number|null;laborCost:number;totalCost:number|null;perApproved:number|null;perOutput:number|null;elapsedMs:number|null;gatesPassed:boolean;frontier:boolean;costBasis:string}
export interface SessionKeys {fal:string;higgsfieldId:string;higgsfieldSecret:string;openai:string}
