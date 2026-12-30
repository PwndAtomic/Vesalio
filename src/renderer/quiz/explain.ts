// Explains a wrong answer: what was answered, why it was wrong and a few facts about the right structure.
// Pure: no DOM and no React, only the data of the structures, so it can be unit tested.
import type { Structure } from '../../shared/types';
import { ATTR_FIELDS, type AnswerRecord, type AttrField } from '../../shared/quizModel';
import type { Lang } from '../i18n';
import { attrValue } from './generate';

export interface Explanation {
  /** What the person answered, as readable text (null when nothing was answered). */
  given: string | null;
  /** Short lines: why it was wrong. */
  lines: string[];
  /** Extra facts, folded away by default. */
  more: { label: string; text: string }[];
}

export interface ExplainInput {
  lang: Lang;
  record: AnswerRecord;
  target: Structure;
  /** For a click question: the structure that was clicked. */
  clicked?: Structure;
}

const LAYER_NAME: Record<string, [string, string]> = {
  skeleton: ['skelet', 'skeleton'], joints: ['gewrichten', 'joints'], ligaments: ['banden', 'ligaments'], muscles: ['spieren', 'muscles'],
  nerves: ['zenuwen', 'nerves'], vessels: ['vaten', 'vessels'], organs: ['organen', 'organs'],
};
const ATTR_LABEL: Record<AttrField, [string, string]> = {
  origin: ['Oorsprong', 'Origin'], insertion: ['Aanhechting', 'Insertion'], action: ['Functie', 'Action'], innervation: ['Innervatie', 'Innervation'],
};

const nameOf = (s: Structure): string => s.latin + (s.side === 'midline' ? '' : s.side === 'dexter' ? ' (dext.)' : ' (sin.)');

function short(text: string, max: number): string {
  const t = text.trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  return cut.slice(0, Math.max(cut.lastIndexOf(' '), max - 20)).trimEnd() + '…';
}

export function explainMistake({ lang, record, target, clicked }: ExplainInput): Explanation | null {
  if (record.outcome === 'correct') return null;
  const L = (nl: string, en: string): string => (lang === 'nl' ? nl : en);
  const layerName = (s: Structure): string => { const n = LAYER_NAME[s.layer]; return n ? (lang === 'nl' ? n[0] : n[1]) : s.layer; };
  const sideText = (s: Structure): string => (s.side === 'dexter' ? L('rechter', 'right') : L('linker', 'left'));
  const lines: string[] = [];
  const more: Explanation['more'] = [];
  let given: string | null = null;

  if (record.kind === 'click' && clicked) {
    given = nameOf(clicked);
    const bothSided = clicked.side !== 'midline' && target.side !== 'midline';
    if (clicked.latin === target.latin && clicked.side !== target.side && bothSided) {
      lines.push(L(`Je klikte op de ${sideText(clicked)}kant; het gevraagde onderdeel zit aan de ${sideText(target)}kant.`, `You clicked the ${sideText(clicked)} side; the part that was asked for is on the ${sideText(target)} side.`));
    } else {
      if (clicked.layer !== target.layer) {
        lines.push(L(`${nameOf(clicked)} hoort bij de laag ${layerName(clicked)}; het gevraagde onderdeel hoort bij de laag ${layerName(target)}.`, `${nameOf(clicked)} belongs to the ${layerName(clicked)} layer; the part that was asked for belongs to the ${layerName(target)} layer.`));
      } else if (clicked.region === target.region) {
        lines.push(L('Beide onderdelen liggen in dezelfde regio: let op het verschil in vorm en ligging.', 'Both parts lie in the same region: look at the difference in shape and position.'));
      } else {
        lines.push(L(`Je klikte op ${nameOf(clicked)}, een ander onderdeel dan gevraagd.`, `You clicked ${nameOf(clicked)}, which is a different part than the one that was asked for.`));
      }
      if (clicked.attachments && target.attachments) {
        more.push({
          label: L('Vergelijking', 'Comparison'),
          text: `${nameOf(clicked)}: ${clicked.attachments.origin} → ${clicked.attachments.insertion}\n${nameOf(target)}: ${target.attachments.origin} → ${target.attachments.insertion}`,
        });
      }
    }
  } else if (record.kind === 'click') {
    lines.push(L('Je klik raakte geen onderdeel van het model.', 'Your click did not hit a part of the model.'));
  } else if (record.kind === 'type' && record.given) {
    given = record.given;
  } else if (record.kind === 'choice') {
    given = record.given;
    if (record.attr) {
      lines.push(L(`Gevraagd: ${ATTR_LABEL[record.attr][0].toLowerCase()} van ${nameOf(target)}.`, `Asked: the ${ATTR_LABEL[record.attr][1].toLowerCase()} of ${nameOf(target)}.`));
      const order: AttrField[] = [record.attr, ...ATTR_FIELDS.filter((f) => f !== record.attr)];
      for (const f of order) {
        const v = attrValue(target, f);
        if (v) more.push({ label: ATTR_LABEL[f][lang === 'nl' ? 0 : 1], text: v });
      }
    }
  }

  const description = target.descriptionSource === 'template' ? '' : (target.description[lang] ?? '').trim();
  if (description) {
    lines.push(short(description, 200));
    if (description.length > 200) more.push({ label: L('Beschrijving', 'Description'), text: description });
  } else if (record.kind !== 'choice' && target.attachments) {
    lines.push(`${nameOf(target)}: ${target.attachments.origin} → ${target.attachments.insertion}`);
  }
  if (target.mnemonic) more.push({ label: L('Geheugensteun', 'Mnemonic'), text: target.mnemonic });
  const clinical = target.clinicalNote?.[lang];
  if (clinical) more.push({ label: L('Kliniek', 'Clinical'), text: clinical });

  if (!given && lines.length === 0 && more.length === 0) return null;
  return { given, lines, more };
}
