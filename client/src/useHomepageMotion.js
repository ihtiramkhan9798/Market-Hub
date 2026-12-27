import {useEffect} from 'react';

// Progressive enhancement: content is readable without either library.
export function useHomepageMotion(active=true){
 useEffect(()=>{
  if(!active)return;
  let disposed=false, context=null, smooth=null, token=0, delayed=null;
  const motion=window.matchMedia('(prefers-reduced-motion: no-preference)');
  const desktop=window.matchMedia('(min-width: 1024px) and (pointer: fine) and (hover: hover)');
  const cleanup=()=>{context?.revert();context=null;smooth?.destroy();smooth=null;document.documentElement.classList.remove('gsap-enhanced')};
  async function enhance(){
   const current=++token;
   cleanup();
   if(disposed||!motion.matches)return;
   try{
    const [{gsap},{ScrollTrigger}]=await Promise.all([import('gsap'),import('gsap/ScrollTrigger')]);
    if(disposed||current!==token||!motion.matches)return;
    gsap.registerPlugin(ScrollTrigger);
    document.documentElement.classList.add('gsap-enhanced');
    context=gsap.context(()=>{
     gsap.fromTo('.hero-copy > .eyebrow, .hero-copy > h1, .hero-copy > p, .hero-actions, .hero-note, .carousel-controls',
      {y:13,opacity:.76},{y:0,opacity:1,duration:.52,stagger:.065,ease:'power2.out',clearProps:'transform,opacity'});
     gsap.fromTo('.hero-visual',{y:8,opacity:.85},{y:0,opacity:1,duration:.65,ease:'power2.out',clearProps:'transform,opacity'});
     for(const [parent,children] of [
      ['.benefits','.benefits > div'],['.categories','.categories .section-head, .category'],
      ['.catalog','.catalog .section-head, .filters'],['.store-section','.store-section .section-head, .store-tile']
     ]){
      const el=document.querySelector(parent);
      if(!el)continue;
      gsap.fromTo(children,{y:12,opacity:.72},{y:0,opacity:1,duration:.48,stagger:.065,ease:'power2.out',clearProps:'transform,opacity',
       scrollTrigger:{trigger:el,start:'top 91%',once:true}});
     }
    });
    // Locomotive v5 uses native Lenis scrolling; no transformed page wrapper or scroll hijacking on small screens.
    if(desktop.matches){
     const [{default:LocomotiveScroll}]=await Promise.all([import('locomotive-scroll'),import('locomotive-scroll/locomotive-scroll.css')]);
     if(disposed||current!==token||!motion.matches||!desktop.matches)return;
     smooth=new LocomotiveScroll({lenisOptions:{lerp:.19,smoothWheel:true,syncTouch:false,prevent:node=>Boolean(node?.closest?.('[data-lenis-prevent]'))},scrollCallback:()=>ScrollTrigger.update()});
     ScrollTrigger.refresh();
    }
   }catch(err){
    if(current===token&&!disposed){cleanup();console.warn('Motion enhancement unavailable; native browsing remains available.',err?.message);}
   }
  }
  const ready=()=>{delayed=window.setTimeout(enhance,100)};
  if(document.readyState==='complete')ready();else window.addEventListener('load',ready,{once:true});
  motion.addEventListener('change',enhance);desktop.addEventListener('change',enhance);
  return()=>{disposed=true;token++;clearTimeout(delayed);window.removeEventListener('load',ready);motion.removeEventListener('change',enhance);desktop.removeEventListener('change',enhance);cleanup()};
 },[active]);
}
