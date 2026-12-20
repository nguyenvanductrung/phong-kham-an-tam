"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { Palette } from "lucide-react";
import { eventThemeOptions, isEventTheme, isTetDay, scheduledTheme, untilVietnamMidnight, type EventTheme } from "@/lib/event-theme";

type ThemeMode = EventTheme | "auto";
const storageKey = "antam.event-theme.mode";
const themeChange = "antam:event-theme-change";
let currentTheme: ThemeMode = "auto";
let storageAvailable = true;

function subscribe(onChange: () => void) {
  function handleStorage(event: StorageEvent) {
    if (event.key === storageKey || event.key === null) onChange();
  }

  window.addEventListener("storage", handleStorage);
  window.addEventListener(themeChange, onChange);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(themeChange, onChange);
  };
}

function getSnapshot(): ThemeMode {
  if (!storageAvailable) return currentTheme;
  try {
    const savedTheme = window.localStorage.getItem(storageKey);
    return isEventTheme(savedTheme) ? savedTheme : "auto";
  } catch {
    return currentTheme;
  }
}

function getServerSnapshot(): ThemeMode {
  return "auto";
}

function selectTheme(value: string) {
  if (value !== "auto" && !isEventTheme(value)) return;
  currentTheme = value;
  try {
    window.localStorage.setItem(storageKey, value);
  } catch {
    // Keep the selection for this tab when browser storage is unavailable.
    storageAvailable = false;
  }
  window.dispatchEvent(new Event(themeChange));
}

function watchCalendar(onChange: () => void) {
  let timer: number;
  function refresh() {
    window.clearTimeout(timer);
    timer = window.setTimeout(refresh, untilVietnamMidnight() + 50);
    onChange();
  }
  timer = window.setTimeout(refresh, untilVietnamMidnight() + 50);
  document.addEventListener("visibilitychange", refresh);
  window.addEventListener("pageshow", refresh);
  window.addEventListener("focus", refresh);
  return () => {
    window.clearTimeout(timer);
    document.removeEventListener("visibilitychange", refresh);
    window.removeEventListener("pageshow", refresh);
    window.removeEventListener("focus", refresh);
  };
}

function getCalendarSnapshot(): EventTheme {
  return scheduledTheme();
}

function getServerCalendar(): EventTheme {
  return "default";
}

