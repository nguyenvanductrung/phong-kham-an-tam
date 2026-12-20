import DatePicker from "./date-picker";
import type { Doctor, Period, summarize } from "./model";

type Summary=ReturnType<typeof summarize>;
type Props={today:string;p:Period;doctors:Doctor[];doctor:string;cur:Summary;prev:Summary|null};
const num=(v:number)=>v.toLocaleString("vi-VN",{maximumFractionDigits:1});
const fmt=(s:string)=>s.slice(5).split("-").reverse().join("/");
const colors=["var(--teal)","#de8462","#d7af58","#8299bf","#9a91ad"];
const labels=["Hoàn thành","Đã hủy","Không đến","Chưa kết thúc","Khác"];
const hours=["07–09","09–11","11–13","13–15","15–17","17–19","Giờ khác"];
const days=["T2","T3","T4","T5","T6","T7","CN"];
const icons=["M3 6h18v15H3zM7 3v5m10-5v5M3 11h18M8 15h2m4 0h2","M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M13 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0M17 4a3 3 0 0 1 0 6m1 5q4 1 3 6","M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 5-6","M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9l6 6m0-6-6 6"];
function metrics(s:Summary){return [s.total,s.people,s.buckets[0],s.total?s.buckets[1]*100/s.total:null]}
function Trend({cur}:{cur:Summary}){
  const rows=cur.trend,n=rows.length,step=Math.max(1,Math.ceil(Math.max(...rows.map(d=>d.scheduled))/4)),max=step*4;
  const points=(field:"visits"|"scheduled")=>rows.map((d,i)=>[(i+.5)*720/n,192-184*d[field]/max].join(",")).join(" ");
  return <div className="ms-graph">
    <div className="ms-y">{[4,3,2,1,0].map(i=><span key={i}>{i*step}</span>)}</div>
    <div className="ms-plot">
      <svg viewBox="0 0 720 192" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id="ms-area" x1="0" x2="0" y1="0" y2="1"><stop stopColor="var(--teal)" stopOpacity=".2"/><stop offset="1" stopColor="var(--teal)" stopOpacity=".01"/></linearGradient></defs>
        {[8,54,100,146,192].map(y=><path key={y} d={"M0 "+y+"H720"} stroke="var(--line)" strokeDasharray="4 4"/>)}
        <polygon points={360/n+",192 "+points("visits")+" "+(720-360/n)+",192"} fill="url(#ms-area)"/>
        <polyline points={points("scheduled")} fill="none" stroke="#ce9844" strokeDasharray="6 5" strokeWidth="2" vectorEffect="non-scaling-stroke"/>
        <polyline points={points("visits")} fill="none" stroke="var(--teal)" strokeWidth="2.8" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>
      </svg>
      {rows.map((d,i)=><div key={d.date} className="ms-day" tabIndex={0}>
        {n<=10&&<i style={{bottom:184*d.scheduled/max/1.92+"%",background:"#ce9844"}}/>}
        <i style={{bottom:184*d.visits/max/1.92+"%"}}/>
        {i%Math.ceil(n/7)===0&&<small>{cur.daily.length>100?d.date.slice(5,7)+"/"+d.date.slice(2,4):fmt(d.date)}</small>}
        <span style={{left:i<n*.3&&n>1?0:"auto",right:i>=n*.7?0:"auto"}}>{fmt(d.date)}{d.until!==d.date?" – "+fmt(d.until):""} · {d.scheduled} lịch<br/>{d.visits} lượt khám<br/>{d.patients} bệnh nhân</span>
      </div>)}
    </div>
  </div>
}
function Ranking({title,items,total}:{title:string;items:[string,number][];total:number}){
  return <section><h2>{title}</h2><p>Top 5 theo lượt khám hoàn thành</p>
    {items.length===0?<p>Chưa có lượt khám hoàn thành.</p>:items.slice(0,5).map(([name,n],i)=><div className="ms-rank" key={i}>
      <div>{name}<strong>{num(n)}</strong></div><div><i style={{width:100*n/total+"%"}}/></div>
    </div>)}
  </section>
}

