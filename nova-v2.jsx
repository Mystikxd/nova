import { useState, useEffect, useRef, useCallback } from "react";

const C = {
  bg: "#080a10",
  surface: "#0e1018",
  card: "#13161f",
  card2: "#181c28",
  border: "#1c2133",
  accent: "#7c6dfa",
  accentG: "linear-gradient(135deg,#7c6dfa,#a78bfa)",
  accentGlow: "#7c6dfa44",
  teal: "#00c9a7",
  tealD: "#00c9a722",
  rose: "#f43f5e",
  warn: "#f59e0b",
  text: "#e8eaf2",
  muted: "#626880",
  dim: "#2e3348",
  spotify: "#1db954",
  whatsapp: "#25d366",
  gmail: "#ea4335",
};

const GLOBAL_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600&family=Space+Grotesk:wght@500;600;700&display=swap');
*{box-sizing:border-box;margin:0;padding:0;}
body{background:${C.bg};color:${C.text};font-family:'Inter',sans-serif;-webkit-font-smoothing:antialiased;}
::-webkit-scrollbar{width:3px;}::-webkit-scrollbar-thumb{background:${C.border};border-radius:2px;}
input,textarea{outline:none;font-family:'Inter',sans-serif;}
button{font-family:'Inter',sans-serif;}
@keyframes fadeUp{from{opacity:0;transform:translateY(10px);}to{opacity:1;transform:translateY(0);}}
@keyframes ripple{0%{transform:scale(1);opacity:.7;}100%{transform:scale(2.2);opacity:0;}}
@keyframes spin{to{transform:rotate(360deg);}}
@keyframes bars{0%,100%{height:4px;}50%{height:18px;}}
@keyframes glowPulse{0%,100%{opacity:.6;}50%{opacity:1;}}
@keyframes slideUp{from{transform:translateY(100%);}to{transform:translateY(0);}}
@keyframes float{0%,100%{transform:translateY(0);}50%{transform:translateY(-4px);}}
.fadeUp{animation:fadeUp .3s ease forwards;}
.float{animation:float 3s ease-in-out infinite;}
`;

// ── helpers ──────────────────────────────────────────────────────────────────
const fmt12 = d => d.toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});
const fmtDay = d => d.toLocaleDateString([],{weekday:"short",month:"short",day:"numeric"});
const pad = n => String(n).padStart(2,"0");

const speak = text => {
  if(!window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/[^\w\s,.!?'-]/g,""));
  u.rate=1.05; u.pitch=1;
  const vs = window.speechSynthesis.getVoices();
  const v = vs.find(x=>x.name.includes("Google")&&x.lang==="en-US")||vs[0];
  if(v) u.voice=v;
  window.speechSynthesis.speak(u);
};

async function askClaude(messages, system) {
  const r = await fetch("https://api.anthropic.com/v1/messages",{
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify({model:"claude-sonnet-4-20250514",max_tokens:1000,system,messages})
  });
  const d = await r.json();
  return d.content?.map(b=>b.text||"").join("")||"Sorry, couldn't process that.";
}

// ── MOCK DATA ────────────────────────────────────────────────────────────────
const INIT_EVENTS = [
  {id:1,title:"Team Standup",date:"2026-06-11",time:"09:00",color:C.accent,duration:30},
  {id:2,title:"Dentist Appointment",date:"2026-06-12",time:"11:00",color:C.rose,duration:60},
  {id:3,title:"Lunch with Sarah",date:"2026-06-13",time:"12:30",color:C.teal,duration:90},
  {id:4,title:"Project Review",date:"2026-06-15",time:"15:00",color:C.warn,duration:60},
  {id:5,title:"Gym",date:"2026-06-11",time:"07:00",color:C.spotify,duration:60},
];
const PLAYLIST = [
  {id:1,title:"Blinding Lights",artist:"The Weeknd",duration:"3:20",color:"#ff6b9d"},
  {id:2,title:"Levitating",artist:"Dua Lipa",duration:"3:23",color:"#c77dff"},
  {id:3,title:"Stay",artist:"The Kid LAROI",duration:"2:21",color:"#48cae4"},
  {id:4,title:"Heat Waves",artist:"Glass Animals",duration:"3:59",color:"#f77f00"},
  {id:5,title:"As It Was",artist:"Harry Styles",duration:"2:37",color:"#06d6a0"},
  {id:6,title:"Flowers",artist:"Miley Cyrus",duration:"3:20",color:"#ef233c"},
];
const INIT_EMAILS = [
  {id:1,from:"boss@work.com",name:"Boss",subject:"Q3 Review — please send report",preview:"Please send the updated report by Friday end of day.",read:false,time:"10:22 AM",label:"work"},
  {id:2,from:"sarah@gmail.com",name:"Sarah",subject:"Lunch plans?",preview:"Hey! Are we still on for Thursday lunch?",read:false,time:"9:01 AM",label:"personal"},
  {id:3,from:"newsletter@techdigest.com",name:"TechDigest",subject:"Top AI Stories This Week",preview:"Here's what happened in AI this week, curated just for you.",read:true,time:"Yesterday",label:"news"},
  {id:4,from:"mom@family.com",name:"Mom",subject:"Dinner Sunday?",preview:"Hey sweetheart, are you coming for dinner this Sunday?",read:false,time:"Mon",label:"personal"},
];
const INIT_WA = [
  {id:1,name:"Sarah 👩",avatar:"S",color:"#c77dff",messages:[{from:"them",text:"Hey! You coming tonight?",t:"9:05 AM"},{from:"me",text:"Yes, around 8!",t:"9:07 AM"}],unread:0},
  {id:2,name:"Mom ❤️",avatar:"M",color:C.rose,messages:[{from:"them",text:"Call me when free beta",t:"Yesterday"}],unread:1},
  {id:3,name:"Work Group 💼",avatar:"W",color:C.warn,messages:[{from:"them",text:"Meeting moved to 3pm",t:"Mon"},{from:"them",text:"Please confirm attendance",t:"Mon"}],unread:2},
];

// ── MAIN APP ─────────────────────────────────────────────────────────────────
export default function NovaV2() {
  const [tab, setTab] = useState("home");
  const [now, setNow] = useState(new Date());

  // Chat
  const [msgs, setMsgs] = useState([{role:"assistant",text:"Hey! I'm Nova ✨ — your personal AI. I manage your calendar, music, messages, email and more. Try: 'Add meeting tomorrow at 3pm' or tap the mic!",t:new Date()}]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceHint, setVoiceHint] = useState("");
  const convRef = useRef([]);
  const chatEnd = useRef(null);
  const recogRef = useRef(null);

  // Alarms & Todos
  const [alarms, setAlarms] = useState([
    {id:1,label:"Morning workout",time:"06:30",on:true,days:["Mon","Wed","Fri"]},
    {id:2,label:"Team standup",time:"09:00",on:true,days:["Weekdays"]},
  ]);
  const [todos, setTodos] = useState([
    {id:1,text:"Review project proposal",done:false,pri:"high"},
    {id:2,text:"Buy groceries",done:false,pri:"med"},
    {id:3,text:"Book dentist follow-up",done:false,pri:"low"},
  ]);
  const [memory, setMemory] = useState([
    {key:"Name",val:"Not set"},
    {key:"Location",val:"Not set"},
    {key:"Devices",val:"Windows + Android"},
  ]);

  // Calendar
  const [events, setEvents] = useState(INIT_EVENTS);
  const [calDate, setCalDate] = useState(new Date("2026-06-11"));
  const [newEv, setNewEv] = useState({title:"",date:"2026-06-11",time:"09:00",color:C.accent});
  const [evModal, setEvModal] = useState(false);

  // Music
  const [playing, setPlaying] = useState(false);
  const [trackIdx, setTrackIdx] = useState(0);
  const [progress, setProgress] = useState(22);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [volume, setVolume] = useState(80);
  const progRef = useRef(null);

  // Email
  const [emails, setEmails] = useState(INIT_EMAILS);
  const [compose, setCompose] = useState(false);
  const [draft, setDraft] = useState({to:"",subject:"",body:""});
  const [activeEmail, setActiveEmail] = useState(null);
  const [aiDrafting, setAiDrafting] = useState(false);

  // WhatsApp
  const [waChats, setWaChats] = useState(INIT_WA);
  const [activeChat, setActiveChat] = useState(null);
  const [waInput, setWaInput] = useState("");

  // Toast
  const [toast, setToast] = useState(null);

  useEffect(()=>{const t=setInterval(()=>setNow(new Date()),1000);return()=>clearInterval(t);},[]);
  useEffect(()=>{chatEnd.current?.scrollIntoView({behavior:"smooth"});},[msgs,loading]);

  // Music progress tick
  useEffect(()=>{
    if(!playing) return;
    const t = setInterval(()=>setProgress(p=>p>=100?0:p+0.3),300);
    return()=>clearInterval(t);
  },[playing]);

  const showToast = (msg,color=C.teal)=>{
    setToast({msg,color});
    setTimeout(()=>setToast(null),3000);
  };

  // ── System prompt ──────────────────────────────────────────────────────────
  const buildSystem = useCallback(()=>{
    const memStr = memory.map(m=>`${m.key}:${m.val}`).join("; ");
    const todoStr = todos.filter(t=>!t.done).map(t=>t.text).join(", ")||"none";
    const alarmStr = alarms.filter(a=>a.on).map(a=>`${a.label} at ${a.time}`).join(", ")||"none";
    const evStr = events.map(e=>`${e.title} on ${e.date} at ${e.time}`).join(", ")||"none";
    return `You are Nova, a concise, smart personal AI assistant.
