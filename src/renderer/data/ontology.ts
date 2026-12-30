import type { Structure } from '../../shared/types';
import { structureNames, normTerm } from './learningFacts';
export interface OntologyTerm { id:string; name:string; synonyms:string[]; fma:string[]; parents:{id:string;name:string}[]; definition?:string; provenance?:string }
export interface OntologyIndex { terms:OntologyTerm[]; byName:Map<string,OntologyTerm[]>; byId:Map<string,OntologyTerm> }
export const UBERON_LICENSE='https://creativecommons.org/licenses/by/3.0/';
export const UBERON_SOURCE='https://obophenotype.github.io/uberon/';
export const termUrl=(id:string)=>'https://purl.obolibrary.org/obo/'+id.replace(':','_');
let cached:Promise<OntologyIndex>|undefined;
export function loadOntology():Promise<OntologyIndex> {
 if (!cached) cached=import('./uberon-human.json').then(m=>{
  const terms=m.default as OntologyTerm[], byName=new Map<string,OntologyTerm[]>(),byId=new Map<string,OntologyTerm>();
  for (const term of terms) {
   byId.set(term.id,term);
   for(const name of new Set([term.name,...term.synonyms].map(normTerm))) {
    const list=byName.get(name)??[]; list.push(term); byName.set(name,list);
   }
  }
  return {terms,byName,byId};
 }).catch(e=>{cached=undefined;throw e;});
 return cached;
}
export function matchOntology(s:Structure,index:OntologyIndex):OntologyTerm|undefined {
 const names=structureNames(s);
 const exact=new Set<OntologyTerm>();
 for(const name of names) {const list=index.byName.get(name);if(list?.length===1)exact.add(list[0]);}
 return exact.size===1?[...exact][0]:undefined;
}
