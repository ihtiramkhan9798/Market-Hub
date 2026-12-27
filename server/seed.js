import {products} from './catalog.js';
import {normalizeEmail,passwordHash} from './auth.js';
const now=()=>new Date().toISOString();
export const CATEGORY_SEEDS=[['Tech','Electronics & Gadgets',['Audio','Mobile accessories','Wearables','Computer accessories']],['Style','Fashion & Clothing',['Bags','Clothing','Accessories']],['Accessories','Shoes & Accessories',['Sneakers','Bags','Caps']],['Home','Home & Furniture',['Lighting','Kitchen','Decor']],['Beauty','Beauty & Personal Care',['Skincare','Haircare']],['Lifestyle','Sports & Fitness',['Sportswear','Outdoor','Fitness']],['Books','Books & Stationery',['Books','Stationery']]];
export const SAMPLE_PHOTOS=['headphones','bag','lamp','watch','mug','shoe','keyboard','cap'];
async function ensure(store,collection,doc){if(!await store.one(collection,{_id:doc._id})){try{await store.insert(collection,doc)}catch(e){if(e.code!==11000)throw e}}}
export async function seed(store,{adminEmail=process.env.ADMIN_EMAIL,adminPasswordHash=process.env.ADMIN_PASSWORD_HASH,adminPassword}={}){
 for(const [id,name,subcategories] of CATEGORY_SEEDS)await ensure(store,'categories',{_id:id,name,subcategories,active:true});
 for(const [i,name] of ['Sound & Co.','Northline Goods','Forma Studio','Urban Digital'].entries())await ensure(store,'users',{_id:'seed-seller-'+i,email:'vendor'+i+'@example.invalid',name,storeName:name,role:'seller',approved:true,disabled:true,demo:true,passwordHash:'disabled',createdAt:now()});
 const vendorIds={'Sound & Co.':'seed-seller-0','Northline Goods':'seed-seller-1','Forma Studio':'seed-seller-2','Urban Digital':'seed-seller-3'};
 for(const p of products)await ensure(store,'products',{_id:p.id,name:p.name,sellerId:vendorIds[p.vendor],vendor:p.vendor,category:p.category,subcategory:({headphones:'Audio',watch:'Wearables',keyboard:'Computer accessories',bag:'Bags',cap:'Accessories',lamp:'Lighting',mug:'Kitchen',shoe:'Sportswear'})[p.art],sku:p.id.toUpperCase(),priceCents:Math.round(p.price*100),costCents:Math.round(p.price*60),stock:24,art:p.art,badge:p.badge,color:p.color,description:'Illustrative product for the MarketHub educational demo.',active:true,createdAt:now()});
 if(adminEmail&&(adminPasswordHash||adminPassword)){
  const email=normalizeEmail(adminEmail),existing=await store.one('users',{email});
  if(!existing)await store.insert('users',{_id:'market-admin',email,name:'MarketHub Admin',role:'admin',approved:true,passwordHash:adminPasswordHash||await passwordHash(adminPassword),createdAt:now()});
  else if(existing.role!=='admin')throw Error('Admin email conflicts with non-admin account');
  else if(adminPasswordHash&&existing.passwordHash!==adminPasswordHash){
   if(!/^scrypt:[0-9a-f]{32}:[0-9a-f]{128}$/.test(adminPasswordHash))throw Error('Invalid administrator hash');
   await store.transaction(async tx=>{
    await tx.update('users',{_id:existing._id,role:'admin'},{$set:{passwordHash:adminPasswordHash}});
    for(const session of await tx.list('sessions',{userId:existing._id},500))await tx.remove('sessions',{_id:session._id,userId:existing._id});
   });
  }
 }
}
