import { forwardRef } from 'react'
import { Icon } from './Icon.jsx'
import { Link } from 'react-router-dom'
/** @typedef {import('react').ReactNode} Node */
/** @param {{children:Node,variant?:'default'|'raised'|'accent'}} props */
export function Card({children,variant='default'}){return <div className="ui-card" data-variant={variant}>{children}</div>}
/** @param {{to:string,children:Node}} props */
Card.Link=function CardLink({to,children}){return <Link to={to} className="ui-card ui-link-card">{children}</Link>}
/** @param {{children:string,tone?:'neutral'|'accent'|'info'|'success'|'warning'|'danger'}} props */
export function Tag({children,tone='neutral'}){return <span className="ui-tag" data-tone={tone}>{children}</span>}
/** @param {{title?:string,children:Node,action:Node,icon?:Node}} props */
export function EmptyState({title,children,action,icon}){return <section className="ui-card empty-state">{icon ?? <Icon name="arrow" size={24}/>}{title && <h2>{title}</h2>}<p>{children}</p>{action}</section>}
/** @param {{message:string,retry:Node}} props */
export function ErrorState({message,retry}){return <section className="ui-card"><p role="alert">{message}</p>{retry}</section>}
/** @typedef {{children:Node,variant?:'app'|'reading'|'narrow',main?:boolean,className?:string}} ContainerProps */
export const PageContainer = forwardRef(
  /** @param {ContainerProps} props @param {import('react').ForwardedRef<HTMLElement>} ref */
  function PageContainer({variant='app',children,main=false,className=''},ref) {
    const classes = 'ui-container ' + className
    return main ? <main id="main-content" ref={ref} tabIndex={-1} className={classes} data-width={variant}>{children}</main>
      : <div className={classes} data-width={variant}>{children}</div>
  }
)

/** @param {{title:Node,id?:string,back?:Node,eyebrow?:Node,description?:Node,actions?:Node,className?:string}} props */
export function PageHeader({title,id,back,eyebrow,description,actions,className}) {
  const heading = <h1 className="page-title" id={id}>{title}</h1>
  if (!className && !back && !eyebrow && !description && !actions) return heading
  return <header className={className || 'page-header'}>
    {back}{eyebrow && <div className="eyebrow">{eyebrow}</div>}
    {heading}{description && <p className="muted">{description}</p>}{actions}
  </header>
}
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