type Occasion = Exclude<EventTheme, "default">;
function runFestival(canvas: HTMLCanvasElement, theme: Occasion, route: string) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce), (forced-colors: active)");
  let width = 0, height = 0, frame = 0, last = 0, time = 0;
  const login = route === "/login";
  const random = Math.random;
  const tau = 2 * Math.PI;
  const particles = Array.from({length: 144}, (_,index) => ({
    x: random(), y: random(), phase: random()*tau, depth: index%3, speed: .75 + random()*.5,
  }));
  const shells = Array.from({length: 3}, (_,index) => ({
    start: index*2.45 - .9, x: .2 + index*.3, y: .19, radius: 60, hue: index,
  }));
  let loginWidth=0;
  let resizeFrame=0;
  function requestResize(){
    if (!resizeFrame) resizeFrame=window.requestAnimationFrame(()=>{resizeFrame=0;resize()});
  }
  function resize() {
    dirty=true;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(2100000/Math.max(1,canvas.clientWidth*canvas.clientHeight)));
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const w=Math.round(width*dpr), h=Math.round(height*dpr);
    if(canvas.width!==w)canvas.width=w;
    if(canvas.height!==h)canvas.height=h;
    ctx!.setTransform(dpr,0,0,dpr,0,0);
  }

  function fireworks(g: CanvasRenderingContext2D, sky: number, midnight: boolean, h = height) {
    const colors = ["#ffe49e","#ffbdb5","#a9ecff","#e4c5ff"];
    for (const shell of shells) {
      const age = time-shell.start;
      if (age < 0) continue;
      if (age > 2.5) {
        shell.start = time + (midnight ? .12 : 2.8 + random()*3);
        shell.x = .17 + random()*.66;
        shell.y = .12 + random()*.22;
        shell.radius = 48+random()*58;
        shell.hue = Math.floor(random()*colors.length);
        continue;
      }
      const cx = shell.x*sky, cy = shell.y*h;
      g.strokeStyle = colors[shell.hue];
      g.lineWidth = 1.6;
      if (age < .8) {
        const y = cy + h*.35*(1-age/.8)**2;
        g.globalAlpha = .85;
        g.beginPath();g.moveTo(cx,y);g.lineTo(cx,y+18*(1-age/.8));g.stroke();
        continue;
      }
      const t = (age-.8)/1.7;
      const radius = Math.min(shell.radius,sky*.16,h===height ? height*.135 : h*.25);
      for (let k=0;k<44;k++) {
        const angle = k*tau/44 + shell.hue;
        const length = radius*(1-(k%3)*.15);
        const r = length*(1-Math.exp(-3.8*t));
        const trail = r*(.68+.28*t);
        const x = Math.cos(angle), y = Math.sin(angle);
        g.globalAlpha = (1-t)*(.72+.26*Math.cos(k+time*10));
        g.strokeStyle = k%4 ? colors[shell.hue] : "#fffce6";
        g.beginPath();
        g.moveTo(cx+trail*x,cy+trail*y+26*t*t);
        g.lineTo(cx+r*x,cy+r*y+42*t*t);
        g.stroke();
      }
    }
  }

  // Cache coarse opacity regions. No DOM reads in the particle loop.
  const cell=12;
  let cols=0, rows=0, regions=new Uint8Array(0);
  let dirty=true, quality=1, slow=0, samples=0, healthy=0;
  let banner: DOMRect | undefined, copyEnd=0;
  const isPortal=route==="/portal";
  const sensitive=route==="/clinical" || route==="/records";
  const markDirty=()=>{dirty=true};
  const blocked: DOMRect[]=[];
  function measure() {
    dirty=false;
    loginWidth=login ? document.querySelector("main > section:first-child")?.getBoundingClientRect().width ?? 0 : 0;
    cols=Math.ceil(width/cell);
    rows=Math.ceil(height/cell);
    if(regions.length!==cols*rows) regions=new Uint8Array(cols*rows);
    regions.fill(sensitive?16:52);
    blocked.length=0;
    function paint(r:DOMRect, value:number, pad=0) {
      const x=Math.max(0,Math.floor((r.left-pad)/cell));
      const end=Math.min(cols,Math.ceil((r.right+pad)/cell));
      if(end<=x)return;
      const bottom=Math.min(rows,Math.ceil((r.bottom+pad)/cell));
      for(let y=Math.max(0,Math.floor((r.top-pad)/cell));y<bottom;y++)
        regions.fill(value,y*cols+x,y*cols+end);
    }
    const hero=document.querySelector(".workspace-grid section.relative.isolate:has(h1)");
    banner=hero?.getBoundingClientRect();
    copyEnd=hero?.querySelector("h1")?.parentElement?.getBoundingClientRect().right ?? 0;
    const groups: [string,number,number][]=[
      ["aside:has(nav[aria-label='Điều hướng chính']),main:has(input[autocomplete='current-password'])>section:first-child",100,0],
      [".soft-card,form,.workspace-grid aside.grid>section",sensitive?10:24,0],
      ["table,[role=grid],.workspace-grid .divide-y",9,1],
      ["h1,h2,h3,main p",12,1],
      ["input,button,select,textarea,a,[role=button],[contenteditable=true],[role=dialog],[role=alert],.event-theme-picker",0,7]
    ];
    if(banner)paint(banner,100);
    for(const [selector,amount,pad] of groups) {
      for(const element of document.querySelectorAll(selector)){
        const rect=element.getBoundingClientRect();
        if(!rect.width || !rect.height || rect.bottom<0 || rect.top>height)continue;
        paint(rect,amount,pad);
        if(!amount)blocked.push(rect);
      }
    }
  }

  // Draw the tiny rotating shapes once, then reuse them at all three depths.
  const atlas=document.createElement("canvas");
  atlas.width=16*20;
  atlas.height=4*20;
  const pen=atlas.getContext("2d");
  if(!pen)return;
  for(let row=0;row<4;row++){
    for(let k=0;k<16;k++){
      pen.setTransform(1,0,0,1,k*20+10,row*20+10);
      pen.rotate(k*tau/16);
      pen.fillStyle=theme==="christmas" ? (row<2?"#ffffff":"#69aabe") :
        theme==="tet" ? (row%2?"#ff97ad":"#f5b721") :
        ["#ffe392","#e6edff","#d29629","#786ac2"][row];
      if(theme==="christmas"){
        pen.beginPath();pen.arc(0,0,row%2?3:5,0,tau);pen.fill();
        if(row%2) {
          pen.strokeStyle=pen.fillStyle;pen.lineWidth=1.5;
          pen.beginPath();
          for(let j=0;j<3;j++){pen.moveTo(-8,0);pen.lineTo(8,0);pen.rotate(Math.PI/3)}
          pen.stroke();
        }
      }else if(theme==="tet"){
        pen.beginPath();pen.moveTo(-7,0);pen.bezierCurveTo(3,-10,11,-4,6,1);
        pen.bezierCurveTo(8,6,-2,8,-7,0);pen.fill();
      }else pen.fillRect(-2,-7,4,14);
    }
  }

  function draw(g:CanvasRenderingContext2D){
    if(dirty)measure();
    g.clearRect(0,0,width,height);
    const sky=loginWidth || width;
    const local=new Date(Date.now()+7*3600000);
    const midnight=local.getUTCHours()===0 && local.getUTCMinutes()<2;
    const firstDay=theme==="new-year" ? local.getUTCMonth()===0 && local.getUTCDate()===1 :
      theme==="tet" && isTetDay(local);
    const count=Math.min(particles.length,Math.round(Math.max(26,width*height/17600)*quality*(sensitive ? .56 : 1)));
    const wind=10*Math.sin(time*.36);
    for(let i=0;i<count;i++){
      const p=particles[i], d=p.depth;
      const x=p.x*width+(8+d*8)*Math.sin(p.phase+time*.74)+wind;
      const y=(p.y*(height+36)+time*(20+16*d)*p.speed)%(height+36)-18;
      if(x<0 || y<0 || x>=width || y>=height)continue;
      const opacity=regions[Math.floor(y/cell)*cols+Math.floor(x/cell)];
      if(!opacity)continue;
      const row=(opacity===100?0:2)+(i%2);
      const phase=Math.floor(time*(3+d)+p.phase*3)&15;
      const size=theme==="christmas" ? 6+d*4 : 8+d*3;
      g.globalAlpha=opacity*(.005+d*.0019);
      g.drawImage(atlas,phase*20,row*20,20,20,x-size/2,y-size/2,size,size);
    }
    g.globalAlpha=1;
    if(theme==="new-year" || (firstDay && midnight)){
      if(isPortal && banner && banner.bottom>76 && banner.top<height){
        const start=Math.max(copyEnd+12,banner.left+banner.width*.42);
        const area=banner.right-start;
        if(area>148){
          g.save();g.beginPath();g.rect(start,banner.top,area,banner.height);g.clip();
          g.translate(start,banner.top);fireworks(g,area,firstDay&&midnight,banner.height);g.restore();
        }
      }else if(login && loginWidth>0){
        g.save();g.beginPath();g.rect(0,0,sky,height*.43);g.clip();
        fireworks(g,sky,firstDay&&midnight,height*.54);g.restore();
      }else if(route==="/dashboard" && width>=1024)fireworks(g,240,false);
    }
    if(login && loginWidth>0){
      g.save();g.beginPath();g.rect(0,0,sky,height);g.clip();
      accents(g,sky,local);g.restore();
    }
    // Protect all visible controls, even during larger bursts.
    if(theme==="new-year" || (firstDay && midnight) || login) for(const r of blocked)g.clearRect(r.left-2,r.top-2,r.width+4,r.height+4);
  }

  function accents(g:CanvasRenderingContext2D,sky:number,local:Date) {
    g.globalAlpha=.85;
    if (theme==="new-year") {
      const u=(time%17)/1.4;
      if (u<1) {
        const x=sky*(.8-.57*u),y=height*(.08+.26*u);
        g.strokeStyle="#ffedc7";g.globalAlpha=.75*Math.sin(Math.PI*u);
        g.beginPath();g.moveTo(x,y);g.lineTo(x+46,y-22);g.stroke();
      }
    }
    if (theme==="new-year" && local.getUTCMonth()===11 && local.getUTCDate()===31) {
      const remaining = 86400-local.getUTCHours()*3600-local.getUTCMinutes()*60-local.getUTCSeconds();
      const clock = [Math.floor(remaining/3600),Math.floor(remaining/60)%60,remaining%60]
        .map(n=>String(n).padStart(2,"0")).join(":");
      g.save();
      g.fillStyle="#ffe6ab";g.font="bold 15px Arial";g.textAlign="center";
      g.fillText(clock,sky*.52,Math.min(140,height*.195));
      g.restore();
    }
    if (theme==="tet" && time%38<10) {
      const u=(time%38)/10;
      g.save();g.translate(sky*.87+12*Math.sin(time),height*u-25);
      g.rotate(.28*Math.sin(time));g.fillStyle="#de2332";g.strokeStyle="#ffd479";g.lineWidth=1;
      g.fillRect(-8,-13,16,26);g.strokeRect(-8,-13,16,26);
      g.beginPath();g.moveTo(-8,-9);g.lineTo(0,-3);g.lineTo(8,-9);g.stroke();
      g.fillStyle="#ffe393";g.beginPath();g.arc(0,1,3,0,tau);g.fill();g.restore();
    }
    if (theme==="tet" || theme==="christmas") {
      const winter=theme==="christmas";
      const u=((time+(winter?223:15))%(winter?240:24))/(winter?14:10);
      if (u<1) {
        g.fillStyle="#fff6d0";
        g.globalAlpha=.8;
        if (winter) {
          g.font='26px "Segoe UI Emoji",sans-serif';
          g.fillText("🎅🛷   🦌  🦌",sky-u*(sky+205),height*.2+12*Math.sin(time));
        } else {
          for(let i=0;i<3;i++){
            g.save();g.translate(u*(sky+140)-i*35-20,height*.21+i*11+6*Math.sin(time+i));
            const wing=6+5*Math.sin(time*6+i);
            g.beginPath();g.moveTo(-12,-wing);g.quadraticCurveTo(-4,-wing,0,0);
            g.quadraticCurveTo(4,-wing,12,-wing);g.lineTo(0,4);g.fill();g.restore();
          }
        }
      }
    }
  }

  let deadline=0;
  function tick(now:number) {
    if(now+.6>=deadline) {
      const elapsed=now-last;
      if(elapsed>24)slow++;
      if(++samples>=60){
        if(slow>=8){quality=Math.max(.42,quality-.16);healthy=0}
        else if(slow<=2 && ++healthy>=3){quality=Math.min(1,quality+.08);healthy=0}
        else if(slow>2)healthy=0;
        slow=0;samples=0;
      }
      time+=Math.min(elapsed/1000,.08);
      last=now;
      deadline=Math.max(now-14,deadline)+1000/60;
      draw(ctx!);
    }
    frame=window.requestAnimationFrame(tick);
  }
  function sync() {
    window.cancelAnimationFrame(frame);
    if(document.hidden || motion.matches){
      ctx!.clearRect(0,0,width,height);
      return;
    }
    resize();markDirty();
    last=performance.now();deadline=last;
    samples=slow=healthy=0;
    frame=window.requestAnimationFrame(tick);
  }
  const observer=new ResizeObserver(markDirty);
  observer.observe(document.body);
  const canvasSize=new ResizeObserver(requestResize);
  canvasSize.observe(canvas);
  window.visualViewport?.addEventListener("resize",requestResize);
  const changes=new MutationObserver(markDirty);
  changes.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["class","hidden","open"]});
  window.addEventListener("scroll",markDirty,true);
  window.addEventListener("resize",requestResize);
  document.addEventListener("visibilitychange",sync);
  motion.addEventListener("change",sync);
  sync();
  return () => {
    window.cancelAnimationFrame(frame);
    observer.disconnect();changes.disconnect();
    window.removeEventListener("scroll",markDirty,true);
    window.removeEventListener("resize",requestResize);
    window.visualViewport?.removeEventListener("resize",requestResize);
    window.cancelAnimationFrame(resizeFrame);
    canvasSize.disconnect();
    document.removeEventListener("visibilitychange",sync);
    motion.removeEventListener("change",sync);
  };
}

