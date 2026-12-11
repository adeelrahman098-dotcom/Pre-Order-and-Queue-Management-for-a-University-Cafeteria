import React, { useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'
import MySQL from './mysql-live'

const vendors = [
  { id: 'A', name: 'Spice Corner', capacity: 3 }, { id: 'B', name: 'Campus Grill', capacity: 5 },
  { id: 'C', name: 'Rice & Curry', capacity: 5 }, { id: 'D', name: 'Snack Hub', capacity: 5 }
]
const seedMenu = [
  ['A','Chicken biryani',180],['A','Beef curry',150],['A','Vegetable rice',90],['A','Lassi',50],
  ['B','Chicken burger',140],['B','French fries',70],['B','Grilled sandwich',110],['B','Lemonade',40],
  ['C','Rice & chicken',160],['C','Dal rice',80],['C','Fish curry',130],['C','Water',20],
  ['D','Samosa',25],['D','Noodles',100],['D','Tea',20],['D','Chocolate cake',70]
].map(([vendor,name,price], i) => ({id:i+1,vendor,name,price,available: !(vendor==='A' && name==='Beef curry')}))
const slots = ['12:00','12:10','12:20','12:30','12:40','12:50','13:00','13:10','13:20','13:30','13:40','13:50','14:00','14:10','14:20','14:30','14:40','14:50']
const starter = () => ({ menu: seedMenu, vendors, orders: [
  {id:1,vendor:'A',token:'A-001',slot:'12:00',type:'preorder',status:'preparing',items:[{name:'Chicken biryani',qty:1,price:180}],total:180,created:Date.now()-900000},
  {id:2,vendor:'A',token:'A-002',slot:'12:00',type:'preorder',status:'ready',items:[{name:'Vegetable rice',qty:1,price:90}],total:90,created:Date.now()-600000},
  {id:3,vendor:'B',token:'B-001',slot:'12:30',type:'preorder',status:'received',items:[{name:'Chicken burger',qty:1,price:140}],total:140,created:Date.now()-300000}
] })
const getData = () => { try { return JSON.parse(localStorage.cafeData) || starter() } catch { return starter() } }
const saveData = d => { localStorage.cafeData = JSON.stringify(d); window.dispatchEvent(new Event('cafe-update')) }
const statusIcon = s => ({received:'●',preparing:'◐',ready:'✓',picked_up:'✓',cancelled:'×'}[s])
const Status = ({value}) => <span className={`status ${value}`}>{statusIcon(value)} {value.replace('_',' ')}</span>
const money = n => `৳${n}`

function App() {
  const [data, setData] = useState(getData), [role,setRole] = useState('student'), [page,setPage] = useState('home'), [notice,setNotice] = useState('')
  useEffect(() => { const sync=()=>setData(getData()); addEventListener('storage',sync); addEventListener('cafe-update',sync); return ()=>{removeEventListener('storage',sync);removeEventListener('cafe-update',sync)} },[])
  useEffect(()=>{ if(location.hash==='#/display') setPage('display') },[])
  const update = fn => { const next = fn(structuredClone(data)); saveData(next); setData(next) }
  const go = p => { setPage(p); location.hash=p==='display'?'#/display':'' }
  const notify = m => { setNotice(m); setTimeout(()=>setNotice(''),2800) }
  const nav = role==='student' ? [['home','Order'],['orders','My orders'],['display','Display']] : [['board','Order board'],['menu','Menu'],['slots','Slots'],['desk','Desk'],['reports','Reports'],['display','Display']]
  return <div className={page==='display'?'displayMode':''}>
    {page!=='display' && <><header><div className="brand">EWU <span>Cafeteria</span></div><div className="role">{role}</div></header><aside><div className="switch"><small>Demo role</small>{['student','staff','vendor'].map(x=><button className={role===x?'active':''} onClick={()=>{setRole(x);go(x==='student'?'home':'board')}} key={x}>{x}</button>)}</div>{nav.map(([p,label])=><button className={page===p?'nav active':'nav'} onClick={()=>go(p)} key={p}>{label}</button>)}<button className="reset" onClick={()=>{saveData(starter());notify('Demo data restored')}}>Reset demo data</button></aside></>}
    <main className={page==='display'?'full':''}>{notice&&<div className="toast" role="status">{notice}</div>}
      {page==='home'&&<Home data={data} update={update} notify={notify}/>} {page==='orders'&&<Orders data={data} update={update} notify={notify}/>} {page==='board'&&<Board data={data} update={update} notify={notify}/>} {page==='menu'&&<Menu data={data} update={update}/>} {page==='slots'&&<Slots data={data} update={update}/>} {page==='desk'&&<Desk data={data} update={update} notify={notify}/>} {page==='reports'&&<Reports data={data}/>} {page==='display'&&<Display data={data} exit={()=>go(role==='student'?'home':'board')}/>} 
    </main></div>
}

function Home({data,update,notify}) { const [vendor,setVendor]=useState('A'),[cart,setCart]=useState([]),[slot,setSlot]=useState('12:30'); const items=data.menu.filter(x=>x.vendor===vendor); const counts=s=>data.orders.filter(o=>o.vendor===vendor&&o.slot===s&&o.status!=='cancelled').length; const cap=data.vendors.find(v=>v.id===vendor).capacity; const add=x=>setCart(c=>{const found=c.find(i=>i.id===x.id);return found?c.map(i=>i.id===x.id?{...i,qty:i.qty+1}:i):[...c,{...x,qty:1}]}); const total=cart.reduce((n,x)=>n+x.price*x.qty,0); const place=()=>{if(!cart.length)return notify('Add at least one item');if(counts(slot)>=cap)return notify('That slot is full');update(d=>{const number=d.orders.filter(o=>o.vendor===vendor).length+1;d.orders.push({id:Date.now(),vendor,token:`${vendor}-${String(number).padStart(3,'0')}`,slot,type:'preorder',status:'received',items:cart.map(x=>({name:x.name,qty:x.qty,price:x.price})),total,created:Date.now()});return d});setCart([]);notify('Order placed — your token is in My orders')}; return <section><h1>Pre-order lunch</h1><p className="muted">Pick a cafeteria, choose a collection slot, skip the queue.</p><div className="tabs">{data.vendors.map(v=><button onClick={()=>{setVendor(v.id);setCart([])}} className={vendor===v.id?'active':''} key={v.id}>{v.name}</button>)}</div><div className="two"><div><h2>Menu</h2><div className="cards">{items.map(x=><article className={!x.available?'sold card':'card'} key={x.id}><div><b>{x.name}</b><p>{money(x.price)}</p></div><button disabled={!x.available} onClick={()=>add(x)}>{x.available?'Add':'Sold out'}</button></article>)}</div></div><div className="checkout"><h2>Your order</h2>{cart.length?<>{cart.map(x=><div className="line" key={x.id}>{x.name} × {x.qty}<span>{money(x.price*x.qty)}</span></div>)}<h2>Pick-up slot</h2><div className="slots">{slots.map(s=>{let n=counts(s),full=n>=cap;return <button disabled={full} onClick={()=>setSlot(s)} className={`${slot===s?'selected':''} ${full?'full':''}`} key={s}>{s}<small>{full?'Full':cap-n===1?'1 left':`${cap-n} left`}</small></button>})}</div><div className="total">Total <b>{money(total)}</b></div><button className="primary" onClick={place}>Place order</button></>:<p className="empty">Your cart is empty.</p>}</div></div></section> }
function Orders({data,update,notify}) { const orders=data.orders.filter(o=>o.type==='preorder').slice().reverse();return <section><h1>My orders</h1><div className="cards">{orders.map(o=><article className="order card" key={o.id}><div><div className="token">{o.token}</div><Status value={o.status}/><p>Pickup {o.slot} · {o.items.map(i=>`${i.name} ×${i.qty}`).join(', ')}</p></div>{o.status==='received'&&<button onClick={()=>{update(d=>{d.orders.find(x=>x.id===o.id).status='cancelled';return d});notify('Order cancelled')}}>Cancel order</button>}</article>)}</div></section> }
function Board({data,update,notify}) {
  const active=data.orders.filter(o=>o.status!=='picked_up'&&o.status!=='cancelled')
  const next={received:'preparing',preparing:'ready',ready:'picked_up'}
  const advance=o=>{
    update(d=>{ d.orders.find(x=>x.id===o.id).status=next[o.status]; return d })
    notify(`${o.token} marked ${next[o.status].replace('_',' ')}`)
  }
  return <section><h1>Order board</h1><p className="muted">Tap once to move an order to its next stage.</p>
    <div className="metrics">{['received','preparing','ready'].map(s=><div key={s}><b>{active.filter(o=>o.status===s).length}</b><span>{s}</span></div>)}</div>
    {slots.map(s=>{const list=active.filter(o=>o.slot===s); if(!list.length)return null; return <div className="slotgroup" key={s}><h2>{s}</h2>{list.map(o=><article className="order card" key={o.id}><div><b className="token">{o.token}</b><Status value={o.status}/><p>{o.items.map(i=>`${i.name} ×${i.qty}`).join(', ')}</p></div>{next[o.status]&&<button className="primary" onClick={()=>advance(o)}>{o.status==='received'?'Start preparing':o.status==='preparing'?'Mark ready':'Picked up'}</button>}</article>)}</div>})}
  </section>
}
function Menu({data,update}) {return <section><h1>Menu availability</h1><p className="muted">Changes are visible immediately in the student ordering view.</p><div className="cards">{data.menu.map(x=><article className="card" key={x.id}><div><b>{x.name}</b><p>{data.vendors.find(v=>v.id===x.vendor).name} · {money(x.price)}</p></div><label className="toggle"><input type="checkbox" checked={x.available} onChange={()=>update(d=>{d.menu.find(i=>i.id===x.id).available=!x.available;return d})}/><span></span>{x.available?'Available':'Sold out'}</label></article>)}</div></section>}
function Slots({data,update}) {return <section><h1>Slot capacity</h1><p className="muted">One shared capacity per vendor in this streamlined demo.</p><div className="cards">{data.vendors.map(v=><article className="card" key={v.id}><div><b>{v.name}</b><p>Current capacity: {v.capacity} orders per 10 minutes</p></div><input type="number" min="1" max="30" value={v.capacity} onChange={e=>update(d=>{d.vendors.find(x=>x.id===v.id).capacity=Math.max(1,+e.target.value||1);return d})}/></article>)}</div></section>}
function Desk({data,update,notify}) {const [vendor,setVendor]=useState('A'),[item,setItem]=useState(1),[kind,setKind]=useState('assisted'),[slot,setSlot]=useState('12:30');const add=()=>{let m=data.menu.find(x=>x.id===+item);if(!m.available)return notify('This item is sold out');update(d=>{let n=d.orders.filter(o=>o.vendor===vendor).length+1;d.orders.push({id:Date.now(),vendor,token:`${vendor}-${String(n).padStart(3,'0')}`,slot:kind==='walkup'?null:slot,type:kind,status:'received',items:[{name:m.name,qty:1,price:m.price}],total:m.price,created:Date.now()});return d});notify(`${kind==='walkup'?'Walk-up':'Assisted'} order logged`)};return <section><h1>Assisted desk</h1><div className="form card"><label>Order type<select value={kind} onChange={e=>setKind(e.target.value)}><option value="assisted">Assisted pre-order</option><option value="walkup">Walk-up</option></select></label><label>Vendor<select value={vendor} onChange={e=>setVendor(e.target.value)}>{data.vendors.map(v=><option value={v.id} key={v.id}>{v.name}</option>)}</select></label><label>Item<select value={item} onChange={e=>setItem(e.target.value)}>{data.menu.filter(x=>x.vendor===vendor).map(x=><option value={x.id} key={x.id}>{x.name} — {money(x.price)}</option>)}</select></label>{kind==='assisted'&&<label>Pickup slot<select value={slot} onChange={e=>setSlot(e.target.value)}>{slots.map(s=><option key={s}>{s}</option>)}</select></label>}<button className="primary" onClick={add}>Create {kind} order</button></div></section>}
function Reports({data}) {const all=data.orders;const byType=['preorder','assisted','walkup'].map(t=>({t,n:all.filter(o=>o.type===t).length}));const max=Math.max(...byType.map(x=>x.n),1);return <section><h1>Today’s report</h1><div className="metrics"><div><b>{all.length}</b><span>Total orders</span></div><div><b>{all.filter(o=>['received','preparing','ready'].includes(o.status)).length}</b><span>Active queue</span></div><div><b>{all.filter(o=>o.status==='ready').length}</b><span>Ready now</span></div></div><h2>Orders by service type</h2><div className="chart">{byType.map(x=><div key={x.t}><span>{x.t}</span><i style={{width:`${x.n/max*100}%`}}></i><b>{x.n}</b></div>)}</div><button onClick={()=>{const rows=['Token,Vendor,Type,Slot,Status,Total',...all.map(o=>[o.token,o.vendor,o.type,o.slot||'walk-up',o.status,o.total].join(','))];const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([rows.join('\n')],{type:'text/csv'}));a.download='cafeteria-report.csv';a.click()}}>Export CSV</button></section>}
function Display({data,exit}) {const ready=data.orders.filter(o=>o.status==='ready'), preparing=data.orders.filter(o=>o.status==='preparing');return <section className="boardDisplay"><button onClick={exit}>← Exit display</button><h1>EWU Cafeteria</h1><p>Collection tokens</p><div className="displaycols"><div><h2>Preparing</h2>{preparing.length?preparing.map(o=><b key={o.id}>{o.token}</b>):<p>—</p>}</div><div><h2>Ready for pickup</h2>{ready.length?ready.map(o=><b key={o.id}>{o.token}</b>):<p>—</p>}</div></div></section>}

createRoot(document.getElementById('root')).render(<MySQL />)
