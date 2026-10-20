'use client'
import {useCallback,useEffect,useRef,useState} from 'react'
type Client={id:string;nome:string;telefone:string;optOutComunicacao:boolean;diasSemVir?:number;cicloEsperadoDias?:number}
type Message={id:string;tipo:string;status:string;waMeUrl:string;conteudo:string;erroDetalhe:string|null;motivoStatus:string|null;resultadoIncerto:boolean}
type Campaign={id:string;nome:string;createdAt:string}
export function CrmWorkspace(){
 const [tab,setTab]=useState<'retencao'|'campanhas'|'mensagens'>('retencao'),[queue,setQueue]=useState<Client[]>([]),[clients,setClients]=useState<Client[]>([]),[messages,setMessages]=useState<Message[]>([]),[campaigns,setCampaigns]=useState<Campaign[]>([])
 const [name,setName]=useState(''),[content,setContent]=useState(''),[customer,setCustomer]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[error,setError]=useState('')
 const keys=useRef<Record<string,string>>({})
 const load=useCallback(async()=>{
  const paths=['/api/clientes/reativacao','/api/clientes','/api/crm/mensagens','/api/crm/campanhas']
  const results=await Promise.all(paths.map(async path=>{const response=await fetch(path);if(!response.ok)throw new Error('Não foi possível carregar o CRM');return response.json()}))
  setQueue(results[0].clientes);setClients(results[1]);setMessages(results[2]);setCampaigns(results[3])
 },[])
 useEffect(()=>{const timer=setTimeout(()=>void load().catch(e=>setError(e.message)),0);return()=>clearTimeout(timer)},[load])
 const command=async(path:string,body:Record<string,unknown>)=>{
  setBusy(true);setError('');setNotice('');const fingerprint=path+JSON.stringify(body),key=keys.current[fingerprint]??(keys.current[fingerprint]=crypto.randomUUID())
  try{const response=await fetch(path,{method:'POST',headers:{'content-type':'application/json','idempotency-key':key},body:JSON.stringify(body)});const result=await response.json();if(!response.ok)throw new Error(result.erro??'Falha ao preparar comunicação')
   delete keys.current[fingerprint];setNotice(`Processados: ${result.processados??0}. Enviados ao provedor: ${result.enviados??0}. Bloqueados: ${result.bloqueados??0}. Consulte os estados e links abaixo.`);await load()
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 const toggleOptOut=async(client:Client)=>{setBusy(true);try{const response=await fetch('/api/clientes',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:client.id,nome:client.nome,optOutComunicacao:!client.optOutComunicacao})});if(!response.ok)throw new Error('Falha ao atualizar preferência');await load()}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 const input='w-full rounded-xl border border-input bg-background p-3 text-base'
 return <section className="rounded-2xl border border-border bg-card text-card-foreground p-4 my-5" aria-label="Comunicação com clientes">
  <h2 className="text-lg font-semibold">Relacionamento com clientes</h2>
  <div role="tablist" aria-label="Ferramentas do CRM" className="flex flex-wrap gap-2 mt-3">{([['retencao','Fila de reativação'],['campanhas','Campanhas'],['mensagens','Mensagens e links']] as const).map(([id,label])=><button key={id} id={`tab-${id}`} aria-controls={`panel-${id}`} role="tab" aria-selected={tab===id} onClick={()=>setTab(id)} className={`rounded-xl px-3 py-2 text-sm ${tab===id?'bg-primary text-primary-foreground':'bg-muted text-muted-foreground'}`}>{label}</button>)}</div>
  {error&&<p role="alert" className="my-3 text-destructive">{error}</p>}<p aria-live="polite" className="text-sm my-3">{notice}</p>
  <div id={`panel-${tab}`} role="tabpanel" aria-labelledby={`tab-${tab}`}>
   {tab==='retencao'&&<><p className="text-sm text-muted-foreground my-3">A fila considera visitas concluídas, ciclo de retorno, agendamentos futuros e preferências de comunicação.</p>
    <label htmlFor="reactivation-text">Mensagem de reativação</label><textarea id="reactivation-text" className={input} maxLength={1600} value={content} onChange={e=>setContent(e.target.value)} />
    {queue.length===0?<p className="my-4">Nenhuma cliente elegível para reativação.</p>:<ul className="divide-y divide-border">{queue.map(c=><li key={c.id} className="py-3 flex flex-wrap items-center justify-between gap-3"><div><strong>{c.nome}</strong><p className="text-sm text-muted-foreground">{c.diasSemVir} dias sem visita · ciclo de {c.cicloEsperadoDias} dias</p></div><button disabled={busy||!content.trim()} onClick={()=>command('/api/crm/reativacao/disparar',{clienteIds:[c.id],conteudo:content})} className="rounded-xl border px-3 py-2 disabled:opacity-50">Preparar contato</button></li>)}</ul>}
   </>}
   {tab==='campanhas'&&<form className="space-y-3 mt-4" onSubmit={e=>{e.preventDefault();void command('/api/crm/campanhas',{nome:name,conteudo:content})}}><label className="block">Nome da campanha<input required value={name} onChange={e=>setName(e.target.value)} className={input}/></label><label className="block">Mensagem<textarea required maxLength={1600} value={content} onChange={e=>setContent(e.target.value)} className={input}/></label><p className="text-sm text-muted-foreground">A base será filtrada novamente antes do envio. Clientes com opt-out, agendamento futuro ou contato promocional recente serão bloqueadas.</p><button disabled={busy} className="rounded-xl bg-primary text-primary-foreground px-4 py-2 disabled:opacity-50">Preparar campanha</button><ul>{campaigns.map(c=><li key={c.id} className="py-2">{c.nome}</li>)}</ul></form>}
   {tab==='mensagens'&&<><form className="space-y-3 mt-4" onSubmit={e=>{e.preventDefault();void command('/api/crm/mensagens',{clienteId:customer,conteudo:content})}}><label className="block">Cliente<select required value={customer} onChange={e=>setCustomer(e.target.value)} className={input}><option value="">Selecione</option>{clients.map(c=><option value={c.id} key={c.id}>{c.nome}</option>)}</select></label><label className="block">Mensagem<textarea required value={content} maxLength={1600} onChange={e=>setContent(e.target.value)} className={input}/></label><button disabled={busy} className="rounded-xl bg-primary text-primary-foreground px-4 py-2 disabled:opacity-50">Preparar mensagem direta</button></form>
    <div className="flex flex-wrap gap-2 mt-4"><button disabled={busy} className="rounded-xl border px-3 py-2" onClick={()=>command('/api/crm/outbox/processar',{})}>Processar pendentes</button><button disabled={busy} className="rounded-xl border px-3 py-2" onClick={()=>command('/api/crm/lembretes/processar',{})}>Preparar lembretes</button></div>
    <ul className="divide-y divide-border mt-4">{messages.map(m=><li key={m.id} className="py-3"><p className="font-medium">{m.tipo} · {m.status}</p><p className="text-sm whitespace-pre-wrap break-words">{m.conteudo}</p>{(m.erroDetalhe||m.motivoStatus)&&<p className="text-sm text-muted-foreground">{m.erroDetalhe??m.motivoStatus}</p>}{m.resultadoIncerto&&<p className="text-sm">Resultado do provedor incerto. Confira antes de reenviar manualmente.</p>}{m.waMeUrl&&m.status!=='BLOQUEADO_REGRA'&&<a className="inline-block mt-2 underline" href={m.waMeUrl} target="_blank" rel="noopener noreferrer">Abrir no WhatsApp</a>}</li>)}</ul>
    <p className="text-sm text-muted-foreground my-3">Gerar ou abrir um link não confirma o envio da mensagem.</p>
    <details className="mt-4"><summary>Preferências de comunicação</summary><ul>{clients.map(c=><li key={c.id} className="flex items-center justify-between gap-3 py-2"><span>{c.nome}</span><button disabled={busy} onClick={()=>toggleOptOut(c)} className="underline text-sm">{c.optOutComunicacao?'Permitir comunicação':'Ativar opt-out'}</button></li>)}</ul></details>
   </>}
  </div>
 </section>
}
