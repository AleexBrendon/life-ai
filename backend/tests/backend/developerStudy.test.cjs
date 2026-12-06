const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const providerPath = require.resolve('../../src/services/aiProvider.service');
const originalProvider = require.cache[providerPath];
let prompt;
require.cache[providerPath] = { id: providerPath, filename: providerPath, loaded: true, exports: { generateAIResponse: async input => { prompt=input.messages; return {content:'Plano de estudo'}; } } };
const { analyze } = require('../../src/controllers/developerStudy.controller');
const originalFetch = global.fetch;
after(()=>{ global.fetch=originalFetch; if(originalProvider) require.cache[providerPath]=originalProvider; else delete require.cache[providerPath]; });
function response(){ return {statusCode:200,status(n){this.statusCode=n;return this},json(value){this.body=value;return this}}; }
test('rejeita caminho de arquivo inseguro antes de consultar o GitHub', async()=>{
 let called=false; global.fetch=async()=>{called=true}; const res=response();
 await analyze({body:{username:'alex',objective:'Aprender React',repository:'app',filePath:'../secret'}},res);
 assert.equal(res.statusCode,400); assert.equal(called,false);
});
test('envia apenas o arquivo público escolhido e metadados à IA', async()=>{
 const urls=[];
 global.fetch=async url=>{urls.push(url); return {ok:true,json:async()=>url.includes('/contents/')?{type:'file',encoding:'base64',size:12,content:Buffer.from('const x = 1;').toString('base64')}:url.includes('/repos?')?[{name:'app',description:'Projeto',language:'JavaScript',fork:false}]:{login:'alex',public_repos:1}}};
 const res=response(); await analyze({body:{username:'alex',objective:'Aprender React',repository:'app',filePath:'src/app.js'}},res);
 assert.equal(res.statusCode,200); assert.equal(res.body.data.feedback,'Plano de estudo'); assert.match(prompt[1].content,/const x = 1/); assert.equal(urls.length,3);
});
test('rejeita arquivo maior que o limite', async()=>{
 global.fetch=async url=>({ok:true,json:async()=>url.includes('/contents/')?{type:'file',encoding:'base64',size:20001,content:'YQ=='}:url.includes('/repos?')?[]:{login:'alex',public_repos:0}});
 const res=response(); await analyze({body:{username:'alex',objective:'Aprender React',repository:'app',filePath:'app.js'}},res);
 assert.equal(res.statusCode,400);
});
