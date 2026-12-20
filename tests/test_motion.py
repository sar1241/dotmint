"""Exercise the same motion engine as the editor without a browser or ZIP export."""

import shutil
import subprocess
import unittest
from pathlib import Path


DOCS = Path(__file__).resolve().parents[1] / "docs"
BOOTSTRAP = """
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
for (const file of ["tracks.js", "knight.js", "skeleton.js", "ranger.js", "oni.js", "rogue.js",
                    "rigs.js", "rigbody.js", "weapons.js", "motion.js"]) {
  vm.runInThisContext(fs.readFileSync(file, "utf8"), {filename: file});
}
const engine = motionEngine;
const base = engine.preset();
const render = options => engine.render({...base, ...options});
"""


@unittest.skipUnless(shutil.which("node"), "Node.js is needed for motion tests")
class MotionTests(unittest.TestCase):
    def check_js(self, script):
        result = subprocess.run(["node", "-e", BOOTSTRAP + script], cwd=DOCS,
                                capture_output=True, text=True, timeout=40)
        self.assertEqual(result.returncode, 0, result.stderr)

    def test_every_skin_weapon_and_track(self):
        self.check_js("""
        const counts = {idle:8, walk:12, run:12, jump:18, slash:20, combo:54, hurt:9, special:28};
        const impacts = {slash:[10], combo:[10,18,36]};
        let tested = 0;
        for (const skin of Object.keys(engine.skins))
        for (const weapon of Object.keys(engine.weapon))
        for (const motion of Object.keys(engine.motions)) {
          const {doc, rig, joints} = render({...engine.preset(skin), weapon, motion});
          const {name, frames, palette} = doc;
          assert.equal(name, [skin, weapon, motion].join("-"));
          assert.equal(frames.length, counts[motion], name);
          assert.equal(rig.sockets.length, frames.length, name);
          assert.deepEqual(rig.hits.map(h => h.index), motion==="special"?engine.actors[skin].hits:impacts[motion] || [], name);
          assert.equal(rig.skeleton.id,skin);
          assert.equal(rig.skeleton.joints,joints);
          const used = new Set(frames.flatMap(f => f.rows).join(""));
          assert.deepEqual(used, new Set([".", ...Object.keys(palette)]), name);
          for (const [symbol, color] of Object.entries(palette)) {
            assert.match(symbol, /^[A-Za-z0-9]$/, name);
            assert.match(color, /^#[a-f0-9]{6}$/i, name);
          }
          frames.forEach(({ms, rows}, i) => {
            const location = name + " frame " + i;
            assert.ok(ms >= 20 && ms <= 5000 && ms % 10 === 0, location);
            assert.ok(rows.length === 64 && rows.every(r => r.length === 96), location);
            assert.ok(rows.slice(58).every(r=>r===".".repeat(96)), location);
            for (const [x,y] of Object.values(joints[i])) {
              assert.ok(Number.isInteger(x) && Number.isInteger(y) &&
                x>=0 && x<96 && y>=0 && y<58,location);
            }
            const [x, y, angle] = rig.sockets[i];
            assert.deepEqual([x, y], joints[i].hand, location);
            assert.ok(Number.isFinite(angle) && rows[y]?.[x] && rows[y][x] !== ".", location);
          });
          for (const {index, x, y, w, h} of rig.hits) {
            assert.ok([x, y, w, h].every(Number.isInteger), name);
            assert.ok(w > 0 && h > 0 && x >= 0 && y >= 0 && x+w <= 96 && y+h <= 64, name);
            const area = frames[index].rows.slice(y, y+h).map(r => r.slice(x, x+w));
            assert.ok(area.some(row => /[^.]/.test(row)), name);
          }
          tested++;
        }
        assert.equal(tested, 200);
        """)

    def test_mirror_pixels_sockets_boxes_and_pivot(self):
        self.check_js("""
        const right = render(), left = render({direction:"left"});
        right.doc.frames.forEach((frame, i) => {
          const rows = frame.rows.map(r => [...r].reverse().join(""));
          assert.deepEqual(left.doc.frames[i], {ms:frame.ms, rows});
          const [x,y,a] = right.rig.sockets[i];
          assert.deepEqual(left.rig.sockets[i], [95-x, y, 180-a]);
        });
        // A pivot is a coordinate on the grid, a socket references a pixel.
        const [x,y] = right.rig.pivot;
        assert.deepEqual(left.rig.pivot, [96-x,y]);
        assert.deepEqual(left.rig.hits, right.rig.hits.map(b => ({...b,x:96-b.x-b.w})));
        """)

    def test_weapon_trajectory_reach_and_timing(self):
        self.check_js("""
        const duration = {}, reach = {}, paths = new Set();
        const length = {sword:17, axe:16, hammer:16, spear:20, dagger:12};
        for (const weapon of Object.keys(engine.weapon)) {
          const {doc,rig} = render({weapon,effects:"none"});
          duration[weapon] = doc.frames.reduce((sum,f) => sum+f.ms, 0);
          paths.add(JSON.stringify(rig.sockets.slice(6,11)));
          const hit = rig.hits[0];
          reach[weapon] = hit.x + hit.w - rig.sockets[hit.index][0];
          // Project the weapon tip from its socket, independently of the hitbox.
          for (const {index,x,y,w,h} of rig.hits) {
            const [sx,sy,angle] = rig.sockets[index];
            const tipX = sx + Math.round(length[weapon] * Math.cos(angle*Math.PI/180));
            const tipY = sy + Math.round(length[weapon] * Math.sin(angle*Math.PI/180));
            assert.ok(tipX >= x && tipX < x+w && tipY >= y && tipY < y+h, weapon);
          }
          assert.deepEqual(render({weapon,effects:"bold"}).rig.hits, rig.hits);
        }
        assert.equal(paths.size, 5);
        assert.ok(reach.dagger < reach.sword && reach.sword < reach.spear);
        assert.ok(duration.dagger < duration.sword && duration.sword < duration.axe);
        assert.ok(duration.axe < duration.hammer);
        const fast = render({speed:2, edits:{"knight/combo/10":{ms:420}}});
        assert.deepEqual(fast.baseMs, render().doc.frames.map(f => f.ms));
        assert.equal(fast.doc.frames[10].ms, 210);
        assert.equal(fast.doc.frames[0].ms, Math.round(fast.baseMs[0] / 20) * 10);
        """)

    def test_parse_and_rebuild_edited_rig(self):
        self.check_js("""
        const edits = {"knight/combo/10":{off:true}, "knight/combo/11":{box:[50,38,23,12]},
                       "knight/combo/18":{dx:1,dy:2,angle:45}};
        const source = render({edits});
        const config = engine.parse({version:2,...source.rig,hits:[],sockets:[]});
        const restored = engine.render(config);
        assert.deepEqual(restored.rig, source.rig);
        assert.deepEqual(restored.rig.hits.map(b => b.index), [11,18,36]);
        assert.deepEqual(restored.rig.hits[0], {index:11,x:50,y:38,w:23,h:12});
        assert.notDeepEqual(restored.rig.sockets[18], render().rig.sockets[18]);
        assert.throws(() => engine.parse({version:3,config:base}));
        for (const invalid of [{speed:0}, {weapon:"unknown"}, {edits:{"knight/combo/54":{}}},
                {edits:{"ranger/idle/0":{box:[95,63,2,1]}}}, {edits:{"knight/walk/1":{ms:25}}}]) {
          assert.throws(() => engine.parse({version:2,config:{...base,...invalid}}));
        }
        """)

    def test_each_track_has_its_own_skeleton_and_motion(self):
        self.check_js("""
        const actors = Object.values(engine.actors);
        assert.equal(new Set(actors.map(a=>JSON.stringify(a.bones))).size,5);
        assert.equal(new Set(actors.map(a=>a.title)).size,5);
        const expected={knight:[13], skeleton:[9,17], ranger:[7,12,18], oni:[17], rogue:[8,13]};
        for (const motion in engine.motions) {
          const paths = new Set();
          for (const [skin,actor] of Object.entries(engine.actors)) {
            const {ms,keys}=actor.tracks[motion];
            assert.equal(keys[0][0],0);
            assert.equal(keys.at(-1)[0],ms.length-1);
            keys.forEach((k,i)=>{
              assert.ok(k.length===16 && k.every(Number.isInteger));
              if(i) assert.ok(k[0]>keys[i-1][0]);
            });
            const c={...engine.preset(skin),motion};
            const {doc,rig}=render(c);
            assert.deepEqual(doc.frames.map(f=>f.ms),ms);
            if(motion==="special") assert.deepEqual(rig.hits.map(h=>h.index),expected[skin]);
            const same=render({...c,weapon:"sword",cape:"none",effects:"none"});
            paths.add(JSON.stringify(same.joints.map(j=>[j.hip,j.head,j.rear,j.front])));
          }
          assert.equal(paths.size,5,motion);
        }
        """)

    def test_saved_classic_project_and_independent_edits(self):
        self.check_js("""
        const config={...base,edits:{"combo/10":{dx:1,ms:250,box:[4,8,12,16]}}};
        delete config.model;
        const old=engine.parse({version:1,config});
        assert.equal(old.model,"classic");
        const classic=engine.render(old);
        assert.equal(classic.rig.skeleton,undefined);
        assert.equal(classic.doc.frames[10].ms,250);
        assert.deepEqual(classic.rig.hits[0],{index:10,x:4,y:8,w:12,h:16});
        const next=engine.upgrade(old);
        assert.equal(next.model,"character");
        assert.equal(engine.render(next).doc.frames[10].ms,250);
        const oni = engine.render({...next,skin:"oni"}), untouched = render({skin:"oni"});
        assert.deepEqual(oni.doc,untouched.doc);
        assert.deepEqual(oni.rig.hits,untouched.rig.hits);
        assert.deepEqual(oni.rig.skeleton,untouched.rig.skeleton);
        assert.deepEqual(oni.rig.config.edits,next.edits);
        assert.equal(old.edits["combo/10"].dx,1);
        const patch={"knight/idle/0":{tx:2,ty:-2,rx:1,py:-1,fx:1}};
        const before=render({motion:"idle"}).joints[0];
        const after=render({motion:"idle",edits:patch}).joints[0];
        assert.equal(after.front[0],before.front[0]+2);
        assert.equal(after.front[1],before.front[1]-2);
        assert.equal(after.hip[1],before.hip[1]-1);
        assert.equal(after.far[0],before.far[0]+1);
        assert.equal(after.rear[0],before.rear[0]+1);
        assert.notDeepEqual(after.frontKnee,before.frontKnee);
        """)

    def test_batch_variants_and_weapon_lock(self):
        self.check_js("""
        const seed = engine.preset("ranger");
        for (const lock of [true,false]) {
          const batch = engine.variants(seed,100,lock);
          assert.equal(batch.length, 100);
          assert.deepEqual(batch[0], seed);
          assert.equal(new Set(batch.map(c => JSON.stringify(c))).size, 100);
          assert.equal(new Set(batch.map(c => c.skin)).size, 5);
          assert.equal(new Set(batch.map(c => c.weapon)).size, lock ? 1 : 5);
          for (const config of batch) {
            assert.deepEqual(engine.parse({version:2,config}), config);
            if (lock) assert.equal(config.weapon, seed.weapon);
          }
          batch[0].edits["ranger/combo/1"] = {ms:90};
          assert.deepEqual(seed.edits, {});
          assert.deepEqual(batch[1].edits, {});
        }
        for (const count of [0,1.5,101]) assert.throws(() => engine.variants(seed,count));
        """)


if __name__ == "__main__":
    unittest.main()
