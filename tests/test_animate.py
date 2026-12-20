"""One-drawing animation, independent of the editor and the built-in cast."""

import shutil
import subprocess
import unittest
from pathlib import Path


DOCS = Path(__file__).resolve().parents[1] / "docs"
BOOTSTRAP = """
const assert = require("node:assert/strict");
require("node:vm").runInThisContext(require("node:fs").readFileSync("animate.js","utf8"));
const {detect, render, meta} = customMotion;
const drawing = rows => ({
  name:"my-runner",palette:{a:"#211833",b:"#fa03ab",c:"#ffffff"},
  frames:[{ms:120,rows}]
});
const base = drawing([
  ".................",
  ".....aaaaaa......",
  "....abbbbbba.....",
  "....abbbcbca.....",
  "....abbbbbba.....",
  ".....aaaaaa......",
  "....aabbbbaa.....",
  "...abbbbbbbba....",
  "...abaabbbaaba...",
  "...accabbbaacc...",
  "...aaaabbbaaaa...",
  "......aaaaa......",
  ".....aaa.aaa.....",
  ".....baa.baa.....",
  "....aaaa.aaaa....",
  "................."
]);
const counts = {idle:8,walk:12,run:12,jump:18,slash:20,combo:40,hurt:9,float:12};
const weapons = ["none","dagger","sword","greatsword","spear","hammer"];
const points = detect(base);
const rowsOf = d => d.frames.map(frame=>frame.rows.join("\\n"));
"""


