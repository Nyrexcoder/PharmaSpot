'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {attach}=require('../public/barcode-input');
class Input extends EventTarget{
 constructor(){super();this.dataset={};this.value='';}
 focus(){this.focused=true;}
 select(){this.selected=true;}
}
test('scanner button focuses and selects existing code; Enter keeps leading zeros and prevents form submission',()=>{
 const input=new Input(),button=new EventTarget(),status={};
 attach(input,button,status);button.dispatchEvent(new Event('click'));
 assert.equal(input.focused,true);assert.equal(input.selected,true);
 input.value='001234567890';input.dispatchEvent(new Event('input'));
 assert.match(status.textContent,/Barcode entered/);
 const enter=new Event('keydown',{cancelable:true});enter.key='Enter';input.dispatchEvent(enter);
 assert.equal(enter.defaultPrevented,true);assert.equal(input.value,'001234567890');
});
test('manual input and scanners without Enter work; attaching twice does not duplicate handlers',()=>{
 const input=new Input(),button=new EventTarget(),status={};let messages=0;
 const translate=text=>{messages++;return text;};
 attach(input,button,status,translate);attach(input,button,status,translate);
 input.value='ABC-0002';input.dispatchEvent(new Event('input'));
 assert.equal(messages,1);assert.equal(input.value,'ABC-0002');
 const key=new Event('keydown',{cancelable:true});key.key='2';input.dispatchEvent(key);
 assert.equal(key.defaultPrevented,false);
 input.value='';input.dispatchEvent(new Event('input'));assert.match(status.textContent,/Click Scan/);
});
