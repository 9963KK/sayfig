'use client'
import {useEffect,useRef,useState} from 'react';

// Use the message id as the key. Pass a complete spec on each update.
export function SayfigMessage({spec}) {
  const host=useRef(null);
  const [message,setMessage]=useState(null);
  useEffect(()=>{
    let disposed=false,current;
    import('sayfig/chat').then(({mountMessage})=>{
      if(disposed)return;
      current=mountMessage(host.current);
      setMessage(current);
    });
    return ()=>{disposed=true;current?.destroy()};
  },[]);
  useEffect(()=>{
    if(spec)message?.render(spec);
  },[message,spec]);
  return <div ref={host}/>;
}
