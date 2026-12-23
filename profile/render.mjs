import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import * as icons from 'simple-icons';
import subsetFont from 'subset-font';

const dir = path.dirname(fileURLToPath(import.meta.url));
const root = path.dirname(dir);
const out = path.join(dir, 'cards');
const config = JSON.parse(await fs.readFile(path.join(dir, 'config.json'), 'utf8'));
const fontPath = path.join(root, 'node_modules', '@fontsource', 'jetbrains-mono', 'files', 'jetbrains-mono-latin-400-normal.woff2');
const font = await fs.readFile(fontPath).catch(() => null);
const esc = s => String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
const themes = {
  dark: {bg:'#140A0B',panel:'#201012',border:'#392023',text:'#FBF3EC',muted:'#B59A97',accent:'#FF5A5E',levels:['#24100F','#5A0D12','#9A1218','#E1141A','#FF5A5E'],portrait:['#24100F','#451017','#76151C','#A71D27','#D82D39','#F85A60','#FFD0CE']},
  light:{bg:'#FBF3EC',panel:'#F5E7E2',border:'#EAD3CC',text:'#1E0B0C',muted:'#775653',accent:'#B20D19',levels:['#F1E2DD','#F7C6BF','#F08A80','#E1141A','#9A0B10'],portrait:['#F1E2DD','#F6C9C1','#EF8E85','#DA4C50','#BD2633','#8D1725','#51111B']}
};
let t;
const rect=(x,y,w,h,fill,rx=3,extra='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" ${extra}/>`;
const txt=(x,y,s,size=24,fill=t.text,extra='')=>`<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${extra}>${esc(s)}</text>`;
const group=(markup,i=0,cls='pop')=>`<g class="${cls}" style="animation-delay:${Math.min(i,65)*0.022}s">${markup}</g>`;
const label=(s,sub='')=>rect(28,24,11,11,t.accent,2)+txt(51,37,s,25,t.accent)+(sub?txt(51,66,sub,17,t.muted):'');
const sampleLabel=()=>txt(602,35,'SAMPLE DATA',15,t.muted,'text-anchor="end"');
const wrap=(s,n)=>{const words=String(s).split(/\s+/);const lines=[];let line='';for(const w of words){if(line&&line.length+w.length+1>n){lines.push(line);line=w;}else line+=(line?' ':'')+w;}if(line)lines.push(line);return lines;};
const lines=(x,y,s,n,size=22,fill=t.text,dy=size+9)=>wrap(s,n).map((line,i)=>txt(x,y+i*dy,line,size,fill)).join('');
const hash=s=>createHash('sha1').update(s).digest('hex').slice(0,7);
const nice=n=>Number.isFinite(n)?n.toLocaleString('en-US'):'—';
const today=new Date();const sampleEnd=Date.UTC(today.getUTCFullYear(),today.getUTCMonth(),today.getUTCDate());
const sampleDays=Array.from({length:365},(_,i)=>{const d=new Date(sampleEnd-(364-i)*86400000);return {date:d.toISOString().slice(0,10),count:(i*19+Math.floor(i/9)*7)%9<3?0:(i*17)%7+1};});
const sample = {stats:{commits:240,prs:18,issues:9,stars:12,repos:14},languages:[{name:'Python',bytes:40,color:'#3572A5'},{name:'Java',bytes:27,color:'#B07219'},{name:'JavaScript',bytes:18,color:'#F1E05A'},{name:'HTML',bytes:10,color:'#E34C26'},{name:'Other',bytes:5,color:'#758096'}],days:sampleDays};
let data, isSample=false;
try {data=JSON.parse(await fs.readFile(path.join(dir,'data','github.json'),'utf8'));if(!data.stats||!Array.isArray(data.languages)||!Array.isArray(data.days))throw new Error('Missing fields');}
catch(error){data=sample;isSample=true;console.log('Using labeled sample data:',error.code??error.message);}
const glyphs={
 A:['01110','10001','10001','11111','10001','10001','10001'],
 B:['11110','10001','10001','11110','10001','10001','11110'],
 H:['10001','10001','10001','11111','10001','10001','10001'],
 I:['11111','00100','00100','00100','00100','00100','11111'],
 N:['10001','11001','11001','10101','10011','10011','10001'],
 V:['10001','10001','10001','10001','10001','01010','00100'],
 C:['01111','10000','10000','10000','10000','10000','01111'],
 D:['11110','10001','10001','10001','10001','10001','11110'],
 E:['11111','10000','10000','11110','10000','10000','11111'],
 F:['11111','10000','10000','11110','10000','10000','10000'],
 G:['01111','10000','10000','10111','10001','10001','01111'],
 J:['00111','00010','00010','00010','10010','10010','01100'],
 K:['10001','10010','10100','11000','10100','10010','10001'],
 L:['10000','10000','10000','10000','10000','10000','11111'],
 M:['10001','11011','10101','10101','10001','10001','10001'],
 O:['01110','10001','10001','10001','10001','10001','01110'],
 P:['11110','10001','10001','11110','10000','10000','10000'],
 Q:['01110','10001','10001','10001','10101','10010','01101'],
 R:['11110','10001','10001','11110','10100','10010','10001'],
 S:['01111','10000','10000','01110','00001','00001','11110'],
 T:['11111','00100','00100','00100','00100','00100','00100'],
 U:['10001','10001','10001','10001','10001','10001','01110'],
 W:['10001','10001','10001','10101','10101','11011','10001'],
 X:['10001','10001','01010','00100','01010','10001','10001'],
 Y:['10001','10001','01010','00100','00100','00100','00100'],
 Z:['11111','00001','00010','00100','01000','10000','11111']
};
async function portraitPixels(){
  const image=sharp(path.join(dir,'avatar.jpg')).rotate();
  const meta=await image.metadata();
  const w=meta.width,h=meta.height;
  // Center-upper crop, tuned for the provided portrait; adjust in config if necessary.
  const crop=config.avatarCrop??{left:.30,top:.01,width:.42,height:.55};
  const left=Math.min(w-1,Math.round(w*crop.left)), top=Math.min(h-1,Math.round(h*crop.top));
  const width=Math.max(1,Math.min(w-left,Math.round(w*crop.width))),height=Math.max(1,Math.min(h-top,Math.round(h*crop.height)));
  const {data:p}=await image.extract({left,top,width,height}).resize(40,40,{fit:'cover'}).grayscale().normalize().raw().toBuffer({resolveWithObject:true});
  return p;
}
const pixels=await portraitPixels();
function header(){
  let b=rect(24,24,372,372,t.panel,12);
  for(let i=0;i<1600;i++){
    const x=i%40,y=Math.floor(i/40);
    const inside=((x-19.5)/19)**2+((y-20)/23)**2<1.2;
    const light=mode==='dark'?pixels[i]:255-pixels[i];
    const level=inside?Math.round(light*6/255):0;
    b+=group(rect(38+x*8.5,38+y*8.5,7.3,7.3,t.portrait[level],1),Math.floor((x+y)/2));
  }
  const name=String(config.displayName).toUpperCase().slice(0,8);
  const step=Math.min(18,Math.floor(808/(name.length*6+1)));
  const cols=name.length*6-1;
  const x0=436,y0=76;
  for(let y=0;y<11;y++)for(let x=0;x<cols+2;x++)b+=rect(x0+x*step,y0+y*step,step-2,step-2,t.levels[(x*7+y*19)%11===0?1:0],2);
  for(let j=0;j<name.length;j++){const g=glyphs[name[j]]??Array(7).fill('00000');g.forEach((row,y)=>[...row].forEach((bit,x)=>{if(bit==='1')b+=group(rect(x0+(1+j*6+x)*step,y0+(2+y)*step,step-2,step-2,t.accent,2),j*7+x+y,'glow');}));}
  b+=txt(436,45,'@'+config.username,22,t.muted);
  const roleParts=config.role.split(' | ');
  b+=roleParts.length>2?txt(436,309,roleParts[0],24)+txt(436,342,roleParts.slice(1).join(' | '),24,t.muted):lines(436,309,config.role,52,24,t.text,33);
  b+=rect(436,374,10,10,t.accent,2)+txt(458,384,config.location,20,t.muted);
  return [1280,420,b];
}
function about(){
  let b=label('activity / about','Personal milestones • git log style');
  const h=105+config.about.length*58;
  b+=`<path d="M48 99 V${h-35}" stroke="${t.border}" stroke-width="3" fill="none"/>`;
  config.about.forEach((item,i)=>{const y=110+i*58;b+=group(rect(40,y-15,16,16,t.accent,3)+txt(78,y,hash(item.message),20,t.muted)+txt(200,y,(i===0?'[HEAD → main]  ':'')+item.message,23)+txt(1252,y,item.date,18,t.muted,'text-anchor="end"'),i*8);});
  return [1280,h,b];
}
const iconMap={'Python':'siPython','Java':'siOpenjdk','C':'siC','C++':'siCplusplus','JavaScript':'siJavascript','HTML':'siHtml5','React':'siReact','FastAPI':'siFastapi','PyTorch':'siPytorch','Scikit-learn':'siScikitlearn','MongoDB':'siMongodb','MySQL':'siMysql','SQLite':'siSqlite','AWS':'siAmazonwebservices','Linux':'siLinux','Git':'siGit','GitHub':'siGithub','LinkedIn':'siLinkedin','TypeScript':'siTypescript','Docker':'siDocker','ONNX Runtime':'siOnnx','Railway':'siRailway'};
function logo(name,x,y,size=46){const icon=icons[iconMap[name]];if(icon){const color=['GitHub','Java','Linux','Railway'].includes(name)?t.text:'#'+icon.hex;return `<g transform="translate(${x} ${y}) scale(${size/24})"><path fill="${color}" d="${icon.path}"/></g>`;}return txt(x+size/2,y+size*.7,name==='AWS'?'aws':name==='LinkedIn'?'in':name==='Java'?'J':name.slice(0,3),size*.45,t.accent,'text-anchor="middle"');}
function stack(){
  let b=label('technology stack','Languages • frameworks • databases • tools');
  const cols=6,tw=194,th=113;
  config.stack.forEach((s,i)=>{const x=29+i%cols*204,y=84+Math.floor(i/cols)*123;b+=group(rect(x,y,tw,th,t.panel,8)+logo(s,x+(tw-46)/2,y+15)+txt(x+tw/2,y+89,s,19,t.text,'text-anchor="middle"'),i*4,'flip');});
  return [1280,98+Math.ceil(config.stack.length/cols)*123,b];
}
function stats(){
 let b=label('GitHub stats','Public activity');if(isSample)b+=sampleLabel();
 const entries=[['Commits','commits'],['PRs','prs'],['Issues','issues'],['Stars','stars'],['Repos','repos']];
 const max=Math.max(1,...entries.map(([,k])=>Number(data.stats[k])||0));
 entries.forEach(([name,key],i)=>{const x=36+i*116,n=Number(data.stats[key]);const height=n>0?Math.max(1,Math.round(13*Math.log1p(n)/Math.log1p(max))):0;
 for(let j=0;j<13;j++)b+=rect(x,320-j*16,91,13,t.levels[0],2);
 for(let j=0;j<height;j++)b+=group(rect(x,320-j*16,91,13,t.levels[1+Math.min(3,Math.floor(4*j/Math.max(1,height)))],2),i*5+j,'drop');
 b+=txt(x+45,304-height*16,nice(n),25,t.text,'text-anchor="middle"')+txt(x+45,365,name,18,t.muted,'text-anchor="middle"');});
 return [630,392,b];
}
function languages(){
 let b=label('code breakdown','By bytes in owned repositories');if(isSample)b+=sampleLabel();
 const raw=data.languages.filter(l=>l.bytes>0).sort((a,b)=>b.bytes-a.bytes);
 const top=raw.slice(0,5),rest=raw.slice(5).reduce((s,l)=>s+l.bytes,0);
 if(rest)top.push({name:'Other',bytes:rest,color:'#87919D'});
 const total=top.reduce((s,l)=>s+l.bytes,0);
 const shares=top.map(l=>({...l,percent:total?100*l.bytes/total:0}));
 const counts=shares.map(l=>Math.floor(l.percent));let remaining=100-counts.reduce((a,b)=>a+b,0);
 if(total){shares.map((l,i)=>({i,frac:l.percent-counts[i]})).sort((a,b)=>b.frac-a.frac).forEach(l=>{if(remaining>0){counts[l.i]++;remaining--;}});}
 const colors=shares.flatMap((l,i)=>Array(counts[i]).fill(l.color&&/^#[\da-f]{6}$/i.test(l.color)?l.color:t.accent));
 for(let i=0;i<100;i++)b+=group(rect(32+i%10*26,91+Math.floor(i/10)*26,23,23,colors[i]??t.levels[0],3),Math.floor(i/2));
 shares.forEach((l,i)=>{const y=110+i*40;b+=rect(316,y-14,14,14,l.color&&/^#[\da-f]{6}$/i.test(l.color)?l.color:t.accent,2)+txt(342,y,l.name.length>15?l.name.slice(0,14)+'…':l.name,18)+txt(602,y,l.percent.toFixed(1)+'%',19,t.muted,'text-anchor="end"');});
 if(!total)b+=txt(318,124,'No language data',19,t.muted);
 return [630,392,b];
}
function streak(){
 let b=label('contribution calendar','Rolling year • daily activity');
 if(isSample)b+=txt(1250,37,'SAMPLE DATA',17,t.muted,'text-anchor="end"');
 const days=[...data.days].sort((a,b)=>a.date.localeCompare(b.date)),map=new Map(days.map(d=>[d.date,d]));
 const ticks=days.map(d=>new Date(d.date+'T00:00:00Z').getTime());
 const start=ticks.length?Math.min(...ticks):Date.now(),end=ticks.length?Math.max(...ticks):start;
 const first=new Date(start); first.setUTCDate(first.getUTCDate()-first.getUTCDay());
 let seq=0,best=0,bestEnd=-1,total=0,current=0;
 const cells=[];
 for(let time=first.getTime();time<=end;time+=86400000){const dt=new Date(time),date=dt.toISOString().slice(0,10),d=map.get(date),n=Number(d?.count)||0;cells.push({dt,date,n});total+=n;seq=n>0?seq+1:0;if(seq>best){best=seq;bestEnd=cells.length-1;}}
 current=seq;if(cells.at(-1)?.n===0){for(let i=cells.length-2;i>=0&&cells[i].n>0;i--)current++;}
 const max=Math.max(1,...cells.map(c=>c.n)),step=21;let lastMonthWeek=-10;
 cells.forEach((c,i)=>{const week=Math.floor(i/7),day=i%7,x=50+week*step,y=110+day*step;const level=c.n?Math.max(1,Math.ceil(c.n/max*4)):0;
 if(c.dt.getTime()>=start&&(c.dt.getUTCDate()===1||(c.dt.getTime()===start&&c.dt.getUTCDate()<=7))&&week-lastMonthWeek>=3){b+=txt(x,96,c.dt.toLocaleString('en-US',{month:'short',timeZone:'UTC'}),16,t.muted);lastMonthWeek=week;}
 b+=rect(x,y,17,17,t.levels[level],2);
 if(i>bestEnd-best&&i<=bestEnd)b+=group(rect(x,y,17,17,t.accent,2),i-(bestEnd-best),'glow');
 });
 const stamp=best?cells[bestEnd-best+1].date+' to '+cells[bestEnd].date:'No active streak';
 [['Contributions',total,''],['Current streak',current,'days'],['Longest streak',best,stamp]].forEach(([s,n,extra],i)=>{const x=50+i*410;b+=txt(x,295,s,20,t.muted)+txt(x,337,nice(n),40,t.accent)+txt(x,366,extra,17,t.muted);});
 return [1280,390,b];
}
function project(p){
 let b=rect(27,24,18,18,t.accent,3)+group(txt(61,42,p.name,30,t.accent),0);
 b+=group(lines(29,91,p.description,42,22,t.text,31),8);
 if(p.language)b+=rect(30,166,12,12,t.accent,2)+txt(51,178,p.language,18,t.muted);
 b+=group(lines(29,222,(p.tags??[]).join('  /  '),52,17,t.muted,24),14);
 return [630,260,b];
}
function credentials(){
 let b=label('research & credentials','Selected academic and professional milestones');
 b+=txt(30,110,'RESEARCH INTERNSHIP',19,t.accent)+lines(30,147,config.research.title,88,23,t.text,32)+txt(30,218,config.research.status,19,t.muted);
 let y=268;b+=txt(30,y,'CERTIFICATIONS',19,t.accent);
 config.certifications.forEach((c,i)=>b+=group(rect(30,y+22+i*32,8,8,t.accent,2)+txt(49,y+33+i*32,c,21),i*6));
 b+=txt(690,y,'ACHIEVEMENTS',19,t.accent);
 config.achievements.forEach((c,i)=>b+=group(rect(690,y+22+i*32,8,8,t.accent,2)+txt(709,y+33+i*32,c,20),i*6));
 return [1280,410,b];
}
function link(name){return [630,100,logo(name,28,26,48)+txt(98,61,name,26,t.text)+txt(594,60,'↗',26,t.accent,'text-anchor="end"')];}
function footer(){let b=txt(30,43,'$ git push origin main',26,t.text);for(let i=0;i<80;i++)b+=group(rect(30+i*15.2,66,13,12,t.levels[1+i%4],2),Math.floor(i/2));b+=group(txt(30,118,'Everything up-to-date',22,t.accent),50);return [1280,144,b];}
const cardVersions = new Map();
async function save(id,[w,h,body],alt){
 // Embed a per-card subset; fall back to the complete local font if subsetting fails.
 let embedded='';
 if(font){let bytes=font;try{const chars=[...new Set((body.match(/<text[^>]*>([\s\S]*?)<\/text>/g)??[]).map(s=>s.replace(/<[^>]+>/g,'')).join('')+'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 &;#→↗…—')].join('');bytes=await subsetFont(font,chars,{targetFormat:'woff2'});}catch{}embedded=`@font-face{font-family:JetBrains;src:url(data:font/woff2;base64,${bytes.toString('base64')}) format('woff2');}`;}
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img"><title>${esc(alt)}</title><style>${embedded}text{font-family:JetBrains,'Courier New',monospace}.pop,.glow,.flip,.drop{transform-box:fill-box;transform-origin:center;animation:appear 12s ease-in-out infinite}.glow{animation-name:glow}.flip{animation-name:flip}.drop{animation-name:drop}@keyframes appear{0%,100%{opacity:.18}14%,82%{opacity:1}94%{opacity:.18}}@keyframes glow{0%,100%{opacity:.12}15%,82%{opacity:1}94%{opacity:.12}}@keyframes flip{0%,100%{opacity:.12;transform:scaleX(.1)}15%,82%{opacity:1;transform:scaleX(1)}94%{opacity:.12;transform:scaleX(.1)}}@keyframes drop{0%,100%{opacity:.1;transform:translateY(-12px)}15%,82%{opacity:1;transform:translateY(0)}94%{opacity:.1;transform:translateY(0)}}@media(prefers-reduced-motion:reduce){.pop,.glow,.flip,.drop{animation:none!important;opacity:1!important;transform:none!important}}</style>${rect(1,1,w-2,h-2,t.bg,12,`stroke="${t.border}" stroke-width="2"`)}${body}</svg>`;
 await fs.writeFile(path.join(out,id+'-'+mode+'.svg'),svg);
  if (["stats", "languages", "streak"].includes(id)) {
    const base = id + "-" + mode;
    const digest = createHash("sha256")
      .update(svg).digest("hex").slice(0, 12);

    const versioned = base + "-" + digest + ".svg";

    await fs.writeFile(path.join(out, versioned), svg);
    cardVersions.set(base, versioned);

    for (const old of await fs.readdir(out)) {
      if (
        old.startsWith(base + "-") &&
        old.endsWith(".svg") &&
        old !== versioned
      ) {
        await fs.unlink(path.join(out, old));
      }
    }
  }

}
await fs.mkdir(out,{recursive:true});
let mode;
for(mode of Object.keys(themes)){
 t=themes[mode];
 await save('header',header(),config.name+' • '+config.role);
 await save('about',about(),'About and milestones');
 await save('stack',stack(),'Technology stack: '+config.stack.join(', '));
 await save('stats',stats(),(isSample?'Sample ':'')+'GitHub statistics');
 await save('languages',languages(),(isSample?'Sample ':'')+'Repository language distribution');
 await save('streak',streak(),(isSample?'Sample ':'')+'Contribution calendar');
 for(let i=0;i<config.projects.length;i++)await save('project-'+(i+1),project(config.projects[i]),config.projects[i].name+' — '+config.projects[i].description);
 await save('credentials',credentials(),'Research, certifications and achievements');
 await save('github',link('GitHub'),'GitHub profile');
 await save('linkedin',link('LinkedIn'),'LinkedIn profile');
 await save('footer',footer(),'Animated git push footer');
}
const entries=[
 [{id:'header',alt:config.name+' — '+config.role}],
 [{id:'about',alt:'About and milestones'}],
 [{id:'stack',alt:'Technology stack'}],
 [{id:'stats',alt:(isSample?'Sample ':'')+'GitHub statistics'},{id:'languages',alt:(isSample?'Sample ':'')+'Language distribution'}],
 [{id:'streak',alt:(isSample?'Sample ':'')+'Contribution calendar'}],
 ...Array.from({length:Math.ceil(config.projects.length/2)},(_,i)=>config.projects.slice(i*2,i*2+2).map((p,j)=>({id:'project-'+(i*2+j+1),url:p.url,website:p.website,name:p.name,alt:p.name+' — '+p.description}))),
 [{id:'credentials',alt:'Research, certifications and achievements'}],
 [{id:'github',url:config.links.github,alt:'GitHub'},{id:'linkedin',url:config.links.linkedin,alt:'LinkedIn'}],
 [{id:'footer',alt:'Git push terminal'}]
];
function picture(e, width) {
  const getPath = mode =>
    "profile/cards/" +
    (cardVersions.get(e.id + "-" + mode) ||
     e.id + "-" + mode + ".svg");

  const dark = getPath("dark");
  const light = getPath("light");

  const p = '<picture>' +
    '<source media="(prefers-color-scheme: dark)" srcset="' + dark + '">' +
    '<source media="(prefers-color-scheme: light)" srcset="' + light + '">' +
    '<img alt="' + esc(e.alt) + '" src="' + dark + '" width="' + width + '">' +
    '</picture>';

  return e.url
    ? '<a href="' + esc(e.url) + '">' + p + '</a>'
    : p;
}
const projectRow = row => row.every(e => e.id.startsWith('project-'));
const websiteLinks = row => row.filter(e=>e.website).map(e=>'<a href="'+esc(e.website)+'">'+esc(e.name)+' · Live Website ↗</a>').join(' &nbsp; | &nbsp; ');
const readme=entries.map(row=>{
  const cards='<p align="center">'+row.map(e=>picture(e,row.length===1&&!projectRow(row)?'100%':'49%')).join(' ')+'</p>';
  const links=websiteLinks(row);
  return cards+(links?'\n<p align="center">'+links+'</p>':'');
}).join('\n\n')+'\n';
await fs.writeFile(path.join(root,'README.md'),readme);
const preview=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Profile card preview</title><style>body{margin:0;font:15px system-ui;background:#0d1117;color:#e6edf3}header{position:sticky;top:0;background:inherit;padding:14px;text-align:center;z-index:2}button{font:inherit;margin:0 5px;padding:7px 14px;border:1px solid #777;border-radius:5px;cursor:pointer}main{max-width:896px;margin:12px auto;padding:10px}.row{display:flex;gap:8px;margin-bottom:8px}.row>*{flex:1;min-width:0}.row img{display:block;width:100%;height:auto}.row.single-project{justify-content:center}.row.single-project>*{flex:0 1 49%}.project-links{text-align:center;margin:0 0 8px}.project-links a{color:inherit;text-underline-offset:3px}body.light{background:#fff;color:#24292f}@media(max-width:540px){.row{flex-wrap:wrap}.row>*{min-width:100%}.row.single-project>*{flex-basis:100%}}</style></head><body><header><button onclick="setMode('dark')">Dark</button><button onclick="setMode('light')">Light</button><button onclick="document.querySelectorAll('img').forEach(i=>{i.src=i.src.split('?')[0]+'?r='+Date.now()})">Replay animations</button></header><main>${entries.map(row=>`<div class="row${projectRow(row)&&row.length===1?' single-project':''}">${row.map(e=>{const img=`<img data-id="${e.id}" src="profile/cards/${e.id}-dark.svg" alt="${esc(e.alt)}">`;return e.url?`<a href="${esc(e.url)}">${img}</a>`:img;}).join('')}</div>${websiteLinks(row)?'<div class="project-links">'+websiteLinks(row)+'</div>':''}`).join('')}</main><script>function setMode(m){document.body.classList.toggle('light',m==='light');document.querySelectorAll('img').forEach(i=>i.src='profile/cards/'+i.dataset.id+'-'+m+'.svg')}</script></body></html>`;
await fs.writeFile(path.join(root,'preview.html'),preview);
console.log('Rendered both themes and generated README.md and preview.html.');
