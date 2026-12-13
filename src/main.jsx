import EnquiryForm from "./forms/EnquiryForm";
import TestimonialSlider from "./forms/TestimonialSlider";
import AdminFeedback from "./forms/AdminFeedback";
import { submitPublicForm } from "./forms/recaptcha";
import "./forms/forms.css";
import DailyQuiz from "./quiz/DailyQuiz";
import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createClient } from '@supabase/supabase-js'
import { CalendarDays, Users, BookOpen, ClipboardCheck, LogOut, Plus, ExternalLink, Upload, MessageSquare, Clock, GraduationCap, ShieldCheck, FileText, ArrowRight, CheckCircle2 } from 'lucide-react'
import './style.css'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY
const supabase = url && key ? createClient(url, key) : null
const demo = !supabase
const authLinkHash = /(access_token=|type=recovery|type=signup|type=magiclink)/.test(window.location.hash)
const recoveryLink = /type=recovery/.test(window.location.hash)
let pendingAuthRedirect = authLinkHash
const PAGE_SIZE = 10
const toLocalInput=(d)=>{const p=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`}
const isApproved=(st)=>st.approved!==false
const sample = {
  classes: [{id:'c1',title:'Grade 6 Mathematics',starts_at:new Date(Date.now()+86400000).toISOString(),meet_url:'https://meet.google.com/',student_name:'Harleen'}],
  homework: [{id:'h1',title:'Fractions practice',description:'Complete questions 1–10 and upload a photo or PDF.',due_date:new Date(Date.now()+3*86400000).toISOString().slice(0,10),file_url:'',status:'published'}],
  submissions: []
}
const ALLOWED_EXT=['pdf','doc','docx','ppt','pptx','jpg','jpeg','png']
const FILE_ACCEPT='.pdf,.doc,.docx,.ppt,.pptx,.jpg,.jpeg,.png'
const MAX_FILE_MB=10, MAX_FILES=5, MAX_TOTAL_MB=30
function validateFile(file){
  const ext=(file.name.split('.').pop()||'').toLowerCase()
  if(!ALLOWED_EXT.includes(ext)) return 'Only PDF, Word, PowerPoint, JPG and PNG files are allowed.'
  if(file.size>MAX_FILE_MB*1024*1024) return `File is too large. Maximum size is ${MAX_FILE_MB} MB.`
  return ''
}
function validateFiles(list){
  if(list.length>MAX_FILES) return `You can attach up to ${MAX_FILES} files.`
  for(const f of list){const p=validateFile(f); if(p) return `${f.name}: ${p}`}
  if(list.reduce((n,f)=>n+f.size,0)>MAX_TOTAL_MB*1024*1024) return `The files are too large together. Maximum total is ${MAX_TOTAL_MB} MB.`
  return ''
}
const safeName=(n)=>n.replace(/[^A-Za-z0-9._-]+/g,'_')
async function fnErrorMessage(error,data){
  if(data?.error) return data.error
  try{ const body=await error?.context?.json?.(); if(body?.error) return body.error }catch{}
  return error?.message || 'Request failed.'
}
function App(){
  const [page,setPage]=useState(()=>authLinkHash?'portal':(window.location.hash.replace(/^#\/?/, '') || 'home'))
  const navigate=(next)=>{ window.location.hash = next === 'home' ? '/' : `/${next}`; setPage(next) }
  useEffect(()=>{
    const syncPage=()=>{ if(pendingAuthRedirect && !window.location.hash.startsWith('#/')) return; setPage(window.location.hash.replace(/^#\/?/, '') || 'home') }
    window.addEventListener('hashchange',syncPage)
    return ()=>window.removeEventListener('hashchange',syncPage)
  },[])
  const [session,setSession]=useState(null), [profile,setProfile]=useState(null)
  const [tab,setTab]=useState('overview')
  const [classes,setClasses]=useState([]), [homework,setHomework]=useState([]), [subs,setSubs]=useState([])
  const [students,setStudents]=useState([]), [busy,setBusy]=useState(false), [notice,setNotice]=useState('')
  const [showClass,setShowClass]=useState(false), [showHw,setShowHw]=useState(false)
  const [email,setEmail]=useState(''), [password,setPassword]=useState('')
  const [authMode,setAuthMode]=useState(()=>/^#\/?register/.test(window.location.hash)?'register':'signin'), [reg,setReg]=useState({parent:'',child:'',grade:'',needs:''})
  const [classForm,setClassForm]=useState({title:'',starts_at:'',student_email:'',duration_minutes:'60'})
  const [hwForm,setHwForm]=useState({title:'',description:'',due_date:'',student_email:''}), [hwFiles,setHwFiles]=useState([]), [hwFileError,setHwFileError]=useState('')
  const [feedback,setFeedback]=useState({}), [hwFilter,setHwFilter]=useState('all'), [subFilter,setSubFilter]=useState('all')
  const [uploading,setUploading]=useState(false)
  const [calendarConnected,setCalendarConnected]=useState(false), [calendarEmail,setCalendarEmail]=useState('')
  const [connectingCalendar,setConnectingCalendar]=useState(false), [gstat,setGstat]=useState(null)
  const [recovering,setRecovering]=useState(recoveryLink), [newPassword,setNewPassword]=useState('')
  const [showMenu,setShowMenu]=useState(false), [reschedule,setReschedule]=useState(null), [editHw,setEditHw]=useState(null)
  const [hwSearch,setHwSearch]=useState(''), [hwPage,setHwPage]=useState(0), [subSearch,setSubSearch]=useState(''), [subPage,setSubPage]=useState(0)
  const displayRole=profile?.role || (demo ? 'tutor' : 'student')

  useEffect(()=>{ if(!supabase){setClasses(sample.classes);setHomework(sample.homework);return}
    supabase.auth.getSession().then(({data})=>setSession(data.session))
    const {data:{subscription}}=supabase.auth.onAuthStateChange((e,s)=>{ setSession(s); if(e==='PASSWORD_RECOVERY') setRecovering(true) })
    return ()=>subscription.unsubscribe()
  },[])
  useEffect(()=>{ if(session){ loadData(); loadCalendarStatus() } },[session])
  useEffect(()=>{ if(session&&pendingAuthRedirect){ pendingAuthRedirect=false; navigate('portal') } },[session])
  useEffect(()=>{ if(!supabase||!session) return
    const id=setInterval(()=>{ if(document.visibilityState==='visible') loadCalendarStatus() },300000)
    return ()=>clearInterval(id)
  },[session])
  useEffect(()=>{ if(!supabase||!session) return
    const tick=()=>{ if(document.visibilityState==='visible') loadData() }
    const id=setInterval(tick,30000)
    window.addEventListener('focus',tick)
    return ()=>{ clearInterval(id); window.removeEventListener('focus',tick) }
  },[session])

  useEffect(()=>{
    const params = new URLSearchParams(window.location.search)
    const status = params.get('google_calendar')
    if(status === 'connected') setNotice('Google Calendar connected successfully.')
    if(status === 'error') setNotice(`Google Calendar connection failed: ${params.get('message') || 'Please try again.'}`)
    if(status) {
      params.delete('google_calendar'); params.delete('message')
      const query = params.toString()
      window.history.replaceState({}, '', window.location.pathname + (query ? `?${query}` : '') + window.location.hash)
    }
  },[])

  async function loadCalendarStatus(){
    if(!supabase || !session) return
    const {data,error}=await supabase.functions.invoke('google-calendar-status')
    if(!error && data){setGstat(data);setCalendarConnected(!!data.connected&&data.healthy!==false);setCalendarEmail(data.google_email||'')}
  }

  async function connectGoogleCalendar(){
    if(!supabase) return
    setConnectingCalendar(true)
    const {data,error}=await supabase.functions.invoke('google-auth-start')
    setConnectingCalendar(false)
    if(error || !data?.url){setNotice(await fnErrorMessage(error,data));return}
    window.location.assign(data.url)
  }
  async function loadData(){
    const {data:p}=await supabase.from('profiles').select('*').eq('id',session.user.id).single()
    setProfile(p)
    const {data:c}=await supabase.from('classes').select('*, profiles:student_id(full_name,email)').order('starts_at')
    const {data:h}=await supabase.from('homework').select('*, profiles:student_id(full_name,email), homework_files(*)').order('created_at',{ascending:false})
    const {data:s}=await supabase.from('submissions').select('*, homework(title), profiles:student_id(full_name,email)').order('submitted_at',{ascending:false})
    setClasses(c||[])
    const hwWithLinks = await Promise.all((h||[]).map(async item => { if (!item.file_url) return item; const {data:link}=await supabase.storage.from('homework-files').createSignedUrl(item.file_url, 3600); return {...item, file_url: link?.signedUrl || ''} }))
    setHomework(hwWithLinks);
    const withLinks = await Promise.all((s||[]).map(async item => { if (!item.file_url) return {...item, file_url: ''}; const {data:link}=await supabase.storage.from('homework-files').createSignedUrl(item.file_url, 3600); return {...item, file_url:link?.signedUrl || ''} }))
    setSubs(withLinks)
    if(p?.role==='tutor'){
      const {data:st}=await supabase.from('profiles').select('*').eq('role','student')
      setStudents(st||[])
    }
  }
  async function auth(action){
    if(!supabase){setNotice('Demo mode: connect Supabase to enable real accounts and shared data.');return}
    setBusy(true)
    if(action==='signup'){
      if(!reg.parent.trim()||!reg.child.trim()||!reg.grade.trim()){setBusy(false);setNotice('Please fill in your name, your child’s name and grade.');return}
      if(password.length<8){setBusy(false);setNotice('Password must be at least 8 characters.');return}
	  try{ await submitPublicForm(supabase,'register',{}) }catch(err){ setBusy(false); setNotice(err.message); return }
    }
    const result=action==='signup'
      ? await supabase.auth.signUp({email,password,options:{emailRedirectTo:`${window.location.origin}${import.meta.env.BASE_URL}`,data:{full_name:reg.parent.trim(),child_name:reg.child.trim(),grade:reg.grade.trim(),learning_needs:reg.needs.trim()}}})
      : await supabase.auth.signInWithPassword({email,password})
    setBusy(false)
    setNotice(result.error?.message || (action==='signup'?'Registration received. Check your email to confirm your address. I will review your request and email you once approved.':'Signed in successfully.'))
  }
  async function forgotPassword(){
    if(!supabase) return
    if(!email){setNotice('Enter your email above first, then click “Forgot password?”.');return}
    setBusy(true)
    const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:`${window.location.origin}${import.meta.env.BASE_URL}`})
    setBusy(false)
    setNotice(error?.message||'If that email has an account, a password reset link is on its way.')
  }
  async function saveNewPassword(e){
    e.preventDefault()
    if(newPassword.length<8){setNotice('Use at least 8 characters.');return}
    setBusy(true)
    const {error}=await supabase.auth.updateUser({password:newPassword})
    setBusy(false)
    if(error){setNotice(error.message);return}
    setNewPassword('');setRecovering(false);setNotice('Password updated. You are signed in.')
  }
  async function notify(type,id){
    if(!supabase||!id) return
    try{ await supabase.functions.invoke('send-notification',{body:{type,id}}) }catch{ /* best effort */ }
  }
  async function manage(target,action,payload){
    if(!supabase){setNotice('Not available in demo mode.');return false}
    setBusy(true)
    const {data,error}=await supabase.functions.invoke('manage',{body:{target,action,...payload}})
    setBusy(false)
    if(error||data?.error){setNotice(await fnErrorMessage(error,data));return false}
    return data||true
  }
  async function cancelClass(c){
    if(!window.confirm(`Cancel “${c.title}”? The student's calendar invitation will be cancelled.`)) return
    if(await manage('class','cancel',{class_id:c.id})){setNotice('Class cancelled.');loadData()}
  }
  async function saveReschedule(e){
    e.preventDefault()
    const ok=await manage('class','reschedule',{class_id:reschedule.id,starts_at:new Date(reschedule.starts_at).toISOString(),duration_minutes:Number(reschedule.duration_minutes)||60})
    if(ok){setReschedule(null);setNotice('Class rescheduled. Google Calendar has sent the student an update.');loadData()}
  }
  async function deleteHomework(hw){
    if(!window.confirm(`Delete “${hw.title}”? This cannot be undone.`)) return
    if(await manage('homework','delete',{homework_id:hw.id})){setNotice('Homework deleted.');loadData()}
  }
  async function saveHwEdit(e){
    e.preventDefault()
    const ok=await manage('homework','update',{homework_id:editHw.id,title:editHw.title,description:editHw.description,due_date:editHw.due_date||''})
    if(ok){setEditHw(null);setNotice('Homework updated.');loadData()}
  }
  async function approveStudent(st){
    const r=await manage('student','approve',{student_id:st.id})
    if(r){setNotice(`${st.full_name||st.email} approved.`+(r.welcome==='sent'?' Welcome email sent.':r.welcome==='failed'?` Welcome email NOT sent: ${r.welcomeError||'unknown error'}`:''));loadData()}
  }
  async function declineStudent(st){
    if(!window.confirm(`Decline ${st.full_name||st.email}? Their account will be deleted.`)) return
    if(await manage('student','decline',{student_id:st.id})){setNotice('Registration declined.');loadData()}
  }
  async function signOut(){if(supabase) await supabase.auth.signOut();setSession(null);setProfile(null)}
  async function addClass(e){
    e.preventDefault()
    if(!supabase){setClasses([...classes,{...classForm,id:crypto.randomUUID(),starts_at:new Date(classForm.starts_at).toISOString(),meet_url:'https://meet.google.com/',student_name:'Demo student'}]);setShowClass(false);setNotice('Demo class added.');return}
    if(!calendarConnected){setNotice('Connect Google Calendar before scheduling a class.');return}
    setBusy(true)
    const {data,error}=await supabase.functions.invoke('create-class',{body:{
      title:classForm.title,
      starts_at:new Date(classForm.starts_at).toISOString(),
      student_email:classForm.student_email,
      duration_minutes:Number(classForm.duration_minutes)||60
    }})
    setBusy(false)
    if(error || data?.error){setNotice(await fnErrorMessage(error,data));return}
    setNotice(data?.message || 'Class scheduled.')
    setShowClass(false)
    setClassForm({title:'',starts_at:'',student_email:'',duration_minutes:'60'})
    await loadData()
  }
  function closeHw(){setShowHw(false);setHwForm({title:'',description:'',due_date:'',student_email:''});setHwFiles([]);setHwFileError('')}
  async function addHomework(e){
    e.preventDefault()
    if(hwFiles.length){const problem=validateFiles(hwFiles); if(problem){setHwFileError(problem);return}}
    if(!supabase){setHomework([...homework,{...hwForm,id:crypto.randomUUID(),status:'published',file_url:''}]);closeHw();setNotice('Demo homework published.');return}
    if(!hwForm.student_email){setNotice('Select a student.');return}
    setBusy(true)
    const {data:student}=await supabase.from('profiles').select('id').eq('email',hwForm.student_email).single()
    if(!student){setBusy(false);setNotice('Student not found. Ask the student to create an account first.');return}
    let failure=''
    if(hwFiles.length){
      // Files are saved to the tutor's Google Drive by the upload-file Edge Function, which also creates the homework row.
      const fd=new FormData()
      fd.append('kind','homework'); hwFiles.forEach(f=>fd.append('file',f)); fd.append('student_id',student.id)
      fd.append('title',hwForm.title); fd.append('description',hwForm.description); fd.append('due_date',hwForm.due_date||'')
      const {data,error}=await supabase.functions.invoke('upload-file',{body:fd})
      if(error||data?.error){setBusy(false);setHwFileError(await fnErrorMessage(error,data));return}
      notify('homework_assigned',data.id)
    }else{
      const {data:row,error}=await supabase.from('homework').insert({title:hwForm.title,description:hwForm.description,due_date:hwForm.due_date||null,student_id:student.id,tutor_id:session.user.id}).select('id').single()
      failure=error?.message||''
      if(!error) notify('homework_assigned',row?.id)
    }
    setBusy(false)
    setNotice(failure||'Homework published.')
    if(!failure) closeHw()
    loadData()
  }
  async function submitWork(hw,file){
    if(!supabase){setNotice('Demo mode: connect Supabase to submit files across devices.');return}
    if(!file)return
    const problem=validateFile(file)
    if(problem){setNotice(problem);return}
    setUploading(true)
    const fd=new FormData()
    fd.append('kind','submission'); fd.append('homework_id',hw.id); fd.append('file',file)
    const {data,error}=await supabase.functions.invoke('upload-file',{body:fd})
    setUploading(false)
    if(error||data?.error){setNotice(await fnErrorMessage(error,data));return}
    setNotice('Homework submitted.')
    notify('submission_received',data.id)
    loadData()
  }
  async function openDriveFile(kind,id,name,mime){
    const inline=/pdf|image/.test(mime||'')
    const w=inline?window.open('','_blank'):null
    setNotice('Opening file…')
    const {data,error}=await supabase.functions.invoke('download-file',{body:{kind,id}})
    if(error||!(data instanceof Blob)){ if(w)w.close(); setNotice(await fnErrorMessage(error,data)); return }
    const url=URL.createObjectURL(new Blob([data],{type:mime||'application/octet-stream'}))
    if(w){ w.location.href=url } else { const a=document.createElement('a'); a.href=url; a.download=name||'file'; a.click() }
    setNotice('')
    setTimeout(()=>URL.revokeObjectURL(url),60000)
  }
  async function saveFeedback(s){
    if(!supabase){setNotice('Feedback saved in demo preview only.');return}
    if(s.reviewed_at){setNotice('This submission was already reviewed and cannot be changed.');return}
    if(!(feedback[s.id]||'').trim()){setNotice('Write your feedback before sending.');return}
    if(!window.confirm('Send this feedback? It cannot be changed afterwards.')) return
    const {error}=await supabase.from('submissions').update({feedback:feedback[s.id].trim(),reviewed_at:new Date().toISOString()}).eq('id',s.id).is('reviewed_at',null)
    setNotice(error?.message||'Feedback sent to student.')
    if(!error) notify('feedback_sent',s.id)
    loadData()
  }
  const isTutor=displayRole==='tutor'
  const submittedIds=new Set(subs.map(x=>x.homework_id))
  const subFor=(id)=>subs.find(x=>x.homework_id===id)
  const [now,setNow]=useState(Date.now())
  useEffect(()=>{const id=setInterval(()=>setNow(Date.now()),60000);return ()=>clearInterval(id)},[])
  const isLive=(c)=>c.meeting_status!=='cancelled'&&classEnd(c)>now
  const upcoming=classes.filter(isLive)
  const pastClasses=classes.filter(c=>!isLive(c)).reverse()
  const todayStr=new Date().toLocaleDateString('en-CA')
  const hwStatus=(hw)=>{const sub=subFor(hw.id);if(sub?.reviewed_at)return 'reviewed';if(sub)return 'submitted';if(hw.due_date&&hw.due_date<todayStr)return 'overdue';return 'pending'}
  const pendingStudents=students.filter(st=>!isApproved(st)).length
  const needsReview=subs.filter((x,i)=>subs.findIndex(y=>y.homework_id===x.homework_id)===i&&!x.reviewed_at).length
  const badges={reviews:needsReview,students:pendingStudents,homework:isTutor?0:homework.filter(h=>!subFor(h.id)).length}
  const googleIssue=!gstat?'':!gstat.connected?'Connect your Google account to schedule classes and store homework files in Drive.':gstat.healthy===false?'Your Google connection has expired. Reconnect to keep classes and file uploads working.':(gstat.drive===false||gstat.gmail===false)?'Reconnect Google once to allow Drive storage and email notifications.':''
  const nav=[['overview','Overview',BookOpen],['classes','Classes',CalendarDays],['homework','Homework',ClipboardCheck],...(isTutor?[['students','Students',Users],['reviews','Submissions',MessageSquare],['feedback','Feedback',FileText]]:[])]
  if(page !== 'portal' && page !== 'register') return <MarketingPage page={page} navigate={navigate}/>
  if(recovering && !demo) return <main className="auth"><form className="authcard" onSubmit={saveNewPassword}><div className="brand"><GraduationCap/> Harleen Tutoring Portal</div><h1>Set a new password</h1><label>New password<input type="password" value={newPassword} onChange={e=>setNewPassword(e.target.value)} placeholder="At least 8 characters" required minLength={8}/></label><button type="submit" disabled={busy}>{busy?'Saving…':'Save password'}</button>{notice&&<p className="notice">{notice}</p>}</form></main>
    if(!session && !demo) return <main className="auth"><section className="authcard"><div className="brand"><GraduationCap/> Harleen Tutoring Portal</div>{authMode==='register'?<><h1>Register your child</h1><p className="muted">Parents and guardians: share a few details and I will review your request and email you once approved.</p><label>Your name<input value={reg.parent} onChange={e=>setReg({...reg,parent:e.target.value})} placeholder="Parent or guardian name"/></label><label>Child’s name<input value={reg.child} onChange={e=>setReg({...reg,child:e.target.value})} placeholder="Child’s name"/></label><label>Grade<input value={reg.grade} onChange={e=>setReg({...reg,grade:e.target.value})} placeholder="e.g. Grade 6"/></label><label>Learning needs (optional)<textarea value={reg.needs} onChange={e=>setReg({...reg,needs:e.target.value})} placeholder="Subjects, goals or areas to focus on"/></label><label>Email<input value={email} onChange={e=>setEmail(e.target.value)} type="email" placeholder="you@example.com"/></label><label>Password<input value={password} onChange={e=>setPassword(e.target.value)} type="password" placeholder="At least 8 characters"/></label><div className="actions"><button onClick={()=>auth('signup')} disabled={busy}>Register</button><button className="secondary" onClick={()=>{setAuthMode('signin');setNotice('')}} disabled={busy}>I already have an account</button></div></>:<><h1>Learning, connected.</h1><p className="muted">Sign in to your tutoring account.</p><label>Email<input value={email} onChange={e=>setEmail(e.target.value)} type="email" placeholder="you@example.com"/></label><label>Password<input value={password} onChange={e=>setPassword(e.target.value)} type="password" placeholder="Your password"/></label><div className="actions"><button onClick={()=>auth('signin')} disabled={busy}>Sign in</button><button className="secondary" onClick={()=>{setAuthMode('register');setNotice('')}} disabled={busy}>Register your child</button></div><button className="textbtn" onClick={forgotPassword} disabled={busy}>Forgot password?</button></>}{notice&&<p className="notice">{notice}</p>}</section></main>
  if(!demo && session && profile && profile.role==='student' && profile.approved===false) return <main className="auth"><section className="authcard"><div className="brand"><GraduationCap/> Harleen Tutoring Portal</div><h1>Waiting for approval</h1><p className="muted">Your account has been created. Your tutor needs to approve it before you can use the portal. Please check back soon.</p><div className="actions"><button onClick={loadData}>Check again</button><button className="secondary" onClick={signOut}>Sign out</button></div></section></main>
  return <div className="app"><div className="mobilebar"><span className="mobilebrand"><GraduationCap size={22}/></span><h1>{nav.find(n=>n[0]===tab)?.[1]||'Overview'}</h1><button className="mobileavatar" onClick={()=>setShowMenu(true)} aria-label="Account menu">{isTutor?'T':'S'}</button></div><aside className="sidebar"><div className="brand"><GraduationCap/> Harleen Tutoring Portal</div><div className="workspace">{isTutor?'Tutor workspace':'Student workspace'}</div><button className="public-site-link" onClick={()=>navigate('home')}>Visit public website <ExternalLink size={14}/></button><nav>{nav.map(([id,label,Icon])=><button key={id} className={tab===id?'active':''} onClick={()=>setTab(id)}><Icon size={18}/>{label}{badges[id]>0&&<em className="badge">{badges[id]}</em>}</button>)}</nav><div className="sidebottom"><span className="avatar">{isTutor?'T':'S'}</span><div><b>{profile?.full_name|| (demo?'Demo Tutor':session?.user?.email||'Student')}</b><small>{displayRole}</small></div>{!demo&&<button className="iconbtn" title="Sign out" aria-label="Sign out" onClick={signOut}><LogOut size={17}/></button>}</div></aside>
  <main className="main"><header><div><div className="eyebrow">YOUR LEARNING SPACE</div><h1>{nav.find(n=>n[0]===tab)?.[1]||'Overview'}</h1></div><div className="header-right"><span className="pill">{demo?'Preview mode':'Connected'}</span>{!demo&&<button className="secondary" onClick={loadData}>Refresh</button>}{!demo&&<button className="secondary" onClick={signOut}><LogOut size={16}/> Sign out</button>}{isTutor&&<><button className="secondary" onClick={connectGoogleCalendar} disabled={connectingCalendar}>{connectingCalendar?'Connecting…':calendarConnected?`Google connected${calendarEmail?' · '+calendarEmail:''}`:'Connect Google Calendar'}</button><button onClick={()=>setShowClass(true)}><Plus size={17}/> Schedule class</button></>}</div></header>
  {notice&&<div className="notice" onClick={()=>setNotice('')}>{notice} <span>×</span></div>}
  {!demo&&isTutor&&googleIssue&&<div className="banner">{googleIssue} <button className="secondary" onClick={connectGoogleCalendar} disabled={connectingCalendar}>Connect Google</button></div>}
  {!demo&&isTutor&&pendingStudents>0&&<div className="banner">{pendingStudents} student{pendingStudents>1?'s':''} waiting for your approval. <button className="secondary" onClick={()=>setTab('students')}>Review</button></div>}
  {tab==='overview'&&<><section className="welcome"><div><p className="eyebrow light">WELCOME TO HARLEEN TUTORING PORTAL</p><h2>{isTutor?'Make every lesson count.':'Your next learning step starts here.'}</h2><p>{isTutor?'Keep classes, assignments and student progress in one simple place.':'Find your classes, complete homework and get feedback from your tutor.'}</p></div><GraduationCap size={74}/></section><div className="stats"><Stat label="Upcoming classes" value={upcoming.length} icon={<CalendarDays/>}/><Stat label="Homework" value={homework.length} icon={<ClipboardCheck/>}/><Stat label={isTutor?'Submissions to review':'Feedback received'} value={isTutor?subs.filter(s=>!s.reviewed_at).length:subs.filter(s=>s.reviewed_at).length} icon={<MessageSquare/>}/></div><div className="sectionhead"><h2>Coming up</h2><button className="textbtn" onClick={()=>setTab('classes')}>View all</button></div><ClassList classes={upcoming.slice(0,3)} now={now}/></>}
  {tab==='classes'&&<><div className="sectionhead"><h2>{isTutor?'Scheduled sessions':'Your sessions'}</h2>{isTutor&&<button className="addbtn" onClick={()=>setShowClass(true)}><Plus size={16}/> New class</button>}</div><ClassList classes={upcoming} now={now} isTutor={isTutor} onReschedule={c=>setReschedule({id:c.id,title:c.title,starts_at:toLocalInput(new Date(c.starts_at)),duration_minutes:String(c.duration_minutes||60)})} onCancel={cancelClass}/>{pastClasses.length>0&&<><div className="sectionhead"><h2>Past classes</h2></div><ClassList classes={pastClasses} now={now}/></>}</>}
  {tab==='homework'&&<><div className="sectionhead"><h2>{isTutor?'Assignments shared':'Your assignments'}</h2>{isTutor&&<button className="addbtn" onClick={()=>setShowHw(true)}><Plus size={16}/> Create homework</button>}</div>
  <div className="toolbar"><Chips value={hwFilter} onChange={v=>{setHwFilter(v);setHwPage(0)}} options={[['all','All'],['pending','Pending'],['overdue','Overdue'],['submitted','Submitted'],['reviewed','Reviewed']]}/><input className="search" placeholder={isTutor?'Search homework or student…':'Search homework…'} value={hwSearch} onChange={e=>{setHwSearch(e.target.value);setHwPage(0)}}/></div>
  {(()=>{const q=hwSearch.trim().toLowerCase()
  const rows=homework.filter(hw=>(hwFilter==='all'||hwFilter===hwStatus(hw))&&(!q||`${hw.title} ${hw.profiles?.full_name||''} ${hw.profiles?.email||''}`.toLowerCase().includes(q)))
  const pages=Math.max(1,Math.ceil(rows.length/PAGE_SIZE)),pg=Math.min(hwPage,pages-1),shown=rows.slice(pg*PAGE_SIZE,(pg+1)*PAGE_SIZE)
  return rows.length?<><div className="tablewrap"><table className="dtable"><thead><tr><th>Homework</th>{isTutor&&<th>Student</th>}<th>Due</th><th>Status</th><th>Attachment</th><th>{isTutor?'Submission':'Your work'}</th>{!isTutor&&<th>Feedback</th>}{isTutor&&<th>Actions</th>}</tr></thead><tbody>
  {shown.map(hw=>{const sub=subFor(hw.id);const st=hwStatus(hw);const reviewed=st==='reviewed'
  return <tr key={hw.id}>
    <td data-label="Homework"><b>{hw.title}</b>{hw.description&&<small>{hw.description}</small>}</td>
    {isTutor&&<td data-label="Student">{hw.profiles?.full_name||hw.profiles?.email||'—'}</td>}
    <td data-label="Due">{sub?'—':hw.due_date?<span className={st==='overdue'?'overdue':''}>{hw.due_date}</span>:'No deadline'}</td>
    <td data-label="Status"><span className={`tag${st==='overdue'?' bad':sub?' done':''}`}>{st.toUpperCase()}</span></td>
    <td data-label="Attachment">{(hw.homework_files?.length||hw.drive_file_id||hw.file_url)?<div style={{display:'flex',flexDirection:'column',gap:'6px',alignItems:'flex-start'}}>{(hw.homework_files||[]).map(f=><button key={f.id} className="secondary" onClick={()=>openDriveFile('homework_file',f.id,f.file_name,f.file_mime)}>{f.file_name} <ExternalLink size={13}/></button>)}{hw.drive_file_id?<button className="secondary" onClick={()=>openDriveFile('homework',hw.id,hw.file_name,hw.file_mime)}>Open <ExternalLink size={13}/></button>:hw.file_url?<a href={hw.file_url} target="_blank" rel="noreferrer">Open <ExternalLink size={13}/></a>:null}</div>:'—'}</td>
    <td data-label={isTutor?'Submission':'Your work'}>{sub?.drive_file_id&&<button className="secondary" onClick={()=>openDriveFile('submission',sub.id,sub.file_name,sub.file_mime)}>View file <ExternalLink size={13}/></button>}
      {!isTutor&&reviewed&&<small className="lockednote">Reviewed · locked</small>}
      {!isTutor&&!reviewed&&<label className="upload"><Upload size={14}/>{uploading?'Uploading…':sub?'Replace':'Upload'}<input type="file" accept={FILE_ACCEPT} onChange={e=>{const f=e.target.files?.[0];e.target.value='';submitWork(hw,f)}}/></label>}
      {isTutor&&!sub&&'—'}</td>
    {!isTutor&&<td data-label="Feedback">{sub?.feedback||'—'}</td>}
    {isTutor&&<td data-label="Actions">{sub?<small className="lockednote">Submitted</small>:<div className="rowactions"><button className="secondary" onClick={()=>setEditHw({id:hw.id,title:hw.title,description:hw.description||'',due_date:hw.due_date||''})}>Edit</button><button className="secondary danger" onClick={()=>deleteHomework(hw)}>Delete</button></div>}</td>}
  </tr>})}
  </tbody></table></div><Pager page={pg} pages={pages} total={rows.length} onChange={setHwPage}/></>:<Empty text="No homework to show."/>})()}</>}
  {tab==='students'&&<>{(()=>{const pend=students.filter(st=>!isApproved(st)),ok=students.filter(isApproved)
  return <>{pend.length>0&&<><div className="sectionhead"><h2>Waiting for approval</h2></div><div className="card">{pend.map(st=><div className="studentrow" key={st.id}><span className="avatar">S</span><div><b>{st.full_name||'Student'}</b><p>{st.email}</p>{(st.child_name||st.grade||st.learning_needs)&&<p>Child: {st.child_name||'—'}{st.grade?` · ${st.grade}`:''}{st.learning_needs?` · ${st.learning_needs}`:''}</p>}</div><div className="rowactions"><button onClick={()=>approveStudent(st)} disabled={busy}>Approve</button><button className="secondary danger" onClick={()=>declineStudent(st)} disabled={busy}>Decline</button></div></div>)}</div></>}
  <div className="sectionhead"><h2>Your students</h2></div><div className="card">{ok.length?ok.map(st=><div className="studentrow" key={st.id}><span className="avatar">S</span><div><b>{st.full_name||'Student'}</b><p>{st.email}</p></div></div>):<Empty text="Approved students appear here."/>}</div></>})()}</>}
  {tab==='reviews'&&<><div className="sectionhead"><h2>Student submissions</h2></div>
  <div className="toolbar"><Chips value={subFilter} onChange={v=>{setSubFilter(v);setSubPage(0)}} options={[['all','All'],['pending','Needs review'],['done','Reviewed']]}/><input className="search" placeholder="Search student or homework…" value={subSearch} onChange={e=>{setSubSearch(e.target.value);setSubPage(0)}}/></div>
  {(()=>{const q=subSearch.trim().toLowerCase()
  const latest=subs.filter((x,i)=>subs.findIndex(y=>y.homework_id===x.homework_id)===i).filter(x=>(subFilter==='all'||(subFilter==='done')===!!x.reviewed_at)&&(!q||`${x.homework?.title||''} ${x.profiles?.full_name||''} ${x.profiles?.email||''}`.toLowerCase().includes(q))).sort((a,b)=>(!!a.reviewed_at)-(!!b.reviewed_at))
  const pages=Math.max(1,Math.ceil(latest.length/PAGE_SIZE)),pg=Math.min(subPage,pages-1),shown=latest.slice(pg*PAGE_SIZE,(pg+1)*PAGE_SIZE)
  return latest.length?<><div className="tablewrap"><table className="dtable"><thead><tr><th>Student</th><th>Homework</th><th>Submitted</th><th>File</th><th>Status</th><th>Feedback</th></tr></thead><tbody>
  {shown.map(x=><tr key={x.id}>
    <td data-label="Student">{x.profiles?.full_name||x.profiles?.email||'Student'}</td>
    <td data-label="Homework"><b>{x.homework?.title||'Homework'}</b></td>
    <td data-label="Submitted">{new Date(x.submitted_at).toLocaleDateString()}</td>
    <td data-label="File">{x.drive_file_id?<button className="secondary" onClick={()=>openDriveFile('submission',x.id,x.file_name,x.file_mime)}>View file <ExternalLink size={13}/></button>:x.file_url?<a href={x.file_url} target="_blank" rel="noreferrer">View file</a>:'—'}</td>
    <td data-label="Status"><span className={`tag${x.reviewed_at?' done':''}`}>{x.reviewed_at?'REVIEWED':'NEEDS REVIEW'}</span></td>
    <td data-label="Feedback">{x.reviewed_at?<><span>{x.feedback}</span><small className="lockednote">Sent {new Date(x.reviewed_at).toLocaleDateString()} · locked</small></>:<><textarea placeholder="Write feedback…" value={feedback[x.id]??''} onChange={e=>setFeedback({...feedback,[x.id]:e.target.value})}/><button onClick={()=>saveFeedback(x)}>Send feedback</button></>}</td>
  </tr>)}
  </tbody></table></div><Pager page={pg} pages={pages} total={latest.length} onChange={setSubPage}/></>:<Empty text="No submissions to show."/>})()}</>}
  {tab==='feedback'&&isTutor&&<AdminFeedback supabase={supabase}/>}
  </main>
  <nav className="bottomnav" aria-label="Main">{nav.map(([id,label,Icon])=><button key={id} className={tab===id?'active':''} onClick={()=>{setTab(id);window.scrollTo({top:0})}}><span className="navicon"><Icon size={22}/>{badges[id]>0&&<em className="badge">{badges[id]}</em>}</span><span className="navtext">{label}</span></button>)}</nav>
  {showClass&&<Modal title="Schedule a class" close={()=>setShowClass(false)}><form onSubmit={addClass}><label>Class title<input required value={classForm.title} onChange={e=>setClassForm({...classForm,title:e.target.value})} placeholder="e.g. Grade 6 Mathematics"/></label><label>Date and time<input required type="datetime-local" min={toLocalInput(new Date())} value={classForm.starts_at} onChange={e=>setClassForm({...classForm,starts_at:e.target.value})}/></label>{!demo&&<label>Student<select required value={classForm.student_email} onChange={e=>setClassForm({...classForm,student_email:e.target.value})}><option value="">{students.filter(isApproved).length?'Select a student…':'No approved students yet'}</option>{students.filter(isApproved).map(st=><option key={st.id} value={st.email}>{st.full_name?`${st.full_name} (${st.email})`:st.email}</option>)}</select></label>}<label>Lesson duration<select value={classForm.duration_minutes} onChange={e=>setClassForm({...classForm,duration_minutes:e.target.value})}><option value="30">30 minutes</option><option value="45">45 minutes</option><option value="60">60 minutes</option><option value="90">90 minutes</option><option value="120">2 hours</option></select></label><p className="hint">A Google Calendar event and a unique Google Meet link will be created automatically. The student will receive a calendar invitation by email.</p><button type="submit" disabled={busy || (!demo && !calendarConnected)}>{busy?'Creating…':'Create class & Meet link'}</button>{!demo&&!calendarConnected&&<p className="hint">Connect Google Calendar using the button at the top of the dashboard first.</p>}</form></Modal>}
  {showHw&&<Modal title="Create homework" close={closeHw}><form onSubmit={addHomework}><label>Assignment title<input required value={hwForm.title} onChange={e=>setHwForm({...hwForm,title:e.target.value})} placeholder="e.g. Fractions worksheet"/></label><label>Instructions<textarea required value={hwForm.description} onChange={e=>setHwForm({...hwForm,description:e.target.value})} placeholder="Explain what the student needs to complete…"/></label><label>Due date<input type="date" value={hwForm.due_date} onChange={e=>setHwForm({...hwForm,due_date:e.target.value})}/></label>{!demo&&<label>Student<select required value={hwForm.student_email} onChange={e=>setHwForm({...hwForm,student_email:e.target.value})}><option value="">{students.filter(isApproved).length?'Select a student…':'No approved students yet'}</option>{students.filter(isApproved).map(st=><option key={st.id} value={st.email}>{st.full_name?`${st.full_name} (${st.email})`:st.email}</option>)}</select></label>}<label>Attach files (optional)<input type="file" multiple accept={FILE_ACCEPT} onChange={e=>{const picked=Array.from(e.target.files||[]);e.target.value='';if(!picked.length)return;const next=[...hwFiles,...picked];const p=validateFiles(next);if(p){setHwFileError(p);return}setHwFileError('');setHwFiles(next)}}/></label>{hwFiles.length>0&&<ul style={{margin:'6px 0',paddingLeft:'18px'}}>{hwFiles.map((f,i)=><li key={f.name+i}>{f.name} <button type="button" className="textbtn" onClick={()=>{setHwFiles(hwFiles.filter((_,j)=>j!==i));setHwFileError('')}}>Remove</button></li>)}</ul>}<p className="hint">PDF, Word, PowerPoint, JPG or PNG · up to {MAX_FILES} files · max {MAX_FILE_MB} MB each · saved to your Google Drive</p>{hwFileError&&<p className="hint" style={{color:'#b3261e'}}>{hwFileError}</p>}<button type="submit" disabled={busy}>{busy?'Publishing…':'Publish homework'}</button></form></Modal>}
  {showMenu&&<Modal title="Account" close={()=>setShowMenu(false)}><div className="sheetlist"><div className="sheetuser"><span className="avatar">{isTutor?'T':'S'}</span><div><b>{profile?.full_name||session?.user?.email||(demo?'Demo Tutor':'Student')}</b><small>{displayRole}{isTutor&&calendarEmail?` · ${calendarEmail}`:''}</small></div></div>{!demo&&<button className="secondary" onClick={()=>{setShowMenu(false);loadData()}}>Refresh</button>}{isTutor&&!demo&&<button className="secondary" onClick={connectGoogleCalendar} disabled={connectingCalendar}>{calendarConnected?'Reconnect Google (Calendar, Drive, Email)':'Connect Google'}</button>}<button className="secondary" onClick={()=>{setShowMenu(false);navigate('home')}}>Visit public website</button>{!demo&&<button className="secondary danger" onClick={()=>{setShowMenu(false);signOut()}}><LogOut size={16}/> Sign out</button>}<p className="hint">Tip: add this app to your home screen. iPhone: Share, then Add to Home Screen. Android: browser menu, then Install app.</p></div></Modal>}
  {reschedule&&<Modal title="Reschedule class" close={()=>setReschedule(null)}><form onSubmit={saveReschedule}><p className="hint"><b>{reschedule.title}</b></p><label>New date and time<input required type="datetime-local" min={toLocalInput(new Date())} value={reschedule.starts_at} onChange={e=>setReschedule({...reschedule,starts_at:e.target.value})}/></label><label>Lesson duration<select value={reschedule.duration_minutes} onChange={e=>setReschedule({...reschedule,duration_minutes:e.target.value})}><option value="30">30 minutes</option><option value="45">45 minutes</option><option value="60">60 minutes</option><option value="90">90 minutes</option><option value="120">120 minutes</option></select></label><p className="hint">Google Calendar sends the student an updated invitation. The Meet link stays the same.</p><button type="submit" disabled={busy}>{busy?'Saving…':'Save new time'}</button></form></Modal>}
  {editHw&&<Modal title="Edit homework" close={()=>setEditHw(null)}><form onSubmit={saveHwEdit}><label>Assignment title<input required value={editHw.title} onChange={e=>setEditHw({...editHw,title:e.target.value})}/></label><label>Instructions<textarea value={editHw.description} onChange={e=>setEditHw({...editHw,description:e.target.value})}/></label><label>Due date<input type="date" value={editHw.due_date} onChange={e=>setEditHw({...editHw,due_date:e.target.value})}/></label><button type="submit" disabled={busy}>{busy?'Saving…':'Save changes'}</button></form></Modal>}
  </div>
}

