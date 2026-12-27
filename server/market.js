import {EventEmitter} from 'node:events';
import {randomUUID} from 'node:crypto';
import {passwordHash,verifyPassword,normalizeEmail,validEmail,publicUser,loginSession,sessionUser,logoutSession} from './auth.js';
import {SAMPLE_PHOTOS} from './seed.js';
const now=()=>new Date().toISOString();
const fail=(status,message)=>{const e=Error(message);e.status=status;throw e};
const str=(v,min,max,label)=>{if(typeof v!=='string'||v.trim().length<min||v.trim().length>max)fail(400,'Invalid '+label);return v.trim()};
const integer=(v,min,max,label)=>{if(!Number.isInteger(v)||v<min||v>max)fail(400,'Invalid '+label);return v};
const cents=(v,label)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>1000000||Math.abs(v*100-Math.round(v*100))>.00001)fail(400,'Invalid '+label);return Math.round(v*100)};
const publicProduct=p=>({id:p._id,name:p.name,vendor:p.vendor,category:p.category,subcategory:p.subcategory,price:p.priceCents/100,stock:p.stock,art:p.art,color:p.color,badge:p.badge,description:p.description,imageData:p.imageData||null,sellerId:p.sellerId,active:p.active,sku:p.sku});
const ownerProduct=p=>({...publicProduct(p),cost:p.costCents/100});
const snapshots=o=>o.items.map(x=>({...x}));
const buyerOrder=o=>({id:o._id,createdAt:o.createdAt,total:o.totalCents/100,items:snapshots(o).map(({costCents,commissionCents,sellerId,...p})=>p),payment:o.payment,paymentStatus:o.paymentStatus||'simulated',paymentReference:o.paymentReference||null,coupon:o.coupon||null,discount:(o.discountCents||0)/100,status:o.items.every(x=>x.status==='cancelled')?'cancelled':o.items.every(x=>['delivered','cancelled'].includes(x.status))?'completed':o.items.some(x=>x.status==='shipped')?'shipped':'active'});
const sellerOrder=(o,id)=>({id:o._id,createdAt:o.createdAt,items:o.items.filter(x=>x.sellerId===id),payment:o.payment,paymentStatus:o.paymentStatus||'simulated',paymentReference:o.paymentReference||null,address:o.address});
const monthKey=d=>(d||'').slice(0,10);
function metrics(orders,role,sellerId,from,to){
 const filtered=orders.filter(o=>(!from||o.createdAt.slice(0,10)>=from)&&(!to||o.createdAt.slice(0,10)<=to));
 let sales=0,refunds=0,commission=0,cost=0,discounts=0,paid=0,quantity=0,net=0;
 const days={},statuses={},categories={},sellerPerformance={};
 for(const order of filtered)for(const line of order.items){
  if(role==='seller'&&line.sellerId!==sellerId)continue;
  const gross=line.lineTotalCents??line.priceCents*line.qty,fee=line.commissionCents||0,d=monthKey(order.createdAt);discounts+=line.discountCents||0;
  if(!days[d])days[d]={date:d,sales:0,refunds:0,earnings:0};
  statuses[line.status]=(statuses[line.status]||0)+1; sales+=gross; quantity+=line.qty;days[d].sales+=gross;
  if(line.status==='cancelled'){refunds+=gross;days[d].refunds+=gross;continue}
  commission+=fee;paid+=gross;cost+=line.costCents*line.qty;net+=gross-fee;days[d].earnings+=gross-fee;
  categories[line.category]=(categories[line.category]||0)+gross;sellerPerformance[line.vendor]=(sellerPerformance[line.vendor]||0)+gross;
 }
 const result={orders:filtered.length,sales:sales/100,refunds:refunds/100,spending:paid/100,discounts:discounts/100,commission:commission/100,cost:cost/100,earnings:net/100,profit:(net-cost)/100,quantity,series:Object.values(days).sort((a,b)=>a.date.localeCompare(b.date)).map(x=>({date:x.date,sales:x.sales/100,refunds:x.refunds/100,earnings:x.earnings/100})),statuses,categories:Object.fromEntries(Object.entries(categories).map(([k,v])=>[k,v/100]))};
 if(role==='admin')result.sellerPerformance=Object.fromEntries(Object.entries(sellerPerformance).map(([k,v])=>[k,v/100]));
 if(role==='buyer'){delete result.cost;delete result.commission;delete result.earnings;delete result.profit;result.series=result.series.map(({earnings,...p})=>p)}
 return result;
}
function sharedLocation(input){
 if(input==null)return null;
 if(typeof input!=='object'||Array.isArray(input))fail(400,'Invalid location');
 const label=input.label==null?'':str(input.label,1,150,'location label');
 if(input.lat==null&&input.lng==null){if(!label)fail(400,'Add a location label');return {label}}
 if(typeof input.lat!=='number'||typeof input.lng!=='number'||!Number.isFinite(input.lat)||!Number.isFinite(input.lng)||Math.abs(input.lat)>90||Math.abs(input.lng)>180)fail(400,'Invalid location coordinates');
 return {label:label||'Shared location',lat:Math.round(input.lat*1e5)/1e5,lng:Math.round(input.lng*1e5)/1e5};
}
function picture(input){
 if(input==null||input==='')return null;
 if(typeof input!=='string'||input.length>230000||!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(input))fail(400,'Use a JPEG, PNG or WebP photo under 160 KB');
 const [header,encoded]=input.split(',');const b=Buffer.from(encoded,'base64');if(b.length>164000)fail(400,'Photo is too large');
 const ok=header.includes('jpeg')&&b[0]===255&&b[1]===216||header.includes('png')&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||header.includes('webp')&&b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP';if(!ok)fail(400,'Invalid image');
 return input
}
function productInput(body,categoryDoc){const name=str(body.name,2,100,'name'),sku=str(body.sku,2,32,'SKU').toUpperCase();
 if(!/^[A-Z0-9_-]+$/.test(sku))fail(400,'SKU must be letters, digits, hyphens or underscores');
 const category=str(body.category,1,50,'category');if(!categoryDoc||!categoryDoc.active||categoryDoc._id!==category)fail(400,'Category not available');
 const subcategory=body.subcategory?str(body.subcategory,1,50,'subcategory'):categoryDoc.subcategories?.[0]||'General';if(!categoryDoc.subcategories?.includes(subcategory))fail(400,'Select a valid subcategory');
 const priceCents=cents(body.price,'price'),costCents=cents(body.cost,'cost');if(priceCents<100)fail(400,'Price must be at least $1');
 return {name,sku,category,subcategory,priceCents,costCents,stock:integer(body.stock,0,10000,'stock'),description:str(body.description||'Demo product.',2,800,'description'),art:SAMPLE_PHOTOS.includes(body.art)?body.art:'bag',imageData:picture(body.imageData),active:body.active!==false};
}
export function mountMarket(app,store,{secure=false,enableDemo=true,ai=null}={}){
 const bus=new EventEmitter();bus.setMaxListeners(100);
 const wrap=fn=>(req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next);
 const role=(...roles)=>wrap(async(req,res,next)=>{if(!req.user)fail(401,'Please sign in');if(roles.length&&!roles.includes(req.user.role))fail(403,'Access denied');next()});
 const audit=(actor,action,record)=>store.insert('audit',{actorId:actor._id,action,recordId:record,createdAt:now()});
 const notify=async(userId,text,extra={})=>{const n=await store.insert('notifications',{userId,text,...extra,read:false,createdAt:now()});bus.emit(userId,n)};
 const limits=new Map();
 const limiter=(max,windowMs)=>(req,res,next)=>{const key=req.ip+':'+req.path,t=Date.now();let row=limits.get(key);if(!row||t>=row.until)row={count:0,until:t+windowMs};row.count++;limits.set(key,row);if(limits.size>10000){for(const [k,v] of limits){if(v.until<t)limits.delete(k)}if(limits.size>10000)limits.clear()}if(row.count>max)return res.status(429).json({error:'Too many requests. Try again later.'});next()};
 app.use('/api',wrap(async(req,res,next)=>{req.user=await sessionUser(store,req);if(req.user?.demo&&!enableDemo)req.user=null;if(!['GET','HEAD','OPTIONS'].includes(req.method)&&req.headers['x-mh-action']!=='1')fail(403,'Missing same-origin action header');next()}));
 app.get('/api/health',wrap(async(_req,res)=>{await store.health();res.json({ok:true,stage:2,storage:store.storage,demo:true,ai:Boolean(ai)})}));
 app.get('/api/auth/me',wrap(async(req,res)=>res.json({user:req.user?publicUser(req.user):null})));
 app.post('/api/auth/register',limiter(10,300000),wrap(async(req,res)=>{
  const name=str(req.body.name,2,80,'name'),email=normalizeEmail(req.body.email),password=req.body.password,selectedRole=req.body.role;
  if(!validEmail(email)||typeof password!=='string'||password.length<10||password.length>128||!['buyer','seller'].includes(selectedRole))fail(400,'Valid email, role and at least 10-character password required');
  if(await store.one('users',{email}))fail(409,'Email already registered');
  const storeName=selectedRole==='seller'?str(req.body.storeName,2,80,'store name'):null;
  const u=await store.insert('users',{name,email,passwordHash:await passwordHash(password),role:selectedRole,storeName,approved:selectedRole==='buyer',disabled:false,createdAt:now()});
  res.status(201).json({user:await loginSession(store,res,u,secure)});
 }));
 app.post('/api/auth/login',limiter(12,300000),wrap(async(req,res)=>{const email=normalizeEmail(req.body.email),pw=req.body.password;if(!validEmail(email)||typeof pw!=='string'||pw.length>128)fail(401,'Invalid credentials');const u=await store.one('users',{email});if(!u||u.disabled||!await verifyPassword(pw,u.passwordHash))fail(401,'Invalid credentials');if(req.body.admin===true&&u.role!=='admin'||req.body.admin!==true&&u.role==='admin')fail(401,'Invalid credentials');res.json({user:await loginSession(store,res,u,secure)})}));
 app.post('/api/auth/demo',limiter(30,3600000),wrap(async(req,res)=>{if(!enableDemo)fail(404,'Demo not enabled');const selectedRole=req.body.role;if(!['buyer','seller'].includes(selectedRole))fail(400,'Choose buyer or seller');const key=randomUUID();const u=await store.insert('users',{name:selectedRole==='buyer'?'Demo Buyer':'Demo Seller',email:key+'@example.invalid',passwordHash:'disabled',role:selectedRole,storeName:selectedRole==='seller'?'Demo Store '+key.slice(0,5):null,approved:true,demo:true,disabled:false,createdAt:now()});res.status(201).json({user:await loginSession(store,res,u,secure)})}));
 app.post('/api/auth/logout',wrap(async(req,res)=>{await logoutSession(store,req,res,secure);res.json({ok:true})}));
 app.get('/api/categories',wrap(async(_req,res)=>res.json((await store.list('categories',{active:true})).map(c=>({id:c._id,name:c.name,subcategories:c.subcategories})))));
 app.get('/api/products',wrap(async(req,res)=>{const {q='',category='',sort='featured',subcategory=''}=req.query;if([q,category,sort,subcategory].some(v=>typeof v!=='string'||v.length>100))fail(400,'Invalid query');let list=await store.list('products',{active:true},500);const term=q.toLowerCase().trim();list=list.filter(p=>(!category||category==='All'||p.category===category)&&(!subcategory||p.subcategory===subcategory)&&(!term||[p.name,p.vendor,p.category,p.description].some(v=>String(v||'').toLowerCase().includes(term))));if(sort==='price-low')list.sort((a,b)=>a.priceCents-b.priceCents);if(sort==='price-high')list.sort((a,b)=>b.priceCents-a.priceCents);res.json(list.map(publicProduct))}));
 app.get('/api/products/:id',wrap(async(req,res)=>{const p=await store.one('products',{_id:req.params.id,active:true});if(!p)fail(404,'Product not found');res.json({...publicProduct(p),reviews:(await store.list('reviews',{productId:p._id})).map(r=>({id:r._id,rating:r.rating,text:r.text,name:r.name,createdAt:r.createdAt}))})}));
 app.get('/api/seller/products',role('seller'),wrap(async(req,res)=>res.json((await store.list('products',{sellerId:req.user._id})).map(ownerProduct))));
 app.post('/api/seller/products',role('seller'),wrap(async(req,res)=>{if(!req.user.approved)fail(403,'Seller approval is pending');const data=productInput(req.body,await store.one('categories',{_id:req.body.category}));const p=await store.insert('products',{...data,sellerId:req.user._id,vendor:req.user.storeName,createdAt:now(),badge:'New'});await audit(req.user,'product.created',p._id);res.status(201).json(ownerProduct(p))}));
 app.patch('/api/seller/products/:id',role('seller'),wrap(async(req,res)=>{if(!req.user.approved)fail(403,'Seller approval is pending');const p=await store.one('products',{_id:req.params.id,sellerId:req.user._id});if(!p)fail(404,'Product not found');const data=productInput({...ownerProduct(p),...req.body},await store.one('categories',{_id:req.body.category||p.category}));const changed=await store.update('products',{_id:p._id,sellerId:req.user._id,stock:p.stock},{$set:data});if(!changed)fail(409,'Stock changed. Reload before editing.');await audit(req.user,'product.updated',p._id);res.json(ownerProduct(await store.one('products',{_id:p._id})))}));
 app.delete('/api/seller/products/:id',role('seller'),wrap(async(req,res)=>{const ok=await store.update('products',{_id:req.params.id,sellerId:req.user._id},{$set:{active:false}});if(!ok)fail(404,'Product not found');await audit(req.user,'product.archived',req.params.id);res.json({ok:true})}));
 app.get('/api/wishlist',role('buyer'),wrap(async(req,res)=>{const list=await store.list('wishlist',{buyerId:req.user._id});const products=await Promise.all(list.map(r=>store.one('products',{_id:r.productId,active:true})));res.json(products.filter(Boolean).map(publicProduct))}));
 app.post('/api/wishlist/:id',role('buyer'),wrap(async(req,res)=>{const p=await store.one('products',{_id:req.params.id,active:true});if(!p)fail(404,'Product not found');const id=req.user._id+':'+p._id;if(!await store.one('wishlist',{_id:id})){try{await store.insert('wishlist',{_id:id,buyerId:req.user._id,productId:p._id})}catch(e){if(e.code!==11000)throw e}}res.json({ok:true})}));
 app.delete('/api/wishlist/:id',role('buyer'),wrap(async(req,res)=>{await store.remove('wishlist',{_id:req.user._id+':'+req.params.id,buyerId:req.user._id});res.json({ok:true})}));
 app.post('/api/checkout',role('buyer'),limiter(20,60000),wrap(async(req,res)=>{
  const key=str(req.body.checkoutKey,8,80,'checkout key'),items=req.body.items;if(!Array.isArray(items)||!items.length||items.length>20)fail(400,'Choose 1–20 products');
  if(!['demo-card','demo-cod','demo-decline','paypal-demo','easypaisa-demo'].includes(req.body.method))fail(400,'Choose a demo payment method');
  if(req.body.method==='demo-decline')fail(402,'Simulated payment declined. No order or stock changes.');
  const address=str(req.body.address,5,160,'demo delivery address');const coupon=String(req.body.coupon||'').trim().toUpperCase();const couponRate=coupon==='DEMO20'?0.2:coupon==='DEMO10'?0.1:0;if(coupon&&!couponRate)fail(400,'Invalid demo coupon. Try DEMO20.');
  const quantities=new Map();for(const item of items){const id=str(item.id,1,100,'product id'),qty=integer(item.qty,1,20,'quantity');quantities.set(id,(quantities.get(id)||0)+qty);if(quantities.get(id)>20)fail(400,'Too many units')}
  let created=false;
  let order;
  try{order=await store.transaction(async(tx)=>{
   created=false;const previous=await tx.one('orders',{buyerId:req.user._id,checkoutKey:key});if(previous)return previous;
   const lines=[];for(const [id,qty] of quantities){const p=await tx.one('products',{_id:id,active:true});if(!p||p.stock<qty)fail(409,'Some products are unavailable or out of stock');const ok=await tx.update('products',{_id:id,active:true,stock:{$gte:qty}},{$inc:{stock:-qty}});if(!ok)fail(409,'Stock changed. Please try again');const subtotal=p.priceCents*qty,discountCents=Math.round(subtotal*couponRate),lineTotalCents=subtotal-discountCents;lines.push({id:randomUUID(),productId:p._id,name:p.name,sellerId:p.sellerId,vendor:p.vendor,category:p.category,qty,priceCents:p.priceCents,costCents:p.costCents,discountCents,lineTotalCents,commissionCents:Math.round(lineTotalCents*.1),status:'placed'})}
   created=true;return tx.insert('orders',{buyerId:req.user._id,checkoutKey:key,address,items:lines,totalCents:lines.reduce((n,p)=>n+p.lineTotalCents,0),discountCents:lines.reduce((n,p)=>n+p.discountCents,0),coupon,payment:req.body.method,paymentStatus:req.body.method==='demo-cod'?'simulated-cod':'simulated-paid',paymentReference:'SIM-'+randomUUID().slice(0,12).toUpperCase(),createdAt:now()})
  })}catch(e){if(e.code===11000){created=false;order=await store.one('orders',{buyerId:req.user._id,checkoutKey:key})}else throw e}
  if(!order)fail(409,'Checkout could not be completed; try again');
  if(created){await notify(req.user._id,'Demo order '+order._id.slice(0,8)+' placed');for(const id of new Set(order.items.map(p=>p.sellerId)))await notify(id,'New demo order received')}
  res.status(created?201:200).json(buyerOrder(order))
 }));
 app.get('/api/orders',role('buyer','seller','admin'),wrap(async(req,res)=>{const all=await store.list('orders',req.user.role==='buyer'?{buyerId:req.user._id}:{},500);const filtered=req.user.role==='seller'?all.filter(o=>o.items.some(p=>p.sellerId===req.user._id)).map(o=>sellerOrder(o,req.user._id)):req.user.role==='buyer'?all.map(buyerOrder):all.map(o=>({...buyerOrder(o),buyerId:o.buyerId,items:o.items}));res.json(filtered.sort((a,b)=>b.createdAt.localeCompare(a.createdAt)))}));
 app.patch('/api/orders/:id/items/:lineId',role('buyer','seller','admin'),wrap(async(req,res)=>{
  const status=str(req.body.status,2,20,'status'),flow={placed:['processing','cancelled'],processing:['shipped','cancelled'],shipped:['delivered'],delivered:[],cancelled:[]};
  let buyerId,sellerId;
  await store.transaction(async tx=>{const o=await tx.one('orders',{_id:req.params.id});if(!o)fail(404,'Order not found');const line=o.items.find(x=>x.id===req.params.lineId);if(!line)fail(404,'Line not found');if(req.user.role==='buyer'&&(o.buyerId!==req.user._id||status!=='cancelled')||req.user.role==='seller'&&line.sellerId!==req.user._id)fail(403,'Access denied');if(!flow[line.status]?.includes(status))fail(409,'Invalid status transition');line.status=status;if(status==='cancelled')await tx.update('products',{_id:line.productId},{$inc:{stock:line.qty}});await tx.update('orders',{_id:o._id},{$set:{items:o.items}});buyerId=o.buyerId;sellerId=line.sellerId});
  await notify(buyerId,'Order item updated: '+status);await notify(sellerId,'Order item updated: '+status);await audit(req.user,'order.'+status,req.params.id);res.json({ok:true})
 }));
 // Product/order-scoped buyer-seller conversations. Administrator access is not implicit.
 const chatAccess=async(req)=>{const order=await store.one('orders',{_id:req.params.id});const line=order?.items.find(x=>x.id===req.params.lineId);if(!order||!line)fail(404,'Conversation not found');if(req.user.role==='buyer'?order.buyerId!==req.user._id:line.sellerId!==req.user._id)fail(403,'Conversation access denied');return {order,line,otherId:req.user.role==='buyer'?line.sellerId:order.buyerId}};
 app.get('/api/orders/:id/items/:lineId/chat',role('buyer','seller'),wrap(async(req,res)=>{const {order,line,otherId}=await chatAccess(req);const other=await store.one('users',{_id:otherId});const messages=await store.list('chatMessages',{orderId:order._id,lineId:line.id},100);res.json({orderId:order._id,lineId:line.id,product:line.name,otherName:other?.name||line.vendor,messages:messages.sort((a,b)=>a.createdAt.localeCompare(b.createdAt)).map(m=>({id:m._id,senderId:m.senderId,senderName:m.senderName,text:m.text,imageData:m.imageData,location:m.location||null,createdAt:m.createdAt}))})}));
 app.post('/api/orders/:id/items/:lineId/chat',role('buyer','seller'),limiter(25,60000),wrap(async(req,res)=>{const {order,line,otherId}=await chatAccess(req);if(req.body.text!=null&&typeof req.body.text!=='string')fail(400,'Invalid message');const text=(req.body.text||'').trim();if(text.length>1200)fail(400,'Message is too long');const imageData=picture(req.body.imageData),location=sharedLocation(req.body.location);if(!text&&!imageData&&!location)fail(400,'Add a message, image or location');const count=(await store.list('chatMessages',{orderId:order._id,lineId:line.id},100)).length;if(count>=100)fail(409,'This demo conversation reached its message limit');const msg=await store.insert('chatMessages',{orderId:order._id,lineId:line.id,senderId:req.user._id,senderName:req.user.name,text,imageData,location,createdAt:now()});await notify(otherId,'New product message: '+line.name,{type:'chat',orderId:order._id,lineId:line.id});res.status(201).json({id:msg._id,senderId:msg.senderId,senderName:msg.senderName,text:msg.text,imageData:msg.imageData,location:msg.location,createdAt:msg.createdAt})}));
 app.post('/api/products/:id/reviews',role('buyer'),wrap(async(req,res)=>{const p=await store.one('products',{_id:req.params.id});if(!p)fail(404,'Product not found');const orders=await store.list('orders',{buyerId:req.user._id});if(!orders.some(o=>o.items.some(l=>l.productId===p._id&&l.status==='delivered')))fail(403,'Only verified delivered purchases can review');await store.insert('reviews',{productId:p._id,buyerId:req.user._id,name:req.user.name,rating:integer(req.body.rating,1,5,'rating'),text:str(req.body.text,2,500,'review'),createdAt:now()});res.status(201).json({ok:true})}));
 app.get('/api/dashboard',role(),wrap(async(req,res)=>{const {from='',to=''}=req.query;if([from,to].some(v=>typeof v!=='string'||v&&!/^\d{4}-\d{2}-\d{2}$/.test(v))||from&&to&&from>to)fail(400,'Invalid date range');let orders=await store.list('orders',req.user.role==='buyer'?{buyerId:req.user._id}:{},500);if(req.user.role==='seller')orders=orders.filter(o=>o.items.some(l=>l.sellerId===req.user._id));const result=metrics(orders,req.user.role,req.user._id,from,to);if(req.user.role!=='buyer'){const ps=await store.list('products',req.user.role==='seller'?{sellerId:req.user._id}:{},500);result.products=ps.filter(p=>p.active).length;result.lowStock=ps.filter(p=>p.active&&p.stock<5).map(p=>({id:p._id,name:p.name,stock:p.stock}));if(req.user.role==='admin'){const users=await store.list('users',{},500);result.buyers=users.filter(u=>u.role==='buyer'&&!u.disabled).length;result.sellers=users.filter(u=>u.role==='seller').length;result.pendingSellers=users.filter(u=>u.role==='seller'&&!u.approved&&!u.disabled).length;result.categoryCount=(await store.list('categories',{active:true})).length}}res.json(result)}));
 app.get('/api/admin/data',role('admin'),wrap(async(_req,res)=>res.json({users:(await store.list('users',{},500)).map(u=>({...publicUser(u),disabled:Boolean(u.disabled)})),products:(await store.list('products',{},500)).map(ownerProduct),categories:await store.list('categories'),reviews:await store.list('reviews'),audit:(await store.list('audit',{},500)).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0,100)})));
 app.patch('/api/admin/users/:id',role('admin'),wrap(async(req,res)=>{const u=await store.one('users',{_id:req.params.id});if(!u||u.role==='admin')fail(403,'Admin cannot change administrator accounts');const patch={};if(typeof req.body.approved==='boolean'&&u.role==='seller')patch.approved=req.body.approved;if(typeof req.body.disabled==='boolean')patch.disabled=req.body.disabled;if(!Object.keys(patch).length)fail(400,'No valid changes');await store.update('users',{_id:u._id},{$set:patch});await audit(req.user,'user.updated',u._id);if(u.role==='seller'&&patch.approved)await notify(u._id,'Your seller account is approved');res.json({ok:true})}));
 app.patch('/api/admin/products/:id',role('admin'),wrap(async(req,res)=>{if(typeof req.body.active!=='boolean')fail(400,'Set active state');if(!await store.update('products',{_id:req.params.id},{$set:{active:req.body.active}}))fail(404,'Product not found');await audit(req.user,'product.moderated',req.params.id);res.json({ok:true})}));
 app.post('/api/admin/categories',role('admin'),wrap(async(req,res)=>{const name=str(req.body.name,2,80,'category name'),id=name.toLowerCase().replace(/[^a-z0-9]+/g,'-').slice(0,40);if(!id)fail(400,'Invalid category');const subs=req.body.subcategories;if(!Array.isArray(subs)||!subs.length||subs.length>15)fail(400,'Add 1–15 subcategories');await store.insert('categories',{_id:id,name,subcategories:subs.map(s=>str(s,1,50,'subcategory')),active:true});await audit(req.user,'category.created',id);res.status(201).json({ok:true})}));
 app.delete('/api/admin/reviews/:id',role('admin'),wrap(async(req,res)=>{if(!await store.remove('reviews',{_id:req.params.id}))fail(404,'Review not found');await audit(req.user,'review.removed',req.params.id);res.json({ok:true})}));
 app.get('/api/notifications',role(),wrap(async(req,res)=>res.json((await store.list('notifications',{userId:req.user._id})).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0,50))));
 app.post('/api/notifications/read',role(),wrap(async(req,res)=>{const list=await store.list('notifications',{userId:req.user._id});for(const n of list)if(!n.read)await store.update('notifications',{_id:n._id,userId:req.user._id},{$set:{read:true}});res.json({ok:true})}));
 app.get('/api/notifications/live',role(),wrap(async(req,res)=>{res.set({'Content-Type':'text/event-stream','Cache-Control':'no-cache','Connection':'keep-alive'});res.flushHeaders();res.write('event: ready\ndata: {}\n\n');const handler=n=>res.write('event: notice\ndata: '+JSON.stringify(n)+'\n\n');bus.on(req.user._id,handler);const timer=setInterval(()=>res.write(': heartbeat\n\n'),20000);req.on('close',()=>{clearInterval(timer);bus.off(req.user._id,handler)})}));
 app.post('/api/assistant/chat',limiter(20,60000),wrap(async(req,res)=>{
  const message=str(req.body.message,1,500,'help question'),q=message.toLowerCase();let answer;
  if(/password|card number|pin|otp|secret/.test(q))answer='Never enter passwords, payment card details or security codes. MarketHub uses demo checkout only.';
  else if(/order|tracking|deliver|refund/.test(q)&&req.user?.role==='buyer'){const orders=await store.list('orders',{buyerId:req.user._id});answer=orders.length?'You have '+orders.length+' demo orders. Visit your buyer dashboard to see the current status and refunds.':'No orders in your account yet. Add products to the bag to try sandbox checkout.'}
  else if(/earning|profit|sales/.test(q)&&req.user?.role==='seller')answer='Open your seller dashboard for your own gross sales, fees, refunds, costs and earnings charts.';
  else if(/checkout|payment|pay|refund|order|shipping/.test(q))answer='MarketHub is a portfolio demo. Sign in as a buyer to test checkout, orders and simulated payment. No real card or payment is accepted.';
  else if(/wish|save|favorite/.test(q))answer='Select the heart button to save a product. Open Wishlist to see your saved products.';
  else if(/cart|bag/.test(q))answer='Add products to the bag, choose quantity, then sign in as a buyer to place a simulated order.';
  else if(/search|find|product|category|filter|sort/.test(q))answer='Use the search input, category/subcategory and price filters to find an item. All product prices and quantities are demo data.';
  else if(/dark|light|theme/.test(q))answer='Use the sun or moon button to switch light and dark mode.';
  else answer='I can help with navigation, product search, demo orders, wishlist and seller tools. Open your dashboard for account details.';
  if(ai&&!/password|card number|pin|otp|secret/.test(q)){try{const better=await ai({question:message,context:answer});if(better)return res.json({answer:better,mode:'ai'})}catch{/* safe fallback */}}
  res.json({answer,mode:'faq-preview'});
 }));
}
