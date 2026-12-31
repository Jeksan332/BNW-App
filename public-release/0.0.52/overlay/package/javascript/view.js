'use strict';
const G=require('./kit/gauges');
const M=require('./profile-model');
const Tabs=require('./tabs');
const Appearance=require('./appearance');
const Motorsport=require('./m-style');
const Dial=require('./tone-dial');
const TOP=165, BOTTOM=365, MID=(TOP+BOTTOM)/2;
const LEVEL_LEFT=80, LEVEL_RIGHT=680;
function tickAt(y,max){max=max||10;return Math.max(-max,Math.min(max,Math.round((MID-y)*max/100)));}
function levelAt(x){return Math.max(-2,Math.min(2,Math.round((x-LEVEL_LEFT)*4/(LEVEL_RIGHT-LEVEL_LEFT)-2)));}
function draw(r,theme,s,a) {
    const skin=Appearance.skin(s.skin),tr=v=>Appearance.translate(v,s.language);
    const white=skin.text,dim=skin.dim,red=skin.select,muted=skin.track,targets=[];
    const tabs=Tabs.entries(s.audioType,s.spectrumCenter),selected=tabs.indexOf(s.tab);
    function text(v,x,y,size,color,opt){r.text(tr(v),x,y,size,color||white,opt);}
    function target(key,x,y,w,h,run){targets.push({key,x,y,w,h,r:8,run});}
    function button(key,label,x,y,w,run){r.roundRect(x,y,w,38,4,skin.button);text(label,x+w/2,y+26,16,white,{align:'center'});target(key,x,y,w,38,run);}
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
    function toneDial(id,label,cx,cy,radius){
        const volume=id==='volume',enabled=volume?Number.isInteger(s.volume):!!s.available[id],readOnly=volume;
        const confirmed=volume?s.volume:s.ticks[id];
        const preview=!volume&&s.tonePreview&&Number.isInteger(s.tonePreview[id])?s.tonePreview[id]:confirmed;
        const note=volume?(s.language==='en'?'Read only':'Только показ'):!enabled?(s.language==='en'?'Unavailable':'Недоступно'):
            preview!==confirmed?(s.language==='en'?'Applying…':'Применение…'):(s.language==='en'?'Drag up / down':'Проведи вверх / вниз');
        Dial.draw(r,skin,{cx,cy,radius,label,value:preview,enabled,edit:s.editing===id,readOnly,text,note});
        if(!enabled||volume)return;
        const t={key:'dial-'+id,x:cx-radius*1.25,y:cy-radius*1.25,w:radius*2.5,h:radius*2.5,r:8,
            run:()=>a.toggleEdit(id)};
        const gesture=Dial.gesture(()=>preview,v=>a.edit(id,v),()=>{if(s.editing!==id)a.toggleEdit(id);},radius);
        t.touch=(phase,x,y)=>gesture(phase,x,y,cx,cy);
        if(s.editing===id)t.turn=d=>a.edit(id,Dial.clamp(preview+d));
        targets.push(t);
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
    r.clear(skin.bg);r.fillRect(38,49,1524,437,skin.panel);Motorsport.rail(r,38,49,1524);
    if(s.tab==='Profiles'){
        Motorsport.mark(r,66,79,24);text('EQ DSP BMW M',150,108,30);
        button('flat','FLAT',1360,80,170,a.flat);
        if(s.audioType==='stereo'){
            text(s.language==='en'?'STEREO / DIRECT SOUND':'СТЕРЕО / ПРЯМОЕ УПРАВЛЕНИЕ',800,105,19,dim,{align:'center'});
            toneDial('volume',s.language==='en'?'VOLUME':'ГРОМКОСТЬ',280,278,100);
            toneDial('bass','BASS',800,278,100);
            toneDial('treble','TREBLE',1320,278,100);
            r.line(535,152,535,413,1,skin.track);r.line(1065,152,1065,413,1,skin.track);
            text(s.language==='en'?'Seven-band EQ requires a compatible audio system':'7-полосный EQ требует совместимой аудиосистемы',800,445,18,dim,{align:'center'});
        }else{
        const fx=f=>100+Math.log(f/20)/Math.log(1000)*835,fy=v=>MID-v*10;
        [-10,-5,0,5,10].forEach(v=>{const y=fy(v);r.line(100,y,935,y,1,skin.track);text(v>0?'+'+v:v,80,y+6,18,dim,{align:'right'});});
        [20,50,100,200,500,1000,2000,5000,10000,20000].forEach(f=>{const x=fx(f);r.line(x,TOP,x,BOTTOM,1,skin.track);text(f>=1000?f/1000+'k':f,x,390,16,dim,{align:'center'});});
        text('STEPS',66,145,16,dim);
        const points=M.eqIds.map((id,i)=>({id,x:fx(M.frequencies[i]),y:fy(M.value(s.draft,id)),value:M.value(s.draft,id),f:M.frequencies[i]}));
        // Control-point guide, not a measured frequency response or calibrated dB.
        for(let i=1;i<points.length;i++){
            const p=points[i-1],q=points[i];if(!s.available[p.id]||!s.available[q.id])continue;
            for(let x=p.x;x<q.x;x+=3){const t=(x-p.x)/(q.x-p.x),y=p.y+(q.y-p.y)*t*t*(3-2*t);
                r.fillRect(x,Math.min(MID,y),3,Math.max(1,Math.abs(y-MID)),skin.button);
                const t2=Math.min(1,(x+3-p.x)/(q.x-p.x)),y2=p.y+(q.y-p.y)*t2*t2*(3-2*t2);
                r.line(x,y,Math.min(x+3,q.x),y2,2,skin.bright);
            }
        }
        points.forEach(p=>{if(!s.available[p.id])return;
            if(s.editing===p.id)r.circle(p.x,p.y,16,skin.active);r.circle(p.x,p.y,s.editing===p.id?8:6,skin.bright);
            targets.push({key:'slider-'+p.id,x:p.x-30,y:TOP-8,w:60,h:BOTTOM-TOP+16,r:8,
                run:()=>a.toggleEdit(p.id),touch:(phase,x,y)=>{if(s.editing!==p.id)a.toggleEdit(p.id);a.touchEdit(p.id,y);},turn:s.editing===p.id?d=>a.edit(p.id,p.value+d):undefined});
        });
        r.line(960,148,960,407,1,skin.track);
        toneDial('volume',s.language==='en'?'VOLUME':'ГРОМКОСТЬ',1070,253,66);
        toneDial('bass','BASS',1270,253,66);
        toneDial('treble','TREBLE',1470,253,66);
        const chosen=points.find(p=>p.id===s.editing)||points.find(p=>s.available[p.id]);
        if(chosen)text(chosen.f+' Hz  /  '+(chosen.value>0?'+':'')+chosen.value,1240,390,19,dim,{align:'center'});
        ['Soft','Flat','Night'].forEach((name,i)=>{const x=100+i*375;button('quick-'+name,name,x,415,350,name==='Flat'?a.flat:()=>a.profile(name));r.line(x,453,x+350,453,2,skin.accent);});
        }
    } else if(s.tab==='Presets'){
        Motorsport.mark(r,66,79,24);text('EQ DSP BMW M',150,108,21,white);button('flat','FLAT',1250,84,120,a.flat);
        const first=Math.min(Math.max(0,s.names.length-6),Math.floor((s.profileScroll||0)/50));
        s.names.slice(first,first+6).forEach((name,j)=>{const i=first+j,y=125+j*50,active=s.active===name,selected=name===s.selected;
            if(selected)r.roundRect(56,y,338,47,5,active?skin.active:skin.button);
            else if(active)r.roundRect(56,y,338,47,5,skin.active);
            else if(i%2)r.roundRect(56,y,338,47,5,'#181b21');
            text(name,66,y+31,24,active?white:dim,{align:'left'});
            if(active){r.line(351,y+22,357,y+28,2,red);r.line(357,y+28,369,y+17,2,red);}
            target('profile-'+i,56,y,338,47,()=>a.profile(name));
            targets[targets.length-1].navigate=d=>a.navigateProfile(i,d);
        });
        if(s.names.length>6){const max=(s.names.length-6)*50,top=125+(s.profileScroll||0)/max*175;
            r.roundRect(405,125,4,300,2,'#30343b');r.roundRect(405,top,4,125,2,'#858b95');
            r.scroll={y:125,bar:{x:405,y:125,w:4,h:300},focusItems:true};
        }
        r.line(423,114,423,455,1,'#333944');text(tr(s.selected).toUpperCase(),465,110,22,white);
        if(!M.equal(s.draft,M.defaults(s.selected)))button('reset-profile','RESET',1400,84,120,a.resetProfile);
        text('Presets',680,220,44);text(s.selected,680,285,32,skin.accent);
    } else if(s.tab==='Scene'){
        Motorsport.mark(r,66,79,24);text('SCENE',150,110,22,white);
        if((s.available.balance&&s.scene.balance!==0)||(s.available.fader&&s.scene.fader!==0))button('reset-scene','RESET',1400,84,120,a.resetScene);
        slider('balance','BALANCE',250,s.scene.balance,!!s.available.balance);slider('fader','FADE',500,s.scene.fader,!!s.available.fader);
        text('SOUND POSITION',1020,135,17,dim,{align:'center'});
        r.roundRect(900,153,240,268,85,'#252a33');r.roundRect(919,168,202,238,70,'#10151b');
        r.roundRect(934,193,73,65,12,'#333a45');r.roundRect(1033,193,73,65,12,'#333a45');
        r.roundRect(934,312,73,63,12,'#303640');r.roundRect(1033,312,73,63,12,'#303640');
        r.line(1020,180,1020,395,1,muted);r.line(932,286,1108,286,1,muted);
        if(s.available.balance&&s.available.fader){const x=1020+s.scene.balance*8,y=286-s.scene.fader*9;r.circle(x,y,18,'#74232a');r.circle(x,y,8,red);}
        else text('Scene controls unavailable',1020,452,16,dim,{align:'center'});
    } else if(s.tab==='Surround'){
        Motorsport.mark(r,66,79,24);text('SURROUND',150,110,22,white);toggle('surround','SURROUND',s.surround,66,155,a.toggleSurround,!!s.available.surround);
        surroundSlider(s.surroundLevel,!!s.available.surroundLevel);
    } else if(s.tab==='M Spectrum'){
        try{require('./m-spectrum/page').draw(r,s,target);}catch(_){text('M Spectrum unavailable',72,180,24);}
    } else if(s.tab==='About'){
        Motorsport.mark(r,66,79,24);text('EQ DSP BMW M',150,110,32);
        text('ID7 / ID8 · 0.0.52',66,165,22,dim);
        r.roundRect(80,205,210,210,8,skin.button);
        text('Group QR code',185,290,20,dim,{align:'center'});
        text('To be added',185,325,18,dim,{align:'center'});
        text('CONTACTS',370,240,24);text('To be added',370,285,22,dim);
    } else {
        Motorsport.mark(r,66,76,24);text('SETTINGS',150,100,22,white);
        function choice(key,label,x,y,w,on,run){
            r.roundRect(x,y,w,48,4,on?skin.active:skin.button);
            r.line(x,y+47,x+w,y+47,2,on?skin.accent:skin.track);
            text(label,x+w/2,y+30,20,white,{align:'center'});
            target(key,x,y,w,48,run);
        }
        text('AUDIO TYPE',66,151,16,dim);
        [['stereo','STEREO'],['harman','HARMAN KARDON']].forEach(([id,label],i)=>choice('audio-'+id,label,66+i*270,165,250,s.audioType===id,()=>a.audioType(id)));
        text('LANGUAGE',900,151,16,dim);
        [['ru','Русский'],['en','English']].forEach(([id,label],i)=>choice('language-'+id,label,900+i*240,165,220,s.language===id,()=>a.language(id)));
        // Insert into the gap below the audio/language controls; existing hit boxes don't move.
        function checkPref(key,ru,en,x,w,caption){
            const y=218,h=42,on=s[key]===true;
            r.roundRect(x,y,w,h,4,skin.button);
            r.roundRect(x+12,y+7,28,28,5,on?skin.accent:skin.track);
            if(on){r.line(x+18,y+21,x+24,y+27,3,skin.bg);r.line(x+24,y+27,x+34,y+15,3,skin.bg);}
            text(s.language==='en'?en:ru,x+53,y+28,20,white);
            if(caption)text(caption,x+w-14,y+26,15,dim,{align:'right'});
            target(key,x,y,w,h,()=>a.spectrumPref(key));
        }
        checkPref('spectrumCenter','Визуализатор на центральном экране','Center display visualizer',66,745);
        checkPref('spectrumCluster','Виджет на приборной панели','Instrument cluster widget',900,625,
            s.language==='en'?'Output unavailable':'Вывод недоступен');
        text('APPEARANCE',66,280,16,dim);
        Object.keys(Appearance.skins).forEach((id,i)=>{
            const t=Appearance.skin(id),x=66+i*490,on=(s.skin||'m')===id;
            r.roundRect(x,290,460,146,6,t.bg);
            r.roundRect(x+2,292,456,142,5,t.panel);
            for(let j=0;j<7;j++){
                const px=x+32+j*27,py=327+(j%3)*10;
                r.fillRect(px,310,4,91,t.track);
                r.fillRect(px,py,4,401-py,t.accent);
                r.roundRect(px-7,py-3,18,6,t.style==='ice'?0:2,t.bright);
            }
            Motorsport.mark(r,x+240,307,18);text(t.name,x+240,365,24,t.text);
            text(on?'✓':'',x+420,348,24,t.accent);
            r.line(x+16,419,x+444,419,on?3:1,on?t.accent:t.track);
            target('skin-'+id,x,290,460,146,()=>a.skin(id));
        });
    }
    text(s.status,66,478,16,s.error?'#ffa955':dim);s.targets=targets;r.targets=targets;G.frame(r,Object.assign({},theme,{bg:skin.bg,accent:skin.accent,sel:skin.select,selText:skin.text,dim:skin.dim}),tabs.map(tr),selected,[]);
}
module.exports={draw,tickAt,levelAt};
