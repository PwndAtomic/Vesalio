import {normalize} from '../search/searchIndex';

export interface RecordNote {
  id:string; type:string; name:string; latinName?:string; synonyms?:string[]; meshes?:string[];
  facts?: {relation:string; target:string; source?:string; roots?:string[]; status?:string}[];
}
export const termKey=(s:string)=>normalize(s).replace(/\b(dexter|dextra|dextrum|sinister|sinistra|sinistrum|left|right|dext|sin)\b/g,'').replace(/\s+/g,' ').trim();
let pending: Promise<{notes:RecordNote[]}> | undefined;
export function recordedAnatomy(){
  return pending ??= fetch('data-mrcs/structures.json').then(async response=>{
    if(!response.ok) throw Error('Atlas offline');
    const data=await response.json();
    if(!Array.isArray(data.notes)) throw Error('Invalid atlas');
    return data as {notes:RecordNote[]};
  }).catch(err=>{pending=undefined;throw err;});
}