function MarketingPage({page,navigate}){
  const privacy=page==='privacy', terms=page==='terms', legal=privacy||terms
  const goTo=(id)=>{ const scroll=()=>document.getElementById(id)?.scrollIntoView({behavior:'smooth'}); if(legal){navigate('home');setTimeout(scroll,100)}else scroll() }
  return <div className="public-site">
    <header className="public-nav">
      <button className="public-brand" onClick={()=>navigate('home')}><span className="brand-mark"><GraduationCap size={23}/></span><span>Harleen Tutoring Portal</span></button>
      <nav className="public-links">
        <button onClick={()=>navigate('home')}>Home</button>
		<button onClick={()=>goTo('testimonials')}>Reviews</button>
        <button onClick={()=>goTo('enquiry')}>Contact</button>
        <button onClick={()=>navigate('privacy')}>Privacy</button>
        <button onClick={()=>navigate('terms')}>Terms</button>
      </nav>
      <button className="learn-button" onClick={()=>navigate('register')}>Register</button><button className="portal-button" onClick={()=>navigate('portal')}>Login to Portal <ArrowRight size={16}/></button>
    </header>
    {!legal ? <main>
      <section className="hero-section">
        <div className="hero-copy">
          <span className="hero-kicker"><span className="kicker-dot"></span> A simpler way to stay connected</span>
          <h1>Great learning happens when everyone is <span>in sync.</span></h1>
          <p className="hero-description">Harleen Tutoring Portal brings tutors and students together with a shared space for lessons, assignments, submissions and feedback.</p>
          <div className="hero-actions"><button className="portal-button hero-cta" onClick={()=>navigate('register')}>Register your child <ArrowRight size={17}/></button><button className="learn-button" onClick={()=>navigate('portal')}>Login to Portal</button><button className="learn-button" onClick={()=>document.getElementById('daily-quiz')?.scrollIntoView({behavior:'smooth'})}>Today's quiz</button><button className="learn-button" onClick={()=>document.getElementById('how-it-works')?.scrollIntoView({behavior:'smooth'})}>See how it works</button></div>
          <div className="hero-proof"><CheckCircle2 size={16}/> One organized place for your learning journey</div>
        </div>
        <div className="hero-visual">
          <div className="visual-orbit orbit-one"></div><div className="visual-orbit orbit-two"></div>
          <div className="visual-card main-visual-card">
            <div className="visual-card-head"><span className="visual-dot"></span><span>YOUR LEARNING SPACE</span><span className="visual-menu">•••</span></div>
            <div className="visual-welcome">Welcome back!</div><div className="visual-subtitle">Your next steps, all in one place.</div>
            <div className="visual-stat-row"><div className="visual-stat"><CalendarDays/><b>Classes</b><small>Stay on schedule</small></div><div className="visual-stat"><BookOpen/><b>Homework</b><small>Keep learning</small></div></div>
            <div className="visual-task"><span className="task-icon"><ClipboardCheck size={17}/></span><span><b>Learning progress</b><small>Assignments and feedback</small></span><CheckCircle2 className="task-check"/></div>
          </div>
          <div className="floating-note note-top"><span className="note-icon"><Users size={17}/></span><span><b>Connected learning</b><small>Tutor + student</small></span></div>
          <div className="floating-note note-bottom"><span className="note-icon note-purple"><MessageSquare size={17}/></span><span><b>Helpful feedback</b><small>Keep improving</small></span></div>
        </div>
      </section>
      <DailyQuiz supabase={supabase}/>
      <section className="feature-section" id="features">
        <div className="section-intro"><span className="section-kicker">MADE FOR LEARNING</span><h2>Everything you need to keep lessons moving.</h2><p>Simple tools help tutors organize their teaching and help students know what comes next.</p></div>
        <div className="feature-grid">
          <article className="feature-card"><span className="feature-icon blue"><CalendarDays/></span><h3>Class scheduling</h3><p>Keep upcoming sessions and lesson details easy to find in one shared portal.</p></article>
          <article className="feature-card"><span className="feature-icon violet"><ClipboardCheck/></span><h3>Homework sharing</h3><p>Share assignments and due dates so students can stay focused between lessons.</p></article>
          <article className="feature-card"><span className="feature-icon teal"><Upload/></span><h3>Work submissions</h3><p>Students can submit completed work for their tutor to review.</p></article>
          <article className="feature-card"><span className="feature-icon amber"><MessageSquare/></span><h3>Personal feedback</h3><p>Keep tutor feedback connected to the work it is about.</p></article>
        </div>
      </section>
      <section className="how-section" id="how-it-works">
        <div className="section-intro"><span className="section-kicker">HOW IT WORKS</span><h2>A clear path from lesson to progress.</h2></div>
        <div className="steps-grid"><div className="step"><span>01</span><h3>Sign in</h3><p>Access your Harleen Tutoring Portal account through the secure portal.</p></div><div className="step"><span>02</span><h3>Stay organized</h3><p>View classes, assignments and learning updates in one place.</p></div><div className="step"><span>03</span><h3>Keep progressing</h3><p>Submit work, receive feedback and prepare for the next lesson.</p></div></div>
        <div className="bottom-cta"><div><span className="section-kicker">READY WHEN YOU ARE</span><h2>Your learning space is just a click away.</h2></div><button className="portal-button" onClick={()=>navigate('portal')}>Login to Portal <ArrowRight size={16}/></button></div>
      </section>
	  <TestimonialSlider supabase={supabase}/>
      <EnquiryForm supabase={supabase}/>
    </main> : <main className="legal-main">
      <div className="legal-heading"><span className="section-kicker">HARLEEN TUTORING PORTAL</span><h1>{privacy?'Privacy Policy':'Terms of Service'}</h1><p>{privacy?'How information is handled when you use Harleen Tutoring Portal.':'The basic terms for accessing and using the Harleen Tutoring Portal platform.'}</p><small>Last updated: November 20, 2026 · Draft for review</small></div>
      {privacy?<PrivacyContent/>:<TermsContent/>}
      <div className="legal-callout"><ShieldCheck size={22}/><p><b>Questions about this document?</b><br/>Contact the Harleen Tutoring Portal operator using the support contact provided to you when you registered. Replace this instruction with a monitored support email before public launch.</p></div>
      <button className="portal-button legal-login" onClick={()=>navigate('portal')}>Login to Portal <ArrowRight size={16}/></button>
    </main>}
    <footer className="public-footer"><div className="footer-top"><button className="public-brand footer-brand" onClick={()=>navigate('home')}><span className="brand-mark"><GraduationCap size={22}/></span><span>Harleen Tutoring Portal</span></button><p>Helping tutors and students stay connected.</p><button className="footer-login" onClick={()=>navigate('portal')}>Login to Portal <ArrowRight size={15}/></button></div><div className="footer-bottom"><span>© {new Date().getFullYear()} Harleen Tutoring Portal. All rights reserved.</span><div><button onClick={()=>navigate('privacy')}>Privacy Policy</button><button onClick={()=>navigate('terms')}>Terms of Service</button></div></div></footer>
  </div>
}

