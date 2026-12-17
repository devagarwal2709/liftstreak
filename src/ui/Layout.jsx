import { Link } from 'react-router-dom'
/** @typedef {import('react').ReactNode} Node */
/** @param {{children:Node,variant?:'default'|'raised'|'accent'}} props */
export function Card({children,variant='default'}){return <div className="ui-card" data-variant={variant}>{children}</div>}
/** @param {{to:string,children:Node}} props */
Card.Link=function CardLink({to,children}){return <Link to={to} className="ui-card ui-link-card">{children}</Link>}
/** @param {{children:string,tone?:'neutral'|'accent'|'info'|'success'|'warning'|'danger'}} props */
export function Tag({children,tone='neutral'}){return <span className="ui-tag" data-tone={tone}>{children}</span>}
/** @param {{title:string,children:Node,action:Node,icon?:Node}} props */
export function EmptyState({title,children,action,icon}){return <section className="ui-card">{icon}<h2>{title}</h2><p>{children}</p>{action}</section>}
/** @param {{message:string,retry:Node}} props */
export function ErrorState({message,retry}){return <section className="ui-card"><p role="alert">{message}</p>{retry}</section>}
/** @param {{children:Node,variant?:'app'|'reading'|'narrow'}} props */
export function PageContainer({variant='app',children}){return <div className="ui-container" data-width={variant}>{children}</div>}
/** @param {{title:string,back?:Node,eyebrow?:string,description?:string,actions?:Node}} props */
export function PageHeader({title,back,eyebrow,description,actions}){return <header className="ui-stack">{back}{eyebrow && <small>{eyebrow}</small>}<h1>{title}</h1>{description && <p>{description}</p>}{actions}</header>}
/** @param {{children:Node,header:Node,footer?:Node}} props */
export function AppShell({header,children,footer}){return <><a className="skip-content" href="#main" onClick={e=>{e.preventDefault();document.getElementById('main')?.focus()}}>Skip to content</a>{header}<main id="main" tabIndex={-1}>{children}</main>{footer && <footer>{footer}</footer>}</>}
/** @param {{children:Node}} props */
export function Section({children}){return <section className="ui-stack">{children}</section>}
/** @param {{children:Node}} props */
export function Stack({children}){return <div className="ui-stack">{children}</div>}
/** @param {{children:Node}} props */
export function Cluster({children}){return <div className="ui-cluster">{children}</div>}
/** @param {{children:Node}} props */
export function Grid({children}){return <div className="ui-grid">{children}</div>}
export const FieldRow=Grid

