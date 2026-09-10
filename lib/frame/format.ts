import type {Schema} from "./types";
import {record} from "./http";
export function inputAspect(input:Record<string,unknown>):string|null{
 if(typeof input.aspect_ratio==="string"&&input.aspect_ratio!=="auto")return input.aspect_ratio;
 const presets:Record<string,string>={square:"1:1",square_hd:"1:1",landscape_16_9:"16:9",portrait_16_9:"9:16",landscape_4_3:"4:3",portrait_4_3:"3:4"};
 if(typeof input.image_size==="string")return presets[input.image_size]??null;
 const size=record(input.image_size);const width=Number(size.width??input.width),height=Number(size.height??input.height);
 if(width>0&&height>0){const gcd=(a:number,b:number):number=>b?gcd(b,a%b):a;const factor=gcd(width,height);return `${width/factor}:${height/factor}`;}return null;
}
export function sameAspect(a:string,b:string){const parse=(r:string)=>{const [w,h]=r.split(":").map(Number);return w/h;};const x=parse(a),y=parse(b);return Number.isFinite(x)&&Number.isFinite(y)&&Math.abs(x-y)/y<.025;}
export function dimensions(bytes:Uint8Array):{width:number;height:number}|null{
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(bytes.length>24&&bytes[0]===0x89&&bytes[1]===0x50)return {width:view.getUint32(16),height:view.getUint32(20)};
 if(bytes.length>30&&new TextDecoder().decode(bytes.subarray(0,4))==="RIFF"&&new TextDecoder().decode(bytes.subarray(12,16))==="VP8X"){return {width:1+bytes[24]+(bytes[25]<<8)+(bytes[26]<<16),height:1+bytes[27]+(bytes[28]<<8)+(bytes[29]<<16)};}
 if(bytes[0]===0xff&&bytes[1]===0xd8){let offset=2;while(offset+8<bytes.length){if(bytes[offset]!==0xff)break;const marker=bytes[offset+1];if(marker===0xd8||marker===0xd9){offset+=2;continue;}const length=view.getUint16(offset+2);if(length<2||offset+length+2>bytes.length)break;if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker))return {height:view.getUint16(offset+5),width:view.getUint16(offset+7)};offset+=length+2;}}return null;
}
export function formatIssues(width:number|undefined,height:number|undefined,aspect:string){if(!width||!height)return ["Output dimensions have not been independently verified."];return sameAspect(`${width}:${height}`,aspect)?[]:[`Output ${width}×${height} does not match target ${aspect}.`];}
