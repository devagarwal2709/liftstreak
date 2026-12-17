import { useId, useRef, useEffect, useState, createContext, useContext } from 'react'
import { useMotionAllowed, useVisible } from '../lib/useMotionAllowed.js'
import { Button, Field, TextInput, ChoiceOption, ChoiceGroup } from './Controls.jsx'

/** @param {{shape?:'text'|'row'|'list'|'card',label:string,rows?:number}} props */
export function Skeleton({ shape = 'text', label, rows = shape === 'list' ? 4 : 1 }) {
  return <div className="ui-skeleton" data-shape={shape} aria-busy="true">
    <span className="count-accessible" role="status">{label}</span>
    {Array.from({ length: Math.min(rows, 12) }, (_, i) => <i key={i} aria-hidden="true" />)}
  </div>
}

/** @typedef {import('react').ReactNode} Node */
/** @param {{open:boolean,title:string,description?:string,onClose:()=>void,children:Node,dismissible?:boolean,size?:'sm'|'md'|'lg'}} props */
export function Dialog({open,title,description,onClose,children,dismissible=true,size='md'}){
  const id=useId()
  const ref=useRef(/** @type {HTMLDialogElement|null} */(null))
  useEffect(()=>{
    const el=ref.current
    if(!open || !el)return
    el.showModal()
    el.querySelector(/** @type {'button'} */('[data-safe-action]'))?.focus()
    return ()=>{el.close()}
  },[open])
  return <dialog ref={ref} className="ui-dialog" data-size={size} aria-labelledby={id} aria-describedby={description?id+'-copy':undefined}
    onCancel={e=>{e.preventDefault();if(dismissible)onClose()}}>
    <h2 id={id}>{title}</h2>{description && <p id={id+'-copy'}>{description}</p>}{children}</dialog>
}
/** @param {{open:boolean,title:string,description:string,action:string,onClose:()=>void,onConfirm:()=>void}} props */
export function ConfirmDialog({action,onConfirm,...props}){return <Dialog {...props}><div className="ui-cluster"><Button data-safe-action onClick={props.onClose}>Cancel</Button><Button variant="destructive" onClick={onConfirm}>{action}</Button></div></Dialog>}

/** @typedef {{text:string,error?:boolean,action?:{label:string,run:()=>void}}} Notice */
const Notices=createContext(/** @type {((notice:Notice)=>void)|null} */(null))
export function useToast(){
  const notify=useContext(Notices)
  if(!notify)throw new Error('useToast requires ToastProvider')
  return notify
}
/** @param {{notice:Notice,close:()=>void}} props */
function Toast({notice,close}){
  const [hover,setHover]=useState(false),[focus,setFocus]=useState(false)
  const allowed = useMotionAllowed()
  const visible = useVisible()
  const [leaving, setLeaving] = useState(false)
  const dismiss = () => setLeaving(true)
  const remaining=useRef(6000)
  const finish=useRef(close)
  finish.current=close
  useEffect(()=>{
    if (!visible) return
    if (leaving) {
      if (!allowed) return finish.current()
      const timeout = setTimeout(() => finish.current(), 150)
      return () => clearTimeout(timeout)
    }
    if(hover || focus || notice.error)return
    const start=Date.now()
    const timer=setTimeout(dismiss,remaining.current)
    return ()=>{clearTimeout(timer);remaining.current-=Date.now()-start}
  },[hover,focus,notice.error,visible,allowed,leaving])
  return <div className="ui-card motion-toast" data-leaving={leaving || undefined} role={notice.error?'alert':undefined} onMouseEnter={()=>setHover(true)} onMouseLeave={()=>setHover(false)} onFocus={()=>setFocus(true)} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setFocus(false)}}>
    {notice.text} {notice.action && <Button onClick={()=>{notice.action?.run();dismiss()}}>{notice.action.label}</Button>} <Button variant="link" onClick={dismiss}>Dismiss</Button></div>
}
/** @param {{children:Node}} props */
export function ToastProvider({children}){
  const [items,setItems]=useState(/** @type {(Notice & {id:number})[]} */([]))
  const id=useRef(0)
  return <Notices.Provider value={notice=>{const entry={...notice,id:++id.current};setItems(list=>[...list,entry])}}>{children}
    <div className="ui-toasts" role="status" aria-atomic="false">{items.slice(0,3).map(item=><Toast key={item.id} notice={item} close={()=>setItems(list=>list.filter(i=>i.id!==item.id))}/>)}</div></Notices.Provider>
}
/** @param {{label:string,options:string[],value:string[],onChange:(items:string[])=>void,aliases?:Record<string,string>}} props */
export function SearchableChecklist({label,options,value,onChange,aliases={}}){
  const [query,setQuery]=useState('')
  /** @param {string} text */
  const canonical=text=>aliases[text.trim().toLowerCase()] || text.trim().toLowerCase()
  const selected=[...new Set(value.map(canonical))]
  const matches=[...new Set([...options,...value].map(canonical))].filter(item=>item.includes(query.trim().toLowerCase()))
  /** @param {string} item */
  const toggle=item=>onChange(selected.includes(item)?selected.filter(i=>i!==item):[...selected,item])
  return <section className="ui-stack"><Field label={'Search '+label}>{attrs=><TextInput {...attrs} value={query} onChange={e=>setQuery(e.target.value)}/>}</Field>
    <div className="ui-cluster">{selected.map(item=><Button key={item} aria-label={'Remove '+item} onClick={()=>toggle(item)}>{item} ×</Button>)}</div>
    <small role="status">{matches.length} results</small><div className="ui-checklist"><ChoiceGroup label={label}>{matches.map(item=><ChoiceOption key={item} label={item} checked={selected.includes(item)} onChange={()=>toggle(item)}/>)}</ChoiceGroup></div>
    {!matches.length && query.trim() && <Button onClick={()=>{onChange([...new Set([...selected,canonical(query)])]);setQuery('')}}>Add “{query.trim()}”</Button>}</section>
}
