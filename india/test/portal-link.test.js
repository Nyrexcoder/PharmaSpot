'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const Portal=require('../public/portal-link');
test('desktop purchase link stays on the configured portal and carries machine details',()=>{
  const url=new URL(Portal.purchase('https://pharma.example','A'.repeat(32),'A & B Medical'));
  assert.equal(url.origin,'https://pharma.example');
  assert.equal(url.pathname,'/checkout');
  assert.equal(url.searchParams.get('store'),'A & B Medical');
  assert.equal(url.searchParams.get('machine'),'A'.repeat(32));
  for(const bad of ['javascript:alert(1)','http://unknown.example','https://user:password@example.com','https://example.com/elsewhere']){
    assert.throws(()=>Portal.origin(bad));
  }
});
