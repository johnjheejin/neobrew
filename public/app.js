import { validDose, fmt, buildSchedule } from "./recipe.js";
import { ensureAudio, pourSound, finishSound, countdownSound } from "./audio.js";
import { acquireWakeLock, releaseWakeLock } from "./wake-lock.js";

const $ = (s) => document.querySelector(s),
  $$ = (s) => document.querySelectorAll(s);
const state = { dose: 20, steps: 10, soundOn: true, running: false };
const storageKey = "neo-brew:preferences";
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (validDose(saved?.dose)) state.dose = saved.dose;
  if ([8, 10].includes(saved?.steps)) state.steps = saved.steps;
  if (typeof saved?.soundOn === "boolean") state.soundOn = saved.soundOn;
} catch {}
function save() {
  const { dose, steps, soundOn } = state;
  try {
    localStorage.setItem(storageKey, JSON.stringify({ dose, steps, soundOn }));
  } catch {}
}
function updateSound() {
  $("#sound").setAttribute("aria-pressed", state.soundOn);
  $("#soundLabel").textContent = state.soundOn ? "켜짐" : "꺼짐";
}
function readDose() {
  const raw = $("#dose").value.trim().replace(",", ".");
  return /^\d+(\.\d*)?$/.test(raw) ? Number(raw) : NaN;
}
function renderSetup(editing = false) {
  const input = $("#dose");
  if (!editing) input.value = state.dose;
  const dose = readDose();
  const valid = validDose(dose);
  const { schedule, water, per, total } = buildSchedule({
    dose: valid ? dose : state.dose,
    steps: state.steps,
  });
  input.style.setProperty(
    "--digits",
    `${Math.max(1, input.value.length + (input.value.match(/[.,]/) ? -0.36 : 0.12))}ch`,
  );
  input.setAttribute("aria-invalid", !valid);
  $("#error").hidden = valid;
  $("#startBtn").disabled = !valid;
  $("#minus").disabled = dose === 5;
  $("#plus").disabled = dose === 60;
  $$("[data-dose]").forEach((b) => b.setAttribute("aria-pressed", valid && +b.dataset.dose === dose));
  $$("[data-steps]").forEach((b) => b.setAttribute("aria-pressed", +b.dataset.steps === state.steps));
  $("#water").textContent = valid ? water : "—";
  $("#per").textContent = valid ? Math.round(per * 10) / 10 : "—";
  $("#perLabel").textContent = valid && !Number.isInteger(per * 10) ? "한 번에 약" : "한 번에";
  $("#total").textContent = fmt(total);
  $("#schedule").innerHTML = schedule
    .map(
      (p, i) =>
        `<tr><td>${i + 1}회</td><td>${fmt(p.time)}</td><td>${valid ? "+" + p.amount + "g" : "—"}</td><td>${valid ? p.cumulative + "g" : "—"}</td></tr>`,
    )
    .join("");
  $("#drainTime").textContent =
    `마지막 물을 붓기 시작한 뒤 1분간 기다리면 ${fmt(total)}에 타이머가 끝나요.`;
  updateSound();
}
function setDose(dose) {
  state.dose = dose;
  renderSetup();
  save();
}
$("#dose").addEventListener("focus", (e) => e.target.select());
$("#dose").addEventListener("keydown", (e) => {
  if (e.key === "Enter") e.target.blur();
});
function commitDose() {
  const dose = readDose();
  if (validDose(dose) && dose !== state.dose) {
    state.dose = dose;
    save();
  }
}
$("#dose").addEventListener("input", () => renderSetup(true));
$("#dose").addEventListener("change", () => {
  commitDose();
  if ($("#error").hidden) renderSetup();
});
window.addEventListener("pagehide", commitDose);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) commitDose();
});
$("#minus").onclick = () => setDose(Math.max(5, state.dose - 0.5));
$("#plus").onclick = () => setDose(Math.min(60, state.dose + 0.5));
$$("[data-dose]").forEach((b) => (b.onclick = () => setDose(+b.dataset.dose)));
$$("[data-steps]").forEach(
  (b) =>
    (b.onclick = () => {
      state.steps = +b.dataset.steps;
      renderSetup(true);
      save();
    }),
);