User memory: ${memStr}
Active todos: ${todoStr}
Active alarms: ${alarmStr}
Calendar events: ${evStr}
Current time: ${fmt12(now)}, ${fmtDay(now)}

Respond with ONLY valid JSON for these actions (no extra text):
- Set alarm: {"action":"set_alarm","time":"HH:MM","label":"..."}
- Add todo: {"action":"add_todo","text":"...","pri":"high|med|low"}
- Add calendar event: {"action":"add_event","title":"...","date":"YYYY-MM-DD","time":"HH:MM","color":"${C.accent}"}
- Remember: {"action":"remember","key":"...","val":"..."}
- Draft email: {"action":"draft_email","to":"...","subject":"...","body":"..."}
- Send WhatsApp: {"action":"send_wa","to":"...","message":"..."}
- Play music: {"action":"play_music","query":"..."}
- Delete alarm: {"action":"delete_alarm","label":"..."}
- Complete todo: {"action":"complete_todo","text":"..."}

For everything else (greetings, questions, general chat), reply naturally in 1-2 sentences. Be warm and concise.`;
  },[memory,todos,alarms,events,now]);

  // ── Action handler ─────────────────────────────────────────────────────────
  const handleAction = useCallback((a)=>{
    if(a.action==="set_alarm"){
      setAlarms(p=>[...p,{id:Date.now(),label:a.label||"Alarm",time:a.time,on:true,days:["Daily"]}]);
      return `⏰ Alarm "${a.label}" set for ${a.time}.`;
    }
    if(a.action==="add_todo"){
      setTodos(p=>[...p,{id:Date.now(),text:a.text,done:false,pri:a.pri||"med"}]);
      return `✅ Added "${a.text}" to your tasks.`;
    }
    if(a.action==="add_event"){
      setEvents(p=>[...p,{id:Date.now(),title:a.title,date:a.date,time:a.time,color:a.color||C.accent,duration:60}]);
      return `📅 Added "${a.title}" to your calendar on ${a.date} at ${a.time}.`;
    }
    if(a.action==="remember"){
      setMemory(p=>{
        const ex=p.find(m=>m.key.toLowerCase()===a.key.toLowerCase());
        return ex?p.map(m=>m.key.toLowerCase()===a.key.toLowerCase()?{...m,val:a.val}:m):[...p,{key:a.key,val:a.val}];
      });
      return `🧠 Remembered: ${a.key} → ${a.val}`;
    }
    if(a.action==="draft_email"){
      setDraft({to:a.to||"",subject:a.subject||"",body:a.body||""});
      setCompose(true);
      setTab("email");
      return `📧 Email drafted. Check Email tab to review and send.`;
    }
    if(a.action==="send_wa"){
      const chat = waChats.find(c=>c.name.toLowerCase().includes(a.to.toLowerCase()));
      if(chat){
        setWaChats(p=>p.map(c=>c.id===chat.id?{...c,messages:[...c.messages,{from:"me",text:a.message,t:fmt12(new Date())}]}:c));
      }
      return `💬 Message sent to ${a.to} on WhatsApp: "${a.message}"`;
    }
    if(a.action==="play_music"){
      setPlaying(true);
      setTab("music");
      return `🎵 Playing music for you!`;
    }
    if(a.action==="delete_alarm"){
      setAlarms(p=>p.filter(x=>!x.label.toLowerCase().includes(a.label.toLowerCase())));
      return `🗑️ Removed alarm "${a.label}".`;
    }
    if(a.action==="complete_todo"){
      setTodos(p=>p.map(t=>t.text.toLowerCase().includes(a.text.toLowerCase())?{...t,done:true}:t));
      return `✅ Marked done: "${a.text}"`;
    }
    return null;
  },[waChats]);

  // ── Send message ───────────────────────────────────────────────────────────
  const send = useCallback(async(text)=>{
    if(!text.trim()||loading) return;
    setMsgs(p=>[...p,{role:"user",text,t:new Date()}]);
    setInput("");
    setLoading(true);
    convRef.current=[...convRef.current,{role:"user",content:text}];
    try{
      const raw = await askClaude(convRef.current, buildSystem());
      let reply=raw; let acted=false;
      try{
        const parsed=JSON.parse(raw.trim());
        if(parsed.action){const r=handleAction(parsed);if(r){reply=r;acted=true;showToast(r.slice(3));}}
      }catch(_){}
      convRef.current=[...convRef.current,{role:"assistant",content:reply}];
      if(convRef.current.length>40) convRef.current=convRef.current.slice(-40);
      setMsgs(p=>[...p,{role:"assistant",text:reply,t:new Date()}]);
      speak(reply);
    }catch(e){
      setMsgs(p=>[...p,{role:"assistant",text:"⚠️ Connection issue. Try again.",t:new Date()}]);
    }
    setLoading(false);
  },[loading,buildSystem,handleAction]);

  // ── Voice ──────────────────────────────────────────────────────────────────
  const toggleVoice = useCallback(()=>{
    const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(!SR){showToast("Use Chrome for voice","#f43f5e");return;}
    if(listening){recogRef.current?.stop();setListening(false);return;}
    const r=new SR(); recogRef.current=r;
    r.continuous=false; r.interimResults=true; r.lang="en-US";
    r.onstart=()=>setListening(true);
    r.onresult=e=>{
      const t=Array.from(e.results).map(x=>x[0].transcript).join("");
      setVoiceHint(t);
      if(e.results[e.results.length-1].isFinal){setVoiceHint("");setListening(false);send(t);}
    };
    r.onerror=()=>{setListening(false);setVoiceHint("");};
    r.onend=()=>{setListening(false);setVoiceHint("");};
    r.start();
  },[listening,send]);

  // ── AI draft email ─────────────────────────────────────────────────────────
  const aiDraftEmail = async()=>{
    if(!draft.to||!draft.subject){showToast("Fill To & Subject first","#f43f5e");return;}
    setAiDrafting(true);
    try{
      const res=await askClaude([{role:"user",content:`Write a professional, concise email to ${draft.to} about: ${draft.subject}. Just the email body, no subject line.`}],
        "You write clean, professional email bodies. 3-5 sentences. No fluff.");
      setDraft(p=>({...p,body:res}));
    }catch(_){}
    setAiDrafting(false);
  };

  // ── Calendar helpers ───────────────────────────────────────────────────────
  const getDaysInMonth=(y,m)=>new Date(y,m+1,0).getDate();
  const firstDay=(y,m)=>new Date(y,m,1).getDay();
  const cy=calDate.getFullYear(), cm=calDate.getMonth();
  const daysInMonth=getDaysInMonth(cy,cm);
  const startDay=firstDay(cy,cm);
  const todayStr=`${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}`;
  const selectedStr=`${cy}-${pad(cm+1)}-${pad(calDate.getDate())}`;
  const dayEvents=d=>{
    const ds=`${cy}-${pad(cm+1)}-${pad(d)}`;
    return events.filter(e=>e.date===ds);
  };

  // ── TABS ───────────────────────────────────────────────────────────────────
  const TABS=[
    {id:"home",icon:"⊞",label:"Home"},
    {id:"chat",icon:"✦",label:"Nova"},
    {id:"calendar",icon:"▦",label:"Calendar"},
    {id:"music",icon:"♪",label:"Music"},
    {id:"email",icon:"✉",label:"Email"},
    {id:"whatsapp",icon:"◉",label:"Chat"},
  ];

  const track = PLAYLIST[trackIdx];

  // ── HOME WIDGET ────────────────────────────────────────────────────────────
  const HomeTab = ()=>{
    const todayEvents = events.filter(e=>e.date===todayStr).sort((a,b)=>a.time.localeCompare(b.time));
    const pendingTodos = todos.filter(t=>!t.done);
    const unreadEmail = emails.filter(e=>!e.read).length;
    const unreadWA = waChats.reduce((s,c)=>s+c.unread,0);
    return(
      <div style={{padding:16,overflowY:"auto",height:"calc(100vh - 130px)"}}>
        {/* Clock hero */}
        <div style={{background:`linear-gradient(135deg,#11142a,#1a1040)`,borderRadius:24,padding:24,marginBottom:16,border:`1px solid ${C.border}`,position:"relative",overflow:"hidden"}}>
          <div style={{position:"absolute",top:-30,right:-30,width:120,height:120,borderRadius:"50%",background:C.accentGlow,filter:"blur(40px)"}}/>
          <div style={{position:"absolute",bottom:-20,left:-20,width:80,height:80,borderRadius:"50%",background:C.tealD,filter:"blur(30px)"}}/>
          <div style={{fontFamily:"'Space Grotesk',sans-serif",fontSize:52,fontWeight:700,letterSpacing:"-2px",lineHeight:1,background:`linear-gradient(135deg,${C.text},${C.accent})`,WebkitBackgroundClip:"text",WebkitTextFillColor:"transparent"}}>
            {fmt12(now)}
          </div>
          <div style={{fontSize:14,color:C.muted,marginTop:6}}>{fmtDay(now)}</div>
          <div style={{display:"flex",gap:8,marginTop:16}}>
            {[{icon:"📧",count:unreadEmail,label:"emails",tab:"email"},{icon:"💬",count:unreadWA,label:"messages",tab:"whatsapp"}].map(b=>(
              <button key={b.tab} onClick={()=>setTab(b.tab)} style={{background:C.card2,border:`1px solid ${C.border}`,borderRadius:12,padding:"8px 14px",color:C.text,cursor:"pointer",fontSize:13,display:"flex",alignItems:"center",gap:6}}>
                {b.icon} <span style={{fontWeight:600,color:b.count>0?C.accent:C.muted}}>{b.count}</span> <span style={{color:C.muted}}>{b.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Now playing mini */}
        {playing&&(
          <div onClick={()=>setTab("music")} style={{background:C.card,borderRadius:16,padding:"12px 16px",marginBottom:16,border:`1px solid ${C.border}`,display:"flex",alignItems:"center",gap:12,cursor:"pointer"}}>
            <div style={{width:40,height:40,borderRadius:10,background:`linear-gradient(135deg,${track.color},${track.color}88)`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:18}}>🎵</div>
            <div style={{flex:1,minWidth:0}}>
              <div style={{fontSize:13,fontWeight:600,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{track.title}</div>
              <div style={{fontSize:12,color:C.muted}}>{track.artist}</div>
            </div>
            <div style={{display:"flex",gap:6,alignItems:"center"}}>
              {[0,1,2,3].map(n=><div key={n} style={{width:3,height:4+n*4,borderRadius:2,background:C.spotify,animation:`bars .8s ease-in-out ${n*.1}s infinite`}}/>)}
            </div>
          </div>
        )}

        {/* Today's events */}
        <div style={{marginBottom:16}}>
          <div style={{fontSize:12,color:C.muted,fontWeight:600,textTransform:"uppercase",letterSpacing:"0.07em",marginBottom:10}}>Today's Schedule</div>
          {todayEvents.length===0&&<div style={{color:C.muted,fontSize:13,padding:"12px 0"}}>No events today — enjoy the free time!</div>}
          {todayEvents.map(e=>(
            <div key={e.id} style={{display:"flex",gap:12,marginBottom:8,alignItems:"center"}}>
              <div style={{width:3,height:36,borderRadius:2,background:e.color,flexShrink:0}}/>
              <div style={{flex:1}}>
                <div style={{fontSize:14,fontWeight:500}}>{e.title}</div>
                <div style={{fontSize:12,color:C.muted}}>{e.time} · {e.duration}min</div>
              </div>
            </div>
          ))}
        </div>

        {/* Quick todos */}
        <div style={{marginBottom:16}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}>
            <div style={{fontSize:12,color:C.muted,fontWeight:600,textTransform:"uppercase",letterSpacing:"0.07em"}}>Tasks</div>
            <button onClick={()=>setTab("chat")} style={{background:"none",border:"none",color:C.accent,fontSize:12,cursor:"pointer"}}>Ask Nova →</button>
          </div>
          {pendingTodos.slice(0,3).map(t=>(
            <div key={t.id} style={{display:"flex",alignItems:"center",gap:10,marginBottom:6,background:C.card,borderRadius:10,padding:"10px 12px",border:`1px solid ${C.border}`}}>
              <div onClick={()=>setTodos(p=>p.map(x=>x.id===t.id?{...x,done:true}:x))} style={{width:18,height:18,borderRadius:"50%",border:`2px solid ${t.pri==="high"?C.rose:t.pri==="med"?C.warn:C.teal}`,cursor:"pointer",flexShrink:0}}/>
              <span style={{fontSize:13,flex:1}}>{t.text}</span>
            </div>
          ))}
        </div>

        {/* Quick access grid */}
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
          {[
            {label:"Set Alarm",icon:"⏰",cmd:"Set alarm for ",tab:"chat"},
            {label:"Add Event",icon:"📅",cmd:"",action:()=>{setEvModal(true);setTab("calendar");}},
            {label:"Draft Email",icon:"📧",cmd:"Draft email to ",tab:"chat"},
            {label:"WhatsApp",icon:"💬",action:()=>setTab("whatsapp")},
          ].map(item=>(
            <button key={item.label} onClick={()=>{if(item.action)item.action();else{setTab(item.tab||"chat");if(item.cmd)setInput(item.cmd);}}} style={{background:C.card,border:`1px solid ${C.border}`,borderRadius:14,padding:"14px 12px",color:C.text,cursor:"pointer",textAlign:"left",display:"flex",alignItems:"center",gap:10}}>
              <span style={{fontSize:22}}>{item.icon}</span>
              <span style={{fontSize:13,fontWeight:500}}>{item.label}</span>
            </button>
          ))}
        </div>
      </div>
    );
  };

  // ── CALENDAR TAB ───────────────────────────────────────────────────────────
  const CalendarTab = ()=>{
    const monthNames=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
    const weekDays=["S","M","T","W","T","F","S"];
    const selEvents = events.filter(e=>e.date===selectedStr).sort((a,b)=>a.time.localeCompare(b.time));
    return(
      <div style={{padding:16,overflowY:"auto",height:"calc(100vh - 130px)"}}>
        {/* Month nav */}
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:16}}>
          <div style={{fontFamily:"'Space Grotesk',sans-serif",fontSize:22,fontWeight:700}}>{monthNames[cm]} {cy}</div>
          <div style={{display:"flex",gap:8}}>
            <button onClick={()=>setCalDate(new Date(cy,cm-1,1))} style={{background:C.card,border:`1px solid ${C.border}`,borderRadius:10,width:36,height:36,color:C.text,cursor:"pointer",fontSize:16}}>‹</button>
            <button onClick={()=>setCalDate(new Date(cy,cm+1,1))} style={{background:C.card,border:`1px solid ${C.border}`,borderRadius:10,width:36,height:36,color:C.text,cursor:"pointer",fontSize:16}}>›</button>
          </div>
        </div>

        {/* Week day headers */}
        <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",marginBottom:4}}>
          {weekDays.map((d,i)=><div key={i} style={{textAlign:"center",fontSize:11,color:C.muted,padding:"4px 0",fontWeight:600}}>{d}</div>)}
        </div>

        {/* Days grid */}
        <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:2,marginBottom:20}}>
          {Array.from({length:startDay}).map((_,i)=><div key={`e${i}`}/>)}
          {Array.from({length:daysInMonth}).map((_,i)=>{
            const d=i+1;
            const ds=`${cy}-${pad(cm+1)}-${pad(d)}`;
            const isToday=ds===todayStr;
            const isSel=ds===selectedStr;
            const evs=dayEvents(d);
            return(
              <div key={d} onClick={()=>setCalDate(new Date(cy,cm,d))} style={{borderRadius:10,padding:"6px 0 4px",textAlign:"center",cursor:"pointer",background:isSel?C.accent:isToday?C.accentGlow:"transparent",border:isToday&&!isSel?`1px solid ${C.accent}`:"1px solid transparent",minHeight:42}}>
                <div style={{fontSize:13,fontWeight:isToday||isSel?600:400,color:isSel?"#fff":isToday?C.accent:C.text}}>{d}</div>
                <div style={{display:"flex",justifyContent:"center",gap:2,marginTop:2}}>
                  {evs.slice(0,3).map((e,ei)=><div key={ei} style={{width:4,height:4,borderRadius:"50%",background:isSel?"rgba(255,255,255,0.7)":e.color}}/>)}
                </div>
              </div>
            );
          })}
        </div>

        {/* Selected day events */}
        <div style={{marginBottom:16}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
            <div style={{fontSize:14,fontWeight:600}}>{fmtDay(new Date(selectedStr+"T12:00"))}</div>
            <button onClick={()=>setEvModal(true)} style={{background:C.accentG,border:"none",borderRadius:10,padding:"6px 14px",color:"#fff",fontSize:12,fontWeight:600,cursor:"pointer"}}>+ Event</button>
          </div>
          {selEvents.length===0&&<div style={{color:C.muted,fontSize:13,background:C.card,borderRadius:12,padding:16,border:`1px solid ${C.border}`,textAlign:"center"}}>No events. Ask Nova to add one!</div>}
          {selEvents.map(e=>(
            <div key={e.id} style={{background:C.card,borderRadius:14,padding:"12px 14px",marginBottom:8,border:`1px solid ${C.border}`,display:"flex",gap:12,alignItems:"center"}}>
              <div style={{width:4,borderRadius:2,alignSelf:"stretch",background:e.color,flexShrink:0}}/>
              <div style={{flex:1}}>
                <div style={{fontWeight:600,fontSize:14}}>{e.title}</div>
                <div style={{fontSize:12,color:C.muted,marginTop:2}}>{e.time} · {e.duration} min</div>
              </div>
              <button onClick={()=>setEvents(p=>p.filter(x=>x.id!==e.id))} style={{background:"none",border:"none",color:C.muted,cursor:"pointer",fontSize:14}}>✕</button>
            </div>
          ))}
        </div>

        {/* Add event modal */}
        {evModal&&(
          <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.7)",zIndex:50,display:"flex",alignItems:"flex-end"}}>
            <div style={{width:"100%",maxWidth:480,margin:"0 auto",background:C.surface,borderRadius:"24px 24px 0 0",padding:20,animation:"slideUp .3s ease",border:`1px solid ${C.border}`}}>
              <div style={{display:"flex",justifyContent:"space-between",marginBottom:16}}>
                <div style={{fontFamily:"'Space Grotesk',sans-serif",fontWeight:700,fontSize:18}}>New Event</div>
                <button onClick={()=>setEvModal(false)} style={{background:"none",border:"none",color:C.muted,cursor:"pointer",fontSize:20}}>✕</button>
              </div>
              <input value={newEv.title} onChange={e=>setNewEv(p=>({...p,title:e.target.value}))} placeholder="Event title" style={{width:"100%",background:C.card,border:`1px solid ${C.border}`,borderRadius:10,padding:"10px 12px",color:C.text,fontSize:14,marginBottom:8}}/>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:8}}>
                <input type="date" value={newEv.date} onChange={e=>setNewEv(p=>({...p,date:e.target.value}))} style={{background:C.card,border:`1px solid ${C.border}`,borderRadius:10,padding:"10px 12px",color:C.text,fontSize:14}}/>
                <input type="time" value={newEv.time} onChange={e=>setNewEv(p=>({...p,time:e.target.value}))} style={{background:C.card,border:`1px solid ${C.border}`,borderRadius:10,padding:"10px 12px",color:C.text,fontSize:14}}/>
              </div>
              <div style={{display:"flex",gap:8,marginBottom:16}}>
                {[C.accent,"#f43f5e","#00c9a7","#f59e0b","#1db954"].map(col=>(
                  <div key={col} onClick={()=>setNewEv(p=>({...p,color:col}))} style={{width:28,height:28,borderRadius:"50%",background:col,cursor:"pointer",border:newEv.color===col?"2px solid #fff":"2px solid transparent"}}/>
                ))}
              </div>
              <button onClick={()=>{if(newEv.title){setEvents(p=>[...p,{id:Date.now(),...newEv,duration:60}]);setEvModal(false);showToast(`Added: ${newEv.title}`);}}} style={{width:"100%",background:C.accentG,border:"none",borderRadius:12,padding:12,color:"#fff",fontWeight:600,cursor:"pointer",fontSize:14}}>Add to Calendar</button>
            </div>
          </div>
        )}
      </div>
    );
  };

  // ── MUSIC TAB ──────────────────────────────────────────────────────────────
  const MusicTab = ()=>(
    <div style={{padding:16,overflowY:"auto",height:"calc(100vh - 130px)"}}>
      {/* Now playing card */}
      <div style={{background:`linear-gradient(135deg,${track.color}22,${C.card})`,borderRadius:24,padding:24,marginBottom:20,border:`1px solid ${track.color}44`,textAlign:"center"}}>
        <div className="float" style={{width:120,height:120,borderRadius:24,background:`linear-gradient(135deg,${track.color},${track.color}88)`,margin:"0 auto 20px",display:"flex",alignItems:"center",justifyContent:"center",fontSize:48,boxShadow:`0 20px 60px ${track.color}44`}}>🎵</div>
        <div style={{fontFamily:"'Space Grotesk',sans-serif",fontSize:22,fontWeight:700}}>{track.title}</div>
        <div style={{color:C.muted,fontSize:14,marginTop:4}}>{track.artist}</div>

        {/* Progress */}
        <div style={{marginTop:20}}>
          <div style={{height:4,background:C.dim,borderRadius:2,cursor:"pointer",position:"relative"}} onClick={e=>{const r=e.currentTarget.getBoundingClientRect();setProgress(((e.clientX-r.left)/r.width)*100);}}>
            <div style={{height:"100%",width:`${progress}%`,background:`linear-gradient(90deg,${track.color},${C.accent})`,borderRadius:2,transition:"width .3s"}}/>
            <div style={{position:"absolute",top:"50%",left:`${progress}%`,transform:"translate(-50%,-50%)",width:12,height:12,borderRadius:"50%",background:"#fff",boxShadow:"0 2px 8px rgba(0,0,0,.4)"}}/>
          </div>
          <div style={{display:"flex",justifyContent:"space-between",fontSize:11,color:C.muted,marginTop:6}}>
            <span>{Math.floor(progress*2.4/60)}:{pad(Math.floor(progress*2.4%60))}</span>
            <span>{track.duration}</span>
          </div>
        </div>

        {/* Controls */}
        <div style={{display:"flex",alignItems:"center",justifyContent:"center",gap:20,marginTop:16}}>
          <button onClick={()=>setShuffle(p=>!p)} style={{background:"none",border:"none",color:shuffle?C.spotify:C.muted,cursor:"pointer",fontSize:18}}>⇄</button>
          <button onClick={()=>{setTrackIdx(p=>(p-1+PLAYLIST.length)%PLAYLIST.length);setProgress(0);}} style={{background:"none",border:"none",color:C.text,cursor:"pointer",fontSize:26}}>⏮</button>
          <button onClick={()=>setPlaying(p=>!p)} style={{width:60,height:60,borderRadius:"50%",background:C.accentG,border:"none",cursor:"pointer",fontSize:24,display:"flex",alignItems:"center",justifyContent:"center",boxShadow:`0 8px 24px ${C.accentGlow}`}}>
            {playing?"⏸":"▶"}
          </button>
          <button onClick={()=>{setTrackIdx(p=>(p+1)%PLAYLIST.length);setProgress(0);}} style={{background:"none",border:"none",color:C.text,cursor:"pointer",fontSize:26}}>⏭</button>
          <button onClick={()=>setRepeat(p=>!p)} style={{background:"none",border:"none",color:repeat?C.spotify:C.muted,cursor:"pointer",fontSize:18}}>↻</button>
        </div>

        {/* Volume */}
        <div style={{display:"flex",alignItems:"center",gap:10,marginTop:16}}>
          <span style={{fontSize:14}}>🔈</span>
          <input type="range" min="0" max="100" value={volume} onChange={e=>setVolume(+e.target.value)} style={{flex:1,accentColor:C.accent,height:4}}/>
          <span style={{fontSize:14}}>🔊</span>
        </div>
      </div>

      {/* Playlist */}
      <div style={{fontSize:12,color:C.muted,fontWeight:600,textTransform:"uppercase",letterSpacing:"0.07em",marginBottom:10}}>Up Next</div>
      {PLAYLIST.map((t,i)=>(
        <div key={t.id} onClick={()=>{setTrackIdx(i);setProgress(0);setPlaying(true);}} style={{background:i===trackIdx?`${track.color}18`:C.card,borderRadius:12,padding:"10px 14px",marginBottom:6,border:`1px solid ${i===trackIdx?track.color+"44":C.border}`,display:"flex",alignItems:"center",gap:12,cursor:"pointer"}}>
          <div style={{width:36,height:36,borderRadius:8,background:`linear-gradient(135deg,${t.color},${t.color}88)`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:16,flexShrink:0}}>
            {i===trackIdx&&playing?"▶":"♪"}
          </div>
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontSize:13,fontWeight:i===trackIdx?600:400,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{t.title}</div>
            <div style={{fontSize:12,color:C.muted}}>{t.artist}</div>
          </div>
          <div style={{fontSize:12,color:C.muted}}>{t.duration}</div>
        </div>
      ))}
    </div>
  );

  // ── EMAIL TAB ──────────────────────────────────────────────────────────────
  const EmailTab = ()=>{
    if(activeEmail){
      const e=activeEmail;
      return(
        <div style={{padding:16,overflowY:"auto",height:"calc(100vh - 130px)"}}>
          <button onClick={()=>setActiveEmail(null)} style={{background:"none",border:"none",color:C.accent,cursor:"pointer",fontSize:14,marginBottom:16}}>← Back</button>
          <div style={{fontFamily:"'Space Grotesk',sans-serif",fontSize:18,fontWeight:700,marginBottom:4}}>{e.subject}</div>
          <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:16}}>
            <div style={{width:36,height:36,borderRadius:"50%",background:`linear-gradient(135deg,${C.accent}44,${C.teal}44)`,display:"flex",alignItems:"center",justifyContent:"center",fontWeight:700,color:C.accent}}>{e.name[0]}</div>
            <div><div style={{fontSize:13,fontWeight:600}}>{e.name}</div><div style={{fontSize:12,color:C.muted}}>{e.from}</div></div>
            <div style={{marginLeft:"auto",fontSize:12,color:C.muted}}>{e.time}</div>
          </div>
          <div style={{background:C.card,borderRadius:14,padding:16,border:`1px solid ${C.border}`,fontSize:14,lineHeight:1.7,color:C.text,marginBottom:16}}>{e.preview} Lorem ipsum email body content would appear here with full message text. This is a simulated email view.</div>
          <div style={{display:"flex",gap:8}}>
            <button onClick={()=>{setDraft({to:e.from,subject:`Re: ${e.subject}`,body:""});setCompose(true);setActiveEmail(null);}} style={{flex:1,background:C.accentG,border:"none",borderRadius:12,padding:12,color:"#fff",fontWeight:600,cursor:"pointer",fontSize:14}}>Reply</button>
            <button onClick={()=>{setEmails(p=>p.filter(x=>x.id!==e.id));setActiveEmail(null);}} style={{background:C.card,border:`1px solid ${C.border}`,borderRadius:12,padding:"12px 16px",color:C.muted,cursor:"pointer"}}>🗑</button>
          </div>
        </div>
      );
    }
    return(
      <div style={{padding:16,overflowY:"auto",height:"calc(100vh - 130px)"}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:20}}>
          <div>
            <div style={{fontFamily:"'Space Grotesk',sans-serif",fontSize:22,fontWeight:700}}>Inbox</div>
            <div style={{color:C.muted,fontSize:13}}>{emails.filter(e=>!e.read).length} unread</div>
          </div>
          <button onClick={()=>{setDraft({to:"",subject:"",body:""});setCompose(true);}} style={{background:C.accentG,border:"none",borderRadius:12,padding:"8px 16px",color:"#fff",fontSize:13,fontWeight:600,cursor:"pointer"}}>✏ Compose</button>
        </div>

        {emails.map(e=>(
          <div key={e.id} onClick={()=>{setActiveEmail(e);setEmails(p=>p.map(x=>x.id===e.id?{...x,read:true}:x));}} style={{background:C.card,borderRadius:14,padding:"14px 16px",marginBottom:8,border:`1px solid ${!e.read?C.accent+"55":C.border}`,cursor:"pointer",position:"relative"}}>
            {!e.read&&<div style={{position:"absolute",top:16,right:16,width:8,height:8,borderRadius:"50%",background:C.accent}}/>}
            <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:8}}>
              <div style={{width:36,height:36,borderRadius:"50%",background:`linear-gradient(135deg,${C.accent}44,${C.teal}44)`,display:"flex",alignItems:"center",justifyContent:"center",fontWeight:700,color:C.accent,fontSize:14,flexShrink:0}}>{e.name[0]}</div>
              <div style={{flex:1,minWidth:0}}>
                <div style={{fontSize:13,fontWeight:!e.read?600:400}}>{e.name}</div>
                <div style={{fontSize:11,color:C.muted}}>{e.time}</div>
              </div>
              <div style={{fontSize:10,padding:"2px 8px",borderRadius:8,background:e.label==="work"?C.accentGlow:e.label==="personal"?C.tealD:"#1f2937",color:e.label==="work"?C.accent:e.label==="personal"?C.teal:C.muted}}>{e.label}</div>
            </div>
            <div style={{fontSize:13,fontWeight:!e.read?600:400,marginBottom:3}}>{e.subject}</div>
            <div style={{fontSize:12,color:C.muted,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{e.preview}</div>
          </div>
        ))}

        {/* Compose modal */}
        {compose&&(
          <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.75)",zIndex:50,display:"flex",alignItems:"flex-end"}}>
            <div style={{width:"100%",maxWidth:480,margin:"0 auto",background:C.surface,borderRadius:"24px 24px 0 0",padding:20,animation:"slideUp .3s ease",border:`1px solid ${C.border}`,maxHeight:"85vh",overflowY:"auto"}}>
              <div style={{display:"flex",justifyContent:"space-between",marginBottom:16,alignItems:"center"}}>
                <div style={{fontFamily:"'Space Grotesk',sans-serif",fontWeight:700,fontSize:18}}>New Email</div>
                <button onClick={()=>setCompose(false)} style={{background:"none",border:"none",color:C.muted,cursor:"pointer",fontSize:20}}>✕</button>
              </div>
              {["to","subject"].map(f=>(
                <input key={f} value={draft[f]} onChange={e=>setDraft(p=>({...p,[f]:e.target.value}))} placeholder={f[0].toUpperCase()+f.slice(1)} style={{width:"100%",background:C.card,border:`1px solid ${C.border}`,borderRadius:10,padding:"10px 12px",color:C.text,fontSize:14,marginBottom:8}}/>
              ))}
              <button onClick={aiDraftEmail} disabled={aiDrafting} style={{width:"100%",background:aiDrafting?C.dim:C.tealD,border:`1px solid ${C.teal}44`,borderRadius:10,padding:"8px",color:aiDrafting?C.muted:C.teal,fontSize:13,cursor:aiDrafting?"not-allowed":"pointer",marginBottom:8,fontWeight:500}}>
                {aiDrafting?"✦ Nova is writing…":"✦ AI Write for me"}
              </button>
              <textarea value={draft.body} onChange={e=>setDraft(p=>({...p,body:e.target.value}))} placeholder="Message…" rows={6} style={{width:"100%",background:C.card,border:`1px solid ${C.border}`,borderRadius:10,padding:"10px 12px",color:C.text,fontSize:14,resize:"none",marginBottom:12}}/>
              <div style={{display:"flex",gap:8}}>
                <button onClick={()=>{setEmails(p=>[{id:Date.now(),from:"me@nova.ai",name:"Me",subject:draft.subject,preview:draft.body.slice(0,60)+"…",read:true,time:"Just now",label:"sent"},...p]);setCompose(false);showToast("Email sent!");}} style={{flex:1,background:C.accentG,border:"none",borderRadius:12,padding:12,color:"#fff",fontWeight:600,cursor:"pointer",fontSize:14}}>Send →</button>
                <button onClick={()=>setCompose(false)} style={{background:C.card,border:`1px solid ${C.border}`,borderRadius:12,padding:"12px 16px",color:C.muted,cursor:"pointer"}}>Discard</button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  // ── WHATSAPP TAB ───────────────────────────────────────────────────────────
  const WhatsAppTab = ()=>{
    const waEnd = useRef(null);
    useEffect(()=>waEnd.current?.scrollIntoView({behavior:"smooth"}),[activeChat,waChats]);

    if(activeChat!==null){
      const chat=waChats[activeChat];
      return(
        <div style={{display:"flex",flexDirection:"column",height:"calc(100vh - 130px)"}}>
          <div style={{padding:"12px 16px",display:"flex",alignItems:"center",gap:12,borderBottom:`1px solid ${C.border}`,background:C.surface}}>
            <button onClick={()=>setActiveChat(null)} style={{background:"none",border:"none",color:C.accent,cursor:"pointer",fontSize:16}}>←</button>
            <div style={{width:38,height:38,borderRadius:"50%",background:`linear-gradient(135deg,${chat.color},${chat.color}88)`,display:"flex",alignItems:"center",justifyContent:"center",fontWeight:700,fontSize:15}}>{chat.avatar}</div>
            <div>
              <div style={{fontWeight:600,fontSize:14}}>{chat.name}</div>
              <div style={{fontSize:12,color:C.whatsapp}}>online</div>
            </div>
          </div>
          <div style={{flex:1,overflowY:"auto",padding:"16px 12px",background:`repeating-linear-gradient(${C.bg},${C.bg} 40px,${C.surface} 40px,${C.surface} 41px)`}}>
            {chat.messages.map((m,i)=>(
              <div key={i} style={{display:"flex",justifyContent:m.from==="me"?"flex-end":"flex-start",marginBottom:8}}>
                <div style={{maxWidth:"75%",background:m.from==="me"?`linear-gradient(135deg,${C.whatsapp},#128c7e)`:"#1f2937",borderRadius:m.from==="me"?"16px 16px 4px 16px":"16px 16px 16px 4px",padding:"8px 12px"}}>
                  <div style={{fontSize:13}}>{m.text}</div>
                  <div style={{fontSize:10,color:"rgba(255,255,255,0.5)",textAlign:"right",marginTop:2}}>{m.t}</div>
                </div>
              </div>
            ))}
            <div ref={waEnd}/>
          </div>
          <div style={{padding:"8px 12px 16px",display:"flex",gap:8,borderTop:`1px solid ${C.border}`,background:C.surface}}>
            <input value={waInput} onChange={e=>setWaInput(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&waInput.trim()){setWaChats(p=>p.map((c,i)=>i===activeChat?{...c,messages:[...c.messages,{from:"me",text:waInput,t:fmt12(new Date())}],unread:0}:c));setWaInput("");}}} placeholder="Message…" style={{flex:1,background:C.card,border:`1px solid ${C.border}`,borderRadius:22,padding:"10px 16px",color:C.text,fontSize:14}}/>
            <button onClick={()=>{if(waInput.trim()){setWaChats(p=>p.map((c,i)=>i===activeChat?{...c,messages:[...c.messages,{from:"me",text:waInput,t:fmt12(new Date())}],unread:0}:c));setWaInput("");}}} style={{width:44,height:44,borderRadius:"50%",background:C.whatsapp,border:"none",cursor:"pointer",fontSize:18,display:"flex",alignItems:"center",justifyContent:"center"}}>➤</button>
          </div>
        </div>
      );
    }

    return(
      <div style={{padding:16,overflowY:"auto",height:"calc(100vh - 130px)"}}>
        <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:20}}>
          <div style={{width:32,height:32,borderRadius:"50%",background:C.whatsapp,display:"flex",alignItems:"center",justifyContent:"center",fontSize:16}}>💬</div>
          <div>
            <div style={{fontFamily:"'Space Grotesk',sans-serif",fontSize:20,fontWeight:700}}>WhatsApp</div>
            <div style={{fontSize:12,color:C.muted}}>Tell Nova: "WhatsApp Sarah: I'll be late"</div>
          </div>
        </div>
        {waChats.map((c,i)=>(
          <div key={c.id} onClick={()=>{setActiveChat(i);setWaChats(p=>p.map((x,j)=>j===i?{...x,unread:0}:x));}} style={{background:C.card,borderRadius:14,padding:"14px 16px",marginBottom:8,border:`1px solid ${C.border}`,display:"flex",alignItems:"center",gap:12,cursor:"pointer"}}>
            <div style={{width:46,height:46,borderRadius:"50%",background:`linear-gradient(135deg,${c.color},${c.color}88)`,display:"flex",alignItems:"center",justifyContent:"center",fontWeight:700,fontSize:18,flexShrink:0,position:"relative"}}>
              {c.avatar}
              {c.unread>0&&<div style={{position:"absolute",top:-2,right:-2,width:18,height:18,borderRadius:"50%",background:C.whatsapp,display:"flex",alignItems:"center",justifyContent:"center",fontSize:10,fontWeight:700}}>{c.unread}</div>}
            </div>
            <div style={{flex:1,minWidth:0}}>
              <div style={{fontWeight:c.unread>0?600:400,fontSize:14}}>{c.name}</div>
              <div style={{fontSize:12,color:C.muted,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{c.messages[c.messages.length-1]?.text}</div>
            </div>
            <div style={{fontSize:11,color:C.muted}}>{c.messages[c.messages.length-1]?.t}</div>
          </div>
        ))}
      </div>
    );
  };

  // ── RENDER ─────────────────────────────────────────────────────────────────
  return(
    <div style={{maxWidth:480,margin:"0 auto",minHeight:"100vh",background:C.bg,display:"flex",flexDirection:"column",position:"relative"}}>
      <style>{GLOBAL_CSS}</style>

      {/* Toast */}
      {toast&&(
        <div style={{position:"fixed",top:16,left:"50%",transform:"translateX(-50%)",background:toast.color,color:"#000",borderRadius:12,padding:"10px 20px",fontSize:13,fontWeight:600,zIndex:100,animation:"fadeUp .3s ease",boxShadow:"0 8px 24px rgba(0,0,0,.4)",whiteSpace:"nowrap"}}>{toast.msg}</div>
      )}

      {/* Header */}
      <div style={{padding:"16px 20px 10px",background:C.surface,borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",gap:12}}>
        <div style={{width:38,height:38,borderRadius:12,background:`linear-gradient(135deg,${C.accent},${C.teal})`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:18,boxShadow:`0 0 20px ${C.accentGlow}`}}>✨</div>
        <div>
          <div style={{fontFamily:"'Space Grotesk',sans-serif",fontWeight:700,fontSize:18,letterSpacing:"-0.02em"}}>Nova</div>
          <div style={{fontSize:11,color:C.teal,display:"flex",alignItems:"center",gap:4}}>
            <span style={{width:5,height:5,borderRadius:"50%",background:C.teal,display:"inline-block",animation:"glowPulse 2s ease-in-out infinite"}}/>
            AI Active · {fmt12(now)}
          </div>
        </div>
        <div style={{marginLeft:"auto",display:"flex",gap:8}}>
          {waChats.reduce((s,c)=>s+c.unread,0)>0&&<div style={{background:C.whatsapp,borderRadius:8,padding:"2px 8px",fontSize:11,fontWeight:700,color:"#000"}}>{waChats.reduce((s,c)=>s+c.unread,0)}</div>}
          {emails.filter(e=>!e.read).length>0&&<div style={{background:C.accent,borderRadius:8,padding:"2px 8px",fontSize:11,fontWeight:700}}>{emails.filter(e=>!e.read).length}</div>}
        </div>
      </div>

      {/* Content */}
      <div style={{flex:1,overflow:"hidden"}}>
        {tab==="home"&&<HomeTab/>}
        {tab==="calendar"&&<CalendarTab/>}
        {tab==="music"&&<MusicTab/>}
        {tab==="email"&&<EmailTab/>}
        {tab==="whatsapp"&&<WhatsAppTab/>}

        {/* CHAT */}
        {tab==="chat"&&(
          <div style={{display:"flex",flexDirection:"column",height:"calc(100vh - 130px)"}}>
            <div style={{flex:1,overflowY:"auto",padding:"16px 16px 0"}}>
              {msgs.map((m,i)=>(
                <div key={i} className="fadeUp" style={{display:"flex",justifyContent:m.role==="user"?"flex-end":"flex-start",marginBottom:12}}>
                  {m.role==="assistant"&&<div style={{width:26,height:26,borderRadius:"50%",background:`linear-gradient(135deg,${C.accent},${C.teal})`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,marginRight:8,flexShrink:0,marginTop:2}}>✨</div>}
                  <div style={{maxWidth:"78%",background:m.role==="user"?`linear-gradient(135deg,${C.accent},#8b5cf6)`:C.card,borderRadius:m.role==="user"?"18px 18px 4px 18px":"18px 18px 18px 4px",padding:"10px 14px",border:m.role==="assistant"?`1px solid ${C.border}`:"none"}}>
                    <div style={{fontSize:14,lineHeight:1.55}}>{m.text}</div>
                    <div style={{fontSize:10,color:"rgba(255,255,255,.45)",marginTop:4,textAlign:"right"}}>{fmt12(m.t)}</div>
                  </div>
                </div>
              ))}
              {loading&&(
                <div style={{display:"flex",gap:8,alignItems:"center",marginBottom:12}}>
                  <div style={{width:26,height:26,borderRadius:"50%",background:`linear-gradient(135deg,${C.accent},${C.teal})`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:11}}>✨</div>
                  <div style={{background:C.card,borderRadius:"18px 18px 18px 4px",padding:"12px 16px",border:`1px solid ${C.border}`}}>
                    <div style={{display:"flex",gap:4,alignItems:"center"}}>
                      {[0,1,2].map(n=><div key={n} style={{width:7,height:7,borderRadius:"50%",background:C.accent,animation:`bars .9s ease ${n*.15}s infinite`}}/>)}
                    </div>
                  </div>
                </div>
              )}
              <div ref={chatEnd}/>
            </div>
            {listening&&<div style={{textAlign:"center",padding:"6px 16px",color:C.teal,fontSize:12,animation:"glowPulse 1s ease-in-out infinite"}}>🎙 {voiceHint||"Listening…"}</div>}
            <div style={{padding:"6px 12px",display:"flex",gap:6,overflowX:"auto"}}>
              {["Set alarm","Add task","Draft email","Play music","Add event"].map(cmd=>(
                <button key={cmd} onClick={()=>setInput(cmd+" ")} style={{background:C.card,border:`1px solid ${C.border}`,borderRadius:20,padding:"4px 12px",color:C.text,fontSize:12,cursor:"pointer",whiteSpace:"nowrap",flexShrink:0}}>{cmd}</button>
              ))}
            </div>
            <div style={{padding:"6px 12px 16px",display:"flex",gap:8,alignItems:"flex-end"}}>
              <button onClick={toggleVoice} style={{width:44,height:44,borderRadius:"50%",background:listening?C.teal:C.card,border:`1px solid ${listening?C.teal:C.border}`,cursor:"pointer",fontSize:18,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,position:"relative",transition:"all .2s"}}>
                🎙
                {listening&&<div style={{position:"absolute",inset:-4,borderRadius:"50%",border:`2px solid ${C.teal}`,animation:"ripple 1s ease-out infinite"}}/>}
              </button>
              <div style={{flex:1,background:C.card,borderRadius:22,border:`1px solid ${C.border}`,display:"flex",alignItems:"center",padding:"0 4px 0 14px"}}>
                <textarea value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();send(input);}}} placeholder="Ask Nova anything…" rows={1} style={{flex:1,background:"none",border:"none",color:C.text,fontSize:14,resize:"none",paddingTop:11,paddingBottom:11,lineHeight:1.4,maxHeight:100}}/>
                <button onClick={()=>send(input)} disabled={!input.trim()||loading} style={{width:34,height:34,borderRadius:"50%",background:input.trim()&&!loading?C.accentG:C.dim,border:"none",cursor:input.trim()?"pointer":"not-allowed",fontSize:15,display:"flex",alignItems:"center",justifyContent:"center",transition:"all .2s"}}>➤</button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom nav */}
      <div style={{display:"flex",background:C.surface,borderTop:`1px solid ${C.border}`,paddingBottom:"env(safe-area-inset-bottom,0px)"}}>
        {TABS.map(t=>{
          const unread=t.id==="whatsapp"?waChats.reduce((s,c)=>s+c.unread,0):t.id==="email"?emails.filter(e=>!e.read).length:0;
          return(
            <button key={t.id} onClick={()=>setTab(t.id)} style={{flex:1,padding:"10px 2px 8px",background:"none",border:"none",color:tab===t.id?C.accent:C.muted,cursor:"pointer",display:"flex",flexDirection:"column",alignItems:"center",gap:2,transition:"color .2s",position:"relative"}}>
              {unread>0&&<div style={{position:"absolute",top:6,right:"50%",marginRight:-18,width:15,height:15,borderRadius:"50%",background:t.id==="whatsapp"?C.whatsapp:C.accent,fontSize:9,fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center",color:t.id==="whatsapp"?"#000":"#fff"}}>{unread}</div>}
              <span style={{fontSize:17,lineHeight:1}}>{t.icon}</span>
              <span style={{fontSize:10,fontWeight:tab===t.id?600:400}}>{t.label}</span>
              {tab===t.id&&<div style={{position:"absolute",bottom:0,left:"50%",transform:"translateX(-50%)",width:20,height:2,borderRadius:1,background:C.accent}}/>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
