import {z,ZodError} from "zod";
import {getChatGPTUser} from "@/app/chatgpt-auth";
import {catalog,modelDetail,defaultInput} from "@/lib/frame/catalog";
import {sessionKeys,AppError,readBounded} from "@/lib/frame/http";
import {database,owner,sameOrigin,jsonBody,getRun,getJob,now,storeImage,bucket} from "@/lib/frame/store";
import {preparePlan,createRun,tick,stopRun,gradeJob,reconcileRun} from "@/lib/frame/pipeline";
import type {Brand,HumanReview} from "@/lib/frame/types";
export const dynamic="force-dynamic";
const weights=z.object({brandFidelity:z.number().min(0).max(100),briefAdherence:z.number().min(0).max(100),craft:z.number().min(0).max(100),distinctiveness:z.number().min(0).max(100),usability:z.number().min(0).max(100)}).refine(w=>Object.values(w).reduce((a,b)=>a+b,0)>0,"At least one rubric weight must be positive.");
const brandSchema=z.object({id:z.string().max(100),name:z.string().min(1).max(100),version:z.number().int().min(0),description:z.string().min(10).max(8000),rules:z.array(z.object({id:z.string().min(1).max(50),text:z.string().min(1).max(1000),hard:z.boolean()})).min(1).max(20),references:z.array(z.object({id:z.string().min(1).max(50),mediaId:z.string().uuid(),notes:z.string().max(2000),url:z.string().optional()})).max(4),weights});
const response=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"}});
async function handle(request:Request){try{
 const url=new URL(request.url),parts=url.pathname.split("/").slice(3),resource=parts[0],id=parts[1],action=parts[2],keys=sessionKeys(request);
 if(request.method==="GET"){
  if(resource==="catalog"){const provider=z.enum(["fal","higgsfield"]).parse(url.searchParams.get("provider")??"fal");return response(await catalog(provider,(url.searchParams.get("q")??"").slice(0,150),url.searchParams.get("category")??"text-to-image",url.searchParams.get("cursor")??"",keys));}
  if(resource==="model"){const provider=z.enum(["fal","higgsfield"]).parse(url.searchParams.get("provider"));const model=await modelDetail(provider,url.searchParams.get("id")??"",keys);return response({...model,defaultInput:defaultInput(model.schema!,model.document!,url.searchParams.get("brief")??"",url.searchParams.get("aspect")??"1:1")});}
  if(resource==="workspace"){const user=await getChatGPTUser();if(!user)return response({user:null,brands:[],runs:[]});const brands=await database().prepare("SELECT data FROM brands WHERE owner = ? ORDER BY updated_at DESC").bind(user.userId).all<{data:string}>();const runs=await database().prepare("SELECT data,stopped FROM runs WHERE owner = ? ORDER BY created_at DESC LIMIT 100").bind(user.userId).all<{data:string;stopped:number}>();return response({user:{name:user.displayName},brands:brands.results.map(r=>JSON.parse(r.data)),runs:runs.results.map(r=>({...JSON.parse(r.data),stopped:!!r.stopped}))});}
  const who=await owner();if(resource==="runs"&&id)return response(await getRun(id,who));
  if(resource==="media"&&id){const row=await database().prepare("SELECT object_key,mime FROM media WHERE id = ? AND owner = ?").bind(id,who).first<{object_key:string;mime:string}>();if(!row)throw new AppError("Asset not found.",404);const object=await bucket().get(row.object_key);if(!object)throw new AppError("Asset is unavailable.",404);return new Response(object.body,{headers:{"Content-Type":row.mime,"Cache-Control":"private, max-age=300","X-Content-Type-Options":"nosniff"}});}
 }
 if(request.method==="POST"){
  sameOrigin(request);const who=await owner();
  if(resource==="upload")return response(await storeImage(await readBounded(new Response(request.body),8*1024*1024),who),201);
  const payload=await jsonBody(request);
  if(resource==="brands"){
   const p=brandSchema.parse(payload);if(new Set(p.rules.map(r=>r.id)).size!==p.rules.length||new Set(p.references.map(r=>r.id)).size!==p.references.length)throw new AppError("Rule and reference IDs must be unique.");
   for(const ref of p.references){const found=await database().prepare("SELECT id FROM media WHERE id = ? AND owner = ?").bind(ref.mediaId,who).first();if(!found)throw new AppError("A reference does not belong to this workspace.",403);}
   const existing=await database().prepare("SELECT data FROM brands WHERE id = ? AND owner = ?").bind(p.id,who).first<{data:string}>();const previous=existing?JSON.parse(existing.data) as Brand:null;if(previous&&previous.version!==p.version)throw new AppError("This brand was updated in another tab. Reload it before saving.",409);
   const brand:Brand={...p,id:previous?p.id:crypto.randomUUID(),version:(previous?.version??0)+1,updatedAt:now()};await database().prepare("INSERT INTO brands (id,owner,data,updated_at) VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at WHERE brands.owner = excluded.owner").bind(brand.id,who,JSON.stringify(brand),now()).run();return response(brand,201);
  }
  if(resource==="quote")return response(await preparePlan(payload,keys));
  if(resource==="runs"&&!id)return response(await createRun(payload,who,keys),201);
  if(resource==="runs"&&id&&action==="tick")return response(await tick(id,who,keys));
  if(resource==="runs"&&id&&action==="stop")return response(await stopRun(id,who,keys));
  if(resource==="runs"&&id&&action==="reconcile")return response(await reconcileRun(id,who,keys));
  if(resource==="jobs"&&id&&action==="evaluate"){const p=z.object({frames:z.array(z.object({data:z.string().max(1000000),time:z.number().nonnegative()})).length(5).optional()}).parse(payload);return response(await gradeJob(id,who,keys,p.frames));}
  if(resource==="jobs"&&id&&action==="review"){
   const p=z.object({decision:z.enum(["approve","revise","reject"]),reason:z.string().min(3).max(3000),minutes:z.number().min(0).max(480)}).parse(payload);const job=await getJob(id,who);if(job.status!=="completed")throw new AppError("Only completed assets can be reviewed.");const review:HumanReview={id:crypto.randomUUID(),...p,createdAt:now(),reviewer:who};await database().prepare("INSERT INTO reviews (id,job_id,owner,data,created_at) VALUES (?,?,?,?,?)").bind(review.id,id,who,JSON.stringify(review),review.createdAt).run();return response(review,201);
  }
 }
 return response({error:"Route not found."},404);
 }catch(error){if(error instanceof ZodError)return response({error:error.issues.map(i=>`${i.path.join(".")}: ${i.message}`).slice(0,6).join("; ")},400);if(error instanceof AppError)return response({error:error.message},error.status);console.error(JSON.stringify({event:"frame_request_failed",kind:error instanceof Error?error.name:"unknown"}));return response({error:"The operation could not complete. Your saved records have been retained."},500);}}
export const GET=handle;
export const POST=handle;
