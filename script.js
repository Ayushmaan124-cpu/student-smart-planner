// Utilities
const $ = id => document.getElementById(id);
const readJSON = (k, def=[]) => JSON.parse(localStorage.getItem(k) || JSON.stringify(def));
const writeJSON = (k, v) => localStorage.setItem(k, JSON.stringify(v));
let lastUploaded = null;

// Navigation
function showSection(id) {
  document.querySelectorAll(".section").forEach(s => s.classList.remove("active"));
  $(id).classList.add("active");
  loadDashboard();
}

// ---------- STREAK ----------
function incrementStreak() {
  let streak = parseInt(localStorage.getItem("streak")||"0");
  streak++;
  localStorage.setItem("streak", streak);
  $("streakCount").innerText = streak;
}
function loadStreak() { $("streakCount").innerText = localStorage.getItem("streak")||"0"; }

// ---------- DASHBOARD ----------
function loadDashboard() {
  $("cardTasks").innerText = readJSON("tasks").filter(t=>!t.completed).length;
  $("cardAssignments").innerText = readJSON("assignments").length;
  $("cardNotes").innerText = readJSON("notes").length;
  let modules = readJSON("modules"); let total=0,done=0;
  modules.forEach(m=>{ total+=m.tasks.length; done+=m.tasks.filter(t=>t.completed).length });
  $("cardModules").innerText = total?Math.round(done/total*100)+"%":"0%";
  loadStreak();
}

// ---------- TASKS ----------
function addTask(){
  let tasks = readJSON("tasks");
  tasks.push({text:$("taskInput").value,priority:$("taskPriority").value,completed:false});
  writeJSON("tasks",tasks); $("taskInput").value=""; loadTasks(); loadDashboard();
}
function loadTasks(){
  let list=$("taskList"); list.innerHTML="";
  readJSON("tasks").forEach((t,i)=>{
    let li=document.createElement("li");
    li.innerHTML=`<input type="checkbox" ${t.completed?"checked":""} onchange="toggleTask(${i})"> ${t.text} [${t.priority}] <button onclick="deleteTask(${i})">❌</button>`;
    list.appendChild(li);
  });
}
function toggleTask(i){ let tasks=readJSON("tasks"); tasks[i].completed=!tasks[i].completed; writeJSON("tasks",tasks); loadTasks(); loadDashboard(); }
function deleteTask(i){ let tasks=readJSON("tasks"); tasks.splice(i,1); writeJSON("tasks",tasks); loadTasks(); loadDashboard(); }

// ---------- ASSIGNMENTS ----------
function addAssignment(){
  let arr=readJSON("assignments");
  arr.push({sub:$("assignmentSubject").value,title:$("assignmentTitle").value,due:$("assignmentDue").value,status:"Pending"});
  writeJSON("assignments",arr); $("assignmentSubject").value=$("assignmentTitle").value=$("assignmentDue").value=""; loadAssignments(); loadDashboard();
}
function loadAssignments(){
  let tb=$("assignmentTable").querySelector("tbody"); tb.innerHTML="";
  readJSON("assignments").forEach((a,i)=>{
    let tr=document.createElement("tr");
    tr.innerHTML=`<td>${a.sub}</td><td>${a.title}</td><td>${a.due}</td><td>${a.status}</td>
    <td><button onclick="toggleAssignment(${i})">Toggle</button> <button onclick="deleteAssignment(${i})">❌</button></td>`;
    tb.appendChild(tr);
  });
}
function toggleAssignment(i){ let arr=readJSON("assignments"); arr[i].status=arr[i].status==="Pending"?"Done":"Pending"; writeJSON("assignments",arr); loadAssignments(); }
function deleteAssignment(i){ let arr=readJSON("assignments"); arr.splice(i,1); writeJSON("assignments",arr); loadAssignments(); loadDashboard(); }

// ---------- MODULES ----------
function addModule(){ let m=readJSON("modules"); m.push({name:$("moduleName").value,tasks:[]}); writeJSON("modules",m); $("moduleName").value=""; loadModules(); loadDashboard();}
function loadModules(){
  let c=$("modulesContainer"); c.innerHTML="";
  readJSON("modules").forEach((m,mi)=>{
    let div=document.createElement("div");
    div.innerHTML=`<b>${m.name}</b> (${m.tasks.length} tasks) <button onclick="deleteModule(${mi})">❌</button>`;
    c.appendChild(div);
  });
}
function deleteModule(i){ let m=readJSON("modules"); m.splice(i,1); writeJSON("modules",m); loadModules(); loadDashboard(); }

