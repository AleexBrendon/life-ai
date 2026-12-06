const router = require('express').Router();
const { z } = require('zod');
const prisma = require('../database/prisma');
const { getDashboard } = require('../services/dashboard.service');
const { activitySchema, setActivityStatus } = require('../services/activityStatus.service');
router.use(require('../middlewares/auth.middleware'));
router.get('/', async (req,res) => {
 const parsed=z.string().date().safeParse(req.query.date);
 if(!parsed.success)return res.status(400).json({success:false,message:'Informe uma data válida.'});
 try{const day=await getDashboard({userId:req.user.id,date:parsed.data});res.json({success:true,data:day.activities})}
 catch{res.status(500).json({success:false,message:'Não foi possível carregar o progresso do dia.'})}
});
router.post('/complete-period', async (req,res) => {
 const parsed=z.object({date:z.string().date().optional(),period:z.enum(['day','month']).optional(),dates:z.array(z.string().date()).min(1).max(31).optional(),kind:activitySchema.shape.kind.optional(),items:z.array(z.object({kind:activitySchema.shape.kind,sourceId:z.number().int().positive()})).min(1).max(200).optional()}).refine(value=>value.dates?(!value.date&&!value.period&&!value.items&&new Set(value.dates).size===value.dates.length):Boolean(value.date&&value.period&&(!value.items||value.period==='day'))).safeParse(req.body);
 if(!parsed.success)return res.status(400).json({success:false,message:'Informe uma data e um período válidos.'});
 const {date,period,kind,items}=parsed.data;
 const dates=parsed.data.dates?[...parsed.data.dates].sort():[];
 if(!parsed.data.dates){const cursor=new Date((period==='month'?date.slice(0,7)+'-01':date)+'T00:00:00Z');do { dates.push(cursor.toISOString().slice(0,10)); cursor.setUTCDate(cursor.getUTCDate()+1); } while(period==='month' && cursor.toISOString().slice(0,7)===date.slice(0,7));}
 try {
  const count=await prisma.$transaction(async db=>{
   let completed=0; const changeIds=[];
   for(const day of dates){
    const dashboard=await getDashboard({userId:req.user.id,date:day,db});
    for(const activity of dashboard.activities){
     if(kind&&activity.kind!==kind)continue;
     if(items&&!items.some(item=>item.kind===activity.kind&&item.sourceId===activity.sourceId))continue;
     if(activity.status==='COMPLETED')continue;
     if(completed>=2000)throw Object.assign(new Error('O período tem mais de 2.000 atividades. Escolha um período menor.'),{status:400});
     await setActivityStatus({db,userId:req.user.id,input:{kind:activity.kind,sourceId:activity.sourceId,date:day,status:'COMPLETED'}});
     const change=await db.changeEvent.findFirst({where:{userId:req.user.id,action:'ACTIVITY_STATUS',kind:activity.kind,sourceId:activity.sourceId,date:day},orderBy:{id:'desc'},select:{id:true}});
     if(change)changeIds.push(change.id);
     completed++;
    }
   }
   return {completed,changeIds};
  },{isolationLevel:'Serializable',timeout:120000});
  res.json({success:true,data:count});
 } catch(error) {
  const status=error.code==='P2034'?409:error.status||500;
  res.status(status).json({success:false,message:error.status?error.message:status===409?'A agenda mudou. Atualize e tente novamente.':'Não foi possível concluir as atividades do período.'});
 }
});
router.post('/undo-period', async (req,res)=>{
 const parsed=z.object({changeIds:z.array(z.number().int().positive()).min(1).max(2000)}).strict().safeParse(req.body);
 if(!parsed.success||new Set(parsed.data.changeIds).size!==parsed.data.changeIds.length)return res.status(400).json({success:false,message:'Seleção de alterações inválida.'});
 try {
  const {undoActivity,recordChange}=require('../services/changeHistory.service');
  const count=await prisma.$transaction(async db=>{
   const events=await db.changeEvent.findMany({where:{userId:req.user.id,id:{in:parsed.data.changeIds}},orderBy:{id:'desc'}});
   if(events.length!==parsed.data.changeIds.length)throw Object.assign(new Error('Alterações não encontradas.'),{status:404});
   for(const event of events){
    if(event.action!=='ACTIVITY_STATUS'||!event.reversible||event.undoneAt)throw Object.assign(new Error('Uma alteração já foi desfeita ou não pode ser desfeita.'),{status:409});
    const later=await db.changeEvent.findFirst({where:{userId:req.user.id,kind:event.kind,sourceId:event.sourceId,date:event.date,id:{gt:event.id}}});
    if(later)throw Object.assign(new Error('Uma atividade mudou depois da conclusão. Revise-a antes de desfazer.'),{status:409});
    const after=await undoActivity(db,req.user.id,event);
    await db.changeEvent.update({where:{id:event.id},data:{undoneAt:new Date()}});
    await recordChange(db,{userId:req.user.id,action:'UNDO',kind:event.kind,sourceId:event.sourceId,date:event.date,before:event.after,after,reversible:false});
   }
   return events.length;
  },{isolationLevel:'Serializable',timeout:120000});
  res.json({success:true,data:{undone:count}});
 }catch(error){const status=error.code==='P2034'?409:error.status||500;res.status(status).json({success:false,message:error.status?error.message:status===409?'A agenda mudou. Atualize e tente novamente.':'Não foi possível desfazer a conclusão.'});}
});
router.put('/', async (req,res) => {
 const parsed=activitySchema.safeParse(req.body);
 if(!parsed.success)return res.status(400).json({success:false,message:'Revise a data, a atividade e o status informado.'});
 try{const data=await prisma.$transaction(db=>setActivityStatus({db,userId:req.user.id,input:parsed.data}),{isolationLevel:'Serializable'});res.json({success:true,data})}
 catch(error){const status=error.code==='P2034'?409:error.status||500;res.status(status).json({success:false,message:error.status?error.message:status===409?'A atividade mudou. Atualize e tente novamente.':'Não foi possível atualizar a atividade.'})}
});
module.exports=router;
