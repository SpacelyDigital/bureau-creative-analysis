import {env} from "cloudflare:workers";
import {getChatGPTUser} from "@/app/chatgpt-auth";
import {AppError,sha256,dataUrl,readBounded} from "./http";
import {dimensions} from "./format";
import type {Run,Job,Brand,HumanReview} from "./types";
export const now=()=>new Date().toISOString();
export function database(){if(!env.DB)throw new AppError("Saved workspace is temporarily unavailable.",503);return env.DB;}
export function bucket(){if(!env.BUCKET)throw new AppError("Asset storage is temporarily unavailable.",503);return env.BUCKET;}
export async function owner(){const user=await getChatGPTUser();if(!user)throw new AppError("Sign in to save work or run a benchmark.",401);return user.userId;}
export function sameOrigin(request:Request){const origin=request.headers.get("origin");if(!origin||origin!==new URL(request.url).origin)throw new AppError("This action must come from the studio.",403);}
export async function jsonBody(request:Request){const bytes=await readBounded(new Response(request.body),10*1024*1024);try{return JSON.parse(new TextDecoder().decode(bytes));}catch{throw new AppError("Invalid request JSON.");}}
export async function getRun(id:string,who:string):Promise<Run>{
 const row=await database().prepare("SELECT data, stopped FROM runs WHERE id = ? AND owner = ?").bind(id,who).first<{data:string;stopped:number}>();if(!row)throw new AppError("Benchmark not found.",404);
 const rows=await database().prepare("SELECT data, status, judging_status FROM jobs WHERE run_id = ? AND owner = ? ORDER BY rowid").bind(id,who).all<{data:string;status:Job["status"];judging_status:string|null}>();
 const jobs:Job[]=rows.results.map(r=>({...JSON.parse(r.data),status:r.status,judgingStatus:r.judging_status}));
 const reviews=await database().prepare("SELECT r.job_id,r.data FROM reviews r JOIN jobs j ON j.id = r.job_id WHERE j.run_id = ? AND r.owner = ? ORDER BY r.created_at, r.rowid").bind(id,who).all<{job_id:string;data:string}>();
 for(const j of jobs){j.reviews=reviews.results.filter(r=>r.job_id===j.id).map(r=>JSON.parse(r.data) as HumanReview);j.review=j.reviews.at(-1);}
 const attempts=await database().prepare("SELECT a.job_id,a.data FROM judge_attempts a JOIN jobs j ON j.id = a.job_id WHERE j.run_id = ? AND a.owner = ? ORDER BY a.created_at").bind(id,who).all<{job_id:string;data:string}>();for(const j of jobs)j.judgeAttempts=attempts.results.filter(a=>a.job_id===j.id).map(a=>JSON.parse(a.data));
 return {...JSON.parse(row.data),stopped:!!row.stopped,jobs};
}
export async function getJob(id:string,who:string):Promise<Job>{const row=await database().prepare("SELECT data,status,judging_status FROM jobs WHERE id = ? AND owner = ?").bind(id,who).first<{data:string;status:Job["status"];judging_status:string|null}>();if(!row)throw new AppError("Asset not found.",404);return {...JSON.parse(row.data),status:row.status,judgingStatus:row.judging_status};}
export async function saveJob(job:Job,who:string){
 const patch={...job};delete patch.judge;delete patch.actualCostUsd;delete patch.reviews;delete patch.review;delete patch.judgingStatus;delete patch.judgeAttempts;
 await database().prepare("UPDATE jobs SET data = json_set(json_patch(data, ?), '$.media', json(CASE WHEN json_extract(data, '$.media[0].id') IS NOT NULL THEN json_extract(data, '$.media') ELSE ? END)), status = ?, updated_at = ? WHERE id = ? AND owner = ? AND (status NOT IN ('completed','failed','cancelled') OR status = ?)").bind(JSON.stringify(patch),JSON.stringify(job.media),job.status,now(),job.id,who,job.status).run();
 if(job.judge)await database().prepare("UPDATE jobs SET data = json_set(data, '$.judge', json(?)) WHERE id = ? AND owner = ?").bind(JSON.stringify(job.judge),job.id,who).run();
 if(job.actualCostUsd!==null&&job.actualCostUsd!==undefined)await database().prepare("UPDATE jobs SET data = json_set(data, '$.actualCostUsd', ?) WHERE id = ? AND owner = ?").bind(job.actualCostUsd,job.id,who).run();
}
export async function getBrand(id:string,who:string):Promise<Brand>{const row=await database().prepare("SELECT data FROM brands WHERE id = ? AND owner = ?").bind(id,who).first<{data:string}>();if(!row)throw new AppError("Save a brand standard before starting a live benchmark.",404);return JSON.parse(row.data);}
export function imageMime(bytes:Uint8Array){if(bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff)return "image/jpeg";if(bytes[0]===0x89&&bytes[1]===0x50&&bytes[2]===0x4e&&bytes[3]===0x47)return "image/png";if(new TextDecoder().decode(bytes.subarray(0,4))==="RIFF"&&new TextDecoder().decode(bytes.subarray(8,12))==="WEBP")return "image/webp";throw new AppError("Upload a JPEG, PNG, or WebP image.",415);}
export async function storeImage(bytes:Uint8Array,who:string){if(bytes.length>3*1024*1024)throw new AppError("Evaluation images must be under 3 MB.",413);const mime=imageMime(bytes),id=crypto.randomUUID(),key=`${await sha256(who)}/${id}`,sha=await sha256(bytes);await bucket().put(key,bytes,{httpMetadata:{contentType:mime}});try{await database().prepare("INSERT INTO media (id, owner, object_key, mime, bytes, sha, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(id,who,key,mime,bytes.length,sha,now()).run();}catch(e){await bucket().delete(key);throw e;}return {id,url:`/api/frame/media/${id}`,type:"image" as const,sha256:sha,...dimensions(bytes)};}
export async function readImage(id:string,who:string){const row=await database().prepare("SELECT object_key,mime,sha FROM media WHERE id = ? AND owner = ?").bind(id,who).first<{object_key:string;mime:string;sha:string}>();if(!row)throw new AppError("Reference image not found.",404);const object=await bucket().get(row.object_key);if(!object)throw new AppError("Reference image is unavailable.",404);const bytes=new Uint8Array(await object.arrayBuffer());return {data:dataUrl(bytes,row.mime),hash:row.sha};}
