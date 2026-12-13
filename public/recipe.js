export const validDose = (n) => Number.isFinite(n) && n >= 5 && n <= 60 && Number.isInteger(2 * n);
export function fmt(t) {
  return `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
}
export function buildSchedule({ dose, steps }) {
  const water = dose * 15,
    per = water / steps;
  const schedule = Array.from({ length: steps }, (_, i) => {
    const tenths = Math.round((i + 1) * per * 10);
    return {
      time: i === 0 ? 0 : 30 + (i - 1) * 15,
      cumulative: tenths / 10,
      amount: (tenths - Math.round(i * per * 10)) / 10,
    };
  });
  return { schedule, water, per, total: schedule[schedule.length - 1].time + 60 };
}