export function Report({today,p,doctors,doctor,cur,prev}:Props){
  let sum=0;
  const arcs=cur.buckets.map((v,i)=>{
    const a=sum;sum+=v*100/(cur.total||1);
    return colors[i]+" "+a+"% "+sum+"%";
  });
  const max=Math.max(1,...cur.heat.flat());
  const before=prev?metrics(prev):null;
  const csv=["Ngày;Tổng lịch;Bệnh nhân đã khám trong ngày;Hoàn thành;Đã hủy;Không đến",...cur.daily.map(d=>[d.date,d.scheduled,d.patients,d.visits,d.cancelled,d.absent].join(";"))].join("\r\n");
  return <div className="ms-report">
    <div className="ms-heading"><h1>Thống kê phòng khám</h1>
      <a download={"AnTam-"+p.from+"-"+p.to+".csv"} href={"data:text/csv;charset=utf-8,%EF%BB%BF"+encodeURIComponent(csv)}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 3v12m-5-5 5 5 5-5M4 15v6h16v-6"/></svg>Xuất CSV</a></div>
    <form method="get" className="ms-filter">
      <DatePicker p={p} today={today}/>
      <select aria-label="Bác sĩ" name="doctor" defaultValue={doctor}><option value="">Tất cả bác sĩ</option>{doctors.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select>
      <button name="period" value={p.period}>Lọc</button>
    </form>
    <div className="ms-kpis">{["Tổng lịch hẹn","Bệnh nhân đã khám","Lượt khám hoàn thành","Tỷ lệ hủy lịch"].map((label,i)=>{
      const v=metrics(cur)[i],b=before?.[i],delta=v!=null&&b!=null?v-b:null;
      return <section key={label}><div className="ms-row"><h3>{label}</h3><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={icons[i]}/></svg></div>
        <strong>{v==null?"—":num(v)+(i===3?"%":"")}</strong>
        <p>{delta==null?"Chưa có số so sánh":<><b className={delta===0?"":(i===3?delta<0:delta>0)?"ms-up":"ms-down"}>{delta>0?"+":""}{num(delta)}{i===3?" đ. %":""}</b> so với {p.count} ngày trước</>}</p></section>
    })}</div>
    {!cur.total&&<p role="status">Không có lịch trong khoảng đã chọn. Thử đổi thời gian hoặc bác sĩ.</p>}
    <div className="ms-charts">
      <section><div className="ms-row"><h2>Lịch hẹn và lượt khám{p.count>100?" theo tháng":p.count>31?" theo nhóm 7 ngày":""}</h2><div className="ms-key"><b/>Tổng lịch <i/>Hoàn thành</div></div>
        <Trend cur={cur}/>
        <p>Mỗi bệnh nhân chỉ được tính một lần trong kỳ, dù có nhiều lượt khám.</p>
      </section>
      <section><h2>Trạng thái lịch hẹn</h2><p>Tỷ trọng trên tổng số lịch</p><div className="ms-status">
        <div className="ms-ring" style={{background:cur.total?"conic-gradient("+arcs.join(",")+")":"var(--line)"}}><div><strong>{cur.total?num(cur.buckets[0]*100/cur.total)+"%":"—"}</strong>Hoàn thành</div></div>
        <div>{labels.map((l,i)=>i===4&&!cur.buckets[i]?null:<div className="ms-item" key={l}><i style={{background:colors[i]}}/>{l}<b>{cur.buckets[i]}</b></div>)}</div>
      </div></section>
    </div>
    <div className="ms-bottom"><Ranking title="Dịch vụ phổ biến" items={cur.services} total={cur.buckets[0]}/>
      <Ranking title="Lượt khám theo bác sĩ" items={cur.staff} total={cur.buckets[0]}/>
      <section><h2>Khung giờ đông khách</h2><p>Lượt hoàn thành theo giờ hẹn</p>
        <div className="ms-heat"><span/>{days.map(d=><span key={d}>{d}</span>)}
          {cur.heat.map((row,h)=><div key={h}><span>{hours[h]}</span>{row.map((v,d)=><span key={d} title={days[d]+" · "+hours[h]+" · "+v+" lượt"} style={{background:v?"color-mix(in srgb,var(--teal-dark) "+(14+86*v/max)+"%,var(--paper))":"var(--canvas)",color:v/max>.53?"white":"var(--ink)"}}>{v||""}</span>)}</div>)}
        </div></section>
    </div>
    <details className="ms-detail"><summary>Số liệu từng ngày</summary><div><table><thead><tr>{["Ngày","Tổng lịch","Bệnh nhân","Hoàn thành","Hủy","Không đến"].map(l=><th key={l}>{l}</th>)}</tr></thead><tbody>{cur.daily.map(d=><tr key={d.date}><td>{fmt(d.date)}/{d.date.slice(0,4)}</td><td>{d.scheduled}</td><td>{d.patients}</td><td>{d.visits}</td><td>{d.cancelled}</td><td>{d.absent}</td></tr>)}</tbody></table></div></details>
  </div>
}
