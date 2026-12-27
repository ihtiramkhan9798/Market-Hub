export const categories=['Tech','Style','Home','Lifestyle'];
export const products=[
{id:'mh-01',name:'Studio Wireless Headphones',vendor:'Sound & Co.',category:'Tech',price:89,art:'headphones',color:'#DDE7F8',badge:'Trending'},
{id:'mh-02',name:'Everyday City Backpack',vendor:'Northline Goods',category:'Style',price:64,art:'bag',color:'#EADFCF',badge:'New'},
{id:'mh-03',name:'Minimal Desk Lamp',vendor:'Forma Studio',category:'Home',price:48,art:'lamp',color:'#DDE8DF',badge:'Popular'},
{id:'mh-04',name:'Atlas Sport Smartwatch',vendor:'Urban Digital',category:'Tech',price:119,art:'watch',color:'#E8E1F5',badge:'New'},
{id:'mh-05',name:'Terra Ceramic Mug',vendor:'Forma Studio',category:'Home',price:24,art:'mug',color:'#EAD8CE',badge:''},
{id:'mh-06',name:'Motion Everyday Sneakers',vendor:'Northline Goods',category:'Lifestyle',price:75,art:'shoe',color:'#DCE8F3',badge:'Trending'},
{id:'mh-07',name:'Focus Mechanical Keyboard',vendor:'Urban Digital',category:'Tech',price:79,art:'keyboard',color:'#E6E5ED',badge:''},
{id:'mh-08',name:'Field Cotton Cap',vendor:'Northline Goods',category:'Style',price:29,art:'cap',color:'#E6E4CF',badge:''}
];
export function queryCatalog({q='',category='',sort='featured'}={}){
 const term=String(q).trim().toLowerCase().slice(0,100);
 const list=products.filter(p=>(!category||category==='All'||p.category===category)&&(!term||[p.name,p.vendor,p.category].some(v=>v.toLowerCase().includes(term))));
 if(sort==='price-low') list.sort((a,b)=>a.price-b.price);
 if(sort==='price-high') list.sort((a,b)=>b.price-a.price);
 return list;
}
