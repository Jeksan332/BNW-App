'use strict';
const G=require('./kit/gauges');
const M=require('./profile-model');
const Tabs=require('./tabs');
const Appearance=require('./appearance');
const HU=require('./hu-audio');
const Motorsport=require('./m-style');
const TOP=165, BOTTOM=365, MID=(TOP+BOTTOM)/2;
const LEVEL_LEFT=80, LEVEL_RIGHT=680;
const volumeLabels={2:'MEDIA',3:'CALL',4:'RINGTONE',5:'NAVIGATION',6:'ASSISTANT',7:'TRAFFIC',8:'GONG / PDC'};
function tickAt(y,max){max=max||10;return Math.max(-max,Math.min(max,Math.round((MID-y)*max/100)));}
function levelAt(x){return Math.max(-2,Math.min(2,Math.round((x-LEVEL_LEFT)*4/(LEVEL_RIGHT-LEVEL_LEFT)-2)));}
function draw(r,theme,s,a,profiles) {
    const skin=Appearance.skin(s.skin),tr=v=>Appearance.translate(v,s.language);
    const white=skin.text,dim=skin.dim,red=skin.select,targets=[];
    const tabs=Tabs.entries(s.audioType),selected=tabs.indexOf(s.tab);
    function text(v,x,y,size,color,opt){
        const label=tr(v),style=Object.assign({font:'eqwide'},opt);
        if(style.maxWidth&&r.textWidth){
            const width=r.textWidth(label,size,style);
            if(width>style.maxWidth)size*=style.maxWidth/width;
        }
        r.text(label,x,y,size,color||white,style);
    }
    function target(key,x,y,w,h,run){targets.push({key,x,y,w,h,r:8,run});}
    function panel(x,y,w,h,fill,edge){
        r.roundRect(x,y,w,h,9,edge||skin.dim);
        r.roundRect(x+1.5,y+1.5,w-3,h-3,8,fill||skin.button);
    }
    function button(key,label,x,y,w,run,primary){
        const cx=x+w/2,cy=y+19;
        panel(x,y,w,38,primary?skin.active:skin.button,primary?skin.accent:(skin.edge||skin.dim));
        if(label==='-'||label==='+'){
            r.line(cx-10,cy,cx+10,cy,3,white);
            if(label==='+')r.line(cx,cy-10,cx,cy+10,3,white);
        }else text(label,cx,y+26,19,white,{align:'center',maxWidth:w-16});
        target(key,x,y,w,38,run);
    }
    function toggle(key,label,value,x,y,run,enabled){
        text(label,x,y+27,20,enabled?white:dim);r.roundRect(x+230,y,100,38,19,value?skin.accent:'#383e49');
        r.roundRect(x+(value?297:235),y+5,28,28,14,white);text(value?'ON':'OFF',x+350,y+26,17,enabled?white:dim);
        if(enabled)target(key,x,y,440,42,run);
    }
    function slider(id,label,x,value,enabled){
        const max=id==='surroundLevel'?2:10, step=100/max;
        const y=MID-(Number.isFinite(value)?value:0)*step;
        if(s.editing===id)r.roundRect(x-34,TOP-8,68,BOTTOM-TOP+16,8,skin.active);
        r.roundRect(x-13,TOP,26,BOTTOM-TOP,4,skin.track);
        for(let t=-max;t<=max;t++){const major=t===0||Math.abs(t)===max||(max===10&&Math.abs(t)===5);r.line(x-(major?23:19),MID-t*step,x+(major?23:19),MID-t*step,1,major?'#a5afbd':'#626c7a');}
        if(enabled){r.fillRect(x-3,y,6,BOTTOM-y,skin.accent);r.roundRect(x-23,y-9,46,18,3,skin.button);r.line(x-19,y,x+19,y,3,skin.bright);}
        text(label,x,405,16,dim,{align:'center'});text(enabled?((value>0?'+':'')+value):'--',x,430,18,enabled?white:dim,{align:'center'});
        if(enabled){const t={key:'slider-'+id,x:x-32,y:TOP-8,w:64,h:BOTTOM-TOP+16,r:8,run:()=>a.toggleEdit(id),touch:(phase,tx,ty)=>a.touchEdit(id,ty)};
            if(s.editing===id)t.turn=d=>a.edit(id,(s.tab==='Profiles'?M.value(s.draft,id):s.tab==='Scene'?s.scene[id]:s.surroundLevel)+d);targets.push(t);}
    }
    function surroundSlider(value,enabled){
        const left=LEVEL_LEFT,right=LEVEL_RIGHT,mid=(left+right)/2,y=315;
        const x=mid+(Number.isFinite(value)?value:0)*(right-left)/4;
        text('LEVEL',66,264,20,enabled?white:dim);
        text(enabled?((value>0?'+':'')+value):'--',right,264,20,enabled?white:dim,{align:'right'});
        if(s.editing==='surroundLevel')r.roundRect(left-20,y-32,right-left+40,64,12,skin.active);
        r.roundRect(left,y-5,right-left,10,5,'#343b46');
        if(enabled)r.roundRect(Math.min(mid,x),y-5,Math.max(1,Math.abs(x-mid)),10,5,skin.accent);
        for(let t=-2;t<=2;t++){const tx=mid+t*(right-left)/4;r.line(tx,y+15,tx,y+25,2,'#8993a2');text(t>0?'+'+t:t,tx,y+50,16,dim,{align:'center'});}
        if(enabled)r.roundRect(x-9,y-17,18,34,6,white);
        if(enabled){const t={key:'slider-surroundLevel',x:left-20,y:y-30,w:right-left+40,h:90,r:8,
            run:()=>a.toggleEdit('surroundLevel'),touch:(phase,tx)=>a.edit('surroundLevel',levelAt(tx))};
            if(s.editing==='surroundLevel')t.turn=d=>a.edit('surroundLevel',s.surroundLevel+d);targets.push(t);}
    }
    Motorsport.backdrop(r,skin);
    Motorsport.mark(r,40,55,26);
    r.line(134,49,134,88,1,white);
    text('EQ DSP BMW M',158,80,28,white);
    if(s.tab!=='Profiles')text(s.coding?'HU audio coding':tabs[selected],525,78,22,dim,{maxWidth:330});
    r.line(36,96,1564,96,1,skin.track);
    button('back','BACK',1405,49,155,a.back);
    const ready=M.controls.every(id=>s.available[id]);
    if(s.tab==='Profiles'){
        const level=s.groupLevel,ru=s.language==='ru';
        const signed=v=>v>0?'+'+v:String(v);
        const unit=f=>f>=1000?f/1000+(ru?' кГц':' kHz'):f+(ru?' Гц':' Hz');
        r.line(213,112,213,461,1,dim);r.line(1300,112,1300,461,1,dim);
        text('MAIN SYNC',107,139,19,white,{align:'center'});
        text(level?volumeLabels[level.id]:'MainSink',107,163,14,dim,{align:'center',maxWidth:184});
        text(level?level.value:Number.isInteger(s.volume)?s.volume:'—',107,205,36,white,{align:'center'});
        panel(93,220,28,185,skin.panel,skin.track);
        for(let i=0;i<=5;i++)r.line(59,228+i*34,78,228+i*34,2,dim);
        if(level){
            const y=397-169*(level.value-level.min)/(level.max-level.min);
            r.roundRect(96,y,22,402-y,5,skin.accent);
            r.roundRect(85,y-7,44,15,5,white);
        }
        text(ru?'Штатная ручка':'OEM knob',107,438,15,dim,{align:'center',maxWidth:185});
        const preset=s.preview||s.selected;
        text(s.preview?(ru?'НЕ ПРИМЕНЁН':'NOT APPLIED'):tr('Live values').toUpperCase(),248,137,17,white,{maxWidth:370});
        button('home-preset-prev','-',650,110,56,()=>a.cycleHomePreset(-1));
        button('home-preset-name',tr(preset).toUpperCase(),714,110,282,()=>a.preview(preset));
        button('home-preset-next','+',1004,110,56,()=>a.cycleHomePreset(1));
        if(s.preview&&ready&&!s.writing)button('home-preset-apply',ru?'ПРИМЕНИТЬ':'APPLY',1070,110,202,a.applyPreview,true);
        else text(ru?'ШАГИ':'STEPS',1268,137,17,dim,{align:'right'});
        [-10,-5,0,5,10].forEach(v=>{
            const y=MID-v*10;
            r.line(295,y,1274,y,v===0?2:1,v===0?(skin.zero||white):skin.track);
            text(signed(v),280,y+7,19,white,{align:'right'});
        });
        const points=M.eqIds.map((id,i)=>{
            const f=M.frequencies[i],x=355+i*143,value=M.value(s.draft,id);
            r.line(x,TOP,x,BOTTOM,1,skin.track);
            text(f>=1000?f/1000+'k':f,x,394,19,white,{align:'center'});
            return {id,x,f,value,y:MID-value*10};
        });
        const chosen=points.find(p=>p.id===s.editing&&s.available[p.id])||points.find(p=>s.available[p.id]);
        if(chosen)for(let y=chosen.y;y<BOTTOM;y+=8)r.line(chosen.x,y,chosen.x,Math.min(y+5,BOTTOM),2,skin.accent);
        else text('No EQ data',740,242,22,white,{align:'center'});
        // The curve interpolates OEM steps only.
        for(let i=1;i<points.length;i++){
            const p=points[i-1],q=points[i];if(!s.available[p.id]||!s.available[q.id])continue;
            const curve=[];
            for(let j=0;j<=32;j++){
                const t=j/32;
                curve.push([p.x+(q.x-p.x)*t,p.y+(q.y-p.y)*t*t*(3-2*t)]);
            }
            for(let j=1;j<curve.length;j++)r.line(curve[j-1][0],curve[j-1][1],curve[j][0],curve[j][1],4,skin.curve||white);
        }
        points.forEach(p=>{
            if(!s.available[p.id])return;
            if(chosen===p){r.circle(p.x,p.y,16,skin.accent);r.circle(p.x,p.y,12,skin.bg);}
            r.circle(p.x,p.y,8,white);
            // Put labels on the open side of steep segments, inside the grid at the limits.
            const above=p.y>TOP+42&&(p.y>BOTTOM-42||p.value>=0);
            const y=above?p.y-26:p.y+40;
            r.roundRect(p.x-27,y-20,54,26,6,skin.panel);
            text(signed(p.value),p.x,y,20,white,{align:'center',maxWidth:50});
            targets.push({key:'slider-'+p.id,x:p.x-60,y:TOP-11,w:120,h:BOTTOM-TOP+22,r:8,
                run:()=>a.toggleEdit(p.id),touch:(phase,x,y)=>a.dragBand(p.id,phase,y),
                turn:s.editing===p.id?d=>a.edit(p.id,M.value(s.draft,p.id)+d):undefined});
        });
        if(chosen){
            const p=chosen;
            if(s.dragBand===p.id){
                const x=p.x>1040?p.x-229:p.x+59,y=p.y<265?BOTTOM-45:TOP+5;
                r.line(p.x,p.y+(y<p.y?-16:16),x+90,y+20,1,skin.accent);
                panel(x,y,180,40,skin.bg,skin.accent);
                text(unit(p.f)+' · '+signed(p.value),x+90,y+27,18,white,{align:'center',maxWidth:166});
            }
            text(tr('BAND')+'  0'+(points.indexOf(p)+1),1330,135,18,dim);
            text(unit(p.f),1330,175,32,white,{maxWidth:235});
            button('minus-band','-',1325,189,72,()=>a.edit(p.id,M.value(s.draft,p.id)-1));
            text(signed(p.value),1445,217,25,white,{align:'center'});
            button('plus-band','+',1492,189,72,()=>a.edit(p.id,M.value(s.draft,p.id)+1));
        }
        ['bass','treble'].forEach((id,i)=>{
            const y=259+i*80;
            text(id.toUpperCase(),1325,y,18,white);
            text(s.available[id]?signed(M.value(s.draft,id)):'—',1564,y,23,white,{align:'right'});
            if(s.available[id]){
                button('minus-'+id,'-',1325,y+10,116,()=>a.edit(id,M.value(s.draft,id)-1));
                button('plus-'+id,'+',1449,y+10,115,()=>a.edit(id,M.value(s.draft,id)+1));
            }
        });
        ['Soft','Flat','Night'].forEach((name,i)=>{
            if(s.names.includes(name))button('quick-'+name,tr(name).toUpperCase(),277+i*337,417,316,()=>a.quickPreset(name),s.preview===name);
        });
        if(ready)button('flat','FLAT',1325,417,239,a.flat);
    } else if(s.tab==='Presets'){
        const first=Math.min(Math.max(0,s.names.length-6),Math.floor((s.profileScroll||0)/50));
        s.names.slice(first,first+6).forEach((name,j)=>{const i=first+j,y=125+j*50,active=s.active===name,selected=name===s.selected;
            const preview=name===s.preview;
            if(preview)panel(56,y,338,47,skin.active,skin.accent);
            else if(active)r.roundRect(56,y,338,47,7,skin.button);
            r.line(62,y+46,388,y+46,preview?3:1,preview?skin.accent:skin.track);
            text(name,66,y+31,21,preview?white:dim,{align:'left'});
            if(active){r.line(351,y+22,357,y+28,2,red);r.line(357,y+28,369,y+17,2,red);}
            target('profile-'+i,56,y,338,47,()=>a.preview(name));
            targets[targets.length-1].navigate=d=>a.navigateProfile(i,d);
        });
        if(s.names.length>6){const max=(s.names.length-6)*50,top=125+(s.profileScroll||0)/max*175;
            r.roundRect(405,125,4,300,2,'#30343b');r.roundRect(405,top,4,125,2,'#858b95');
            r.scroll={y:125,bar:{x:405,y:125,w:4,h:300},focusItems:true};
        }
        r.line(423,114,423,455,1,skin.track);
        const name=s.preview||s.active,profile=s.preview?(profiles?profiles.get(name):M.defaults(name)):s.draft;
        text(s.preview?'Stored preset':'Live values',465,125,17,dim);text(name||'Current sound',465,166,32,white);
        const xs=[510,615,720,825,930,1035,1140],cy=290;
        [-10,0,10].forEach(v=>{const y=cy-v*8;r.line(490,y,1170,y,1,skin.track);text(v>0?'+'+v:v,474,y+5,15,dim,{align:'right'});});
        for(let i=0;i<7;i++){
            const value=profile.eq[i],y=cy-value*8;
            r.line(xs[i],206,xs[i],374,1,skin.track);
            text(M.frequencies[i]>=1000?M.frequencies[i]/1000+'k':M.frequencies[i],xs[i],401,16,dim,{align:'center'});
            if(!s.preview&&!s.available[M.eqIds[i]]){text('—',xs[i],432,16,dim,{align:'center'});continue;}
            if(i&&(s.preview||s.available[M.eqIds[i-1]])){const py=cy-profile.eq[i-1]*8;r.line(xs[i-1],py,xs[i],y,3,skin.curve||skin.accent);}
            r.circle(xs[i],y,6,skin.bright);
            text((value>0?'+':'')+value,xs[i],432,16,white,{align:'center'});
        }
        r.line(1220,165,1220,440,1,skin.track);
        text('BASS',1250,220,17,dim);text(s.preview||s.available.bass?profile.bass:'—',1490,220,25,white,{align:'right'});
        text('TREBLE',1250,280,17,dim);text(s.preview||s.available.treble?profile.treble:'—',1490,280,25,white,{align:'right'});
        text(s.preview?'Current settings stay unchanged':'Select a preset',1245,340,15,dim,{maxWidth:310});
        if(s.preview&&ready&&!s.writing)button('apply-preview','APPLY',1260,390,250,a.applyPreview,true);
        else if(s.preview)text(ready?'Applying changes':'Full EQ unavailable',1245,410,17,dim);
    } else if(s.tab==='Scene'){
        if((s.available.balance&&s.scene.balance!==0)||(s.available.fader&&s.scene.fader!==0))button('reset-scene','RESET',1220,49,164,a.resetScene);
        const scene=s.positionPreview||s.scene,enabled=s.available.balance&&s.available.fader;
        const axis=s.editing==='position-x'?'balance':s.editing==='position-y'?'fader':null;
        [['balance',230,'BALANCE','RIGHT','LEFT'],['fader',533,'FADE','FRONT','REAR']].forEach(([id,x,label,high,low])=>{
            slider(id,label,x,scene[id],!!s.available[id]);
            if(!s.available[id])return;
            text(high,x+47,172,14,axis===id?skin.bright:dim);
            text(low,x+47,371,14,axis===id?skin.bright:dim);
            button('minus-'+id,'-',x-105,439,99,()=>a.edit(id,s.scene[id]-1));
            button('plus-'+id,'+',x+6,439,99,()=>a.edit(id,s.scene[id]+1));
        });
        const cx=1090,cy=288,dx=15,dy=11;
        const horizontal=axis==='balance'?skin.accent:dim,vertical=axis==='fader'?skin.accent:dim;
        text('SOUND POSITION',cx,119,20,white,{align:'center'});
        text('FRONT',cx,142,15,vertical,{align:'center'});
        text('REAR',cx,444,15,vertical,{align:'center'});
        text('LEFT',cx-216,cy+6,15,horizontal,{align:'right'});
        text('RIGHT',cx+216,cy+6,15,horizontal);
        r.roundRect(cx-192,cy-132,384,264,66,skin.track);
        r.roundRect(cx-190,cy-130,380,260,64,skin.panel);
        for(const side of [-1,1]){
            const x=cx+side*83;
            for(const row of [-1,1]){
                const y=cy+row*57;
                r.roundRect(x-53,y-37,106,74,20,skin.button);
                r.roundRect(x-31,y+20,62,12,6,skin.track);
            }
        }
        r.line(cx,cy-120,cx,cy+120,1,vertical);r.line(cx-166,cy,cx+166,cy,1,horizontal);
        for(let i=-10;i<=10;i++)if(i){
            const n=i%5?2:6;
            r.line(cx-n,cy+i*dy,cx+n,cy+i*dy,1,dim);
            r.line(cx+i*dx,cy-n,cx+i*dx,cy+n,1,dim);
        }
        if(enabled){
            const x=cx+scene.balance*dx,y=cy-scene.fader*dy;
            r.line(cx,y,x,y,2,skin.accent);r.line(x,cy,x,y,2,skin.accent);
            r.circle(x,y,19,skin.active);r.circle(x,y,15,skin.accent);r.circle(x,y,13,skin.panel);
            r.circle(x,y,8,s.positionPreview?skin.bright:red);
            text(axis?(axis==='balance'?'BALANCE':'FADE'):s.positionPreview?'Release to apply':'Drag the point',cx,474,15,dim,{align:'center'});
            targets.push({key:'scene-position',x:cx-176,y:cy-130,w:352,h:260,r:48,
                // First press selects balance, second selects fader, third exits.
                run:()=>a.toggleEdit(axis?'position-y':'position-x'),
                turn:axis?d=>a.edit(axis,s.scene[axis]+d):undefined,
                touch(phase,tx,ty){
                    if(phase===3&&(Math.abs(tx-cx)>176||Math.abs(ty-cy)>130))return a.position(phase,null,null);
                    a.position(phase,M.tick((tx-cx)/dx),M.tick((cy-ty)/dy));
                }
            });
        }else text('Scene controls unavailable',cx,474,16,dim,{align:'center'});
    } else if(s.tab==='Surround'){
        if(s.available.surround){toggle('surround','SURROUND',s.surround,66,155,a.toggleSurround,true);
            if(s.available.surroundLevel)surroundSlider(s.surroundLevel,true);
        }else{
            panel(86,158,1420,245,skin.panel);
            Motorsport.mark(r,120,190,36);
            text('OEM surround control unavailable',255,230,30,white);
            text('Custom spatial audio needs a separate DSP engine',230,290,21,dim);
            text('No unverified surround values are written',230,340,18,skin.accent);
        }
    } else if(s.tab==='About'){
        text('ID7 / ID8 · 0.0.22',66,165,22,dim);
        panel(80,205,210,210);
        text('Group QR code',185,290,20,dim,{align:'center',maxWidth:192});
        text('To be added',185,325,18,dim,{align:'center',maxWidth:192});
        text('CONTACTS',370,240,24);text('To be added',370,285,22,dim);
    } else if(s.tab==='Settings'&&s.coding){
        const {code,defaults,error}=s.coding;
        const known=!error&&Number.isInteger(code)&&code<HU.systems.length;
        text('Read only',1350,76,20,skin.bright,{align:'right'});
        text('HU_MGU   /   AUDIO_SYSTEM',66,155,20,dim);
        button('coding-load','Read again',1220,125,300,a.openCoding);
        r.roundRect(66,181,1454,115,8,skin.panel);
        r.fillRect(66,181,4,115,error||defaults?'#ffa955':skin.accent);
        text(error?'No confirmed value':defaults?'Default data':'Returned value',94,217,17,dim);
        if(error)text(error,94,267,26,'#ffa955',{maxWidth:1365});
        else{
            text('0x'+HU.hex(code),94,269,34,white);
            r.line(276,214,276,271,1,skin.track);
            text(known?HU.systems[code]:'Unknown profile',318,265,34,skin.bright,{maxWidth:1080});
        }
        text('Profile reference',66,346,18,dim);
        HU.systems.forEach((name,i)=>{
            const x=66+i*369,on=known&&!defaults&&i===code;
            r.line(x,369,x+334,369,on?3:1,on?skin.accent:skin.track);
            text(HU.hex(i),x,413,19,on?skin.accent:dim);
            text(name,x+55,413,21,on?white:dim,{maxWidth:277});
        });
    } else {
        function choice(key,label,x,y,w,on,run){
            panel(x,y,w,48,on?skin.active:skin.button,on?skin.accent:dim);
            text(label,x+w/2,y+30,20,white,{align:'center'});
            target(key,x,y,w,48,run);
        }
        text('AUDIO TYPE',66,142,16,dim);choice('coding-open','HU coding unavailable',66,154,356,false,a.openCoding);
        text('Signal tones',465,142,16,dim);
        const gong=s.gongs&&s.gongs.active;
        const info=s.gongLoading?'Reading MGU':gong?gong.name:s.gongs?'Set not identified':
            s.gongs===null?'Unavailable':'Not read';
        text(info,465,184,19,gong?skin.bright:dim,{maxWidth:235});
        choice('gong-read','Read',710,154,158,false,a.readGongs);
        text('LANGUAGE',900,142,16,dim);
        [['ru','Русский'],['en','English']].forEach(([id,label],i)=>choice('language-'+id,label,900+i*240,154,220,s.language===id,()=>a.language(id)));
        text('APPEARANCE',66,246,16,dim);
        Object.keys(Appearance.skins).forEach((id,i)=>{
            const t=Appearance.skin(id),x=66+i*296,on=(s.skin||'m')===id;
            r.roundRect(x,266,278,168,8,on?skin.accent:dim);
            r.roundRect(x+2,268,274,164,6,t.panel);
            for(let j=0;j<7;j++){
                const px=x+27+j*19,py=315+(j%3)*8;
                r.fillRect(px,289,4,73,t.track);
                r.fillRect(px,py,4,362-py,t.accent);
                r.roundRect(px-7,py-3,18,6,t.style==='ice'?0:2,t.bright);
            }
            Motorsport.mark(r,x+200,291,15);text(t.name,x+139,395,17,t.text,{align:'center'});
            text(on?'✓':'',x+248,303,23,t.accent);
            r.line(x+12,422,x+266,422,on?3:1,on?t.accent:t.track);
            target('skin-'+id,x,266,278,168,()=>a.skin(id));
        });
    }
    if(s.coding){
        text(s.coding.error?'Current HU profile unavailable. The list above is for reference only.':
            s.coding.defaults?'Default data only':'Only the HU profile is reported. Amplifier hardware and sound are not verified.',
            66,478,16,s.coding.error||s.coding.defaults?'#ffa955':dim,{maxWidth:1454});
    }else if(s.tab==='Scene')text(s.status,66,135,16,s.error?'#ffa955':dim,{maxWidth:650});
    else if(s.tab!=='Presets'||!s.preview||s.error||s.writing)
        {
            if(s.tab==='Profiles')r.circle(44,489,7,s.error?'#ffa955':ready&&!s.writing?'#17ef72':dim);
            text(s.status,66,495,17,s.error?'#ffa955':dim,{maxWidth:1460});
        }
    s.targets=targets;r.targets=targets;G.frame(r,Object.assign({},theme,{bg:skin.bg,accent:skin.accent,sel:skin.select,selText:skin.text,dim:skin.dim}),tabs.map(tr),selected,[]);
}
module.exports={draw,tickAt,levelAt};
