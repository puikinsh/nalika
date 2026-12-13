import test from 'node:test'
import assert from 'node:assert/strict'
import {fixtures,queue} from '../nalika/js/workspace/model.mjs'
import {compare,periods,csv} from '../nalika/js/workspace/reports.mjs'
import {workspace} from '../nalika/js/workspace/store.mjs'

const date='2026-12-13'
test('ranges are inclusive, valid and adjacent in UTC',()=>{
  assert.equal(periods('2026-02-29',date),null)
  assert.equal(periods(date,'2026-12-01'),null)
  assert.deepEqual(periods('2024-03-01','2024-03-02').previous,{from:'2024-02-28',to:'2024-02-29'})
  assert.equal(periods(date,date).days,1)
})
test('every report drills through to its selected rows',()=>{
  const data=fixtures(date)
  for(const report of ['revenue','fulfillment','support']){
    for(const period of ['previous','current']){
      for(const metric of compare(data,{report},date)[period]){
        const {selected}=compare(data,{report,period,metric:metric.id},date)
        assert.deepEqual(selected,metric)
        if(metric.unit==='money') assert.equal(metric.value,metric.rows.reduce((s,r)=>s+r.amount,0))
        if(metric.unit==='count') assert.equal(metric.value,metric.rows.length)
      }
    }
  }
  assert.equal(compare(data,{report:'revenue',metric:'retention',from:'2001-01-01',to:'2001-02-01'}).selected.value,null)
})
test('CSV preserves headers, quotes and multiline text and neutralizes formulas',()=>{
  assert.equal(csv(['ID'],[]),'"ID"\r\n')
  assert.equal(csv(['ID'],[['=A1'],['a"b\nc']]),'"ID"\r\n"\'=A1"\r\n"a""b\nc"\r\n')
})
test('independent edits survive, log omits private text, reset is scoped',()=>{
  class Memory {
    getItem(k){return this[k]}
    setItem(k,v){this[k]=v}
    removeItem(k){delete this[k]}
  }
  const memory=new Memory()
  memory.other='user data'
  const a=workspace(memory),b=workspace(memory)
  const id='TKT-706'
  assert.ok(queue(a.load().data).some(x=>x.id===id))
  a.change('tickets',id,{owner:'Avery Chen'},'Assigned ticket')
  b.change('tickets',id,{messages:['private text']},'Added reply')
  const {data,activity}=a.load()
  assert.equal(data.tickets[0].owner,'Avery Chen')
  assert.equal(data.tickets[0].messages[0],'private text')
  assert.equal(activity.length,2)
  assert.ok(!JSON.stringify(activity).includes('private'))
  assert.ok(!queue(data).some(x=>x.id===id))
  a.reset()
  assert.equal(memory.other,'user data')
  assert.equal(a.load().activity.length,0)
})