@unittest.skipUnless(shutil.which("node"), "Node.js is needed for animation tests")
class AnimationTests(unittest.TestCase):
    def check_js(self, script):
        result = subprocess.run(["node", "-e", BOOTSTRAP + script], cwd=DOCS,
                                capture_output=True, text=True, timeout=40)
        self.assertEqual(result.returncode, 0, result.stderr)

    def test_detect_and_manual_adjustment(self):
        self.check_js("""
        const before = JSON.stringify({base, points});
        assert.deepEqual(Object.keys(points).sort(), ["backFoot","backHand","foot","hand","head","hip"]);
        for(const [x,y] of Object.values(points)) {
          assert.ok(Number.isInteger(x) && Number.isInteger(y));
          assert.notEqual(base.frames[0].rows[y][x],".");
        }
        assert.ok(points.hand[0]>points.backHand[0] && points.foot[0]>points.backFoot[0]);
        assert.ok(points.head[1]<points.hip[1] && points.hip[1]<points.foot[1]);
        const settings={action:"walk",weapon:"dagger"};
        const natural=render(base,null,settings), manual=render(base,{...points,hand:[15,8]},settings);
        assert.deepEqual(natural,render(base,points,settings));
        assert.notDeepEqual(rowsOf(manual),rowsOf(natural));
        assert.notDeepEqual(meta(natural).sockets,meta(manual).sockets);
        assert.equal(meta(base),null);
        assert.equal(JSON.stringify({base,points}),before);
        """)

    def test_clips_and_collision_data(self):
        self.check_js("""
        for(const [action,count] of Object.entries(counts)) for(const weapon of weapons) {
          const doc=render(base,points,{action,weapon,effects:true});
          assert.deepEqual(Object.keys(doc).sort(),["frames","name","palette"]);
          assert.equal(doc.frames.length,count);
          assert.ok(new Set(rowsOf(doc)).size>1,action);
          const H=doc.frames[0].rows.length,W=doc.frames[0].rows[0].length;
          assert.ok(W<=128 && H<=128);
          const {sockets,hits,pivot}=meta(doc);
          assert.equal(sockets.length,count);
          assert.deepEqual(hits.map(b=>b.index),({slash:[8],combo:[8,17,28]})[action]||[]);
          assert.ok(pivot[0]>=0 && pivot[0]<=W && pivot[1]>0 && pivot[1]<=H);
          assert.deepEqual(new Set(doc.frames.flatMap(f=>f.rows).join("")),new Set([".",...Object.keys(doc.palette)]));
          doc.frames.forEach(({ms,rows},i)=>{
            assert.ok(ms>=20 && ms<=5000 && ms%10===0);
            assert.ok(rows.length===H && rows.every(row=>row.length===W));
            assert.ok(rows.some(row=>/[^.]/.test(row)));
            const [x,y,a]=sockets[i];
            assert.ok(Number.isFinite(a) && x>=0 && y>=0 && x<W && y<H);
          });
          for(const {index,x,y,w,h} of hits) {
            assert.ok(x>=0 && w>0 && x+w<=W && y>=0 && h>0 && y+h<=H);
            const rows=doc.frames[index].rows.slice(y,y+h);
            assert.ok(rows.some(row=>/[^.]/.test(row.slice(x,x+w))));
          }
        }
        """)

    def test_mirror_speed_and_weapon_weight(self):
        self.check_js("""
        const opts={action:"combo",weapon:"hammer",effects:true};
        const right=render(base,points,opts),left=render(base,points,{...opts,direction:"left"});
        const W=right.frames[0].rows[0].length;
        right.frames.forEach(({ms,rows},i)=>{
          assert.deepEqual(left.frames[i],{ms,rows:rows.map(row=>[...row].reverse().join(""))});
          const [x,y,a]=meta(right).sockets[i];
          assert.deepEqual(meta(left).sockets[i],[W-x-1,y,180-a]);
        });
        assert.deepEqual(meta(left).hits,meta(right).hits.map(h=>({...h,x:W-h.x-h.w})));
        const [x,y]=meta(right).pivot;
        assert.deepEqual(meta(left).pivot,[W-x,y]);
        const sum=d=>d.frames.reduce((acc,f)=>acc+f.ms,0);
        const light=render(base,points,{...opts,weapon:"dagger"});
        assert.ok(sum(light)<sum(right));
        assert.notDeepEqual(meta(light).sockets,meta(right).sockets);
        const fast=render(base,points,{...opts,speed:2});
        assert.ok(sum(fast)<sum(right));
        assert.deepEqual(rowsOf(fast),rowsOf(right));
        assert.notDeepEqual(rowsOf(render(base,points,{...opts,amount:.5})),rowsOf(right));
        assert.notDeepEqual(rowsOf(render(base,points,{...opts,effects:false})),rowsOf(right));
        """)

    def test_tiny_rigid_float_and_large_drawings(self):
        self.check_js("""
        const one=drawing(["a"]);
        for(const action of Object.keys(counts)) {
          const doc=render(one,null,{action,amount:.5});
          assert.ok(new Set(rowsOf(doc)).size>1,action);
          assert.ok(doc.frames.every(f=>f.rows.join("").replaceAll(".","")==="a"));
        }
        // A floating object keeps the original irregular edges and internal holes.
        const shape=drawing(["..a....","abbba..","ac.ba.c","...ca..","..aaa..",".a...a.","...b..."]);
        function pixels({rows}) {
          const all=[];
          rows.forEach((r,y)=>[...r].forEach((k,x)=>{if(k!==".") all.push([x,y,k]);}));
          return all.map(([x,y,k])=>[x-all[0][0],y-all[0][1],k]);
        }
        for(const f of render(shape,null,{action:"float"}).frames)
          assert.deepEqual(pixels(f),pixels(shape.frames[0]));
        assert.deepEqual(pixels(render(base,points).frames[0]),pixels(base.frames[0]));
        const padded=drawing(Array(128).fill(".".repeat(128)));
        padded.frames[0].rows[127]="a"+".".repeat(127);
        const big=render(padded,null,{action:"jump"});
        assert.ok(big.frames.every(f=>f.rows.length===128 && f.rows[0].length===128));
        const full=drawing(Array(128).fill("a".repeat(128)));
        assert.throws(()=>render(full,null,{action:"jump"}),/128px/);
        """)

    def test_palette_capacity_names_and_invalid_parameters(self):
        self.check_js("""
        const sheet=drawing(["abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"]);
        sheet.name="../"+("A".repeat(90));
        sheet.palette=Object.fromEntries([...sheet.frames[0].rows[0]].map((k,i)=>[k,"#cce0"+(32+i)]));
        const doc=render(sheet,null,{action:"slash",weapon:"spear",effects:true});
        assert.match(doc.name,/^[a-z0-9_-]{1,48}$/);
        for(const [k,v] of Object.entries(doc.palette)) assert.equal(sheet.palette[k],v);
        assert.throws(()=>detect(drawing(["..."])),/빈 그림/);
        assert.throws(()=>render(base,{...points,head:[-1,0]}),/관절/);
        assert.throws(()=>render(base,points,{action:"constructor"}),/설정/);
        assert.throws(()=>render(base,points,{speed:0}),/설정/);
        assert.throws(()=>render(base,points,{amount:NaN}),/설정/);
        """)
