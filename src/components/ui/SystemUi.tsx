import type { ReactNode } from 'react';
import { AlertCircle, Inbox, LoaderCircle } from 'lucide-react';

export function Panel({title,description,action,children,className=''}:{title?:string;description?:string;action?:ReactNode;children:ReactNode;className?:string}){return <section className={`system-panel ${className}`}><div className="system-panel-head"><div>{title&&<h2>{title}</h2>}{description&&<p>{description}</p>}</div>{action}</div>{children}</section>}
export function StatCard({label,value,detail,icon}:{label:string;value:ReactNode;detail?:string;icon:ReactNode}){return <div className="system-stat"><div className="system-stat-icon">{icon}</div><div><span>{label}</span><strong>{value}</strong>{detail&&<small>{detail}</small>}</div></div>}
export function StatusBadge({value}:{value:string}){return <span className={`system-status status-${value.toLowerCase().replaceAll(' ','-')}`}>{value}</span>}
export function EmptyState({title='Nothing here yet',description='New information will appear here.'}:{title?:string;description?:string}){return <div className="system-empty"><Inbox size={28}/><h3>{title}</h3><p>{description}</p></div>}
export function LoadingState(){return <div className="system-loading"><LoaderCircle size={24}/><span>Loading your workspace…</span></div>}
export function ErrorBanner({message}:{message:string}){return <div className="system-alert" role="alert"><AlertCircle size={18}/><span>{message}</span></div>}
