import type { Metadata } from 'next';
export const metadata:Metadata={title:'Tide · Asset Handover',description:'Shared collection and return tracking for boxes and pallets.',icons:{icon:'/assets/tide.svg'}};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="en"><head><link rel="stylesheet" href="/style.css"/></head><body>{children}</body></html>;}
