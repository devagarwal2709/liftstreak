import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { Button } from './Controls.jsx'
import { Dialog } from './Feedback.jsx'
/** @param {{brand:import('react').ReactNode,links:{to:string,label:string}[]}} props */
export function Header({brand,links}){
  const [open,setOpen]=useState(false)
  const nav=<nav aria-label="Primary">{links.map(({to,label})=><NavLink end to={to} key={to} onClick={()=>setOpen(false)}>{label}</NavLink>)}</nav>
  return <header className="ui-header">{brand}{nav}<Button onClick={()=>setOpen(true)}>Menu</Button>
    <Dialog open={open} title="Menu" onClose={()=>setOpen(false)}>{nav}<Button onClick={()=>setOpen(false)}>Close</Button></Dialog></header>
}