// ---------- NOTES ----------
function addNote(){ let n=readJSON("notes"); n.push({sub:$("noteSubject").value,title:$("noteTitle").value,content:$("noteContent").value}); writeJSON("notes",n); $("noteSubject").value=$("noteTitle").value=$("noteContent").value=""; loadNotes(); loadDashboard();}
function loadNotes(){
  let c=$("notesContainer"); c.innerHTML="";
  readJSON("notes").forEach((n,i)=>{
    let div=document.createElement("div");
    div.innerHTML=`<b>${n.sub} - ${n.title}</b><p>${n.content}</p><button onclick="deleteNote(${i})">❌</button>`;
    c.appendChild(div);
  });
}
function deleteNote(i){ let n=readJSON("notes"); n.splice(i,1); writeJSON("notes",n); loadNotes(); loadDashboard();}
function downloadAllNotes(){ let n=readJSON("notes"); let blob=new Blob([JSON.stringify(n,null,2)],{type:"text/plain"}); let a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download="notes.txt"; a.click(); }

// ---------- LIBRARY (TXT, PDF, DOCX) ----------
$("fileInput").addEventListener("change",e=>handleFile(e.target.files));
function handleFile(files){
  let f=files[0]; if(!f) return; let lib=readJSON("library");
  let entry={name:f.name,type:f.type,uploaded:new Date().toISOString()};
  if(f.type==="text/plain"||f.name.endsWith(".txt")){
    let r=new FileReader(); r.onload=e=>{entry.text=e.target.result; saveEntry(entry,lib)}; r.readAsText(f);
  } else if(f.type==="application/pdf"||f.name.endsWith(".pdf")){
    let r=new FileReader(); r.onload=e=>{
      pdfjsLib.getDocument(new Uint8Array(e.target.result)).promise.then(pdf=>{
        let text=""; let ps=[];
        for(let i=1;i<=pdf.numPages;i++){ ps.push(pdf.getPage(i).then(pg=>pg.getTextContent().then(tc=>{text+=tc.items.map(t=>t.str).join(" ")+"\n";})))}
        Promise.all(ps).then(()=>{entry.text=text; saveEntry(entry,lib)});
      });
    }; r.readAsArrayBuffer(f);
  } else if(f.type.includes("word")||f.name.endsWith(".docx")){
    let r=new FileReader(); r.onload=e=>{
      mammoth.extractRawText({arrayBuffer:e.target.result}).then(res=>{entry.text=res.value; saveEntry(entry,lib)});
    }; r.readAsArrayBuffer(f);
  } else alert("Unsupported file type");
}
function saveEntry(entry,lib){ lib.push(entry); writeJSON("library",lib); lastUploaded=entry; loadLibrary(); alert(entry.name+" uploaded!");}
function loadLibrary(){
  let c=$("libraryList"); c.innerHTML="";
  readJSON("library").forEach((f,i)=>{
    let div=document.createElement("div");
    div.innerHTML=`<b>${f.name}</b> <button onclick="useLibrary(${i})">Use</button>`;
    c.appendChild(div);
  });
}
function useLibrary(i){ lastUploaded=readJSON("library")[i]; alert("Selected "+lastUploaded.name); }

// ---------- PRACTICE ----------
$("practiceSource").addEventListener("change",()=>{$("manualText").classList.toggle("hidden",$("practiceSource").value!=="manual")});
function generatePractice(){
  let src=$("practiceSource").value; let text="";
  if(src==="lastFile"){ if(!lastUploaded||!lastUploaded.text)return alert("Upload file first"); text=lastUploaded.text }
  else if(src==="notes"){ text=readJSON("notes").map(n=>n.sub+" - "+n.title+"\n"+n.content).join("\n") }
  else text=$("manualText").value;
  if(!text)return;
  let mode=document.querySelector("input[name='mode']:checked").value;
  $("practiceOutput").innerHTML= mode==="summary"? "<h3>Summary</h3><p>"+simpleSummary(text).join("<br>")+"</p>" : "<h3>Quiz</h3>"+simpleQuiz(text).join("<br>");
}
function simpleSummary(t){return t.split(".").slice(0,5)}
function simpleQuiz(t){return t.split(".").slice(0,5).map(s=>"Q: "+s.replace(/\b(\w{6,})\b/,"_____"))}
function downloadPractice(){let out=$("practiceOutput").innerText; let a=document.createElement("a"); a.href=URL.createObjectURL(new Blob([out],{type:"text/plain"})); a.download="practice.txt"; a.click();}

// ---------- INIT ----------
window.onload=()=>{loadTasks();loadAssignments();loadModules();loadNotes();loadLibrary();loadDashboard();}
