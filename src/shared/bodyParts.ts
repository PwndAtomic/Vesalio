// The parts of the body that can be shown on their own (Partes corporis humani). The data build assigns every structure to one of them.
export interface BodyPartInfo { id: string; latin: string; dutch: string; english: string }

export const BODY_PARTS: BodyPartInfo[] = [
  { id: 'caput', latin: 'Caput', dutch: 'Hoofd', english: 'Head' },
  { id: 'collum', latin: 'Collum', dutch: 'Hals', english: 'Neck' },
  { id: 'thorax', latin: 'Thorax', dutch: 'Borstkas', english: 'Thorax' },
  { id: 'abdomen', latin: 'Abdomen', dutch: 'Buik', english: 'Abdomen' },
  { id: 'pelvis', latin: 'Pelvis', dutch: 'Bekken', english: 'Pelvis' },
  { id: 'membrum-superius', latin: 'Membrum superius', dutch: 'Arm', english: 'Upper limb' },
  { id: 'membrum-inferius', latin: 'Membrum inferius', dutch: 'Been', english: 'Lower limb' },
];
