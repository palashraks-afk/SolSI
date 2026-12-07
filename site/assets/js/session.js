// What happens during one guided session: timed actions, a log, and a summary for the paramedics.
// Everything stays in this tab. Times in the actions come from the wording of each card.

export const ACTIONS = {
  aed:[{label:"CPR started"}, {label:"Defibrillator on"}, {label:"Shock given"}],
  cpr_child:[{label:"CPR started"}, {label:"Defibrillator on"}, {label:"Shock given"}],
  cpr_infant:[{label:"CPR started"}, {label:"Defibrillator on"}],
  naloxone:[{label:"Naloxone dose given", wait:150, then:"No change? Give another dose."}, {label:"Rescue breaths started"}],
  epinephrine:[{label:"Epinephrine given", wait:300, then:"Not better? A second dose may be given. Follow their plan and the label."}],
  bleed:[{label:"Firm pressure started"}, {label:"Tourniquet on", count:true}],
  seizure:[{label:"Seizure started", wait:120, then:"Past 2 minutes. Call 911 now if you have not."}, {label:"Seizure stopped", stops:true}],
  burn:[{label:"Cooling started", wait:300, then:"5 minutes of cooling done. A minor burn can have up to 30."}],
  heart:[{label:"Symptoms started"}, {label:"Heart medicine taken"}],
  stroke:[{label:"Symptoms first seen"}],
  choking:[{label:"Back blows and thrusts started"}],
  choking_infant:[{label:"Back blows and thrusts started"}]
};

export const clock = s => `${Math.floor(s/60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
export const hhmm = t => new Date(t).toLocaleTimeString("en-US", {hour:"2-digit", minute:"2-digit", second:"2-digit", hour12:false});

/** Plain-text handover. Only what was actually tapped or said, nothing inferred. */
export function report({started, card, said, log, step, steps}){
  const lines = ["Fastest Reach guide: notes for emergency responders", "Prototype. Check everything with the person who was there.", ""];
  if (started) lines.push(`Session started ${hhmm(started)}`);
  if (said.length) lines.push(`In the helper's words: "${said[0]}"`);
  if (card) lines.push(`Card followed: ${card}`);
  if (steps) lines.push(`Reached step ${step} of ${steps}`);
  lines.push("", "Timeline:");
  lines.push(...(log.length ? log.map(e => `  ${hhmm(e.at)}  ${e.what}`) : ["  Nothing recorded."]));
  return lines.join("\n");
}