function PrivacyContent(){return <article className="legal-content">
  <p className="legal-notice">This is a starter policy based on the features visible in the current Harleen Tutoring Portal application. The operator must confirm actual data flows, hosting arrangements, Google OAuth scopes, retention periods and contact details before publishing it as a final policy.</p>
  <h2>1. About this policy</h2><p>This Privacy Policy explains how Harleen Tutoring Portal (“we”, “us” or “the platform”) may collect, use, disclose and protect information when tutors and students use the website and learning portal.</p>
  <h2>2. Information we handle</h2><p>Depending on how you use the platform, information may include:</p><ul><li>Account email and authentication information managed through Supabase.</li><li>Profile information such as name and account role (tutor or student).</li><li>Learning information such as class titles, scheduled dates, tutor-student associations, homework instructions, due dates and feedback.</li><li>Files uploaded as homework submissions and related file references.</li><li>Information associated with Google Calendar integration, if you choose to connect a Google account.</li><li>Basic technical information that may be recorded by the website host or service providers.</li></ul>
  <h2>3. How information is used</h2><p>Information is used to create and manage accounts, display the appropriate portal, organize lessons, share assignments, receive submitted work, provide feedback, support Google Calendar features, maintain platform security and respond to support requests.</p>
  <h2>4. Google Calendar and Drive</h2><p>Homework files uploaded through the platform are stored in the tutor’s Google Drive and made available only to the tutor and the student concerned through the portal.</p><p>If you connect Google Calendar, Google may ask you to authorize the permissions displayed during consent. Google information should be used only for the features and purposes described at authorization, such as calendar scheduling or meeting functions. You can review or revoke third-party access in your Google Account settings. This section must be checked against the exact OAuth scopes and token-handling implementation before launch.</p>
  <h2>5. Service providers and sharing</h2><p>Information may be processed by providers supporting the platform, including Supabase for authentication and the database, Google Drive (the tutor’s account) for homework files, Google for services you authorize, and the website hosting provider. Relevant learning information may be visible to the tutor or student involved in that tutoring relationship. The operator must confirm its actual practices and applicable legal obligations.</p>
  <h2>6. Security and retention</h2><p>The platform uses service providers and measures intended to protect information, but no online service can guarantee absolute security. The operator should define and publish specific retention, backup and deletion procedures before public launch.</p>
  <h2>7. Your choices and requests</h2><p>You may request access to, correction of or deletion of personal information by contacting the Harleen Tutoring Portal operator. Some information may need to be retained where required by law or for legitimate recordkeeping. You can choose not to connect Google Calendar, although calendar-related features may then be unavailable.</p>
  <h2>8. Children and student accounts</h2><p>Where school-age students use Harleen Tutoring Portal, a parent or legal guardian should review the service and provide any consent required by applicable law. Users should avoid entering unnecessary sensitive information about a student. The operator must establish age-appropriate account, consent and safeguarding practices before accepting accounts from minors.</p>
  <h2>9. Changes and contact</h2><p>We may update this policy as the platform changes. The updated version will be posted here with a revised date. Before launch, add the responsible legal entity or individual and a real, monitored contact method.</p>
</article>}

