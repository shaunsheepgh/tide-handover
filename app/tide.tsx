'use client';
import { useEffect } from 'react';
export default function Tide(){useEffect(()=>{const s=document.createElement('script');s.type='module';s.src='/app.js';document.body.appendChild(s);return ()=>{s.remove();};},[]);return <><div id="app"><div style={{padding:60,textAlign:'center'}}>Opening Tide…</div></div><dialog id="modal" aria-labelledby="modal-title"/><div id="toast" role="status" aria-live="polite"/></>;}
