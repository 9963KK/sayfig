import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../demo/chat/graphics.mjs';
import {chartIds,chartOptions,composeBlock} from '../demo/chat/charts.mjs';
import {requestMessages} from '../server/messages.mjs';

const series={type:'trend',unit:'个',items:[126,165,148,192,205,236].map((value,i)=>({label:(i+1)+'月',value}))};

test('every chart preference reaches the model, art preferences stay local',()=>{
  const messages=style=>requestMessages({question:'画一张图',style,history:[]});
  for(const type of chartIds){
    const request=messages(type);
    assert.ok(request);
    if(type==='auto')assert.equal(request.at(-1).content,'画一张图');
    else assert.ok(request.at(-1).content.includes(type));
  }
  assert.equal(messages('swiss'),undefined);
  assert.equal(messages('constructor'),undefined);
});

test('chart switching preserves the series and refuses incompatible values and units',()=>{
  assert.deepEqual(chartOptions(series),chartIds);
  for(const type of chartIds.slice(1)){
    const view=composeBlock(series,'abstract',type,true);
    assert.equal(view.type,type);
    assert.deepEqual(view.items,series.items);
    assert.equal(view.unit,'个');
  }
  assert.equal(series.type,'trend');
  assert.equal(composeBlock(series,'swiss','auto',true).type,'composition');
  const temperature={...series,unit:'°C'};
  for(const type of ['flowers','mosaic','donut','segments'])assert.ok(!chartOptions(temperature).includes(type));
  const stats={type:'stats',items:[{label:'气温',value:3,unit:'°C'},{label:'湿度',value:90,unit:'%'}]};
  assert.deepEqual(chartOptions(stats),[]);
  assert.equal(composeBlock(stats,'abstract','columns',true),stats);
  const debt={type:'columns',items:[{label:'A',value:-2},{label:'B',value:3}]};
  assert.deepEqual(chartOptions(debt),['auto','trend','columns','chart','heatmap','stats']);
  const many={...series,items:series.items.concat(series.items)};
  assert.ok(!chartOptions(many).includes('chart'));
  assert.equal(composeBlock(many,'auto','chart',true),many);
  assert.equal(composeBlock(many,'auto','columns',true).items.length,12);
});
