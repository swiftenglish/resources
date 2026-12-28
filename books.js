/* Swift Books: consumes only the verified, unlocked catalogue. */
function safeDrive(value){
 if(typeof value!=="string"||/[\s\\<>"']/u.test(value))return "";
 return /^https:\/\/(?:drive\.google\.com|docs\.google\.com)\/(?:drive\/folders|file\/d|document\/d|spreadsheets\/d|presentation\/d)\/[A-Za-z0-9_-]+(?:\/[^?#]*)?(?:\?[^#]*)?(?:#.*)?$/u.test(value)?value:"";
}

function previewUrl(value){
 const url=safeDrive(value);if(!url)return "";const m=url.match(/^https:\/\/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]+)(?:[/?#]|$)/);if(!m)return "";const key=url.match(/[?&]resourcekey=([A-Za-z0-9_-]+)(?:[&#]|$)/);return "https://drive.google.com/file/d/"+m[1]+"/preview"+(key?"?resourcekey="+key[1]:"");
}

function bookIdentity(row){
 const title=String(row.title||""),level=String(row.level||"").toUpperCase().match(/^[ABC][12]/)?.[0];
 if(!["A2","B1","B2","C1","C2"].includes(level))return null;
 const series=/ready\s+for\s+c2/i.test(title)?"Ready for C2":/\bcompact\b/i.test(title)?"Compact":/\bcomplete\b/i.test(title)?"Complete":/\btrainer\b/i.test(title)?"Trainer":"";
 if(!series)return null;
 const schools=/\bschools\b|\bfS\b/i.test(title)||/FS$/i.test(String(row.level));
 const n=series==="Trainer"?(title.match(/\btrainer\s*(?:for\s+schools\s*|schools\s*)?([123])\b/i)?.[1]||(/orange book/i.test(title)&&level==="C1"?"1":"")):"";
 const ed=title.match(/\b([1-9])\s*(?:st|nd|rd|th)\s*(?:ed(?:ition)?\.?)?/i)?.[1]||title.match(/\b([1-9])\s*ed(?:ition)?\b/i)?.[1]||"";
 const spec=/2015\s*spec/i.test(title)?"2015 specification":/revised exam/i.test(title)?"Revised exam":"";
 const yearEdition=title.match(/\b(20\d{2})\s+edition\b/i)?.[1]||"";
 const edition=ed?["","1st","2nd","3rd","4th","5th","6th","7th","8th","9th"][Number(ed)]+" edition":yearEdition?yearEdition+" edition":spec;
 const exam={A2:"Key",B1:"Preliminary",B2:"First",C1:"Advanced",C2:"Proficiency"}[level];
 const name=series==="Ready for C2"?series:series==="Trainer"?exam+(schools?" for Schools":"")+" Trainer"+(n?" "+n:""):series+" "+exam+(schools?" for Schools":"");
 return {key:[level,series,schools?"schools":"standard",n,ed||yearEdition||spec||"unspecified"].join("|"),level,series,name,edition:edition||"Edition not specified"};
}


/* Read-only access to link-shared audio. The public browser key identifies the
 * Google Cloud project; it is not a user's OAuth token or an access grant. */
const DRIVE_AUDIO_BROWSER_KEY="AIzaSyAKWm00Ty7qw1Wjnslbw0_DwgWLWrnWTkY";
const DRIVE_AUDIO_API="https://www.googleapis.com/drive/v3/files";
const DRIVE_AUDIO_FOLDER="application/vnd.google-apps.folder";
const driveAudioId=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,180}$/.test(x);
function driveAudioRef(url){
 if(!safeDrive(url))return null;
 const m=url.match(/^https:\/\/drive\.google\.com\/(drive\/folders|file\/d)\/([A-Za-z0-9_-]+)(?:[/?#]|$)/);
 if(!m||!driveAudioId(m[2]))return null;
 const key=url.match(/[?&]resourcekey=([A-Za-z0-9_-]+)(?:[&#]|$)/i)?.[1]||"";
 return {id:m[2],folder:m[1]==="drive/folders",resourceKey:key};
}
function driveAudioLink(r,preview=false){
 if(!driveAudioId(r.id))return "";
 const path=r.folder?"drive/folders/"+r.id:"file/d/"+r.id+(preview?"/preview":"/view");
 return "https://drive.google.com/"+path+(driveAudioId(r.resourceKey)?"?resourcekey="+encodeURIComponent(r.resourceKey):"");
}
function driveAudioQuery(params){
 return Object.entries(params).filter(([,v])=>v!==undefined&&v!=="").map(([k,v])=>encodeURIComponent(k)+"="+encodeURIComponent(String(v))).join("&");
}
function driveAudioItem(r){
 if(!r||!driveAudioId(r.id)||typeof r.name!=="string")return null;
 const folder=r.mimeType===DRIVE_AUDIO_FOLDER;
 if(!folder&&!/^audio\//i.test(String(r.mimeType||""))&&!/\.(mp3|m4a|aac|wav|ogg|opus|flac|aiff|wma)$/i.test(r.name))return null;
 return {id:r.id,name:r.name.slice(0,300),folder,resourceKey:driveAudioId(r.resourceKey)?r.resourceKey:"",canDownload:r.capabilities?.canDownload!==false};
}
async function listDriveAudio(folder,pageToken,signal,fetcher=fetch){
 if(!folder?.folder||!driveAudioId(folder.id))throw Error("Invalid audio folder.");
 const params={key:DRIVE_AUDIO_BROWSER_KEY,q:"'"+folder.id+"' in parents and trashed = false",fields:"nextPageToken,files(id,name,mimeType,resourceKey,capabilities(canDownload))",orderBy:"name_natural",pageSize:200,supportsAllDrives:true,includeItemsFromAllDrives:true,pageToken:pageToken||""};
 const headers=driveAudioId(folder.resourceKey)?{"X-Goog-Drive-Resource-Keys":folder.id+"/"+folder.resourceKey}:{};
 const response=await fetcher(DRIVE_AUDIO_API+"?"+driveAudioQuery(params),{signal,headers,credentials:"omit",cache:"no-store"});
 if(!response.ok){
  if(response.status===403)throw Error("Drive did not allow public folder listing. Check file sharing or the browser API key's Drive API restrictions.");
  if(response.status===404)throw Error("Audio folder not found or not accessible with this link.");
  if(response.status===429)throw Error("Drive request limit reached. Try again shortly.");
  throw Error("Drive could not list the audio folder (HTTP "+response.status+").");
 }
 const data=await response.json();
 if(!data||!Array.isArray(data.files))throw Error("Invalid response from Google Drive.");
 return {items:data.files.map(driveAudioItem).filter(Boolean),nextPageToken:typeof data.nextPageToken==="string"?data.nextPageToken:""};
}
function driveAudioMedia(r){
 if(!r||r.folder||!driveAudioId(r.id)||r.resourceKey||r.canDownload===false)return "";
 return DRIVE_AUDIO_API+"/"+r.id+"?"+driveAudioQuery({alt:"media",key:DRIVE_AUDIO_BROWSER_KEY,supportsAllDrives:true});
}

function resourceRole(row){
 const title=String(row.title||""),kind=String(row.kind||""),category=String(row.category||""),type=String(row.mime_type||row.mimeType||"");
 if(/audio scripts?|transcripts?|tapescripts?/i.test(title+" "+kind))return "extras";
 if(/answer key|answer book|with answers|teacher.?s? book|teacher key/i.test(title+" "+kind)&&!/without answers|w\/out answers|w_out answers/i.test(title))return "answers";
 if(/workbook|work book|\(WB\)/i.test(title)&&!(/audio/i.test(title+" "+kind)))return "extras";
 if(/audio|listening/i.test(category)||/\baudio\b|\btrack\b|\.mp3\b/i.test(title+" "+kind)||type.startsWith("audio/"))return "audio";
 if(/folder/i.test(row.format||"")||/\/drive\/folders\//.test(row.url||"")||/collection|bundle|tests/i.test(kind))return "collection";
 if(/book|trainer/i.test(kind)||/student.?s? book|\(SB\)|\.pdf\b/i.test(title))return "book";
 return "extras";
}

function groupCatalogue(rows){
 const groups=new Map();
 for(const row of Array.isArray(rows)?rows:[]){
  const identity=bookIdentity(row);if(!identity||!safeDrive(row.url))continue;
  if(!groups.has(identity.key))groups.set(identity.key,{...identity,items:[],ids:[],records:[]});
  const g=groups.get(identity.key);g.records.push(row);if(row.id)g.ids.push(String(row.id));
  const add=(r,parent)=>{const url=safeDrive(r.url);if(!url)return;const role=resourceRole(r);if(g.items.some(x=>x.url===url))return;g.items.push({title:String(r.title||parent.title),url,role,format:String(r.format||""),kind:String(r.kind||""),sourceId:String(parent.id||"")})};
  add(row,row);
  for(const child of Array.isArray(row.children)?row.children:[])add(child,row);
 }
 return [...groups.values()].sort((a,b)=>a.level.localeCompare(b.level)||a.series.localeCompare(b.series)||a.name.localeCompare(b.name,undefined,{numeric:true})||a.edition.localeCompare(b.edition,undefined,{numeric:true}));
}
const BOOK_COVER_SOURCES={
  "B1 PET Complete (revised exam)": [
    "https://i.ebayimg.com/images/g/ExMAAOSw4JpnrTth/s-l1200.jpg",
    "https://covers.openlibrary.org/b/isbn/9781108525213-M.jpg?default=false",
    "https://pictures.abebooks.com/isbn/9781108525213-us.jpg"
  ],
  "B1 PET Compact (revised exam)": [
    "https://cdn1.fahasa.com/media/catalog/product/i/m/image_195509_1_30248.jpg",
    "https://covers.openlibrary.org/b/isbn/9781108616195-M.jpg?default=false",
    "https://pictures.abebooks.com/isbn/9781108616195-us.jpg"
  ],
  "PET for Schools Complete Student Book": [
    "https://website-assets.studocu.com/img/document_thumbnails/820d5b979ab967545a95e7ef22566ec9/thumb_1200_1553.png",
    "https://static.imosver.com/imagenes_small/9781108/978110853905.jpg",
    "https://pictures.abebooks.com/isbn/9781108539050-us.jpg",
    "https://covers.openlibrary.org/b/isbn/9781108539050-M.jpg?default=false"
  ],
  "B2 FCE Complete (2nd edition)": [
    "https://pictures.abebooks.com/isbn/9781107633902-us.jpg",
    "https://covers.openlibrary.org/b/isbn/9781107633902-M.jpg?default=false"
  ],
  "C1 CAE Complete (3rd edition)": [
    "https://images.thalia.media/-/BF2000-2000/f2dff1a1900f491898d11d2a03d2c861/complete-advanced-third-edition-student-s-book-with-answers-with-digital-pack-klett-sprachen-gmbh.jpeg",
    "https://covers.openlibrary.org/b/isbn/9783125352537-M.jpg?default=false"
  ],
  "C1 CAE Compact (2015 spec)": [
    "https://armazemdolivro.cdn.magazord.com.br/img/2025/02/produto/1530/compact-advanced-student-s-book-without-answer-c1-english-profile.png",
    "https://pictures.abebooks.com/isbn/9781107418080-us.jpg",
    "https://covers.openlibrary.org/b/isbn/9781107418080-M.jpg?default=false"
  ]
};

function coverISBN(value){
 const isbn=String(value||"").replace(/[\s-]/g,"").toUpperCase();
 if(/^\d{13}$/.test(isbn)&&[...isbn].reduce((n,c,i)=>n+Number(c)*(i%2?3:1),0)%10===0)return isbn;
 if(/^\d{9}[\dX]$/.test(isbn)&&[...isbn].reduce((n,c,i)=>n+(c==="X"?10:Number(c))*(10-i),0)%11===0)return isbn;
 return "";
}
function coverSearchTitle(g){
 return [g.name,g.edition==="Edition not specified"||g.edition==="Revised exam"?"":g.edition].filter(Boolean).join(" ");
}
function knownCoverCandidates(g){
 const entries=[];
 for(const [title,urls] of Object.entries(BOOK_COVER_SOURCES)){
  const level=title.match(/^[ABC][12]\b/i)?.[0]||(/\bPET\b/i.test(title)?"B1":/\bFCE\b/i.test(title)?"B2":/\bCAE\b/i.test(title)?"C1":/\bCPE\b/i.test(title)?"C2":"");
  const identity=bookIdentity({title,level});
  if(identity?.key!==g.key&&!g.records.some(r=>r.title===title))continue;
  for(const image of urls)entries.push({image,title,source:"Existing reference",detail:"Check the edition before saving."});
 }
 return entries;
}
function parseOpenLibraryCovers(data){
 return (Array.isArray(data?.docs)?data.docs:[]).filter(r=>r&&Number.isSafeInteger(r.cover_i)&&r.cover_i>0&&typeof r.title==="string").map(r=>({
  image:"https://covers.openlibrary.org/b/id/"+r.cover_i+"-M.jpg?default=false",
  title:[r.title,r.subtitle].filter(x=>typeof x==="string"&&x).join(" — ").slice(0,240),
  source:"Open Library",
  detail:[Array.isArray(r.publisher)?r.publisher.slice(0,2).join(", "):"",Number.isInteger(r.first_publish_year)?String(r.first_publish_year):"",Array.isArray(r.isbn)?r.isbn.filter(x=>typeof x==="string").slice(0,2).join(" / "):""].filter(Boolean).join(" · ").slice(0,250)
 }));
}
async function lookupBookCovers(g,title,isbn,fetcher=fetch){
 const candidates=knownCoverCandidates(g);
 const code=coverISBN(isbn);
 if(isbn&&!code)throw Error("Enter a valid ISBN-10 or ISBN-13.");
 if(code)candidates.unshift({image:"https://covers.openlibrary.org/b/isbn/"+code+"-M.jpg?default=false",title:g.name,source:"Open Library ISBN",detail:"ISBN "+code+" · Verify the cover."});
 const query=String(title||"").trim().slice(0,160);
 if(!code&&!query)throw Error("Enter a title or ISBN.");
 const endpoint="https://openlibrary.org/search.json?"+(code?"q="+encodeURIComponent("isbn:"+code):"title="+encodeURIComponent(query))+"&fields=title,subtitle,cover_i,isbn,publisher,first_publish_year&limit=12";
 let error="";
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),9000);
 try{
  const response=await fetcher(endpoint,{signal:controller.signal,headers:{Accept:"application/json"},credentials:"omit",referrerPolicy:"no-referrer"});
  if(!response.ok)throw Error("HTTP "+response.status);
  candidates.push(...parseOpenLibraryCovers(await response.json()));
 }catch(e){error=e?.name==="AbortError"?"Open Library timed out. Try again.":"Open Library is unavailable. Try again or use a saved reference."}
 finally{clearTimeout(timer)}
 return {items:[...new Map(candidates.map(x=>[x.image,x])).values()].slice(0,16),error};
}

function sharedCoverValue(value){
 if(value===null)return true;
 if(typeof value!=="string"||value.length>500000)return false;
 if(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(value))return true;
 if(/^covers\/[A-Za-z0-9][A-Za-z0-9._-]*\.(?:jpg|jpeg|png|webp)$/i.test(value))return true;
 if(!/^https:\/\/[^\s\\<>"']+$/i.test(value))return false;
 try{const u=new URL(value);return !u.username&&!u.password&&!/(^|\.)(?:drive\.google\.com|docs\.google\.com|books\.google\.com|googleapis\.com|googleusercontent\.com)$/i.test(u.hostname)}catch{return false}
}
function validCoverKey(key){return /^[ABC][12]\|(Compact|Complete|Trainer|Ready for C2)\|(schools|standard)\|[123]?\|[A-Za-z0-9 ]{1,40}$/.test(key)}
function parseSharedCovers(data){
 if(!data||data.version!==1||!data.covers||typeof data.covers!=="object"||Array.isArray(data.covers))throw Error("Invalid shared cover catalogue.");
 const entries=Object.entries(data.covers);
 if(entries.length>500||entries.some(([key,value])=>!validCoverKey(key)||!sharedCoverValue(value)))throw Error("Invalid shared cover assignment.");
 return Object.fromEntries(entries);
}
function mergeCoverDrafts(published,drafts){
 const next={...published},conflicts=[];
 for(const [key,draft] of Object.entries(drafts)){
  if(!validCoverKey(key)||!draft||!sharedCoverValue(draft.value)||!sharedCoverValue(draft.base))continue;
  const current=Object.hasOwn(published,key)?published[key]:null;
  if(current!==draft.base&&current!==draft.value){conflicts.push(key);continue}
  next[key]=draft.value;
 }
 return {next,conflicts};
}
async function fetchSharedCovers(fetcher=fetch){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
 try{
  const r=await fetcher("covers.json",{cache:"no-store",signal:controller.signal});
  if(!r.ok)throw Error("Shared cover catalogue unavailable.");
  const raw=await r.text();if(raw.length>1000000)throw Error("Cover catalogue too large.");
  return parseSharedCovers(JSON.parse(raw));
 }finally{clearTimeout(timer)}
}

(function mountBooks(){
 "use strict";
 const levels={A2:"Key",B1:"Preliminary",B2:"First",C1:"Advanced",C2:"Proficiency"},groups=groupCatalogue(window.SWIFT_CATALOGUE||[]);
 const roles={book:"Student's book",answers:"Answers",audio:"Audio",collection:"Collections",extras:"Other materials"};
 const $=id=>document.getElementById(id);
 const node=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e};
 const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}};
 const oldValue=read("swift.teacher.workspace.v3",{}),old=oldValue&&typeof oldValue==="object"&&!Array.isArray(oldValue)?oldValue:{},savedKey="swift.books.favourites.v1";
 let saved=new Set(Array.isArray(read(savedKey,null))?read(savedKey,[]):groups.filter(g=>g.ids.some(id=>Array.isArray(old.savedIds)&&old.savedIds.includes(id))).map(g=>g.key));
 let level="All",series="All",query="",favourites=false;
 const root=document.documentElement;
 const mode=read("swift.books.dark.v1",null);
 if(mode===true||(mode===null&&old.dark===true))root.dataset.theme="dark";
 const setStorage=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}};
 const button=(label,cls,handler)=>{const b=node("button",cls,label);b.type="button";b.addEventListener("click",handler);return b};
 const link=(title,url)=>{const a=node("a","drive-link",title);a.href=url;a.target="_blank";a.rel="noopener noreferrer";return a};
 const safeCover=x=>typeof x==="string"&&x.length<650000&&(/^https:\/\/[^ ]+$/i.test(x)||/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(x));
 const draftKey="swift.books.cover-drafts.v1";
 let published={},centralReady=false;
 const storedDrafts=read(draftKey,{});
 let drafts=storedDrafts&&typeof storedDrafts==="object"&&!Array.isArray(storedDrafts)?Object.fromEntries(Object.entries(storedDrafts).filter(([k,d])=>validCoverKey(k)&&d&&sharedCoverValue(d.base)&&sharedCoverValue(d.value))):{};
 function reconcileDrafts(){
  const next=Object.fromEntries(Object.entries(drafts).filter(([k,d])=>!Object.hasOwn(published,k)||published[k]!==d.value));
  if(setStorage(draftKey,next))drafts=next;
 }
 async function refreshPublished(){
  try{published=await fetchSharedCovers();centralReady=true;reconcileDrafts();return true}
  catch{centralReady=false;return false}
  finally{const status=$("cover-status");if(status)status.textContent=centralReady?"":"Shared covers could not be loaded. Showing available references."}
 }
 let initialCoversPending=true,viewEpoch=0;
 const defaultCover=g=>{
  for(const r of g.records){const sources=[r.coverImage,...(BOOK_COVER_SOURCES[r.title]||[])];for(const x of sources)if(sharedCoverValue(x)&&x)return x}
  return knownCoverCandidates(g).map(c=>c.image).find(x=>sharedCoverValue(x)&&x)||"";
 };
 const defaultCovers=new Map();
 const coverFor=g=>{
  if(Object.hasOwn(published,g.key)&&published[g.key]!==null)return published[g.key];
  if(!defaultCovers.has(g.key))defaultCovers.set(g.key,defaultCover(g));
  return defaultCovers.get(g.key)||"";
 };
 const searchIndex=new Map(groups.map(g=>[g.name,g.edition,g.level,...g.items.map(r=>r.title)].join(" ").toLowerCase()).map((value,i)=>[groups[i].key,value]));
 const cards=new Map();
 let emptyState=null;
 const initialCoverLoad=refreshPublished().finally(()=>{
  initialCoversPending=false;
  syncVisibleCovers();
 });
 const legacyCover=g=>g.ids.map(id=>old.coverOverrides?.[id]).find(x=>x&&sharedCoverValue(x))||"";
 function stageDraft(g,value){
  if(!centralReady||!sharedCoverValue(value))return false;
  const base=Object.hasOwn(drafts,g.key)?drafts[g.key].base:(published[g.key]??null);
  const next={...drafts,[g.key]:{value,base}};
  if(!setStorage(draftKey,next))return false;
  drafts=next;return true;
 }
 const updateNav=()=>{
  document.querySelectorAll("[data-level]").forEach(b=>b.setAttribute("aria-pressed",String(!favourites&&b.dataset.level===level)));
  $("saved-nav").setAttribute("aria-pressed",String(favourites));
  document.querySelectorAll("[data-series]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.series===series)));
 };
 function createFavouriteHeart(){
  const ns="http://www.w3.org/2000/svg";
  const svg=document.createElementNS(ns,"svg"),path=document.createElementNS(ns,"path");
  svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("aria-hidden","true");svg.setAttribute("focusable","false");
  path.setAttribute("d","M12 20.5 4.7 13.2C.5 9 3.4 3.5 7.8 4.1c1.8.2 3.2 1.2 4.2 2.7 1-1.5 2.4-2.5 4.2-2.7 4.4-.6 7.3 4.9 3.1 9.1L12 20.5Z");
  svg.append(path);return svg;
 }
 function syncFavourite(g,b){
  b.setAttribute("aria-pressed",String(saved.has(g.key)));
  b.title=saved.has(g.key)?"Remove from favourites":"Add to favourites";
 }
 function setSaved(g,b){
  if(saved.has(g.key))saved.delete(g.key);else saved.add(g.key);
  setStorage(savedKey,[...saved]);syncFavourite(g,b);
  if(favourites){
   const hadFocus=document.activeElement===b;
   showLibrary();
   if(hadFocus&&!saved.has(g.key)){
    const next=[...cards.values()].find(entry=>!entry.card.hidden);
    (next?.card.querySelector(".favourite-button")||$("saved-nav")).focus();
   }
  }
 }
 function createCover(g){
  const media=node("div","book-cover");media.dataset.level=g.level;
  const fallback=node("div","cover-fallback");fallback.append(node("span","cover-level",g.level),node("span","cover-title",g.name),node("span","cover-edition",g.edition));media.append(fallback);
  return media;
 }
 function syncCardCover(entry,g,priority){
  if(initialCoversPending)return;
  const src=coverFor(g);
  if(entry.coverSrc===src)return;
  entry.coverSrc=src;
  entry.img?.remove();entry.img=null;
  if(!src)return;
  const img=node("img","cover-image");img.alt="";img.loading=priority>=0&&priority<4?"eager":"lazy";img.decoding="async";img.fetchPriority=priority===0?"high":"auto";img.referrerPolicy="no-referrer";
  img.addEventListener("load",()=>{if(entry.img===img)img.classList.add("swift-cover-ready")},{once:true});
  img.addEventListener("error",()=>{img.remove();if(entry.img===img)entry.img=null},{once:true});
  entry.img=img;entry.media.append(img);img.src=src;
 }
 function syncVisibleCovers(){
  if($("library").hidden)return;
  let visible=0;
  for(const g of groups){const entry=cards.get(g.key);if(!entry||entry.card.hidden)continue;syncCardCover(entry,g,visible++);}
 }
 function ensureCards(){
  const grid=$("book-grid");
  if(cards.size||emptyState)return;
  for(const g of groups){
   const card=node("article","book-card"),open=button("","book-open",()=>showBook(g)),media=createCover(g);
   open.setAttribute("aria-label","Open "+g.name+", "+g.edition);open.append(media,node("span","book-name",g.name),node("span","book-edition",g.edition));
   const summary=node("div","book-summary");const types=["book","answers","audio"].filter(role=>g.items.some(r=>r.role===role)).map(role=>roles[role]);summary.textContent=types.length?types.join(" · "):"Resource collection";
   const save=button("","save-button favourite-button",()=>setSaved(g,save));
   save.setAttribute("aria-label","Favourite "+g.name+", "+g.edition);
   save.append(createFavouriteHeart());syncFavourite(g,save);
   const foot=node("div","book-foot");foot.append(summary,save);card.append(open,foot);
   cards.set(g.key,{card,media,img:null,coverSrc:null});grid.append(card);
  }
  emptyState=node("div","empty");emptyState.hidden=true;grid.append(emptyState);
 }
 let disposeAudio=()=>{};
 function showLibrary(){
  viewEpoch++;
  disposeAudio();disposeAudio=()=>{};
  $("library").hidden=false;$("workspace-detail").hidden=true;$("workspace-detail").replaceChildren();updateNav();
  $("page-title").textContent=favourites?"Favourites":level==="All"?"All books":level+" "+levels[level];
  const q=query.trim().toLowerCase();
  ensureCards();
  let count=0;
  for(const g of groups){
   const visible=(favourites?saved.has(g.key):level==="All"||g.level===level)&&(series==="All"||g.series===series)&&(!q||searchIndex.get(g.key).includes(q));
   const entry=cards.get(g.key);entry.card.hidden=!visible;
   if(visible){syncCardCover(entry,g,count);count++;}
  }
  $("result-count").textContent=count+" "+(count===1?"title":"titles");
  emptyState.hidden=count!==0;
  if(!count)emptyState.replaceChildren(node("h2","",favourites?"No favourites":"No matching books"),node("p","",favourites?"Tap a heart beside any book to add it to your favourites.":"Try another level or series. New resources must be added to the encrypted catalogue by an administrator."));
 }
 function showBook(g){
  viewEpoch++;
  disposeAudio();disposeAudio=()=>{};
  $("library").hidden=true;$("workspace-detail").hidden=false;
  const panel=$("workspace-detail");panel.replaceChildren();
  const top=node("div","detail-top"),back=button("Back to books","secondary",()=>{showLibrary();cards.get(g.key)?.card.querySelector(".book-open")?.focus()}),title=node("div","detail-title");title.append(node("h1","",g.name),node("p","muted",g.level+" · "+g.edition));top.append(back,title);panel.append(top);
  const body=node("div","reader-layout"),reader=node("section","reader"),materials=node("aside","materials");
  reader.setAttribute("aria-label","Document preview");materials.setAttribute("aria-label","Book materials");
  const toolbar=node("div","reader-toolbar"),readerTitle=node("strong","","Student's book"),openDrive=node("span","muted","");toolbar.append(readerTitle,openDrive);
  const preview=node("div","preview");const placeholder=()=>{preview.replaceChildren();const e=node("div","empty");e.append(node("h2","","Open a resource"),node("p","","Choose a student book or answer key. Google Drive permissions apply."));preview.append(e)};placeholder();
  const showFile=(r,reveal=false)=>{
   const src=previewUrl(r.url);readerTitle.textContent=r.title;openDrive.replaceChildren(link("Open in Drive",r.url));preview.replaceChildren();
   if(src){const frame=node("iframe","document-frame");frame.title=r.title;frame.src=src;frame.setAttribute("allowfullscreen","");preview.append(frame)}
   else{const empty=node("div","empty");empty.append(node("h2","","Open in Google Drive"),node("p","","This resource does not have an embedded file preview."),link("Open resource",r.url));preview.append(empty)}
   if(reveal&&window.matchMedia("(max-width:1000px)").matches){readerTitle.tabIndex=-1;readerTitle.focus({preventScroll:true});reader.scrollIntoView({block:"start"});}
  };
  reader.append(toolbar,preview);
  const tabs=node("div","material-tabs"),list=node("div","material-list");materials.append(node("h2","","Materials"),tabs,list);
  let audioBrowser=null;
  const audioDock=node("section","classroom-audio");audioDock.hidden=true;audioDock.setAttribute("aria-label","Classroom audio player");panel.append(audioDock);
  function showAudio(items){
   if(audioBrowser){list.append(audioBrowser);return}

   const controls=node("div","audio-browser"),player=node("div","audio-player"),folderPanel=node("div","audio-folder"),status=node("p","muted","Choose an audio collection or recording.");
   status.setAttribute("role","status");
   audioBrowser=controls;list.append(controls);controls.append(status,folderPanel);audioDock.append(player);
   const playbackStatus=node("p","muted","");playbackStatus.setAttribute("role","status");audioDock.append(playbackStatus);
   const resumeKey="swift.books.audio-resume.v1",rawResume=read(resumeKey,{});
   let resume=rawResume&&typeof rawResume==="object"&&!Array.isArray(rawResume)?rawResume:{};
   let activeAudio=null,activeTrack=null,queue=[],activeQueue=[],request=null,closed=false,serial=0,stack=[],pageToken="",loaded=0,seen=new Set(),lastSaved=-1,speed=1,repeat=false;
   function remember(force=false){
    if(!activeTrack||!activeAudio||!Number.isFinite(activeAudio.currentTime))return;
    const time=Math.floor(activeAudio.currentTime);
    if(!force&&Math.abs(time-lastSaved)<5)return;
    lastSaved=time;
    resume={...resume,[g.key]:{id:activeTrack.id,time}};
    setStorage(resumeKey,resume);
   }
   function stopPlayer(){
    remember(true);
    if(activeAudio){const old=activeAudio;activeAudio=null;old.pause();old.removeAttribute("src");old.load()}
    activeTrack=null;player.replaceChildren();audioDock.hidden=true;playbackStatus.textContent="";
   }
   function cancelRequest(){serial++;if(request){request.abort();request=null}}
   const saveOnExit=()=>remember(true);
   window.addEventListener("pagehide",saveOnExit);
   disposeAudio=()=>{closed=true;window.removeEventListener("pagehide",saveOnExit);cancelRequest();stopPlayer()};
   function playTrack(track,fromQueue=queue,autoPlay=false){
    const url=driveAudioLink(track);if(!url||track.folder)return;
    stopPlayer();activeTrack=track;activeQueue=fromQueue.filter(r=>!r.folder).slice();lastSaved=-1;audioDock.hidden=false;
    const label=node("strong","resource-title",track.name);
    const playback=node("div","audio-playback"),nav=node("div","audio-navigation");
    const open=link("Open recording in Drive",url);
    const move=delta=>{const i=activeQueue.findIndex(r=>r.id===track.id),next=activeQueue[i+delta];if(next)playTrack(next,activeQueue,true)};
    const prev=button("Previous","small-button",()=>move(-1)),next=button("Next","small-button",()=>move(1));
    const index=activeQueue.findIndex(r=>r.id===track.id);
    prev.disabled=index<=0;next.disabled=index<0||index>=activeQueue.length-1;
    nav.append(prev,next,button("Close player","small-button",stopPlayer));
    function showDrivePlayer(){
     remember(true);
     if(activeAudio){const old=activeAudio;activeAudio=null;old.pause();old.removeAttribute("src");old.load()}
     playback.replaceChildren();
     const frame=node("iframe","audio-preview");frame.title=track.name;frame.src=driveAudioLink(track,true);frame.setAttribute("allow","autoplay");playback.append(frame);
     playbackStatus.textContent="Use the Drive player. Custom seek, speed, repeat and resume require direct audio.";
    }
    player.append(label,playback,nav,open);
    const src=driveAudioMedia(track);
    if(!src){showDrivePlayer();return}
    const audio=node("audio","audio-native");activeAudio=audio;audio.controls=true;audio.preload="metadata";audio.setAttribute("aria-label",track.name);
    audio.playbackRate=speed;audio.loop=repeat;
    const custom=node("div","audio-navigation");
    const seek=delta=>{if(Number.isFinite(audio.duration))audio.currentTime=Math.max(0,Math.min(audio.duration,audio.currentTime+delta))};
    const back=button("−10 s","small-button",()=>seek(-10)),forward=button("+10 s","small-button",()=>seek(10));
    back.setAttribute("aria-label","Rewind 10 seconds");forward.setAttribute("aria-label","Advance 10 seconds");
    const speedSelect=node("select","audio-speed");speedSelect.setAttribute("aria-label","Playback speed");
    for(const value of [0.75,1,1.25,1.5]){const opt=node("option","",value+"×");opt.value=String(value);speedSelect.append(opt)}
    speedSelect.value=String(speed);speedSelect.addEventListener("change",()=>{speed=Number(speedSelect.value);audio.playbackRate=speed});
    const loop=button("Repeat","small-button",()=>{repeat=!repeat;audio.loop=repeat;loop.setAttribute("aria-pressed",String(repeat))});
    loop.setAttribute("aria-pressed",String(repeat));custom.append(back,forward,speedSelect,loop);
    const savedPosition=resume[g.key];
    audio.addEventListener("loadedmetadata",()=>{if(activeAudio!==audio)return;if(savedPosition?.id===track.id&&Number.isFinite(savedPosition.time)&&savedPosition.time>0&&savedPosition.time<audio.duration-1)audio.currentTime=savedPosition.time;audio.playbackRate=speed});
    audio.addEventListener("timeupdate",()=>{if(activeAudio===audio)remember()});
    audio.addEventListener("pause",()=>{if(activeAudio===audio)remember(true)});
    audio.addEventListener("ended",()=>{if(activeAudio===audio){resume={...resume,[g.key]:{id:track.id,time:0}};setStorage(resumeKey,resume)}});
    audio.addEventListener("error",()=>{if(closed||activeAudio!==audio)return;playbackStatus.textContent="Direct playback unavailable. Try the Drive preview."},{once:true});
    audio.src=src;playback.append(audio,custom,button("Use Drive preview","small-button",showDrivePlayer));
    playbackStatus.textContent="Recording selected. Press play.";
    if(autoPlay)audio.play().catch(()=>{if(activeAudio===audio)playbackStatus.textContent="Press play to start this recording."});
   }
   const roots=items.map(r=>{const ref=driveAudioRef(r.url);return ref?{...ref,name:r.title,canDownload:true}:null}).filter(Boolean);
   const search=node("input","search audio-search");search.type="search";search.placeholder="Search loaded tracks";search.setAttribute("aria-label","Search loaded tracks");
   const filterNote=node("p","muted","");
   function filterTracks(){
    const q=search.value.trim().toLowerCase();let count=0;
    for(const row of folderPanel.querySelectorAll("[data-track-name]")){row.hidden=!row.dataset.trackName.includes(q);if(!row.hidden)count++}
    filterNote.textContent=q?count+" matching loaded items. Search covers this folder and loaded pages only.":"";
   }
   search.addEventListener("input",filterTracks);
   function itemRow(r,root=false){
    const row=node("div","material-row");row.dataset.trackName=r.name.toLowerCase();
    const select=button(r.folder?"Browse tracks":"Select recording","small-button",()=>r.folder?openFolder(r):playTrack(r,queue));
    if(!r.folder&&resume[g.key]?.id===r.id)select.textContent="Resume recording";
    row.append(node("span","resource-title",r.name),select,link(r.folder?"Open folder in Drive":"Open in Drive",driveAudioLink(r)));
    return row;
   }
   function showRoots(){
    cancelRequest();stack=[];queue=roots.slice();search.value="";filterNote.textContent="";folderPanel.replaceChildren();status.textContent="Choose an audio collection or recording.";
    if(!roots.length){folderPanel.append(node("p","muted","No supported audio links are indexed."));for(const r of items)folderPanel.append(link(r.title,r.url));return}
    folderPanel.append(search,filterNote);for(const r of roots)folderPanel.append(itemRow(r,true));
   }
   const entries=node("div","audio-tracks"),more=button("Load more","small-button",()=>loadPage(false));
   function openFolder(folder,back=false){
    cancelRequest();if(!back)stack.push(folder);pageToken="";loaded=0;seen=new Set();queue=[];search.value="";filterNote.textContent="";entries.replaceChildren();
    folderPanel.replaceChildren(button(stack.length>1?"Back to parent folder":"Back to audio collections","small-button",()=>{if(stack.length>1){stack.pop();openFolder(stack[stack.length-1],true)}else showRoots()}),node("h3","audio-folder-title",folder.name),link("Open folder in Drive",driveAudioLink(folder)),search,filterNote,entries,more);
    more.hidden=true;more.textContent="Load more";loadPage(true);
   }
   async function loadPage(first){
    const folder=stack[stack.length-1];if(!folder||closed||request)return;
    const current=++serial,controller=new AbortController();request=controller;
    const timeout=setTimeout(()=>controller.abort(),12000);more.disabled=true;more.textContent="Loading…";entries.setAttribute("aria-busy","true");
    status.textContent="Loading recordings…";
    try{
     const result=await listDriveAudio(folder,pageToken,controller.signal);
     if(closed||current!==serial)return;
     for(const r of result.items){if(seen.has(r.id))continue;seen.add(r.id);queue.push(r);entries.append(itemRow(r));loaded++}filterTracks();
     pageToken=result.nextPageToken;more.hidden=!pageToken;more.textContent="Load more";
     status.textContent=loaded?loaded+" audio items and subfolders"+(pageToken?" loaded. More available.":"."):pageToken?"No recordings on this page. Load more.":"No supported audio recordings or subfolders found.";
    }catch(e){
     if(closed||current!==serial)return;
     status.textContent=e?.name==="AbortError"?"Drive request timed out. Use Open folder in Drive or try again.":(e?.message||"Unable to load audio.");
     more.hidden=false;more.textContent="Retry";
    }finally{
     clearTimeout(timeout);
     if(current===serial){request=null;more.disabled=false;entries.setAttribute("aria-busy","false")}
    }
   }
   showRoots();
   if(roots.length===1){const r=roots[0];if(r.folder)openFolder(r);else playTrack(r,queue)}
  }
  function showRole(role){
   tabs.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.role===role)));list.replaceChildren();
   const items=g.items.filter(r=>r.role===role);
   if(!items.length){const e=node("div","small-empty");e.textContent="No "+roles[role].toLowerCase()+" indexed for this edition. Check the book collection or ask the administrator.";list.append(e);return}
   if(role==="audio"){showAudio(items);return}
   for(const r of items){const row=node("div","material-row");row.append(node("span","resource-title",r.title));if(previewUrl(r.url))row.append(button("Preview","small-button",()=>showFile(r,true)));row.append(link("Open in Drive",r.url));list.append(row)}
  }
  for(const role of ["book","answers","audio","collection","extras"]){const b=button(roles[role],"material-tab",()=>showRole(role));b.dataset.role=role;tabs.append(b)}
  showRole("book");const initial=g.items.find(r=>r.role==="book"&&previewUrl(r.url));if(initial)showFile(initial);
  body.append(reader,materials);panel.append(body);title.querySelector("h1").tabIndex=-1;title.querySelector("h1").focus();
 }

 let coverSelection=groups[0]?.key||"";
 function showAdmin(){
  const epoch=++viewEpoch;
  if(initialCoversPending){
   disposeAudio();disposeAudio=()=>{};
   $("library").hidden=true;$("workspace-detail").hidden=false;
   const panel=$("workspace-detail");panel.replaceChildren(button("Back to books","secondary",showLibrary),node("p","muted","Loading shared cover assignments…"));
   initialCoverLoad.then(()=>{if(viewEpoch===epoch)showAdmin()});
   return;
  }
  disposeAudio();disposeAudio=()=>{};
  $("library").hidden=true;$("workspace-detail").hidden=false;
  const panel=$("workspace-detail");panel.replaceChildren();
  const top=node("div","detail-top"),back=button("Back to books","secondary",showLibrary),title=node("div","detail-title");
  title.append(node("h1","","Administration"),node("p","muted","Manage shared book covers and prepare changes for publication."));
  top.append(back,title);panel.append(top);
  const coverCount=groups.filter(g=>!!coverFor(g)).length;
  const customCount=groups.filter(g=>!!published[g.key]).length;
  const totalResources=groups.reduce((n,g)=>n+g.items.length,0);
  const stats=node("div","admin-stats");
  const addStat=(label,value)=>{const card=node("div","admin-stat");card.append(node("span","admin-stat-label",label),node("strong","admin-stat-value",String(value)));stats.append(card)};
  addStat("Book groups",groups.length);addStat("Indexed resources",totalResources);addStat("Books with covers",coverCount);addStat("Published cover assignments",customCount);
  panel.append(stats);
  const editor=node("section","admin-panel");
  editor.append(node("h2","","Book cover management"),node("p","muted","Search, paste a public image URL or upload a JPG, PNG or WebP. Save a draft, then publish it to the shared GitHub catalogue."));
  const select=node("select","admin-input");select.setAttribute("aria-label","Select a book");
  groups.forEach(g=>{const opt=node("option","",g.level+" · "+g.name+" · "+g.edition);opt.value=g.key;select.append(opt)});
  select.value=coverSelection;
  const field=(labelText,control)=>{const wrap=node("label","admin-field");wrap.append(node("span","admin-field-label",labelText),control);return wrap};
  const preview=node("div","admin-cover-preview");
  const status=node("p","admin-status","Select a book to manage its cover.");
  const urlInput=node("input","admin-input");urlInput.type="url";urlInput.placeholder="https://… image address";urlInput.autocomplete="off";
  const fileInput=node("input","admin-file");fileInput.type="file";fileInput.accept="image/jpeg,image/png,image/webp";fileInput.hidden=true;
  const chooseFile=button("Upload image","secondary",()=>fileInput.click());
  const discard=button("Discard draft","small-button",()=>{const g=selected();if(!g)return;const next={...drafts};delete next[g.key];if(setStorage(draftKey,next)){drafts=next;refreshEditor();status.textContent="Draft discarded."}else status.textContent="Could not discard draft.";});
  const save=button("Save draft","small-button",saveCover);
  const reset=button("Reset cover (draft)","small-button",resetCover);
  const exportButton=button("Download publish file","small-button",exportCovers);
  const importButton=button("Import old cover backup","small-button",()=>importInput.click());
  const importInput=node("input","admin-file");importInput.type="file";importInput.accept=".json,application/json";importInput.hidden=true;
  const actions=node("div","admin-actions");actions.append(chooseFile,save,reset,discard,importButton);

  const searchPanel=node("section","admin-cover-search");
  searchPanel.append(node("h3","","Find book covers"),node("p","muted","Search Open Library by title or ISBN. Review the image and edition before saving a draft."));
  const searchTitle=node("input","admin-input");searchTitle.type="search";searchTitle.placeholder="Book title";searchTitle.autocomplete="off";
  const searchISBN=node("input","admin-input");searchISBN.type="text";searchISBN.placeholder="ISBN-10 or ISBN-13 (optional)";searchISBN.autocomplete="off";
  const searchButton=button("Find covers","secondary",runCoverSearch);
  const searchStatus=node("p","admin-status","");searchStatus.setAttribute("role","status");
  const results=node("div","cover-results");
  searchPanel.append(field("Search title",searchTitle),field("ISBN (optional)",searchISBN),searchButton,searchStatus,results);
  let searchSerial=0;
  async function runCoverSearch(){
   const g=selected();if(!g)return;
   const serial=++searchSerial;
   searchButton.disabled=true;results.replaceChildren();searchStatus.textContent="Searching for covers…";
   try{
    const found=await lookupBookCovers(g,searchTitle.value,searchISBN.value.trim());
    if(serial!==searchSerial||!searchPanel.isConnected)return;
    searchStatus.textContent=[found.items.length?found.items.length+" cover candidates. Check the edition before saving.":"No cover candidates found. Try a shorter title or ISBN.",found.error].filter(Boolean).join(" ");
    for(const c of found.items){
     if(!safeCover(c.image))continue;
     const card=node("article","cover-result");
     const img=node("img","cover-result-img");img.alt=c.title;img.loading="lazy";img.referrerPolicy="no-referrer";
     const use=button("Use this cover (draft)","small-button",()=>{
      if(serial!==searchSerial||selected()?.key!==g.key)return;
      pendingCoverData="";urlInput.value=c.image;refreshPreview(c.image);
      saveCover();
      preview.scrollIntoView?.({block:"nearest"});
     });
     use.disabled=true;
     img.addEventListener("load",()=>{if(img.naturalWidth>1&&img.naturalHeight>1)use.disabled=false;else card.replaceChildren(node("p","muted","No image available."))});
     img.addEventListener("error",()=>{card.replaceChildren(node("p","muted","Image unavailable: "+c.title))});
     card.append(img,node("strong","cover-result-title",c.title),node("p","muted",c.source+(c.detail?" · "+c.detail:"")),use);
     results.append(card);img.src=c.image;
    }
   }catch(e){if(serial===searchSerial&&searchPanel.isConnected)searchStatus.textContent=e.message||"Cover search failed."}
   finally{if(serial===searchSerial)searchButton.disabled=false}
  }
  for(const input of [searchTitle,searchISBN])input.addEventListener("keydown",e=>{if(e.key==="Enter"&&!searchButton.disabled){e.preventDefault();runCoverSearch()}});

  editor.append(field("Book / edition",select),preview,field("Cover image URL",urlInput),fileInput,importInput,actions,status,searchPanel);
  panel.append(editor);
  const publication=node("section","admin-panel");
  publication.append(node("h2","","Publish covers to GitHub"),node("p","muted","Teachers see published covers only. Drafts are local until an authorised GitHub user commits the generated covers.json file. Use only public cover images you are permitted to share; never include private Drive links or credentials."));
  const pubStatus=node("p","admin-status");pubStatus.setAttribute("role","status");
  const payloadBox=node("textarea","admin-input");payloadBox.readOnly=true;payloadBox.rows=5;payloadBox.hidden=true;payloadBox.setAttribute("aria-label","Generated shared cover catalogue");
  const prepare=button("Prepare publish file","secondary",preparePublication);
  const copy=button("Copy JSON","small-button",async()=>{try{await navigator.clipboard.writeText(payloadBox.value);pubStatus.textContent="Copied. Open GitHub, replace the file contents and commit."}catch{payloadBox.focus();payloadBox.select();pubStatus.textContent="Select and copy the JSON manually."}});copy.disabled=true;
  const edit=node("a","secondary","Open GitHub editor");edit.href="https://github.com/swiftenglish/resources/edit/main/covers.json";edit.target="_blank";edit.rel="noopener noreferrer";edit.hidden=true;
  const refresh=button("Check published covers","small-button",async()=>{const ok=await refreshPublished();if(viewEpoch!==epoch)return;if(ok){showAdmin()}else{pubStatus.textContent="Unable to reload the shared catalogue. Drafts are retained."}});
  const migrate=button("Recover existing local covers","small-button",()=>{
   if(!centralReady){pubStatus.textContent="Shared catalogue unavailable. Try Check published covers.";return}
   let count=0;for(const g of groups){const value=legacyCover(g);if(value&&!Object.hasOwn(published,g.key)&&!Object.hasOwn(drafts,g.key)&&stageDraft(g,value))count++}
   refreshEditor();pubStatus.textContent=count?count+" existing cover assignments recovered as drafts.":"No unpublished local cover assignments to recover.";
  });
  const pubActions=node("div","admin-actions");pubActions.append(prepare,copy,exportButton,edit,refresh,migrate);
  publication.append(pubActions,pubStatus,payloadBox);panel.append(publication);
  function updatePublishStatus(){
   payloadBox.hidden=true;payloadBox.value="";copy.disabled=true;edit.hidden=true;exportButton.disabled=true;
   prepare.disabled=!centralReady||!Object.keys(drafts).length;
   pubStatus.textContent=centralReady?Object.keys(drafts).length+" unpublished cover drafts.":"Shared catalogue unavailable. Editing and publishing are disabled until it can be loaded.";
  }
  async function preparePublication(){
   prepare.disabled=true;
   if(!await refreshPublished()){updatePublishStatus();return}
   if(viewEpoch!==epoch)return;
   if(!Object.keys(drafts).length){refreshEditor();return}
   const {next,conflicts}=mergeCoverDrafts(published,drafts);
   if(conflicts.length){updatePublishStatus();pubStatus.textContent="Another published change conflicts with your draft: "+conflicts.map(k=>groups.find(g=>g.key===k)?.name||k).join(", ")+". Discard/recreate those drafts before publishing.";return}
   const json=JSON.stringify({version:1,covers:Object.fromEntries(Object.entries(next).sort(([a],[b])=>a.localeCompare(b)))},null,2)+"\n";
   if(json.length>900000){updatePublishStatus();pubStatus.textContent="Catalogue too large. Use public image URLs or upload image files to the repository covers/ directory instead.";return}
   payloadBox.value=json;payloadBox.hidden=false;copy.disabled=false;edit.hidden=false;exportButton.disabled=false;
   pubStatus.textContent="Ready. Copy the JSON, open the GitHub editor, replace covers.json and commit to main. Check that nobody else changed the file before committing. Then return here and check published covers.";
   prepare.disabled=false;
  }
  const catalogue=node("section","admin-panel");
  catalogue.append(node("h2","","Catalogue and access"),node("p","muted","The encrypted catalogue is read-only in this interface. Adding or removing Drive resources, changing ownership, or updating answer-key access requires an authorised catalogue update. Google Drive permissions remain the access control for the underlying files."));
  panel.append(catalogue);
  let pendingCoverData="";
  function selected(){return groups.find(g=>g.key===select.value)||groups[0]}
  function currentOverride(g){return Object.hasOwn(drafts,g.key)?(drafts[g.key].value||""):(published[g.key]||"")}
  function refreshPreview(src){
   preview.replaceChildren();
   if(src){const img=node("img","admin-cover-image");img.alt="Selected book cover preview";img.loading="lazy";img.src=src;img.addEventListener("error",()=>{preview.replaceChildren(node("span","muted","The selected image could not be loaded."))});preview.append(img)}
   else preview.append(node("span","muted","No cover assigned"));
  }
  function refreshEditor(){
   const g=selected();if(!g)return;
   const custom=currentOverride(g),src=Object.hasOwn(drafts,g.key)?(custom||defaultCover(g)):coverFor(g);
   refreshPreview(src);urlInput.value=custom.startsWith("https://")?custom:"";
   pendingCoverData="";fileInput.value="";
   searchSerial++;searchButton.disabled=false;searchTitle.value=coverSearchTitle(g);searchISBN.value="";results.replaceChildren();searchStatus.textContent="";
   status.textContent=Object.hasOwn(drafts,g.key)?"Unpublished draft.":published[g.key]?"Published shared cover.":src?"Using the catalogue reference.":"No cover assigned yet.";
   save.disabled=!centralReady;reset.disabled=!centralReady;discard.disabled=!Object.hasOwn(drafts,g.key);updatePublishStatus();
  }
  function saveCover(){
   const g=selected();if(!g)return;
   const value=urlInput.value.trim()||pendingCoverData;
   if(!value||!sharedCoverValue(value)){status.textContent="Enter a public HTTPS image URL or upload a permitted image.";return}
   if(!stageDraft(g,value)){status.textContent="Could not save draft. Check shared catalogue availability and browser storage.";return}
   refreshEditor();status.textContent="Draft saved. Prepare and publish the file to make it visible to every teacher.";
  }
  function resetCover(){
   const g=selected();if(!g)return;
   if(!stageDraft(g,null)){status.textContent="Could not save reset draft.";return}
   refreshEditor();status.textContent="Reset staged. Publish to restore the default cover for everyone.";
  }
  function exportCovers(){
   if(!payloadBox.value)return;
   const blob=new Blob([payloadBox.value],{type:"application/json"}),href=URL.createObjectURL(blob),a=node("a","");
   a.href=href;a.download="covers.json";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),2000);
  }
  function importCovers(file){
   if(!file)return;if(file.size>8*1024*1024){status.textContent="The import file must be smaller than 8 MB.";return}
   if(!centralReady){status.textContent="Shared catalogue unavailable.";return}
   const reader=new FileReader();
   reader.onload=()=>{
    try{
     const data=JSON.parse(reader.result);
     if(data.version!==1||!data.covers||typeof data.covers!=="object"||Array.isArray(data.covers))throw Error("Invalid file");
     let count=0;
     for(const g of groups){const value=g.ids.map(id=>data.covers[id]).find(x=>x&&sharedCoverValue(x));if(value&&stageDraft(g,value))count++}
     refreshEditor();status.textContent=count+" cover assignments imported as drafts. Publish to share them.";
    }catch{status.textContent="Could not read the previous cover backup."}
    importInput.value="";
   };
   reader.readAsText(file);
  }
  select.addEventListener("change",()=>{coverSelection=select.value;refreshEditor()});
  fileInput.addEventListener("change",()=>{
   const file=fileInput.files?.[0];if(!file)return;
   if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>10*1024*1024){status.textContent="Upload a JPG, PNG or WebP under 10 MB.";fileInput.value="";return}
   const objectUrl=URL.createObjectURL(file),img=new Image();
   img.onload=()=>{
    URL.revokeObjectURL(objectUrl);
    const scale=Math.min(1,360/img.naturalWidth,500/img.naturalHeight),canvas=document.createElement("canvas");
    canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
    const ctx=canvas.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
    let value=canvas.toDataURL("image/jpeg",.78);if(value.length>500000)value=canvas.toDataURL("image/jpeg",.58);
    if(!sharedCoverValue(value)){status.textContent="Image is too large after compression. Try a smaller image.";return}
    pendingCoverData=value;urlInput.value="";refreshPreview(value);status.textContent="Image ready. Select Save draft to keep it.";
   };
   img.onerror=()=>{URL.revokeObjectURL(objectUrl);status.textContent="Could not read that image."};
   img.src=objectUrl;
  });
  importInput.addEventListener("change",()=>importCovers(importInput.files?.[0]));
  refreshEditor();
 }

 document.querySelectorAll("[data-level]").forEach(b=>b.addEventListener("click",()=>{level=b.dataset.level;favourites=false;showLibrary()}));
 document.querySelectorAll("[data-series]").forEach(b=>b.addEventListener("click",()=>{series=b.dataset.series;showLibrary()}));
 $("saved-nav").addEventListener("click",()=>{favourites=true;level="All";showLibrary()});
 $("admin-nav").addEventListener("click",showAdmin);
 $("manage-resources-nav")?.addEventListener("click",showAdmin);
 $("book-search").addEventListener("input",e=>{query=e.target.value;showLibrary()});
 $("theme-toggle").addEventListener("click",()=>{const dark=root.dataset.theme!=="dark";root.dataset.theme=dark?"dark":"light";setStorage("swift.books.dark.v1",dark);$("theme-toggle").textContent=dark?"Light mode":"Dark mode"});
 $("theme-toggle").textContent=root.dataset.theme==="dark"?"Light mode":"Dark mode";showLibrary();
})();
