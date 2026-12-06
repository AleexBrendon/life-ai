import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../lib/api';

export default function DeveloperStudy() {
 const [username,setUsername]=useState(''), [objective,setObjective]=useState(''), [repository,setRepository]=useState(''), [filePath,setFilePath]=useState(''), [result,setResult]=useState(null), [busy,setBusy]=useState(false), [error,setError]=useState('');
 const [planTitle,setPlanTitle]=useState(''), [planDescription,setPlanDescription]=useState(''), [frequency,setFrequency]=useState(3), [minutes,setMinutes]=useState(60), [sessionDate,setSessionDate]=useState(''), [startTime,setStartTime]=useState(''), [endTime,setEndTime]=useState(''), [saved,setSaved]=useState(false);
 async function analyze(event) {
  event.preventDefault(); setBusy(true); setError(''); setResult(null);
  try { const response=await api.post('/ai/developer-study',{username,objective,...(repository||filePath?{repository,filePath}:{})},{timeout:90000}); setResult(response.data); setPlanTitle(objective.slice(0,150)); setPlanDescription(response.data.feedback.slice(0,1000)); setSaved(false); }
  catch (err) { setError(err.response?.data?.message||'Não foi possível gerar a análise.'); }
  finally { setBusy(false); }
 }
 async function savePlan(event) {
  event.preventDefault(); setError('');
  if((sessionDate||startTime||endTime)&&(!sessionDate||!startTime||!endTime||startTime>=endTime)){setError('Preencha a data e os horários da sessão, com término depois do início.');return;}
  setBusy(true);
  try { await api.post('/planner/metas',{title:planTitle,description:planDescription,weeklyFrequency:Number(frequency),sessionMinutes:Number(minutes),priority:'MEDIUM',status:'ACTIVE',autoSchedule:false,sessions:sessionDate?[{date:sessionDate,startTime,endTime,status:'PENDING'}]:[]}); setSaved(true); window.dispatchEvent(new Event('lifeai:agenda-updated')); }
  catch(err){setError(err.response?.data?.message||'Não foi possível salvar o plano.');}
  finally{setBusy(false)}
 }
 return <section className="evolution-card developer-study">
  <h2>Seu desenvolvimento como programador</h2>
  <p>Informe um perfil público do GitHub e seu objetivo. A IA receberá o nome, a linguagem e a descrição dos repositórios públicos recentes. Se você informar um arquivo, o conteúdo dele também será enviado ao provedor de IA. Repositórios privados não são acessados.</p>
  <form onSubmit={analyze} className="developer-study-form">
   <label className="studio-field"><span>Usuário do GitHub</span><input required maxLength={39} value={username} onChange={e=>setUsername(e.target.value)} placeholder="seu-usuario" autoComplete="off"/></label>
   <label className="studio-field"><span>Objetivo de estudo</span><textarea required minLength={3} maxLength={500} rows={3} value={objective} onChange={e=>setObjective(e.target.value)} placeholder="Ex.: melhorar em React e conseguir minha primeira vaga"/></label>
   <label className="studio-field"><span>Repositório público (opcional)</span><input maxLength={100} value={repository} onChange={e=>setRepository(e.target.value)} placeholder="nome-do-repositorio"/></label>
   <label className="studio-field"><span>Caminho do arquivo para análise (opcional, até 20 KB)</span><input maxLength={300} value={filePath} onChange={e=>setFilePath(e.target.value)} placeholder="src/App.jsx"/></label>
   <button className="studio-button" disabled={busy} type="submit">{busy?'Analisando…':'Gerar feedback e plano'}</button>
  </form>
  {error&&<p className="studio-error" role="alert">{error}</p>}
  {result&&<div className="developer-study-result"><h3>Análise de {result.username}</h3><p>{result.publicRepos} repositórios públicos no perfil; {result.repositories.length} repositórios próprios recentes na amostra.</p><div className="developer-study-feedback">{result.feedback}</div><h3>Salvar como plano de estudos</h3><p>Revise o resumo antes de salvar. A meta aceita até 1.000 caracteres; a análise completa acima não será salva. Você pode reservar uma primeira sessão ou adicionar horários depois.</p>{!saved?<form onSubmit={savePlan} className="developer-study-form"><label className="studio-field"><span>Título da meta</span><input required maxLength={150} value={planTitle} onChange={e=>setPlanTitle(e.target.value)}/></label><label className="studio-field"><span>Resumo do plano</span><textarea rows={7} maxLength={1000} value={planDescription} onChange={e=>setPlanDescription(e.target.value)}/></label><label className="studio-field"><span>Sessões por semana desejadas</span><input type="number" min="1" max="7" required value={frequency} onChange={e=>setFrequency(e.target.value)}/></label><label className="studio-field"><span>Minutos por sessão desejados</span><input type="number" min="15" max="240" required value={minutes} onChange={e=>setMinutes(e.target.value)}/></label><label className="studio-field"><span>Primeira sessão: data (opcional)</span><input type="date" value={sessionDate} onChange={e=>setSessionDate(e.target.value)}/></label><label className="studio-field"><span>Início</span><input type="time" value={startTime} onChange={e=>setStartTime(e.target.value)}/></label><label className="studio-field"><span>Fim</span><input type="time" value={endTime} onChange={e=>setEndTime(e.target.value)}/></label><button className="studio-button" disabled={busy} type="submit">{busy?'Salvando…':'Salvar meta de estudo'}</button></form>:<p role="status">Plano salvo como meta. Você pode editar a meta e adicionar outras sessões em Planejamento.</p>}<Link className="studio-button secondary" to="/planejamento?aba=metas">Ir para metas</Link></div>}
  <p>Para registrar tempo em uma tarefa, abra o Kanban em Planejamento e inicie a tarefa.</p>
 </section>;
}
