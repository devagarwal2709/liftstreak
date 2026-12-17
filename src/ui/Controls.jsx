import { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from './Icon.jsx'

/** @typedef {import('react').ReactNode} Node */
/** @typedef {import('react').InputHTMLAttributes<HTMLInputElement>} InputProps */
/** @typedef {{iconOnly:true,'aria-label':string}|{iconOnly?:false,'aria-label'?:string}} Label */
/** @param {import('react').ButtonHTMLAttributes<HTMLButtonElement> & Label & {variant?:'primary'|'secondary'|'ghost'|'destructive'|'link',size?:'sm'|'md'|'lg',loading?:boolean,fullWidth?:boolean,leading?:Node,trailing?:Node,disabledReason?:string,to?:string}} props */
export function Button({ children, variant='secondary', size='md', loading, disabled, disabledReason, fullWidth, leading, trailing, to, iconOnly, className='', ...props }) {
  const hint = useId()
  const inactive = disabled || loading
  const classes = ['ui-button',className].join(' ')
  const attrs = { className:classes, 'data-variant':variant, 'data-size':size, 'data-wide':fullWidth, 'aria-busy':loading,
    'aria-describedby':[props['aria-describedby'],disabled && disabledReason && hint].filter(Boolean).join(' ') || undefined }
  const body = <><span className="ui-button-content">{leading}{children}{trailing}</span>{loading && <Icon name="loading" className="ui-spinner"/>}</>
  return <>{to && !inactive
    ? <Link to={to} aria-label={props['aria-label']} {...attrs}>{body}</Link>
    : <button type="button" {...props} {...attrs} disabled={inactive}>{body}</button>}
    {disabled && disabledReason && <small id={hint}>{disabledReason}</small>}</>
}

/** @typedef {{id:string,'aria-describedby'?:string,'aria-invalid'?:boolean}} FieldAttributes */
/** @param {{id?:string,label:string,hint?:string,error?:string,optional?:boolean,children:(attrs:FieldAttributes)=>Node}} props */
export function Field({id:provided,label,hint,error,optional,children}) {
  const generated=useId()
  const id=provided || generated
  return <div className="ui-field"><label htmlFor={id}>{label}{optional && ' (Optional)'}</label>
    {hint && <small id={id+'-hint'}>{hint}</small>}
    {children({id,'aria-invalid':error ? true : undefined,'aria-describedby':[hint && id+'-hint',error && id+'-error'].filter(Boolean).join(' ') || undefined})}
    {error && <small role="alert" id={id+'-error'}><Icon name="error" size={16}/> {error}</small>}</div>
}
/** @param {InputProps} props */
export function TextInput(props){return <input type="text" {...props} className="ui-control"/>}
/** @param {InputProps & {unit?:string}} props */
export function NumberInput({unit,...props}){return <div className="ui-input-wrap"><input {...props} type="number" inputMode="decimal" className="ui-control"/>{unit && <span>{unit}</span>}</div>}
/** @param {import('react').TextareaHTMLAttributes<HTMLTextAreaElement>} props */
export function Textarea(props){return <textarea {...props} className="ui-control"/>}
/** @param {InputProps} props */
export function PasswordInput(props){
  const [visible,setVisible]=useState(false)
  return <div className="ui-input-wrap"><input {...props} type={visible?'text':'password'} className="ui-control"/>
    <button type="button" aria-label="Show password" aria-pressed={visible} onClick={()=>setVisible(!visible)}><Icon name={visible?"hide":"show"}/></button></div>
}
/** @param {import('react').SelectHTMLAttributes<HTMLSelectElement>} props */
export function Select(props){return <div className="ui-input-wrap"><select {...props} className="ui-control"/><Icon name="chevron"/></div>}
/** @param {{label:string,children:Node,className?:string,describedBy?:string}} props */
export function ChoiceGroup({label,children,className='',describedBy}){return <fieldset className={'ui-choice-group '+className} aria-describedby={describedBy}><legend>{label}</legend><div>{children}</div></fieldset>}
/** @param {InputProps & {label:string,description?:string,variant?:'card'|'chip'}} props */
export function ChoiceOption({label,description,variant='chip',type='checkbox',...props}){
  return <label className="ui-choice" data-variant={variant}><input {...props} type={type}/><span><Icon name="check" size={16}/><span>{label}{description && <small>{description}</small>}</span></span></label>
}
