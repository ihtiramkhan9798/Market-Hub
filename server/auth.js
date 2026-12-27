import {randomBytes,scrypt as scryptCb,timingSafeEqual,createHash} from 'node:crypto';
import {promisify} from 'node:util';
const scrypt=promisify(scryptCb);
export const normalizeEmail=v=>String(v||'').trim().toLowerCase();
export const validEmail=v=>typeof v==='string'&&v.length<=150&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
export async function passwordHash(password,salt=randomBytes(16).toString('hex')){const key=await scrypt(password,salt,64);return 'scrypt:'+salt+':'+key.toString('hex')}
export async function verifyPassword(input,hash){try{const [alg,salt,stored]=hash.split(':');if(alg!=='scrypt'||stored.length!==128)return false;const key=await scrypt(input,salt,64);return timingSafeEqual(key,Buffer.from(stored,'hex'))}catch{return false}}
const digest=v=>createHash('sha256').update(v).digest('hex');
export const publicUser=u=>({id:u._id,name:u.name,email:u.email,role:u.role,storeName:u.storeName||null,approved:Boolean(u.approved),demo:Boolean(u.demo),createdAt:u.createdAt});
function readCookie(req){const match=(req.headers.cookie||'').match(/(?:^|;\s*)mh_session=([a-f0-9]{64})(?:;|$)/);return match?.[1]}
export async function loginSession(store,res,u,secure){const token=randomBytes(32).toString('hex');await store.insert('sessions',{_id:digest(token),userId:u._id,expiresAt:new Date(Date.now()+7*86400000)});res.cookie('mh_session',token,{httpOnly:true,secure,sameSite:'strict',path:'/',maxAge:7*86400000});return publicUser(u)}
export async function sessionUser(store,req){const token=readCookie(req);if(!token)return null;const session=await store.one('sessions',{_id:digest(token)});if(!session||new Date(session.expiresAt)<=new Date())return null;const u=await store.one('users',{_id:session.userId});return u&&!u.disabled?u:null}
export async function logoutSession(store,req,res,secure){const token=readCookie(req);if(token)await store.remove('sessions',{_id:digest(token)});res.clearCookie('mh_session',{httpOnly:true,secure,sameSite:'strict',path:'/'})}
