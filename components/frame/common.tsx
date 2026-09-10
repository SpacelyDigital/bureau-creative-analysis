"use client";
import {Dialog,DialogContent,DialogDescription,DialogTitle} from "@/components/ui/dialog";
import {Loader2} from "lucide-react";
import type {ReactNode} from "react";
export type Api=<T>(path:string,body?:unknown)=>Promise<T>;
export function Modal({open,onClose,title,description,children,wide=false}:{open:boolean;onClose:()=>void;title:string;description?:string;children:ReactNode;wide?:boolean}){return <Dialog open={open} onOpenChange={v=>{if(!v)onClose();}}><DialogContent className={wide?"frame-modal frame-modal-wide":"frame-modal"}><DialogTitle>{title}</DialogTitle><DialogDescription>{description??""}</DialogDescription>{children}</DialogContent></Dialog>;}
export function Busy({text="Working"}:{text?:string}){return <span className="busy"><Loader2 size={16} className="spin"/>{text}</span>;}
export function Field({label,children,hint}:{label:string;children:ReactNode;hint?:string}){return <label className="field"><span>{label}</span>{children}{hint&&<small>{hint}</small>}</label>;}
export function download(name:string,value:unknown){const blob=new Blob([JSON.stringify(value,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
