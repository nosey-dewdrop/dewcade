import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const s=await readFile(new URL('../app.js',import.meta.url),'utf8');
function extract(start,end){return s.slice(s.indexOf(start),s.indexOf(end,s.indexOf(start)));}
test('hidden block game does not poll archived or live scores but withdraws its last advertised row',()=>{
 const requests=[];const c=vm.createContext({suspended:true,activeGame:'boop',role:'host',view:null,liveSent:null,liveTick:0,document:{hidden:false},navigator:{webdriver:true},Net:{LIVE:'https://example.invalid/live'},fetch:(url,opt)=>{requests.push({url,opt});return new Promise(()=>{});}});
 vm.runInContext(extract('  function fetchScores()', '  function recordScore(')+extract('  function livePulse()', '  function tableRows('),c);
 c.fetchScores();c.livePulse();assert.equal(requests.length,0);
 c.liveSent={id:'test1234',score:10};c.livePulse();assert.equal(requests.length,1);assert.equal(JSON.parse(requests[0].opt.body).over,true);assert.equal(c.liveSent,null);
 c.livePulse();assert.equal(requests.length,1);
 c.suspended=false;c.fetchScores();assert.equal(requests.length,2);assert.equal(requests[1].url,'/api/scores');
});
