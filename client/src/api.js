export async function api(path,method='GET',body){
 const r=await fetch('/api'+path,{method,headers:method==='GET'?{}:{'Content-Type':'application/json','X-MH-Action':'1'},...(body!==undefined?{body:JSON.stringify(body)}:{})});
 let data;try{data=await r.json()}catch{throw Error('Server unavailable')}
 if(!r.ok)throw Error(data.error||'Request failed');return data
}