export function EventThemePicker() {
  const mode = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return <label className="workspace-theme-picker">
    <Palette aria-hidden="true" size={16}/>
    <span>Giao diện sự kiện</span>
    <select aria-label="Giao diện sự kiện" value={mode} onChange={event => selectTheme(event.target.value)}>
      <option value="auto">Tự động</option>
      {eventThemeOptions.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
    </select>
  </label>;
}

export function EventDecor() {
  const mode = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const calendar = useSyncExternalStore(watchCalendar, getCalendarSnapshot, getServerCalendar);
  const theme = mode === "auto" ? calendar : mode;
  const surface = useRef<HTMLCanvasElement>(null);
  const route = usePathname();
  const workspace = ["/dashboard", "/appointments", "/patients", "/clinical", "/catalog", "/accounts", "/statistics", "/portal", "/records"]
    .some(path => route === path || route.startsWith(`${path}/`));
  useEffect(() => {
    if (!workspace && surface.current && theme !== "default") return runFestival(surface.current,theme,route);
  },[theme,route,workspace]);


  return (
    <>
      {!workspace && <div className="event-theme-picker">
        <Palette aria-hidden="true" size={16} />
        <span className="sr-only">Giao diện sự kiện</span>
        <select aria-label="Giao diện sự kiện" value={mode} onChange={event => selectTheme(event.target.value)}>
          <option value="auto">Tự động</option>
          {eventThemeOptions.map(({ value, label }) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>

      </div>}
      {!workspace && theme !== "default" && <canvas key={"fx-"+theme} className="event-sky" aria-hidden="true" ref={surface} />}
      {theme !== "default" && (
        <div key={theme} className="event-decor" data-event-theme={theme} aria-hidden="true" />
      )}
    </>
  );
}
