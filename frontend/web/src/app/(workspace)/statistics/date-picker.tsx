"use client";

import {useEffect,useRef,useState} from "react";
import {ChevronDown,ChevronLeft,ChevronRight} from "lucide-react";
import {day,localDay,MAX_REPORT_DAYS,midnight,range,shortcuts,type Period} from "./model";

const pretty=(s:string)=>s.split("-").reverse().join("/");
const weekdays=["T2","T3","T4","T5","T6","T7","CN"];
export default function DatePicker({p,today}:{p:Period;today:string}){
  const dialog=useRef<HTMLDialogElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const [mode,setMode]=useState(p.period);
  const [from,setFrom]=useState(p.from);
  const [to,setTo]=useState(p.to);
  const validRange=from && to ? range({period:mode,from,to},today) : null;
  const [month,setMonth]=useState(p.to.slice(0,7));
  const [year,m]=month.split("-").map(Number);
  const current=today.slice(0,7);
  const anchor=month+"-01";
  const start=midnight(anchor)-((new Date(anchor).getUTCDay()+6)%7)*day;
  const cells=Array.from({length:42},(_,i)=>localDay(start+i*day));
  function move(y:number,index:number){
    const next=localDay(Date.UTC(y,index,1)).slice(0,7);
    setMonth(next>current?current:next);
  }
  function reset(){
    setFrom(p.from);setTo(p.to);setMonth(p.to.slice(0,7));setMode(p.period);
  }
  function position(){
    const panel=dialog.current,button=trigger.current;
    if(!panel?.open||!button)return;
    const r=button.getBoundingClientRect();
    panel.style.left=Math.max(10,Math.min(r.left,window.innerWidth-panel.offsetWidth-12))+"px";
    panel.style.top=Math.max(10,Math.min(r.bottom+8,window.innerHeight-panel.offsetHeight-12))+"px";
  }
  function show(){
    reset();
    dialog.current?.showModal();
    position();
  }
  useEffect(()=>{
    window.addEventListener("resize",position);
    return ()=>window.removeEventListener("resize",position);
  },[]);
  function choose(key:Period["period"]){
    setMode(key);
    if(key==="custom"){setFrom("");setTo("");return}
    const next=range({period:key},today);
    if(next){setFrom(next.from);setTo(next.to);setMonth(next.to.slice(0,7))}
  }
  function selectDate(value:string){
    setMode("custom");
    if(!from||to){setFrom(value);setTo("")}
    else{setFrom(value<from?value:from);setTo(value<from?from:value)}
    setMonth(value.slice(0,7));
  }
  return <div className="ms-picker">
    <button type="button" ref={trigger} aria-haspopup="dialog" className="ms-range-trigger" title="Chọn khoảng thời gian theo giờ Việt Nam" onClick={show}>
      <span>Khoảng thời gian</span>
      <span>{p.from.replaceAll("-",".")} – {p.to.replaceAll("-",".")} <ChevronDown size={15}/></span>
    </button>
    <input type="hidden" name="from" value={from}/>
    <input type="hidden" name="to" value={to}/>
    <dialog ref={dialog} aria-label="Chọn khoảng thời gian" onClose={reset} onClick={event=>{
      if(event.target!==event.currentTarget)return;
      const r=event.currentTarget.getBoundingClientRect();
      if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)event.currentTarget.close();
    }}>
      <div className="ms-calendar">
        <div className="ms-presets">{shortcuts.map(([key,label])=>
          <button type="button" key={key} aria-pressed={mode===key} onClick={()=>choose(key)}>{label}</button>)}</div>
        <div className="ms-month">
          <div className="ms-controls">
            <button type="button" aria-label="Tháng trước" onClick={()=>move(year,m-2)}><ChevronLeft size={17}/></button>
            <select aria-label="Tháng" value={m} onChange={e=>move(year,Number(e.target.value)-1)}>
              {Array.from({length:12},(_,i)=><option key={i} value={i+1} disabled={year===Number(today.slice(0,4)) && i+1>Number(today.slice(5,7))}>Tháng {i+1}</option>)}
            </select>
            <select aria-label="Năm" value={year} onChange={e=>move(Number(e.target.value),m-1)}>
              {Array.from({length:Number(today.slice(0,4))-Math.min(2000,year)+1},(_,i)=>Number(today.slice(0,4))-i).map(y=><option key={y}>{y}</option>)}
            </select>
            <button type="button" aria-label="Tháng sau" disabled={month>=current} onClick={()=>move(year,m)}><ChevronRight size={17}/></button>
          </div>
          <div className="ms-dates">{weekdays.map(d=><span key={d}>{d}</span>)}
            {cells.map(d=><button type="button" key={d} disabled={d>today} data-out={!d.startsWith(month)}
              aria-label={pretty(d)} aria-current={d===today?"date":undefined} aria-pressed={d===from||d===to}
              data-between={Boolean(from&&to&&d>from&&d<to)} onClick={()=>selectDate(d)}>{Number(d.slice(8))}</button>)}
          </div>
        </div>
      </div>
      <div className="ms-range-footer"><span aria-live="polite">{from?pretty(from):"Chọn ngày bắt đầu"}{from&&" – "}{to?pretty(to):from?"Chọn ngày kết thúc":""}{from&&to&&!validRange&&<><br/>Chọn tối đa {MAX_REPORT_DAYS} ngày.</>}</span>
        <button type="button" onClick={()=>dialog.current?.close()}>Hủy</button>
        <button type="submit" name="period" value={mode} disabled={!validRange}>Áp dụng</button>
      </div>
    </dialog>
  </div>
}