function TermsContent(){return <article className="legal-content">
  <p className="legal-notice">This is a general starter template, not legal advice. The Harleen Tutoring Portal operator must review it, identify the service provider, set fees and cancellation rules, and obtain appropriate legal advice before relying on it.</p>
  <h2>1. Agreement and eligibility</h2><p>These Terms apply to access to and use of Harleen Tutoring Portal. By using the platform, you agree to these terms. If you are under the age of majority where you live, a parent or legal guardian must review and agree to the terms on your behalf where required by law.</p>
  <h2>2. What Harleen Tutoring Portal provides</h2><p>Harleen Tutoring Portal provides online tools that may help tutors and students organize class schedules, share homework, submit completed work and exchange feedback. Features may change over time. Harleen Tutoring Portal is a coordination tool and does not guarantee educational outcomes.</p>
  <h2>3. Accounts and responsibilities</h2><ul><li>Provide accurate account information and keep sign-in credentials confidential.</li><li>Use only your assigned account and promptly report suspected unauthorized access.</li><li>Do not impersonate another person, access another user’s information or interfere with the platform.</li><li>Tutors are responsible for appropriate permission to add students and share learning materials.</li><li>Students and guardians must submit only materials they are permitted to share.</li></ul>
  <h2>4. Tutoring arrangements</h2><p>Fees, refunds, cancellations, rescheduling, attendance and tutoring communications are arrangements between the tutor and student or parent/guardian, unless the operator states otherwise in a separate written agreement. Harleen Tutoring Portal does not guarantee a tutor’s qualifications, availability or suitability unless explicitly stated.</p>
  <h2>5. User content</h2><p>You remain responsible for content you submit, including homework files and learning materials. You must have the rights and permissions needed to upload it. You allow the operator to host, store, display and process that content as reasonably necessary to provide the platform.</p>
  <h2>6. Acceptable use</h2><p>You must not use Harleen Tutoring Portal for unlawful, harmful, harassing, fraudulent or misleading activity; upload malicious code; bypass access controls; disrupt the service; or misuse another person’s personal information. Access may be restricted where reasonably necessary to protect users or the service.</p>
  <h2>7. Third-party services</h2><p>Harleen Tutoring Portal may rely on services such as Supabase, Google Calendar and website hosting providers. Those services may have their own terms and privacy policies. Dependent features may be affected by third-party availability or changes.</p>
  <h2>8. Availability and disclaimers</h2><p>The platform is provided on an “as available” basis. To the extent permitted by applicable law, the operator does not warrant uninterrupted or error-free operation or guarantee a particular learning result. Nothing here limits rights that cannot legally be excluded.</p>
  <h2>9. Suspension and termination</h2><p>You may stop using the platform at any time. The operator may suspend or terminate access for a breach of these terms, security concerns or discontinuation of the service, subject to applicable law. The operator should provide a clear account-closure and data-handling process.</p>
  <h2>10. Changes and governing law</h2><p>These terms may be updated by posting a revised version. The operator must specify the governing jurisdiction and dispute process before launch. If a provision is unenforceable, the remaining provisions continue to apply to the extent permitted by law.</p>
  <h2>11. Contact</h2><p>For questions, contact the Harleen Tutoring Portal operator using the support contact provided when you registered. Add a real, monitored support email and the operator’s legal name here before public launch.</p>
</article>}

