import test from 'node:test'
import assert from 'node:assert/strict'
import {copyShortcutPrompt} from '../src/journalShortcutPrompt.js'
test('copy uses clipboard without changing selection when allowed',async()=>{
  let copied=''
  assert.equal(await copyShortcutPrompt('prompt',null,{writeText:async text=>{copied=text}},null),true)
  assert.equal(copied,'prompt')
})
test('rejected clipboard falls back to selecting and copying the complete prompt',async()=>{
  const calls=[]
  const field={focus(){calls.push('focus')},select(){calls.push('select')},setSelectionRange(a,b){calls.push([a,b])}}
  const clipboard={writeText:async()=>{throw Error('denied')}}
  assert.equal(await copyShortcutPrompt('abc',field,clipboard,{execCommand(command){calls.push(command);return true}}),true)
  assert.deepEqual(calls,['focus','select',[0,3],'copy'])
})
test('no false success when automatic and fallback copy fail',async()=>{
  const field={focus(){},select(){},setSelectionRange(){}}
  assert.equal(await copyShortcutPrompt('abc',field,undefined,{execCommand(){return false}}),false)
  assert.equal(await copyShortcutPrompt('abc',field,undefined,{execCommand(){throw Error('blocked')}}),false)
})
