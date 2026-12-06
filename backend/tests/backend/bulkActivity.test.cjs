const {test}=require('node:test'),assert=require('node:assert/strict'),{readFileSync,readdirSync}=require('node:fs'),path=require('node:path');
const {PGlite}=require('@electric-sql/pglite'),{PGLiteSocketServer}=require('@electric-sql/pglite-socket'),{PrismaClient}=require('@prisma/client'),{PrismaPg}=require('@prisma/adapter-pg');
const express=require('express'),request=require('supertest');
test('bulk selection and undo restore status and respect ownership',{timeout:90000},async t=>{
 const memory=new PGlite(),server=new PGLiteSocketServer({db:memory,host:'127.0.0.1',port:0});let db;
 t.after(async()=>{if(db)await db.$disconnect();await server.stop();await memory.close()});
 const root=path.resolve(__dirname,'../../prisma/migrations');for(const name of readdirSync(root).filter(name=>/^\d/.test(name)).sort())await memory.exec(readFileSync(path.join(root,name,'migration.sql'),'utf8'));
 await server.start();db=new PrismaClient({adapter:new PrismaPg({connectionString:`postgresql://postgres:postgres@${server.getServerConn()}/postgres`,max:1})});
 const owner=await db.user.create({data:{name:'Teste',email:'bulk@example.invalid',passwordHash:'x',createdAt:new Date('2030-01-01')}}),other=await db.user.create({data:{name:'Outro',email:'otherbulk@example.invalid',passwordHash:'x'}});
 const goal=await db.goal.create({data:{userId:owner.id,title:'Estudo'}}),a=await db.goalPlanSession.create({data:{goalId:goal.id,date:new Date('2030-01-07'),startTime:'08:00',endTime:'09:00',status:'SKIPPED'}}),b=await db.goalPlanSession.create({data:{goalId:goal.id,date:new Date('2030-01-07'),startTime:'10:00',endTime:'11:00',status:'PENDING'}});
 const dbPath=require.resolve('../../src/database/prisma'),authPath=require.resolve('../../src/middlewares/auth.middleware');require.cache[dbPath]={id:dbPath,filename:dbPath,loaded:true,exports:db};let current=owner.id;require.cache[authPath]={id:authPath,filename:authPath,loaded:true,exports:(req,res,next)=>{req.user={id:current};next()}};
 const app=express();app.use(express.json());app.use('/activity-status',require('../../src/routes/activityStatus.routes'));
 const finish=await request(app).post('/activity-status/complete-period').send({date:'2030-01-07',period:'day',items:[{kind:'metas',sourceId:a.id}]});assert.equal(finish.status,200);assert.equal(finish.body.data.completed,1);assert.equal((await db.goalPlanSession.findUnique({where:{id:b.id}})).status,'PENDING');
 current=other.id;assert.equal((await request(app).post('/activity-status/undo-period').send({changeIds:finish.body.data.changeIds})).status,404);
 current=owner.id;assert.equal((await request(app).post('/activity-status/undo-period').send({changeIds:finish.body.data.changeIds})).status,200);assert.equal((await db.goalPlanSession.findUnique({where:{id:a.id}})).status,'SKIPPED');assert.equal((await request(app).post('/activity-status/undo-period').send({changeIds:finish.body.data.changeIds})).status,409);
 const all=await request(app).post('/activity-status/complete-period').send({date:'2030-01-07',period:'month',kind:'metas'});assert.equal(all.status,200);assert.equal(all.body.data.completed,2);
 await request(app).put('/activity-status').send({date:'2030-01-07',kind:'metas',sourceId:a.id,status:'PENDING'});
 const conflict=await request(app).post('/activity-status/undo-period').send({changeIds:all.body.data.changeIds});assert.equal(conflict.status,409);assert.equal((await db.goalPlanSession.findUnique({where:{id:b.id}})).status,'COMPLETED');
});