$("#sound").onclick = () => {
  state.soundOn = !state.soundOn;
  updateSound();
  save();
  if (state.soundOn) pourSound();
};
function setMode(mode) {
  if ($("#confirm").open) $("#confirm").close();
  document.body.className = mode;
  const play =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6 4v16l13-8z"/></svg>';
  const stop =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2" fill="currentColor"/></svg>';
  $("#startBtn").innerHTML =
    mode === "setup" ? play + "추출 시작" : mode === "brewing" ? stop + "추출 중단" : "설정으로 돌아가기";
  window.scrollTo(0, 0);
}
function start() {
  if (state.running || !$("#error").hidden) return;
  commitDose();
  if (state.soundOn) ensureAudio();
  save();
  state.plan = buildSchedule(state);
  state.startAt = performance.now();
  state.wallStart = Date.now();
  state.running = true;
  state.current = -1;
  state.lastSecond = -1;
  acquireWakeLock();
  $("#duration").textContent = fmt(state.plan.total);
  $("#segments").innerHTML = "<i></i>".repeat(state.steps);
  setMode("brewing");
  tick();
}
function stop(completed = false) {
  state.running = false;
  clearTimeout(state.timer);
  state.animation?.cancel();
  releaseWakeLock();
  if (completed) {
    $("#finalDose").textContent = state.dose + "g";
    $("#finalWater").textContent = state.plan.water + "g";
    $("#finalSteps").textContent = `${state.steps}회 추출`;
    $("#finalTime").textContent = fmt(state.plan.total);
    if (state.soundOn) finishSound();
  }
  setMode(completed ? "done" : "setup");
}
function tick(resync = false) {
  clearTimeout(state.timer);
  if (!state.running) return;
  const t = Math.max(0, (performance.now() - state.startAt) / 1000);
  const { schedule, total } = state.plan;
  if (t >= total) return stop(true);
  let i = 0;
  while (schedule[i + 1]?.time <= t) i++;
  const current = schedule[i],
    next = schedule[i + 1];
  const end = next ? next.time : total;
  const remaining = Math.ceil(end - t);
  const changed = state.current !== i;
  if (changed) {
    state.current = i;
    $("#stepNow").textContent = `${i + 1} / ${schedule.length}회`;
    $$("#segments i").forEach((s, n) => (s.className = n < i ? "past" : n === i ? "current" : ""));
    $("#target").textContent = current.cumulative;
    $(".target").dataset.width = String(current.cumulative).length;
    $("#add").textContent = `이번에 ${current.amount}g 추가`;
    $("#nextTitle").textContent = next ? "다음 물 붓기까지" : "추출 완료까지";
    $("#nextGoal").textContent = next ? `다음 목표 ${next.cumulative}g` : "물 빠짐 대기";
    $(".target").classList.toggle("odd", i % 2 === 0);
    if (t - current.time < 1) {
      if (state.soundOn) pourSound();
      navigator.vibrate?.([80, 40, 80]);
    }
  }
  if (state.lastSecond !== Math.floor(t)) {
    state.lastSecond = Math.floor(t);
    $("#clock").textContent = fmt(t);
    $("#seconds").textContent = remaining;
    const soon = !!next && remaining <= 3;
    $(".next").classList.toggle("soon", soon);
    if (soon && state.soundOn) countdownSound();
  }
  const bar = $("#remainingBar");
  const transform = `scaleX(${(end - t) / (end - current.time)})`;
  if (!bar.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    state.animation?.cancel();
    bar.style.transform = transform;
  } else if (changed || resync) {
    state.animation?.cancel();
    state.animation = bar.animate([{ transform }, { transform: "scaleX(0)" }], {
      duration: (end - t) * 1000,
      fill: "forwards",
    });
  }
  state.timer = setTimeout(
    tick,
    Math.max(1, Math.ceil(state.startAt + (Math.floor(t) + 1) * 1000 - performance.now())),
  );
}
$("#startBtn").onclick = () => {
  if (state.running) {
    if ($("#confirm").showModal) $("#confirm").showModal();
    else if (window.confirm("추출을 중단하고 타이머를 초기화할까요?")) stop();
  } else if (document.body.classList.contains("done")) setMode("setup");
  else start();
};
$("#resume").onclick = () => $("#confirm").close();
$("#end").onclick = () => stop();
function resume() {
  if (!state.running || document.hidden) return;
  // Mobile browsers may suspend the monotonic clock while the screen is locked.
  state.startAt = Math.min(state.startAt, performance.now() - (Date.now() - state.wallStart));
  tick(true);
  if (state.running) acquireWakeLock();
}
document.addEventListener("visibilitychange", () => (document.hidden ? releaseWakeLock() : resume()));
window.addEventListener("pagehide", releaseWakeLock);
window.addEventListener("pageshow", resume);
renderSetup();
setMode("setup");
