import {createClient} from '@supabase/supabase-js'
export const db=createClient('https://fzawdsuksyckvynrqzpf.supabase.co','sb_publishable_h_dbUrVKk129HziOD_Fmpg_bkcDlNy9',{auth:{storageKey:'mi-negocio-erp-session',detectSessionInUrl:false}})
export async function owner(){
 const {data:{user},error}=await db.auth.getUser()
 if(error||!user)throw Error('Inicia sesión nuevamente.')
 return user
}
export async function read(){
 const user=await owner()
 const {data,error}=await db.from('erp_workspaces').select('payload,revision').eq('owner',user.id).maybeSingle()
 if(error)throw Error('Base ERP no disponible. Revisa la migración y los permisos de Supabase.')
 return {state:data?.payload,revision:data?.revision??0,user:user.email||''}
}
export async function write(payload:any,revision:number){
 const user=await owner()
 const {data,error}=await db.rpc('erp_save',{p_owner:user.id,p_revision:revision,p_payload:payload})
 if(error)throw Error(error.message.includes('conflict')?'Hay cambios en otro dispositivo. Recarga los datos.':'No se pudo guardar. Revisa la conexión y los permisos.')
 return {revision:data}
}
export const photos=db.storage.from('erp-photos')
export async function uploadPhoto(file:File){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8388608)throw Error('Usa JPG, PNG o WebP de hasta 8 MB.')
 const path=(await owner()).id+'/'+crypto.randomUUID()
 const {error}=await photos.upload(path,file)
 if(error)throw Error('No se pudo cargar la foto en Supabase.')
 return {url:path}
}
