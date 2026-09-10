import { DIMENSIONS, type Evaluation, type Weights, type Run, type ModelSummary } from "./types";
export function qualityScore(e:Evaluation|undefined,w:Weights):number|null{
 if(!e||e.assessment!=="complete")return null;
 const total=DIMENSIONS.reduce((s,d)=>s+w[d.key],0);
 if(!Number.isFinite(total)||total<=0)return null;
 let score=0;
 for(const {key} of DIMENSIONS){const n=e.scores[key]?.score;if(n===null||n===undefined||!Number.isFinite(n)||n<0||n>5)return null;score+=n/5*w[key];}
 return Math.round(score/total*1000)/10;
}
export function eligible(e:Evaluation|undefined,hardRuleIds:string[]):boolean{
 if(!e||e.assessment!=="complete"||e.uncertainty.needsHumanReview||e.uncertainty.missingEvidence.length>0||e.uncertainty.confidence==="unassessable")return false;
 return hardRuleIds.every(id=>e.hardGates.filter(g=>g.ruleId===id).length===1&&e.hardGates.find(g=>g.ruleId===id)?.result==="pass");
}
export function summarize(run:Run,weights:Weights,hourlyRate=0):ModelSummary[]{
 const keys=[...new Set(run.jobs.map(j=>j.provider+":"+j.modelId))];
 const hard=run.brand.rules.filter(r=>r.hard).map(r=>r.id);
 const summaries=keys.map(key=>{
  const jobs=run.jobs.filter(j=>j.provider+":"+j.modelId===key);
  const complete=jobs.filter(j=>j.status==="completed");
  const scored=complete.map(j=>({j,q:qualityScore(j.judge?.evaluation,weights)})).filter(x=>x.q!==null);
  const charged=jobs.filter(j=>j.requestId||j.actualCostUsd!==undefined&&j.actualCostUsd!==null||j.status!=="pending"&&j.status!=="cancelled");
  const costs=charged.map(j=>j.actualCostUsd??j.price.usd);
  const generationCost=costs.some(c=>c===null)?null:costs.reduce<number>((a,b)=>a+(b??0),0);
  const judgeCosts=jobs.flatMap(j=>j.judgeAttempts?.length?j.judgeAttempts.map(a=>a.costUsd):j.judge?[j.judge.costUsd]:j.judgingStatus==="uncertain"?[null]:[]);
  const judgingCost=judgeCosts.some(c=>c===null)?null:judgeCosts.reduce<number>((a,b)=>a+(b??0),0);
  const approved=complete.filter(j=>j.review?.decision==="approve").length;
  const laborCost=jobs.reduce((s,j)=>s+(j.reviews??(j.review?[j.review]:[])).reduce((a,r)=>a+r.minutes/60*hourlyRate,0),0);
  const totalCost=generationCost===null||judgingCost===null?null:generationCost+judgingCost+laborCost;
  const elapsed=complete.map(j=>j.elapsedMs).filter((v):v is number=>typeof v==="number");
  return {key,name:jobs[0].modelName,provider:jobs[0].provider,attempts:charged.length,completed:complete.length,scored:scored.length,approved,
   quality:scored.length?Math.round(scored.reduce((s,x)=>s+(x.q??0),0)/scored.length*10)/10:null,
   generationCost,judgingCost,laborCost,totalCost,perApproved:approved&&totalCost!==null?totalCost/approved:null,
   perOutput:complete.length&&totalCost!==null?totalCost/complete.length:null,
   elapsedMs:elapsed.length?elapsed.reduce((a,b)=>a+b,0)/elapsed.length:null,
   gatesPassed:jobs.every(j=>["completed","failed","cancelled"].includes(j.status))&&complete.length>0&&complete.every(j=>j.review?j.review.decision==="approve":!(j.formatIssues?.length)&&eligible(j.judge?.evaluation,hard)),frontier:false,
   costBasis:run.demo?"illustrative":charged.every(j=>j.actualCostUsd!==null&&j.actualCostUsd!==undefined)?"reconciled generation":"estimated generation"};
 });
 return summaries.map(s=>({...s,frontier:s.quality!==null&&s.perOutput!==null&&s.gatesPassed&&!summaries.some(t=>t.key!==s.key&&t.quality!==null&&t.perOutput!==null&&t.gatesPassed&&t.quality>=s.quality!&&t.perOutput<=s.perOutput!&&(t.quality>s.quality!||t.perOutput<s.perOutput!))}));
}
export function recommendations(rows:ModelSummary[],floor:number){
 const viable=rows.filter(r=>r.gatesPassed&&r.quality!==null&&r.quality>=floor&&r.completed===r.scored);
 return {quality:[...viable].sort((a,b)=>b.quality!-a.quality!)[0]??null,
 value:viable.filter(r=>r.perOutput!==null).sort((a,b)=>a.perOutput!-b.perOutput!)[0]??null,
 approved:viable.filter(r=>r.perApproved!==null).sort((a,b)=>a.perApproved!-b.perApproved!)[0]??null,
 fastest:viable.filter(r=>r.elapsedMs!==null).sort((a,b)=>a.elapsedMs!-b.elapsedMs!)[0]??null};
}
export function money(n:number|null|undefined){return n===null||n===undefined?"Unknown":new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",minimumFractionDigits:2,maximumFractionDigits:n<.1?4:2}).format(n);}
export function judgeCost(model:string,usage:unknown):number|null{
 if(!usage||typeof usage!=="object")return null;
 const u=usage as {input_tokens?:number;output_tokens?:number;input_tokens_details?:{cached_tokens?:number;cache_write_tokens?:number}};
 if(typeof u.input_tokens!=="number"||typeof u.output_tokens!=="number"||u.input_tokens>272000)return null;
 const rates=model.startsWith("gpt-6-astra")?[10,1,12.5,50]:model.startsWith("gpt-5.6-terra")?[2,.2,2.5,12]:null;
 if(!rates)return null;
 const cached=u.input_tokens_details?.cached_tokens??0,writes=u.input_tokens_details?.cache_write_tokens??0,ordinary=u.input_tokens-cached-writes;
 if(ordinary<0)return null;
 return (ordinary*rates[0]+cached*rates[1]+writes*rates[2]+u.output_tokens*rates[3])/1e6;
}
