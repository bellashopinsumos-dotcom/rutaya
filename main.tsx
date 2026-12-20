import React,{useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import ERP from './page'
import {db} from './storage'
function App(){
 const [id,setId]=useState(''),[msg,setMsg]=useState(''),[wait,setWait]=useState(false)
 useEffect(()=>{const {data}=db.auth.onAuthStateChange((_,s)=>setId(s?.user.id||''));return ()=>data.subscription.unsubscribe()},[])
 if(id)return <ERP key={id}/>
 return <main className="login"><form className="panel" onSubmit={async e=>{
 e.preventDefault();const f=new FormData(e.currentTarget);setWait(true);setMsg('')
 try{const {error}=await db.auth.signInWithPassword({email:String(f.get('email')).trim(),password:String(f.get('password'))});if(error)setMsg('No se pudo iniciar sesión. Verifica la cuenta y la conexión a Supabase.')}catch{setMsg('Conexión no disponible')}finally{setWait(false)}
 }}><h1>Mi Negocio ERP</h1><p>Acceso de administración</p><label className="field">Correo electrónico<input name="email" type="email" autoComplete="username" required/></label><label className="field">Contraseña<input name="password" type="password" autoComplete="current-password" required/></label><button className="btn" disabled={wait}>{wait?'Conectando…':'Iniciar sesión'}</button><p role="alert">{msg}</p><a className="textBtn" href="https://mi-negocio-erp.blissfulberet4.chatgpt.site">Abrir versión privada de ChatGPT</a><small className="block">La versión privada conserva sus propios datos.</small></form></main>
}
createRoot(document.getElementById('root')!).render(<App/>)
