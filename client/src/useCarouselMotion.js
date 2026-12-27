import {useEffect,useLayoutEffect,useRef} from 'react';
import {campaigns} from './campaigns.js';

// The existing CSS transition remains a working fallback before GSAP loads.
export function useCarouselMotion(index){
 const heroRef=useRef(null),gsapRef=useRef(null),last=useRef(index);
 useEffect(()=>{
  let cancelled=false;
  const load=async()=>{try{const {gsap}=await import('gsap');if(!cancelled)gsapRef.current=gsap}catch{/* keep CSS fallback */}};
  if(document.readyState==='complete')load();else window.addEventListener('load',load,{once:true});
  return()=>{cancelled=true;window.removeEventListener('load',load)};
 },[]);
 useLayoutEffect(()=>{
  const previous=last.current;last.current=index;
  const hero=heroRef.current,gsap=gsapRef.current;
  if(!gsap||!hero||previous===index||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const slides=Array.from(hero.querySelectorAll('.campaign-photo'));
  const incoming=slides[index],outgoing=slides[previous];
  const caption=hero.querySelector('.hero-photo-caption'),kicker=hero.querySelector('.eyebrow');
  const from=campaigns[previous],to=campaigns[index];
  if(!incoming||!outgoing)return;
  hero.dataset.gsapTransition='true';
  const reset=()=>{
   gsap.set(slides,{clearProps:'opacity,transform,zIndex'});
   if(caption)gsap.set(caption,{clearProps:'opacity,transform'});
   if(kicker)gsap.set(kicker,{clearProps:'opacity,transform'});
   const current=campaigns.find(c=>c.id===hero.dataset.campaignId)||to;
   hero.style.setProperty('--campaign-hero',current.background);
   hero.style.setProperty('--campaign-accent',current.accent);
   hero.style.setProperty('--campaign-visual',current.visual);
   delete hero.dataset.gsapTransition;
  };
  gsap.set(slides,{opacity:0,zIndex:0});gsap.set(outgoing,{opacity:1,zIndex:1});gsap.set(incoming,{opacity:0,zIndex:2});
  const timeline=gsap.timeline({defaults:{duration:.48,ease:'power2.inOut'},onComplete:reset});
  timeline.fromTo(hero,{'--campaign-hero':from.background,'--campaign-accent':from.accent,'--campaign-visual':from.visual},
   {'--campaign-hero':to.background,'--campaign-accent':to.accent,'--campaign-visual':to.visual},0)
   .fromTo(incoming,{opacity:0,scale:1.025},{opacity:1,scale:1},0)
   .to(outgoing,{opacity:0},0)
   .fromTo([caption,kicker].filter(Boolean),{opacity:.72,y:6},{opacity:1,y:0,duration:.36,stagger:.035},.08);
  // Manual slide selection or reduced-motion changes may interrupt safely.
  const media=window.matchMedia('(prefers-reduced-motion: reduce)');
  const reduce=()=>{if(media.matches){timeline.kill();reset()}};
  media.addEventListener('change',reduce);
  return()=>{media.removeEventListener('change',reduce);timeline.kill();reset()};
 },[index]);
 return heroRef;
}
