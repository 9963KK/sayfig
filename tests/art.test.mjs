import {test} from 'node:test';
import assert from 'node:assert/strict';
import {partition} from '../demo/art/mosaic.mjs';

test('every partial mosaic fills the page without overlap and gives every kilometre equal area',()=>{
  for(const [width,height] of [[324,330],[708,336]]){
    for(const saturday of [28,32]){
      const week=[12,18,9,23,15,saturday,21];
      for(let n=0;n<=7;n++){
        const km=week.slice(0,n);
        const tiles=partition(km,width,height);
        const total=km.reduce((a,b)=>a+b,0);
        assert.equal(tiles.length,n);
        const eps=1e-8;
        for(const [i,{day,x,y,w,h}] of tiles.entries()){
          assert.equal(day,i);
          assert.ok(x>=0 && y>=0 && x+w<=width+eps && y+h<=height+eps);
          assert.ok(Math.abs(w*h/(width*height)-km[i]/total)<eps);
          for(const b of tiles.slice(0,i)){
            assert.ok(b.x+b.w<=x+eps || x+w<=b.x+eps || b.y+b.h<=y+eps || y+h<=b.y+eps);
          }
        }
        if(n===7)assert.equal(tiles[5].x,tiles[6].x);
      }
    }
  }
});