function Pager({page,pages,total,onChange}){return pages>1?<div className="pager"><span>{total} items · Page {page+1} of {pages}</span><div><button className="secondary" disabled={page===0} onClick={()=>onChange(page-1)}>Previous</button><button className="secondary" disabled={page>=pages-1} onClick={()=>onChange(page+1)}>Next</button></div></div>:null}
function Chips({value,onChange,options}){return <div className="chips">{options.map(([id,label])=><button key={id} className={value===id?'active':''} onClick={()=>onChange(id)}>{label}</button>)}</div>}
const classEnd=(c)=>new Date(c.starts_at).getTime()+(Number(c.duration_minutes)||60)*60000
function Stat({label,value,icon}){return <div className="stat"><div className="staticon">{icon}</div><div><strong>{value}</strong><span>{label}</span></div></div>}
function ClassList({classes,now=Date.now(),isTutor=false,onReschedule,onCancel}){return <div className="cards">{classes.map(c=>{const cancelled=c.meeting_status==='cancelled',ended=cancelled||classEnd(c)<=now,live=!ended&&new Date(c.starts_at).getTime()<=now;return <article className={`card classcard${ended?' ended':''}`} key={c.id}><div className="datebox"><b>{new Date(c.starts_at).toLocaleDateString(undefined,{day:'2-digit'})}</b><span>{new Date(c.starts_at).toLocaleDateString(undefined,{month:'short'})}</span></div><div className="classinfo"><h3>{c.title}</h3><p><Clock size={14}/> {new Date(c.starts_at).toLocaleString()}</p>{c.profiles?.full_name&&<p>{c.profiles.full_name}</p>}</div>{ended?<span className={`tag${cancelled?' bad':' done'}`}>{cancelled?'CANCELLED':'COMPLETED'}</span>:c.meet_url?<>{live&&<span className="tag done">LIVE NOW</span>}<a className="join" href={c.meet_url} target="_blank" rel="noreferrer">Join Meet <ExternalLink size={14}/></a></>:c.meeting_status==='pending'?<span className="muted small">Meet link is being generated…</span>:null}{isTutor&&!ended&&<div className="classactions"><button className="secondary" onClick={()=>onReschedule(c)}>Reschedule</button><button className="secondary danger" onClick={()=>onCancel(c)}>Cancel</button></div>}</article>})}{!classes.length&&<Empty text="No classes scheduled yet."/>}</div>}
function Empty({text}){return <div className="empty"><CalendarDays size={28}/><p>{text}</p></div>}
function Modal({title,close,children}){return <div className="overlay" onMouseDown={e=>e.target===e.currentTarget&&close()}><section className="modal"><div className="modalhead"><h2>{title}</h2><button className="iconbtn" onClick={close}>×</button></div>{children}</section></div>}
createRoot(document.getElementById('root')).render(<App/>)
if('serviceWorker' in navigator && import.meta.env.PROD){window.addEventListener('load',()=>{navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(()=>{})})}
