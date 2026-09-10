import type { Provider, SessionKeys } from "./types";
export class AppError extends Error {constructor(message:string,public status=400){super(message);}}
export const record=(value:unknown):Record<string,unknown>=>value&&typeof value==="object"&&!Array.isArray(value)?value as Record<string,unknown>:{};
export function sessionKeys(request:Request):SessionKeys{return {fal:request.headers.get("x-frame-fal")??"",higgsfieldId:request.headers.get("x-frame-hf-id")??"",higgsfieldSecret:request.headers.get("x-frame-hf-secret")??"",openai:request.headers.get("x-frame-openai")??""};}
export function providerHeaders(provider:Provider,keys:SessionKeys,required=true):Record<string,string>{
 const key=provider==="fal"?keys.fal:keys.higgsfieldId&&keys.higgsfieldSecret?`${keys.higgsfieldId}:${keys.higgsfieldSecret}`:"";
 if(required&&!key)throw new AppError(`Connect ${provider==="fal"?"fal":"Higgsfield"} in Connections first.`,412);
 if(key.length>4096||/[\r\n]/.test(key))throw new AppError("Invalid credential format.");
 return key?{Authorization:`Key ${key}`} : {};
}
export async function readBounded(response:Response,limit=8*1024*1024):Promise<Uint8Array>{
 const length=Number(response.headers.get("content-length"));if(length>limit)throw new AppError("Provider response exceeds the supported size.",413);
 if(!response.body)return new Uint8Array();const reader=response.body.getReader(),parts:Uint8Array[]=[];let size=0;
 try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>limit){await reader.cancel();throw new AppError("Response exceeds the supported size.",413);}parts.push(value);}}finally{reader.releaseLock();}
 const result=new Uint8Array(size);let offset=0;for(const part of parts){result.set(part,offset);offset+=part.length;}return result;
}
export async function jsonFetch(url:string,init:RequestInit={},limit=8*1024*1024,timeoutMs=35000):Promise<Record<string,unknown>>{
 const response=await fetch(url,{...init,redirect:"error",signal:AbortSignal.timeout(timeoutMs)});
 const bytes=await readBounded(response,limit);let data:Record<string,unknown>={};try{data=record(JSON.parse(new TextDecoder().decode(bytes)));}catch{throw new AppError(`Provider returned an unreadable response (HTTP ${response.status}).`,502);}
 if(!response.ok){const error=record(data.error);const detail=typeof error.message==="string"?error.message:typeof data.detail==="string"?data.detail:typeof data.message==="string"?data.message:"Check credentials, model inputs, and account limits.";throw new AppError(`Provider HTTP ${response.status}: ${detail.slice(0,300)}`,response.status===401||response.status===403?412:502);}
 return data;
}
export function providerUrl(url:string,provider:Provider):string{const u=new URL(url);const allowed=provider==="fal"?["queue.fal.run"]:["api.higgsfield.ai","platform.higgsfield.ai"];if(u.protocol!=="https:"||u.username||u.password||u.port||!allowed.includes(u.hostname))throw new AppError("Provider returned an unexpected lifecycle URL.",502);return u.href;}
export function mediaUrl(url:string):string{const u=new URL(url);const allowed=["fal.media","higgsfield.ai","higgsfield.cloud","higgsfieldcdn.com","higgsfieldmedia.com","images.unsplash.com"];if(u.protocol!=="https:"||u.username||u.password||u.port||!allowed.some(h=>u.hostname===h||u.hostname.endsWith("."+h)))throw new AppError("This media host cannot be imported automatically. Download it and upload the file for review.",422);return u.href;}
export async function sha256(value:Uint8Array|string):Promise<string>{const bytes=typeof value==="string"?new TextEncoder().encode(value):value;const hash=await crypto.subtle.digest("SHA-256",new Uint8Array(bytes).buffer);return [...new Uint8Array(hash)].map(b=>b.toString(16).padStart(2,"0")).join("");}
export function dataUrl(bytes:Uint8Array,mime:string){let binary="";for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));return `data:${mime};base64,${btoa(binary)}`;}
