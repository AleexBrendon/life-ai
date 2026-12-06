import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Dialog, EntityEditor } from '../planner/EntityManager';
import { localDateKey, shiftDate } from '../planner/calendarUtils';
import { useUserPreferences } from '../../lib/UserPreferences';

export default function QuickCapture(){
 const {user}=useUserPreferences(); const [open,setOpen]=useState(false),[text,setText]=useState(''),[draft,setDraft]=useState(null);
 function preview(event){
  event.preventDefault(); const today=localDateKey(new Date(),user?.profile?.timezone||'America/Sao_Paulo');
  const date=/(?:^|\s)amanh[ãa](?=\s|$)/i.test(text)?shiftDate(today,1):today;
  const match=text.match(/\b(?:[àa]s\s*)?(\d{1,2})(?::(\d{2})|h(?:([0-5]\d))?)\b/i);
  const hour=match?Number(match[1]):null, minute=match?Number(match[2]||match[3]||0):0;
  const valid=hour!==null&&hour<24&&minute<60;
  const title=text.replace(/\b(?:hoje|amanh[ãa])(?=\s|$)/ig,'').replace(valid?match[0]:'','').replace(/(?:^|\s)(?:às|as)\s*$/i,'').replace(/\s+/g,' ').trim();
  setDraft({title:title||text,date,reminderTime:valid?`${String(hour).padStart(2,'0')}:${String(minute).padStart(2,'0')}`:''});setOpen(false);
 }
 return <><button type="button" className="header-icon-button" aria-label="Adicionar lembrete rápido" title="Adicionar lembrete rápido" onClick={()=>setOpen(true)}><Plus size={20}/></button>
 {open&&<Dialog title="Adicionar rapidamente" onClose={()=>setOpen(false)}><form onSubmit={preview}><div className="studio-editor-body"><p>Descreva um lembrete, por exemplo: “Estudar React amanhã às 19h”. Revise todos os campos antes de salvar.</p><label className="studio-field"><span>O que deseja lembrar?</span><input required maxLength={150} value={text} onChange={e=>setText(e.target.value)}/></label></div><footer><button type="button" className="studio-button secondary" onClick={()=>setOpen(false)}>Cancelar</button><button className="studio-button">Revisar lembrete</button></footer></form></Dialog>}
 {draft&&<EntityEditor kind="lembretes" item={null} initialValues={draft} onClose={()=>setDraft(null)} onSaved={()=>{setDraft(null);setText('');window.dispatchEvent(new Event('lifeai:agenda-updated'))}}/>}</>;
}
