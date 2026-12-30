// Single-use request from a structure's information panel or touch tools.
let pending:string|null=null;
export const openStructureFlash=(id:string)=>{pending=id;window.dispatchEvent(new Event('vesalio:structure-flash'));};
export const readStructureFlash=()=>pending;
export const clearStructureFlash=()=>{pending=null;};
