import express from 'express';
import helmet from 'helmet';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createStore,createMemoryStore} from './store.js';
import {seed} from './seed.js';
import {mountMarket} from './market.js';
import {optionalAI} from './ai.js';
export async function createApp({store=createMemoryStore(),secure=false,enableDemo=false,seedOptions={},ai=null}={}){
 await seed(store,seedOptions);
 if(!enableDemo){for(const u of await store.list('users',{demo:true,disabled:false},500))await store.update('users',{_id:u._id,demo:true},{$set:{disabled:true}})}
 const app=express();app.disable('x-powered-by');if(secure)app.set('trust proxy',1);
 app.use(helmet({contentSecurityPolicy:{directives:{defaultSrc:["'self'"],imgSrc:["'self'","data:"],styleSrc:["'self'","'unsafe-inline'"],connectSrc:["'self'"]}}}));
 app.use(express.json({limit:'300kb'}));
 mountMarket(app,store,{secure,enableDemo,ai});
 app.use('/api',(_req,res)=>res.status(404).json({error:'Not found'}));
 const dist=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../dist');
 app.use(express.static(dist));app.get('*',(_req,res)=>res.sendFile(path.join(dist,'index.html')));
 app.use((err,req,res,_next)=>{if(res.headersSent)return;const status=err.code===11000?409:err.status>=400&&err.status<600?err.status:500;if(status===500)console.error('Request failed',req.method,req.path,err.name);res.status(status).json({error:status===500?'Internal server error':err.code===11000?'Record already exists':err.message})});
 return app;
}
async function start(){
 const production=process.env.NODE_ENV==='production';
 if(production&&!process.env.MONGO_URI)throw Error('Persistent MongoDB required for hosted deployment');
 const store=await createStore(process.env.MONGO_URI);
 const app=await createApp({store,secure:production,enableDemo:!production&&process.env.DEMO_ENABLED==='true',ai:optionalAI(store)});
 const server=app.listen(Number(process.env.PORT)||4000,'0.0.0.0',()=>console.log('MarketHub ready, storage:',store.storage));
 const stop=()=>server.close(()=>store.close().finally(()=>process.exit(0)));process.once('SIGTERM',stop);process.once('SIGINT',stop);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await start();
