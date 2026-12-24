import { cloudState, subscribeCloud, initCloud, syncCloud, signInGoogle, signOutGoogle, resolveChoice, cancelChoice, restoreCheckpoint, downloadDeviceCopy, importDeviceCopy } from '../cloud/CloudSync.js';
const FONT='"Rajdhani", sans-serif';
function stamp(value){try{return new Date(value?.toMillis?.() || value).toLocaleString();}catch{return 'Unknown';}}
export function addCloudButton(scene){
  const button=scene.add.rectangle(1360,65,300,62,0x102138,1).setStrokeStyle(2,0x43dfff).setDepth(6).setInteractive({useHandCursor:true});
  const label=scene.add.text(1360,65,'CLOUD SAVE / GOOGLE',{fontFamily:FONT,fontSize:'20px',fontStyle:'bold',color:'#d1f6ff'}).setOrigin(.5).setDepth(7);
  button.on('pointerdown',()=>{if(!scene.transitioning&&!scene.modeSelectOpen)showCloudPanel(scene);});
  const update=()=>label.setText(cloudState().uid?'CLOUD SAVE / ACCOUNT':'CLOUD SAVE / GOOGLE');
  const unsub=subscribeCloud(update);scene.events.once('shutdown',unsub);update();
}
export function showCloudPanel(scene){
  if(scene._cloudOverlay)return;
  scene._cloudOverlay=true;
  let objects=[], unsubscribe=()=>{};
  const clear=()=>{objects.forEach(o=>o.destroy());objects=[];};
  const close=()=>{if(cloudState().busy)return;unsubscribe();clear();scene._cloudOverlay=false;};
  const cleanup=()=>{unsubscribe();clear();scene._cloudOverlay=false;};
  scene.events.once('shutdown',cleanup);
  function render(){
    if(!scene._cloudOverlay)return;
    clear();
    const s=cloudState(),p=s.pending;
    const add=o=>{objects.push(o);return o;};
    const rect=(x,y,w,h,fill,alpha=1)=>add(scene.add.rectangle(x,y,w,h,fill,alpha).setDepth(210));
    const txt=(x,y,str,size=22,color='#d1e7ef',width=820)=>add(scene.add.text(x,y,str,{fontFamily:FONT,fontSize:size+'px',fontStyle:'600',color,align:'center',wordWrap:{width}}).setOrigin(.5).setDepth(212));
    const btn=(x,y,w,title,action,enabled=true)=>{
      const active=enabled&&!s.busy;
      const b=rect(x,y,w,54,active?0x153348:0x17212b).setStrokeStyle(1,active?0x55c9e8:0x344352).setDepth(211);
      txt(x,y,title,21,active?'#e0f8ff':'#81929e',w-12);
      if(active)b.setInteractive({useHandCursor:true}).on('pointerdown',action);
      return b;
    };
    rect(780,420,1560,840,0x02050b,.88).setInteractive();
    rect(780,420,1000,742,0x08131f).setStrokeStyle(2,0x43dfff);
    txt(780,91,'CLOUD SAVE',34,'#e8faff');
    btn(1198,91,112,'CLOSE',close);
    txt(780,145,s.uid?(s.email||'Google account linked on this device'):'Guest • No Google account linked',23,'#9ed9f5');
    txt(780,199,s.message,24,s.kind==='error'?'#ffb0ad':s.kind==='conflict'?'#ffcf90':'#b8f1d4');
    if(p){
      txt(780,263,'Choose carefully. This applies to all three drivers and Story Mode.',22);
      txt(544,324,'DEVICE',25,'#8ddfff');txt(1016,324,'CLOUD',25,'#8ddfff');
      txt(544,368,p.local.snapshot.slots.filter(x=>x.career).length+' driver(s) • '+(p.cached||s.uid?'linked cache':'guest saves'),21);
      txt(1016,368,p.head?'Revision '+p.head.revision+' • '+stamp(p.head.updatedAt):'No existing cloud save',20);
      btn(544,432,400,p.head?'KEEP DEVICE SAVE':'LINK DEVICE SAVE',()=>{if(!p.head||window.confirm('Replace the latest cloud save with this device’s progress? The previous cloud save remains a recovery checkpoint.'))resolveChoice('local');});
      if(p.head)btn(1016,432,400,'USE CLOUD SAVE',()=>{if(window.confirm('Load cloud progress instead of this device’s linked progress? Download a device copy first if needed.'))resolveChoice('cloud');});
      else if(!p.cached&&!s.uid)btn(1016,432,400,'START CLOUD EMPTY',()=>{if(window.confirm('Create an empty linked account? Your guest progress stays on this device.'))resolveChoice('empty');});
      btn(780,517,420,'DOWNLOAD DEVICE COPY',downloadDeviceCopy);
      btn(780,598,280,'CANCEL',cancelChoice);
    }else if(!s.uid){
      txt(780,300,'Continue your three driver profiles across devices with Google. Sign-in is optional; guest progress stays on this device.',25);
      btn(780,408,470,s.ready?'CONTINUE WITH GOOGLE':'RETRY CONNECTION',()=>s.ready?signInGoogle():initCloud());
      btn(780,506,470,'DOWNLOAD DEVICE COPY',downloadDeviceCopy);
    }else{
      txt(780,252,s.lastSync?'Last checked / saved: '+stamp(s.lastSync):'No cloud sync confirmed yet',21);
      btn(512,312,330,'SAVE NOW',()=>s.ready?syncCloud({canRestore:()=>scene._cloudOverlay&&!scene.transitioning}):initCloud(),s.ready);
      btn(1048,312,330,s.ready?'SIGN IN / RECONNECT':'RETRY CONNECTION',()=>s.ready?signInGoogle():initCloud());
      txt(780,372,'RECOVERY CHECKPOINTS',23,'#8ddfff');
      const history=s.head?.history||[];
      if(!history.length)txt(780,420,'Previous versions appear after changed cloud saves.',20);
      history.forEach((h,i)=>{
        const y=420+i*48;
        txt(650,y,'Revision '+h.revision+'  •  '+stamp(h.updatedAt),19);
        btn(1080,y,200,'RESTORE',()=>{if(window.confirm('Restore all three drivers from this checkpoint? The current cloud save remains recoverable.'))restoreCheckpoint(h.revision);});
      });
      btn(460,703,300,'DOWNLOAD COPY',downloadDeviceCopy);
      btn(780,703,280,'IMPORT COPY',importDeviceCopy,s.ready);
      btn(1100,703,300,'SIGN OUT',()=>{if(window.confirm('Sign out and return to guest mode? Linked progress stays cached on this device. Save now first if you want to upload recent progress.'))signOutGoogle();},s.ready);
      txt(780,758,'Changed saves sync every minute while online. Local play works offline.',20,'#9bb6c4');
    }
  }
  unsubscribe=subscribeCloud(render);render();initCloud();
}
