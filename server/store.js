import mongoose from 'mongoose';
import {randomUUID} from 'node:crypto';
const matches=(doc,filter)=>Object.entries(filter).every(([k,v])=>{
 const actual=doc[k];if(v&&typeof v==='object'&&!Array.isArray(v)&&!(v instanceof Date)){if('$in'in v)return v.$in.includes(actual);if('$gte'in v)return actual>=v.$gte;if('$gt'in v)return actual>v.$gt;if('$ne'in v)return actual!==v.$ne}return actual===v;
});
const clone=x=>structuredClone(x);
class MemoryStore{
 constructor(data={}){this.data=data;this.queue=Promise.resolve();this.storage='memory-demo'}
 async list(c,filter={},limit=500){return clone((this.data[c]||[]).filter(x=>matches(x,filter)).slice(0,limit))}
 async one(c,filter){return (await this.list(c,filter,1))[0]||null}
 async insert(c,doc){const all=this.data[c]??=[];const d={...doc,_id:doc._id||randomUUID()};if(all.some(x=>x._id===d._id||c==='users'&&x.email===d.email||c==='products'&&x.sellerId===d.sellerId&&x.sku===d.sku)){const e=Error('Duplicate');e.code=11000;throw e}all.push(clone(d));return clone(d)}
 async update(c,filter,change){const record=(this.data[c]||[]).find(x=>matches(x,filter));if(!record)return false;Object.assign(record,clone(change.$set||{}));for(const [k,v] of Object.entries(change.$inc||{}))record[k]=(record[k]||0)+v;return true}
 async remove(c,filter){const all=this.data[c]||[];const i=all.findIndex(x=>matches(x,filter));if(i<0)return false;all.splice(i,1);return true}
 async transaction(fn){let release;const wait=this.queue;this.queue=new Promise(r=>release=r);await wait;const previous=clone(this.data);try{return await fn(this)}catch(e){this.data=previous;throw e}finally{release()}}
 async health(){return true}
 async close(){}
}
class MongoStore{
 constructor(conn,session=null){this.conn=conn;this.session=session;this.storage='mongodb'}
 coll(c){return this.conn.db.collection(c)}
 opts(){return this.session?{session:this.session}:{}}
 async list(c,filter={},limit=500){return this.coll(c).find(filter,this.opts()).limit(limit).toArray()}
 async one(c,filter){return this.coll(c).findOne(filter,this.opts())}
 async insert(c,doc){const d={...doc,_id:doc._id||randomUUID()};await this.coll(c).insertOne(d,this.opts());return d}
 async update(c,filter,change){return (await this.coll(c).updateOne(filter,change,this.opts())).matchedCount===1}
 async remove(c,filter){return (await this.coll(c).deleteOne(filter,this.opts())).deletedCount===1}
 async transaction(fn){if(this.session)return fn(this);const session=this.conn.getClient().startSession();try{let result;await session.withTransaction(async()=>{result=await fn(new MongoStore(this.conn,session))});return result}finally{await session.endSession()}}
 async health(){await this.conn.db.command({ping:1});return true}
 async close(){await this.conn.close()}
}
export function createMemoryStore(){return new MemoryStore()}
export async function createStore(uri){
 if(!uri)return createMemoryStore();
 const conn=await mongoose.createConnection(uri,{dbName:process.env.MONGO_DB||'markethub_demo',serverSelectionTimeoutMS:12000,maxPoolSize:10,minPoolSize:0}).asPromise();
 const db=conn.db;
 await Promise.all([
  db.collection('users').createIndex({email:1},{unique:true}),
  db.collection('products').createIndex({sellerId:1,sku:1},{unique:true}),
  db.collection('products').createIndex({active:1,category:1}),
  db.collection('sessions').createIndex({expiresAt:1},{expireAfterSeconds:0}),
  db.collection('orders').createIndex({buyerId:1,createdAt:-1}),
  db.collection('orders').createIndex({buyerId:1,checkoutKey:1},{unique:true}),
  db.collection('reviews').createIndex({buyerId:1,productId:1},{unique:true}),
  db.collection('notifications').createIndex({userId:1,createdAt:-1}),
  db.collection('audit').createIndex({createdAt:-1}),
  db.collection('chatMessages').createIndex({orderId:1,lineId:1,createdAt:1})
 ]);
 return new MongoStore(conn)
}
