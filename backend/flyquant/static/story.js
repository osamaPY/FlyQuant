// The parts around the lessons: meeting the three flies and their jobs, and the checkpoints.
import * as THREE from "/assets/vendor/three.js";
import { buildRobot, plinth } from "/assets/props.js";
import { PAINT } from "/assets/stage.js";
import { percent } from "/assets/watch.js";

export const LEFT = -7.2, RIGHT = 12.6, FLOOR = -5.4;
export const STAGE_SHOT = { at: [0.2, -0.2, 0], w: 31, h: 14.5, yaw: 0.06, pitch: 0.15, tall: { at: [2.7, 2.2, 0], w: 24, h: 19, yaw: 0.04 } };
export const START_SHOT = { at: [-7.8, -4.2, 0], w: 46, h: 21, yaw: 0.12, pitch: 0.1, tall: { at: [0.6, 4.6, 0], w: 25, h: 33, yaw: 0.06 } };
export { percent };

/* ---------- three flies, three jobs ---------- */
const JOBS = [
  ["I am the quantitative researcher. I look for ideas in old data, and then I try hard to prove them wrong. Most of them were only luck.", "My question is always the same: does anything I know today say something about tomorrow? My tools are statistics, Python and a lot of doubt."],
  ["I am the quantitative developer. I turn a good idea into a machine that works day and night, and I test every part of it.", "How important that is: in 2012 one bad software update cost the firm Knight Capital more than $460 million in 45 minutes. My tools are Python, C++ and very many tests."],
  ["I am the quantitative trader. I decide how much money the machine may risk. Being right is not enough: one bet that is too big can end everything.", "I can own Bitcoin and win when it rises, or bet on a fall and win when it falls. And I can cancel a danger with a second bet. My tools are probability, risk limits and a cool head."],
];
export const team = {
  id: "team", name: "Three jobs",
  async play(t) {
    const { flies } = t, crew = [["researcher", -9.6, PAINT.sky], ["developer", 0, PAINT.mint], ["trader", 9.6, PAINT.strawberry]];
    t.set("floor"); t.cast(...Object.values(flies));
    flies.rookie.goTo(0, 11, 2); Object.assign(flies.rookie, { size: 0.3, airborne: true, turn: 0, mood: "happy" });
    const spots = crew.map(([role, x, color], i) => {
      const fly = flies[role];
      const stand = plinth(color); stand.position.set(x, -4.8, 0); t.group.add(stand);
      fly.goTo(x, 3.1, 0.5); Object.assign(fly, { size: 0.5, turn: -x * 0.03, airborne: true, speed: 2.4 + i * 0.7, mood: "wave", gaze: null });
      return { fly, tag: t.tag(role[0].toUpperCase() + role.slice(1), [x, -4.8, 4.2], { className: "big" }), shot: { at: [x, 1.4, 0], w: 13, h: 10.5, yaw: x * 0.03, pitch: 0.06 } };
    });
    const everyone = { at: [0, 3, 0], w: 35, h: 20.5, yaw: 0, pitch: 0.12, tall: { at: [0, 2.4, 0], w: 31, h: 24 } };
    t.camera(everyone, 2);
    t.look("A quant is somebody who trades with maths, data and computers instead of feelings. A big firm splits this work into three jobs. Each of these three flies does one of them, and you will learn all three.");
    await t.next("Ideas, tests, machines, money: that is too much work for one fly. So quants share it, in three jobs.", "Meet them", "happy");
    flies.rookie.goTo(-60, 24, 0);
    for (const [i, [text, more]] of JOBS.entries()) {
      t.fly = spots[i].fly;
      spots.forEach(({ fly }, other) => { fly.mood = other === i ? "happy" : "calm"; fly.gaze = other === i ? null : spots[i].fly.at; });
      t.camera(spots[i].shot, 1.5); t.look(more, "Tell me more");
      await t.next(text, "Next", "happy");
    }
    spots.forEach(({ fly }) => { fly.mood = "cheer"; fly.gaze = null; });
    t.camera(everyone, 1.5);
    await t.finish("You will learn all three jobs, one after the other. Each of them gives you a part for your own trading robot. At the end you put your own idea into its head.", [], "cheer");
  },
};

/* ---------- checkpoints ---------- */
// Three questions at the end of a chapter. The prize is the next part of your robot.
export const checkpoint = ({ id, part, gift, hello, questions, bye }) => ({
  id, name: "Checkpoint",
  async play(t) {
    const { group: robot, parts } = buildRobot(), stand = plinth(PAINT.strawberry, 3.6), at = 4.6;
    stand.position.set(at, FLOOR + 0.65, 0); robot.position.set(at, FLOOR + 1.3, 0); t.group.add(stand, robot);
    parts.forEach((one, i) => { one.visible = i <= part; });
    // The prize hangs in the air, and every answer pulls it down a little.
    let high = 6.5;
    t.every((dt, clock) => { if (!t.still) robot.rotation.y = Math.sin(clock * 0.7) * 0.5; parts[part].position.y += (high - parts[part].position.y) * Math.min(1, dt * 6); });
    parts[part].position.y = high;
    t.camera({ at: [-1, 0.9, 0], w: 27, h: 14, yaw: 0.05, pitch: 0.12, tall: { at: [1.4, 3, 0], w: 21, h: 19 } }, 1.6);
    t.look("This is your robot. Every answer pulls its next part down a little, right or wrong. After three questions the part is yours.");
    await t.next(hello, "I am ready", "cheer");
    let good = 0;
    for (const [i, [question, options, right, why, hint]] of questions.entries()) {
      t.hint(hint);
      const knew = await t.guess(question, options, right);
      good += knew; high = 6.5 - (i + 1) * 1.6; t.sound.play("coin"); t.numbers({ right: `${good} of ${questions.length}` });
      await t.next(`${knew ? "Right." : "Not quite."} ${why}`, i === questions.length - 1 ? `Give me the ${gift}` : "Next", knew ? "happy" : "think");
    }
    t.clear(); high = 0; await t.wait(0.5); t.sound.play("win");
    await t.tween(0.5, (p) => parts[part].scale.setScalar(1 + Math.sin(p * Math.PI) * 0.2));
    await t.finish(bye, [], "cheer");
  },
});

