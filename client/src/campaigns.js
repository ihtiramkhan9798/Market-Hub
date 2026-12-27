export const campaigns=[
 {id:'audio',photo:'hero-headphones',alt:'Black headphones on an amber background',category:'Tech',label:'THE TECH EDIT',title:'Sound meets style',kicker:'THE MARKETPLACE EDIT',accent:'#FACC15',background:'#102446',visual:'#F8D14C'},
 {id:'carry',photo:'bag',alt:'Beige backpack beside a white brick wall',category:'Style',label:'THE STYLE EDIT',title:'Carry with confidence',kicker:'EVERYDAY STYLE',accent:'#D9F99D',background:'#153C32',visual:'#D9DECA'},
 {id:'watch',photo:'watch',alt:'Close-up of a black smartwatch',category:'Tech',label:'THE SMART EDIT',title:'Technology in motion',kicker:'MODERN TECH',accent:'#DDD6FE',background:'#30204F',visual:'#E4DDF5'},
 {id:'home',photo:'lamp',alt:'Blue modern desk lamp',category:'Home',label:'THE HOME EDIT',title:'Make space for better',kicker:'THOUGHTFUL LIVING',accent:'#BAE6FD',background:'#103B54',visual:'#A6DCE3'}
];
export const SLIDE_MS=2000;
export function nextCampaign(index,step=1){return ((index+step)%campaigns.length+campaigns.length)%campaigns.length}
